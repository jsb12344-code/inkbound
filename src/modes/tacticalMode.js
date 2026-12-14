// 모드 1: 카드 · 스탯 · 주사위 전술 판정 + '잉크로 문장 고쳐쓰기'
window.Inkbound = window.Inkbound || {};

(function (ns) {
  function roll2d6() {
    const d1 = Math.floor(Math.random() * 6) + 1;
    const d2 = Math.floor(Math.random() * 6) + 1;
    return [d1, d2];
  }

  function render(container, state, card, onComplete) {
    const cfg = card.tacticalConfig || {};
    const statKey = cfg.statUsed === "wit" ? "wit" : "prowess";
    const statLabel = statKey === "wit" ? "지략" : "기백";
    const statVal = state.stats[statKey] || 2;
    const baseTarget = Number(cfg.targetScore || 9);

    let selectedStance = "standard"; // aggressive | standard | cautious
    let hasRolled = false;
    let currentRoll = null;

    function getStanceMod() {
      if (selectedStance === "aggressive") return 1;
      if (selectedStance === "cautious") return -1;
      return 0;
    }

    function computeDamage() {
      const baseDmg = Number(cfg.damageOnFail || 4);
      if (selectedStance === "aggressive") return baseDmg + 2;
      if (selectedStance === "cautious") return Math.max(1, Math.ceil(baseDmg / 2));
      return baseDmg;
    }

    function draw() {
      container.innerHTML = "";

      const heading = document.createElement("h3");
      heading.className = "stage-heading";
      heading.textContent = `전술 위기 · ${cfg.enemyName || card.title}`;
      container.appendChild(heading);

      const desc = document.createElement("p");
      desc.className = "stage-sub";
      desc.textContent = ns.ProseStitcher.applyTokens(cfg.threatDesc || "", state.heroName);
      container.appendChild(desc);

      const box = document.createElement("div");
      box.className = "tactical-box";

      const info = document.createElement("p");
      info.style.margin = "0 0 12px";
      info.innerHTML = `판정 스탯: <strong>${statLabel} (+${statVal})</strong> · 목표치: <strong>${baseTarget}</strong> 이상 (2d6 + 스탯 + 태세)`;
      box.appendChild(info);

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
        b.disabled = hasRolled;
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

      if (!hasRolled) {
        diceStage.innerHTML = `<div class="dice-readout">태세를 고르고 주사위를 굴려 운명을 확정하세요.</div>`;
        const rollBtn = document.createElement("button");
        rollBtn.type = "button";
        rollBtn.className = "btn btn-primary";
        rollBtn.textContent = "판정 주사위 굴리기 (2d6)";
        rollBtn.addEventListener("click", () => {
          state.tacticalStats.attempts += 1;
          if (selectedStance === "aggressive") state.highRiskCount += 1;
          const [d1, d2] = roll2d6();
          const mod = getStanceMod();
          const total = d1 + d2 + statVal + mod;
          currentRoll = { d1, d2, mod, total };
          hasRolled = true;
          draw();
        });
        diceStage.appendChild(rollBtn);
      } else {
        const total = currentRoll.total;
        const isGreat = total >= baseTarget + 3;
        const isSuccess = total >= baseTarget;
        const modText = currentRoll.mod === 0 ? "" : (currentRoll.mod > 0 ? ` + 태세 ${currentRoll.mod}` : ` - 태세 ${Math.abs(currentRoll.mod)}`);

        const readout = document.createElement("div");
        readout.innerHTML = `
          <div class="dice-readout">[${currentRoll.d1}] + [${currentRoll.d2}] + ${statLabel} ${statVal}${modText} = <strong>${total}</strong> (목표 ${baseTarget})</div>
          <div style="font-size:0.86rem;color:#C8D3E0;margin-top:4px;">
            ${isGreat ? "대성공! 완벽한 제압입니다 (영감 +1)." : isSuccess ? "성공! 위기를 돌파했습니다." : `실패! 그대로 진행 시 체력 -${computeDamage()} 피해`}
          </div>
        `;
        diceStage.appendChild(readout);

        const actions = document.createElement("div");
        actions.style.display = "flex";
        actions.style.flexWrap = "wrap";
        actions.style.gap = "8px";

        if (isSuccess) {
          const confirmBtn = document.createElement("button");
          confirmBtn.type = "button";
          confirmBtn.className = "btn btn-primary";
          confirmBtn.textContent = "결과를 원고에 기록";
          confirmBtn.addEventListener("click", () => {
            state.tacticalStats.wins += 1;
            if (isGreat) {
              state.tacticalStats.greats += 1;
              ns.State.applyStatDelta(state, 0, 1);
            }
            onComplete({
              prose: isGreat ? cfg.greatProse : cfg.successProse,
              badge: isGreat ? "전술 대성공" : "전술 돌파",
              isPayoff: false,
            });
          });
          actions.appendChild(confirmBtn);
        } else {
          // 실패 시 1) 잉크로 문장 고쳐쓰기 2) 피해 감수
          if (state.stats.ink > 0) {
            const rewriteBtn = document.createElement("button");
            rewriteBtn.type = "button";
            rewriteBtn.className = "btn btn-primary";
            rewriteBtn.textContent = `✒ 잉크로 문장 고쳐쓰기 (영감 -1 · 즉시 돌파)`;
            rewriteBtn.addEventListener("click", () => {
              state.rewritesUsed += 1;
              state.tacticalStats.wins += 1;
              ns.State.applyStatDelta(state, 0, -1);
              onComplete({
                prose: cfg.rewriteProse,
                badge: "잉크 개입 · 문장 수정",
                isPayoff: false,
              });
            });
            actions.appendChild(rewriteBtn);
          }

          const acceptBtn = document.createElement("button");
          acceptBtn.type = "button";
          acceptBtn.className = "btn btn-danger";
          acceptBtn.textContent = `상처를 안고 돌파 (체력 -${computeDamage()})`;
          acceptBtn.addEventListener("click", () => {
            const dmg = computeDamage();
            ns.State.applyStatDelta(state, -dmg, 0);
            onComplete({
              prose: cfg.failProse,
              badge: `전술 실패 (체력 -${dmg})`,
              isPayoff: false,
            });
          });
          actions.appendChild(acceptBtn);
        }

        diceStage.appendChild(actions);
      }

      box.appendChild(diceStage);
      container.appendChild(box);
    }

    draw();
  }

  ns.TacticalMode = { render };
})(window.Inkbound);
