// 모드 3: 서사 · 복선 어드벤처 모드
window.Inkbound = window.Inkbound || {};

(function (ns) {
  function render(container, state, card, onComplete) {
    const cfg = card.narrativeConfig || { prompt: "", choices: [] };
    const chNo = state.chapterIndex + 1;

    container.innerHTML = "";

    const heading = document.createElement("h3");
    heading.className = "stage-heading";
    heading.textContent = `서사 분기 · ${card.title}`;
    container.appendChild(heading);

    const promptEl = document.createElement("p");
    promptEl.className = "stage-sub";
    promptEl.textContent = ns.ProseStitcher.applyTokens(cfg.prompt, state.heroName);
    container.appendChild(promptEl);

    const list = document.createElement("div");
    list.className = "choice-list";

    (cfg.choices || []).forEach((choice) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "choice-btn";

      const reqId = choice.requireForeshadowId;
      const hasReq = !reqId || ns.State.hasForeshadow(state, reqId);
      if (reqId && hasReq) {
        btn.classList.add("payoff-choice");
      }
      if (!hasReq) {
        btn.disabled = true;
      }

      const titleSpan = document.createElement("strong");
      titleSpan.textContent = ns.ProseStitcher.applyTokens(choice.label, state.heroName);
      btn.appendChild(titleSpan);

      const metaParts = [];
      if (reqId) {
        if (hasReq) {
          metaParts.push("★ 보유한 복선 회수 가능 (보너스 점수 및 영감 +1)");
        } else {
          metaParts.push("🔒 잠김: 이전 장에서 관련 복선을 심지 않았습니다");
        }
      }
      if (choice.giveForeshadow && choice.giveForeshadow.label) {
        metaParts.push(`복선 획득: ${choice.giveForeshadow.label}`);
      }
      if (choice.statCheck === "prowess") {
        metaParts.push(`기백(${state.stats.prowess}) 참고`);
      } else if (choice.statCheck === "wit") {
        metaParts.push(`지략(${state.stats.wit}) 참고`);
      }
      if (choice.hpDelta) {
        metaParts.push(`체력 ${choice.hpDelta > 0 ? "+" + choice.hpDelta : choice.hpDelta}`);
      }
      if (choice.inkDelta) {
        metaParts.push(`영감 ${choice.inkDelta > 0 ? "+" + choice.inkDelta : choice.inkDelta}`);
      }

      if (metaParts.length > 0) {
        const metaSpan = document.createElement("span");
        metaSpan.className = "choice-meta";
        metaSpan.textContent = metaParts.join(" · ");
        btn.appendChild(metaSpan);
      }

      btn.addEventListener("click", () => {
        let hpDelta = Number(choice.hpDelta || 0);
        let inkDelta = Number(choice.inkDelta || 0);
        let badge = null;
        let isPayoff = false;

        if (reqId && hasReq) {
          const paid = ns.State.payOffForeshadow(state, reqId, chNo);
          inkDelta += 1;
          isPayoff = true;
          badge = paid ? `복선 회수: ${paid.label}` : "복선 회수";
        } else if (choice.giveForeshadow && choice.giveForeshadow.id) {
          const planted = ns.State.plantForeshadow(state, choice.giveForeshadow, chNo);
          if (planted) {
            badge = `복선 심기: ${choice.giveForeshadow.label}`;
          }
        }

        // 스탯 체크 보너스 (유리한 스탯이면 피해 완화 또는 영감 +1)
        let extraNote = "";
        if (choice.statCheck === "prowess" || choice.statCheck === "wit") {
          const statVal = state.stats[choice.statCheck] || 0;
          if (statVal >= 3) {
            if (hpDelta < 0) hpDelta += 1;
            else inkDelta += 1;
            extraNote = ` 특출난 ${choice.statCheck === "prowess" ? "기백" : "지략"} 덕분에 한결 유리하게 국면을 넘겼다.`;
          }
        }

        ns.State.applyStatDelta(state, hpDelta, inkDelta);
        onComplete({
          prose: (choice.outcomeProse || "") + extraNote,
          badge,
          isPayoff,
        });
      });

      list.appendChild(btn);
    });

    container.appendChild(list);
  }

  ns.NarrativeMode = { render };
})(window.Inkbound);
