// 모드 3: 서사 · 복선 어드벤처 (2단 호흡: 행동 선택 → 문단 끝맺음 묘사)
window.Inkbound = window.Inkbound || {};

(function (ns) {
  const REFLECTIONS = [
    {
      label: "내면의 사유와 결의를 덧붙인다 (영감 +1 · 심리 묘사 추가)",
      inkDelta: 1,
      hpDelta: 0,
      line: "{hero}은(는) 잠시 숨을 멈추고 방금 자신이 내린 선택이 앞으로의 운명을 어떻게 뒤틀지 조용히 가늠해 보았다. 떨림은 이내 단단한 확신으로 가라앉았다.",
    },
    {
      label: "주변 정황과 기척을 치밀하게 갈무리한다 (체력 +1 · 정경 묘사 추가)",
      inkDelta: 0,
      hpDelta: 1,
      line: "한 발 물러서서 어둠의 결을 살핀 {hero}은(는) 흐트러진 호흡을 고르며 옷매무새를 여몄다. 서늘한 공기가 오히려 정신을 맑게 깨웠다.",
    },
  ];

  function render(container, state, card, onComplete) {
    const cfg = card.narrativeConfig || { prompt: "", choices: [] };
    const chNo = state.currentChapterNo || state.chapterIndex + 1;

    let stageStep = 1; // 1: 행동 선택, 2: 끝맺음 묘사 선택
    let pendingResult = null;

    function drawStep1() {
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
            if (ns.State.hasRelic(state, "case_notebook")) {
              hpDelta += 2;
              inkDelta += 1;
            }
            isPayoff = true;
            badge = paid ? `복선 회수: ${paid.label}` : "복선 회수";
          } else if (choice.giveForeshadow && choice.giveForeshadow.id) {
            const planted = ns.State.plantForeshadow(state, choice.giveForeshadow, chNo);
            if (planted) {
              badge = `복선 심기: ${choice.giveForeshadow.label}`;
            }
          }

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
          pendingResult = {
            prose: (choice.outcomeProse || "") + extraNote,
            badge,
            isPayoff,
          };

          if (state.isDead) {
            onComplete(pendingResult);
            return;
          }

          stageStep = 2;
          drawStep2();
        });

        list.appendChild(btn);
      });

      container.appendChild(list);
    }

    function drawStep2() {
      container.innerHTML = "";

      const heading = document.createElement("h3");
      heading.className = "stage-heading";
      heading.textContent = `장면 다듬기 · ${card.title}`;
      container.appendChild(heading);

      const preview = document.createElement("div");
      preview.className = "tactical-box";
      preview.style.marginBottom = "14px";
      preview.innerHTML = `
        <div style="font-size:0.8rem;color:var(--gold-nib);margin-bottom:6px;">방금 확정된 전개</div>
        <div style="font-size:0.93rem;line-height:1.7;color:var(--paper-sheet);">${ns.ProseStitcher.applyTokens(pendingResult.prose, state.heroName)}</div>
      `;
      container.appendChild(preview);

      const sub = document.createElement("p");
      sub.className = "stage-sub";
      sub.textContent = "이 장면을 어떤 여운으로 맺을지 고르세요.";
      container.appendChild(sub);

      const list = document.createElement("div");
      list.className = "choice-list";

      REFLECTIONS.forEach((ref) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "choice-btn";
        btn.innerHTML = `<strong>${ref.label}</strong><span class="choice-meta">${ns.ProseStitcher.applyTokens(ref.line, state.heroName)}</span>`;
        btn.addEventListener("click", () => {
          ns.State.applyStatDelta(state, ref.hpDelta, ref.inkDelta);
          onComplete({
            prose: pendingResult.prose + " " + ref.line,
            badge: pendingResult.badge,
            isPayoff: pendingResult.isPayoff,
          });
        });
        list.appendChild(btn);
      });

      container.appendChild(list);
    }

    if (stageStep === 1) drawStep1();
    else drawStep2();
  }

  ns.NarrativeMode = { render };
})(window.Inkbound);
