// 모드 1: 다합 전술 공방전 (적 예고 행동 + 장르별 비반복 전투 묘사 + 문장 수식어 기믹)
window.Inkbound = window.Inkbound || {};

(function (ns) {
  function roll2d6() {
    return [Math.floor(Math.random() * 6) + 1, Math.floor(Math.random() * 6) + 1];
  }

  const BATTLE_LINES = {
    gothic: {
      crit: [
        "{hero}의 날 선 판단이 적의 약점을 정확히 파고들자, 그림자의 핵이 크게 갈라지며 굉음을 냈다.",
        "은촛대의 그림자를 비껴간 {hero}의 일격이 적의 빈틈을 꿰뚫어 전세를 단숨에 뒤흔들었다.",
        "차가운 살기가 교차하는 찰나, {hero}은(는) 반 박자 빠른 역습으로 적의 기세를 거칠게 꺾어 놓았다.",
      ],
      hit: [
        "축축한 석조 바닥을 박찬 {hero}은(는) 적의 공세를 흘려보내며 묵직한 유효타를 안겼다.",
        "촛불이 일렁이는 어둠 속에서 {hero}의 단검이 적의 측면을 예리하게 스치고 지나갔다.",
        "끈질기게 파고드는 압박을 버텨 낸 {hero}은(는) 침착한 반격으로 균형을 되찾았다.",
      ],
      hurt: [
        "저주받은 냉기가 실린 역습이 {hero}의 외투를 찢고 파고들며 붉은 상흔을 남겼다.",
        "어둠 속에서 뻗어 나온 일격에 어깨가 저릿했으나, {hero}은(는) 끝내 무릎을 꿇지 않았다.",
      ],
    },
    cyberpunk: {
      crit: [
        "{hero}의 신경 가속이 한계치에 달하며 적의 장갑 이음새를 정확히 가격해 전류를 폭주시켰다.",
        "산성비 사이로 번쩍인 {hero}의 치명적 카운터가 적의 센서 모듈을 단번에 박살 냈다.",
        "적의 기동 궤적을 미리 읽어 낸 {hero}가 빈틈을 꿰뚫자 붉은 스파크가 사방으로 튀었다.",
      ],
      hit: [
        "의체 관절이 굉음을 내는 접전 끝에 {hero}가 유효한 타격을 꽂아 넣어 적을 밀어냈다.",
        "네온 불빛이 흔들리는 빗속에서 {hero}의 정확한 파고듦이 적의 방어 태세를 무너뜨렸다.",
        "교란 신호를 섞어 파고든 {hero}가 적의 동력선을 스치며 확실한 우위를 잡았다.",
      ],
      hurt: [
        "고출력 충격파가 {hero}의 외피를 강타하며 경고음이 시야를 붉게 물들였다.",
        "거친 반격에 의체 팔이 삐걱거리며 피가 튀었으나, {hero}는 즉각 자세를 고쳐 잡았다.",
      ],
    },
    murim: {
      crit: [
        "{hero}의 검끝에서 터져 나온 매서운 검기가 적의 초식을 정면으로 꺾고 호신강기를 찢어발겼다.",
        "달빛을 가르는 듯한 절묘한 신법으로 사각에 파고든 {hero}의 일검이 적의 맥을 정확히 찔렀다.",
        "천둥 같은 기합과 함께 몰아친 {hero}의 연격에 적의 보법이 완전히 무너져 내렸다.",
      ],
      hit: [
        "검풍이 부딪치는 치열한 공방 속에서 {hero}은(는) 빈틈없는 초식으로 적의 기세를 한 꺼풀 꺾었다.",
        "물 흐르듯 흘려낸 막기 끝에 {hero}의 날카로운 찌르기가 적의 소매를 깊게 갈랐다.",
        "내공을 실은 묵직한 반격이 적의 수비를 밀어붙이며 주도권을 되찾아 왔다.",
      ],
      hurt: [
        "사나운 마기가 실린 역습이 {hero}의 어깨를 스치며 옷자락을 붉게 적셨다.",
        "강력한 경력에 밀려 한 걸음 물러섰으나, {hero}의 시선은 더욱 서늘하게 빛났다.",
      ],
    },
  };

  function pickBattleLine(state, kind) {
    const gid = state.genreId || "gothic";
    const pool = (BATTLE_LINES[gid] && BATTLE_LINES[gid][kind]) || BATTLE_LINES.gothic[kind];
    const mem = state.storyMemory || (state.storyMemory = { usedFollowups: [], usedBattleLines: [] });
    mem.usedBattleLines = mem.usedBattleLines || [];
    let avail = pool.filter((_, idx) => !mem.usedBattleLines.includes(`${gid}_${kind}_${idx}`));
    if (avail.length === 0) {
      avail = pool;
    }
    const chosen = avail[Math.floor(Math.random() * avail.length)];
    const chosenIdx = pool.indexOf(chosen);
    mem.usedBattleLines.push(`${gid}_${kind}_${chosenIdx}`);
    return chosen;
  }

  const INTENTS = [
    {
      id: "fierce",
      label: "🔥 맹공 예고",
      desc: "적이 거칠게 돌진합니다. 실패 시 피해 +1, 대신 공세적 돌파 성공 시 적 기세 -2!",
      targetDelta: 0,
      failDmgDelta: 1,
    },
    {
      id: "guard",
      label: "🛡️ 철벽 수비",
      desc: "적이 방어 자세를 굳힙니다. 정면 목표치 +1, 대신 '지략(wit)'으로 우회 간파 가능!",
      targetDelta: 1,
      failDmgDelta: 0,
    },
    {
      id: "exposed",
      label: "⚡ 빈틈 노출",
      desc: "적의 호흡이 흐트러졌습니다. 목표치 -1 완화 (절호의 공격 기회!)",
      targetDelta: -1,
      failDmgDelta: 0,
    },
  ];

  function render(container, state, card, onComplete) {
    const cfg = card.tacticalConfig || {};
    const chNo = state.currentChapterNo || state.chapterIndex + 1;
    const isBoss = [4, 8, 11, 12].includes(chNo);
    const maxPoise = isBoss ? 3 : 2;
    let enemyPoise = maxPoise;

    const activeTwist = state.storyMemory && state.storyMemory.activeTwist;
    const twistId = activeTwist ? activeTwist.id : "";

    const defaultStatKey = cfg.statUsed === "wit" ? "wit" : "prowess";
    const relicBonus = ns.State.hasRelic(state, "gold_nib") ? 1 : 0;

    let selectedStance = "standard";
    let roundNo = 1;
    let awaitingFailResolution = false;
    let lastRoll = null;
    let foreshadowStrikeUsed = false;
    let surpriseGambitUsed = false;
    let battleRewriteUsed = false;
    let tookDamageInBattle = false;
    let greatHits = 0;
    const roundLogs = [];
    const proseFragments = [];

    // 문장 조립 수식어: trap_blast 선제 기폭!
    if (twistId === "trap_blast") {
      enemyPoise = Math.max(1, enemyPoise - 1);
      roundLogs.push(`💥 [${activeTwist.name}] 선제 기폭 적중! 전투 시작과 동시에 적 기세 -1!`);
      proseFragments.push(`교전이 열리자마자 미리 준비해 둔 기폭 장치가 터져 나오며 적의 기세를 시작부터 크게 꺾어 놓았다.`);
    }

    function getCurrentIntent() {
      const idx = (roundNo + chNo) % INTENTS.length;
      return INTENTS[idx];
    }

    function getStanceMod() {
      if (selectedStance === "aggressive") return 1;
      if (selectedStance === "cautious") return -1;
      return 0;
    }

    function getEffectiveStat(intent) {
      if (intent.id === "guard" && selectedStance === "cautious") {
        // 철벽 수비 + 신중한 우회는 지략 판정으로 간파 가능
        return { key: "wit", label: "지략(간파)", val: (state.stats.wit || 2) + 1 };
      }
      const val = state.stats[defaultStatKey] || 2;
      return {
        key: defaultStatKey,
        label: defaultStatKey === "wit" ? "지략" : "기백",
        val: val,
      };
    }

    function getEffectiveTarget(intent) {
      let t = Number(cfg.targetScore || 9) + intent.targetDelta;
      if (twistId === "clue_echo" && state.foreshadowsPlanted.length === 0) t -= 1;
      if (twistId === "dire_ambush") t += 1;
      return Math.max(6, t);
    }

    function getTwistRollBonus(statKey) {
      let b = 0;
      if (twistId === "blood_focus") b += 2;
      if (twistId === "calm_breath" && statKey === "wit") b += 1;
      return b;
    }

    function computeDamage(intent) {
      let baseDmg = Number(cfg.damageOnFail || 3) + (intent ? intent.failDmgDelta : 0);
      if (selectedStance === "aggressive") baseDmg += 2;
      if (selectedStance === "cautious") baseDmg = Math.max(1, Math.ceil(baseDmg / 2));
      if (twistId === "mist_veil") baseDmg = Math.max(1, baseDmg - 2);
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
      let tone = "triumph";

      if (outcomeType === "great") {
        endingProse = cfg.greatProse || cfg.successProse;
        badge = "완벽한 제압 (영감 +1)";
      } else if (outcomeType === "rewrite") {
        endingProse = cfg.rewriteProse || cfg.successProse;
        badge = "잉크 개입 · 전세 역전";
        tone = "rewrite";
      } else if (outcomeType === "dead") {
        endingProse = cfg.failProse || "";
        badge = "치명상";
        tone = "wound";
      } else if (tookDamageInBattle) {
        tone = "wound";
      }

      const combined = proseFragments.length > 0
        ? proseFragments.join(" ") + " " + endingProse
        : endingProse;

      onComplete({
        prose: combined,
        badge,
        isPayoff: false,
        tone,
      });
    }

    function draw() {
      container.innerHTML = "";
      const intent = getCurrentIntent();
      const effStat = getEffectiveStat(intent);
      const targetScore = getEffectiveTarget(intent);
      const twistRollBonus = getTwistRollBonus(effStat.key);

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

      // 적 예고 행동 배너
      const intentBar = document.createElement("div");
      intentBar.style.cssText = "background:rgba(166,58,58,0.18);border:1px solid #A63A3A;padding:8px 12px;border-radius:6px;margin-bottom:12px;font-size:0.85rem;";
      intentBar.innerHTML = `<strong>${intent.label}</strong> — ${intent.desc}`;
      box.appendChild(intentBar);

      const poiseDots = Array.from({ length: maxPoise }, (_, i) =>
        i < enemyPoise ? "◆" : "◇"
      ).join(" ");
      const headerRow = document.createElement("div");
      headerRow.style.cssText = "display:flex;justify-content:space-between;flex-wrap:wrap;gap:8px;margin-bottom:12px;font-size:0.9rem;";
      headerRow.innerHTML = `
        <span>적 기세: <strong style="color:#F28B82;letter-spacing:3px;">${poiseDots}</strong> (${enemyPoise}/${maxPoise})</span>
        <span>${roundNo}합 · <strong>${effStat.label} (+${effStat.val})</strong>${relicBonus + twistRollBonus ? ` · 추가 +${relicBonus + twistRollBonus}` : ""} · 목표 <strong>${targetScore}</strong></span>
      `;
      box.appendChild(headerRow);

      const stanceTitles = state.genreId === "murim"
        ? { agg: "파천맹공(破天猛攻)", std: "정중동 수세", cau: "허초 간파·우회" }
        : state.genreId === "cyberpunk"
        ? { agg: "오버클럭 강습", std: "방화벽 정석 대치", cau: "역해킹 우회" }
        : { agg: "은장도 강습", std: "정석 결계 방어", cau: "사각 간파·우회" };
      const stanceGrid = document.createElement("div");
      stanceGrid.className = "stance-grid";
      const stances = [
        { id: "aggressive", title: stanceTitles.agg, sub: intent.id === "fierce" ? "판정 +1 · 성공 시 기세 -2!" : "판정 +1 · 실패 시 피해 +2" },
        { id: "standard", title: stanceTitles.std, sub: "판정 +0 · 기본 피해" },
        { id: "cautious", title: stanceTitles.cau, sub: intent.id === "guard" ? "지략(+1) 우회! · 피해 절반" : "판정 -1 · 실패 시 피해 절반" },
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
          : "적의 예고를 보고 태세를 골라 다음 합을 겨루세요.";
        diceStage.innerHTML = `<div class="dice-readout" style="font-size:0.96rem;">${msg}</div>`;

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
          const total = d1 + d2 + effStat.val + mod + relicBonus + twistRollBonus;
          lastRoll = { d1, d2, mod, total, statLabel: effStat.label, statVal: effStat.val, extra: relicBonus + twistRollBonus, target: targetScore };

          const isCrit = total >= targetScore + 3 || (intent.id === "fierce" && selectedStance === "aggressive" && total >= targetScore);
          if (isCrit) {
            greatHits += 1;
            enemyPoise = Math.max(0, enemyPoise - 2);
            roundLogs.push(`[${d1}+${d2}+보정=${total}] 결정타! 적 기세 -2`);
            proseFragments.push(pickBattleLine(state, "crit"));
            if (enemyPoise <= 0) {
              finishCombat(battleRewriteUsed ? "rewrite" : "great");
              return;
            }
            roundNo += 1;
            draw();
          } else if (total >= targetScore) {
            enemyPoise = Math.max(0, enemyPoise - 1);
            roundLogs.push(`[${d1}+${d2}+보정=${total}] 유효타! 적 기세 -1`);
            proseFragments.push(pickBattleLine(state, "hit"));
            if (enemyPoise <= 0) {
              finishCombat(battleRewriteUsed ? "rewrite" : (greatHits > 0 ? "great" : "win"));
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

        if (!surpriseGambitUsed && ns.MinigameSuite) {
          const gambitBtn = document.createElement("button");
          gambitBtn.type = "button";
          gambitBtn.className = "btn btn-sm";
          gambitBtn.style.borderColor = "var(--gold-nib)";
          gambitBtn.textContent = "⚡ 기습 타이밍 승부수 (적 기세 -2)";
          gambitBtn.addEventListener("click", () => {
            surpriseGambitUsed = true;
            const gambitPool = [ns.MinigameSuite.runClashTiming, ns.MinigameSuite.runWardShatter, ns.MinigameSuite.runLaneDefense].filter(Boolean);
            const gameFn = gambitPool[Math.floor(Math.random() * gambitPool.length)] || ns.MinigameSuite.runLockpickDial;
            gameFn(container, state, card, (mgRes) => {
              if (mgRes.tier !== "fail") {
                enemyPoise = Math.max(0, enemyPoise - 2);
                roundLogs.push(`⚡ 기습 ${mgRes.gameName} 성공! 적 기세 -2`);
                proseFragments.push(`찰나의 호흡을 비틀어 꽂아 넣은 기습 일격이 적의 자세를 순식간에 무너뜨렸다.`);
                if (enemyPoise <= 0) {
                  finishCombat(battleRewriteUsed || mgRes.tier === "rewrite" ? "rewrite" : "great");
                  return;
                }
              } else {
                tookDamageInBattle = true;
                ns.State.applyStatDelta(state, -2, 0);
                roundLogs.push(`⚡ 기습 승부수 실패! 체력 -2 피격`);
                proseFragments.push(pickBattleLine(state, "hurt"));
                if (state.isDead) {
                  finishCombat("dead");
                  return;
                }
              }
              roundNo += 1;
              draw();
            });
          });
          btns.appendChild(gambitBtn);
        }

        if (!foreshadowStrikeUsed && state.foreshadowsPlanted.length > 0) {
          const fp = state.foreshadowsPlanted[state.foreshadowsPlanted.length - 1];
          const fpBtn = document.createElement("button");
          fpBtn.type = "button";
          fpBtn.className = "btn btn-sm";
          fpBtn.style.borderColor = "#459D8F";
          fpBtn.textContent = `★ 떡밥 인용 일격 (${fp.label})`;
          fpBtn.addEventListener("click", () => {
            foreshadowStrikeUsed = true;
            enemyPoise = Math.max(0, enemyPoise - 1);
            roundLogs.push(`★ '${fp.label}'의 통찰로 적 기세 -1!`);
            proseFragments.push(`결정적인 순간 {hero}의 뇌리를 스친 '${fp.label}'의 단서가 적의 허점을 폭로했고, 날 선 일격이 정확히 꽂혔다.`);
            if (enemyPoise <= 0) {
              finishCombat(battleRewriteUsed ? "rewrite" : "win");
              return;
            }
            roundNo += 1;
            draw();
          });
          btns.appendChild(fpBtn);
        }

        diceStage.appendChild(btns);
      } else {
        const dmg = computeDamage(intent);
        const modText = lastRoll.mod === 0 ? "" : (lastRoll.mod > 0 ? `+${lastRoll.mod}` : `${lastRoll.mod}`);
        const extraText = lastRoll.extra ? `+추가${lastRoll.extra}` : "";
        const readout = document.createElement("div");
        readout.innerHTML = `
          <div class="dice-readout">[${lastRoll.d1}] + [${lastRoll.d2}] + ${lastRoll.statLabel} ${lastRoll.statVal}${modText}${extraText} = <strong>${lastRoll.total}</strong> (목표 ${lastRoll.target})</div>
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
            proseFragments.push(`위기의 찰나 만년필이 허공에 덧그린 문장이 현실의 궤적을 비틀어 {hero}에게 반격의 기회를 열어 주었다.`);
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
          tookDamageInBattle = true;
          ns.State.applyStatDelta(state, -dmg, 0);
          awaitingFailResolution = false;
          roundLogs.push(`체력 -${dmg} 피격! 고통을 삼키며 다시 자세를 잡았다.`);
          proseFragments.push(pickBattleLine(state, "hurt"));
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
