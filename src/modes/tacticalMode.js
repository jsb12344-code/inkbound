// 모드 1: 다합 전술 공방전 + 복선 인용 일격 + '잉크로 문장 고쳐쓰기'
window.Inkbound = window.Inkbound || {};

(function (ns) {
  function roll2d6() {
    const d1 = Math.floor(Math.random() * 6) + 1;
    const d2 = Math.floor(Math.random() * 6) + 1;
    return [d1, d2];
  }

  function render(container, state, card, onComplete) {
    const cfg = card.tacticalConfig || {};
    const chNo = state.currentChapterNo || state.chapterIndex + 1;
    const isBoss = [4, 8, 11].includes(chNo);
    const maxPoise = isBoss ? 3 : 2;
    let enemyPoise = maxPoise;

    const statKey = cfg.statUsed === "wit" ? "wit" : "prowess";
    const statLabel = statKey === "wit" ? "지략" : "기백";
    const statVal = state.stats[statKey] || 2;
    const relicBonus = ns.State.hasRelic(state, "gold_nib") ? 1 : 0;
    const baseTarget = Number(cfg.targetScore || 9);

    let selectedStance = "standard";
    let roundNo = 1;
    let awaitingFailResolution = false;
    let lastRoll = null;
    let foreshadowStrikeUsed = false;
    let battleRewriteUsed = false;
    let greatHits = 0;
    const roundLogs = [];
    const proseFragments = [];

    function getStanceMod() {
      if (selectedStance === "aggressive") return 1;
      if (selectedStance === "cautious") return -1;
      return 0;
    }

    function computeDamage() {
      const baseDmg = Number(cfg.damageOnFail || 3);
      if (selectedStance === "aggressive") return baseDmg + 2;
      if (selectedStance === "cautious") return Math.max(1, Math.ceil(baseDmg / 2));
      return baseDmg;
    }

    function finishCombat(outcomeType) {
      if (outcomeType === "great") {
        state.tacticalStats.wins += 1;
        state.tacticalStats.greats += 1;
        ns.State.applyStatDelta(state, 0, 1);
      } else if (outcomeType === "win" || outcomeType === "rewrite") {
        state.tacticalStats.wins += 1;
      }

      let endingProse = cfg.successProse || "";
      let badge = isBoss ? "강적 제압" : "전술 돌파";
      if (outcomeType === "great") {
        endingProse = cfg.greatProse || cfg.successProse;
        badge = "완벽한 제압 (영감 +1)";
      } else if (outcomeType === "rewrite") {
        endingProse = cfg.rewriteProse || cfg.successProse;
        badge = "잉크 개입 · 전세 역전";
      } else if (outcomeType === "dead") {
        endingProse = cfg.failProse || "";
        badge = "치명상";
      }

      const combined = proseFragments.length > 0
        ? proseFragments.join(" ") + " " + endingProse
        : endingProse;

      onComplete({
        prose: combined,
        badge,
        isPayoff: false,
      });
    }

    function draw() {
      container.innerHTML = "";

      const heading = document.createElement("h3");
      heading.className = "stage-heading";
      heading.textContent = `${isBoss ? "결전 · " : "전술 공방 · "}${cfg.enemyName || card.title}`;
      container.appendChild(heading);

      const desc = document.createElement("p");
      desc.className = "stage-sub";
      desc.textContent = ns.ProseStitcher.applyTokens(cfg.threatDesc || "", state.heroName);
      container.appendChild(desc);

      const box = document.createElement("div");
      box.className = "tactical-box";

      // 적 기세 게이지
      const poiseDots = Array.from({ length: maxPoise }, (_, i) =>
        i < enemyPoise ? "◆" : "◇"
      ).join(" ");
      const headerRow = document.createElement("div");
      headerRow.style.cssText = "display:flex;justify-content:space-between;flex-wrap:wrap;gap:8px;margin-bottom:12px;font-size:0.9rem;";
      headerRow.innerHTML = `
        <span>적 기세: <strong style="color:#F28B82;letter-spacing:3px;">${poiseDots}</strong> (${enemyPoise}/${maxPoise})</span>
        <span>${roundNo}합 · <strong>${statLabel} (+${statVal})</strong>${relicBonus ? " · 유물 +1" : ""} · 목표 <strong>${baseTarget}</strong></span>
      `;
      box.appendChild(headerRow);

      // 태세 선택
      const stanceGrid = document.createElement("div");
      stanceGrid.className = "stance-grid";
      const stances = [
        { id: "aggressive", title: "공세적 돌파", sub: "판정 +1 · 실패 시 피해 +2" },
        { id: "standard", title: "정석 대응", sub: "판정 +0 · 기본 피해" },
        { id: "cautious", title: "신중한 우회", sub: "판정 -1 · 실패 시 피해 절반" },
      ];
      stances.forEach((st) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "preset-btn" + (selectedStance === st.id ? " selected" : "");
        b.disabled = awaitingFailResolution;
        b.innerHTML = `<div class="preset-name">${st.title}</div><div class="preset-desc">${st.sub}</div>`;
        b.addEventListener("click", () => {
          selectedStance = st.id;
          draw();
        });
        stanceGrid.appendChild(b);
      });
      box.appendChild(stanceGrid);

      const diceStage = document.createElement("div");
      diceStage.className = "dice-stage";

      if (!awaitingFailResolution) {
        const msg = roundLogs.length > 0
          ? roundLogs[roundLogs.length - 1]
          : "태세를 정하고 다음 합을 겨루세요.";
        diceStage.innerHTML = `<div class="dice-readout" style="font-size:1rem;">${msg}</div>`;

        const btns = document.createElement("div");
        btns.style.cssText = "display:flex;flex-wrap:wrap;gap:8px;";

        const rollBtn = document.createElement("button");
        rollBtn.type = "button";
        rollBtn.className = "btn btn-primary";
        rollBtn.textContent = `${roundNo}합 주사위 굴리기 (2d6)`;
        rollBtn.addEventListener("click", () => {
          state.tacticalStats.attempts += 1;
          if (selectedStance === "aggressive") state.highRiskCount += 1;
          const [d1, d2] = roll2d6();
          const mod = getStanceMod();
          const total = d1 + d2 + statVal + mod + relicBonus;
          lastRoll = { d1, d2, mod, total };

          if (total >= baseTarget + 3) {
            greatHits += 1;
            enemyPoise = Math.max(0, enemyPoise - 2);
            roundLogs.push(`[${d1}+${d2}+보정=${total}] 결정타! 적 기세 -2`);
            proseFragments.push(`{hero}의 매서운 수읽기가 적의 허점을 정확히 파고들어 균형을 크게 무너뜨렸다.`);
            if (enemyPoise <= 0) {
              finishCombat("great");
              return;
            }
            roundNo += 1;
            draw();
          } else if (total >= baseTarget) {
            enemyPoise = Math.max(0, enemyPoise - 1);
            roundLogs.push(`[${d1}+${d2}+보정=${total}] 유효타! 적 기세 -1`);
            proseFragments.push(`맞부딪친 공방 속에서 {hero}은(는) 한 치도 밀리지 않고 적의 기세를 꺾어 놓았다.`);
            if (enemyPoise <= 0) {
              finishCombat(greatHits > 0 ? "great" : "win");
              return;
            }
            roundNo += 1;
            draw();
          } else {
            awaitingFailResolution = true;
            draw();
          }
        });
        btns.appendChild(rollBtn);

        // 보유 복선 인용 일격 (전투당 1회)
        if (!foreshadowStrikeUsed && state.foreshadowsPlanted.length > 0) {
          const fp = state.foreshadowsPlanted[state.foreshadowsPlanted.length - 1];
          const fpBtn = document.createElement("button");
          fpBtn.type = "button";
          fpBtn.className = "btn btn-sm";
          fpBtn.style.borderColor = "#459D8F";
          fpBtn.textContent = `★ 복선 인용 일격 (${fp.label})`;
          fpBtn.addEventListener("click", () => {
            foreshadowStrikeUsed = true;
            enemyPoise = Math.max(0, enemyPoise - 1);
            roundLogs.push(`★ '${fp.label}'의 통찰로 적 기세 -1!`);
            proseFragments.push(`순간 {hero}의 머릿속을 스친 '${fp.label}'의 단서가 결정적인 틈을 열어 주었고, 반격의 일격이 적중했다.`);
            if (enemyPoise <= 0) {
              finishCombat("win");
              return;
            }
            roundNo += 1;
            draw();
          });
          btns.appendChild(fpBtn);
        }

        diceStage.appendChild(btns);
      } else {
        const dmg = computeDamage();
        const modText = lastRoll.mod === 0 ? "" : (lastRoll.mod > 0 ? `+${lastRoll.mod}` : `${lastRoll.mod}`);
        const readout = document.createElement("div");
        readout.innerHTML = `
          <div class="dice-readout">[${lastRoll.d1}] + [${lastRoll.d2}] + ${statLabel} ${statVal}${modText}${relicBonus ? "+유물1" : ""} = <strong>${lastRoll.total}</strong> (목표 ${baseTarget})</div>
          <div style="font-size:0.86rem;color:#F9C6C6;margin-top:4px;">위기! 그대로 맞으면 체력 -${dmg} 피해를 입습니다.</div>
        `;
        diceStage.appendChild(readout);

        const actions = document.createElement("div");
        actions.style.cssText = "display:flex;flex-wrap:wrap;gap:8px;";

        if (state.stats.ink > 0) {
          const rewriteBtn = document.createElement("button");
          rewriteBtn.type = "button";
          rewriteBtn.className = "btn btn-primary";
          rewriteBtn.textContent = "✒ 잉크로 문장 고쳐쓰기 (영감 -1 · 피해 무효 & 반격)";
          rewriteBtn.addEventListener("click", () => {
            state.rewritesUsed += 1;
            battleRewriteUsed = true;
            ns.State.applyStatDelta(state, 0, -1);
            enemyPoise = Math.max(0, enemyPoise - 1);
            awaitingFailResolution = false;
            roundLogs.push("✒ 문장을 고쳐 써 위기를 무효화하고 역습! 적 기세 -1");
            proseFragments.push(`불리하던 순간, 만년필이 허공에 덧그린 문장이 현실의 궤적을 비틀어 {hero}에게 반격의 기회를 열어 주었다.`);
            if (enemyPoise <= 0) {
              finishCombat("rewrite");
              return;
            }
            roundNo += 1;
            draw();
          });
          actions.appendChild(rewriteBtn);
        }

        const acceptBtn = document.createElement("button");
        acceptBtn.type = "button";
        acceptBtn.className = "btn btn-danger";
        acceptBtn.textContent = `상처를 감수하고 버틴다 (체력 -${dmg})`;
        acceptBtn.addEventListener("click", () => {
          ns.State.applyStatDelta(state, -dmg, 0);
          awaitingFailResolution = false;
          roundLogs.push(`체력 -${dmg} 피격! 이를 악물고 자세를 가다듬었다.`);
          proseFragments.push(`적의 일격이 {hero}의 어깨를 스치며 붉은 상처를 남겼으나, 굴하지 않는 눈빛이 오히려 기세를 지탱했다.`);
          if (state.isDead) {
            finishCombat("dead");
            return;
          }
          roundNo += 1;
          draw();
        });
        actions.appendChild(acceptBtn);

        diceStage.appendChild(actions);
      }

      box.appendChild(diceStage);

      if (roundLogs.length > 0) {
        const logDiv = document.createElement("div");
        logDiv.style.cssText = "font-size:0.82rem;color:#9FB0C4;border-top:1px solid #2F4057;padding-top:10px;";
        logDiv.innerHTML = roundLogs.map((l, idx) => `<div>${idx + 1}. ${l}</div>`).join("");
        box.appendChild(logDiv);
      }

      container.appendChild(box);
    }

    draw();
  }

  ns.TacticalMode = { render };
})(window.Inkbound);
