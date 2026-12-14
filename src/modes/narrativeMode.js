// 모드 3: 서사 · 떡밥 분기 → 선택적 떡밥 투척 + 선택지 내용 연동 랜덤 실전 미니게임 + 성공 시 떡밥회수
window.Inkbound = window.Inkbound || {};

(function (ns) {
  function render(container, state, card, onComplete) {
    const cfg = card.narrativeConfig || { prompt: "", choices: [] };
    const chNo = state.currentChapterNo || state.chapterIndex + 1;
    const activeTwist = state.storyMemory && state.storyMemory.activeTwist;
    let activeCleanup = null;
    const hasAnyGiveBait = (cfg.choices || []).some((c) => c.giveForeshadow && c.giveForeshadow.id);
    let plantChoiceBait = ns.State.getUnpaidForeshadows(state).length < 2;

    function drawChoices() {
      container.innerHTML = "";

      const heading = document.createElement("h3");
      heading.className = "stage-heading";
      heading.textContent = `서사 분기 · ${card.title}`;
      container.appendChild(heading);

      if (activeTwist) {
        const twBanner = document.createElement("div");
        twBanner.style.cssText = "font-size:0.82rem;color:#FBE4AD;background:rgba(198,156,71,0.14);border:1px solid var(--gold-nib);padding:7px 10px;border-radius:6px;margin-bottom:10px;";
        twBanner.textContent = `조립 문장 효과 활성: ${activeTwist.name} (${activeTwist.effectDesc})`;
        container.appendChild(twBanner);
      }

      const promptEl = document.createElement("p");
      promptEl.className = "stage-sub";
      promptEl.textContent = ns.ProseStitcher.applyTokens(cfg.prompt, state.heroName);
      container.appendChild(promptEl);

      if (hasAnyGiveBait) {
        const unpaidCnt = ns.State.getUnpaidForeshadows(state).length;
        const toggleBtn = document.createElement("button");
        toggleBtn.type = "button";
        toggleBtn.className = "choice-btn" + (plantChoiceBait ? " payoff-choice" : "");
        toggleBtn.style.marginBottom = "12px";
        toggleBtn.innerHTML = `
          <strong>${plantChoiceBait ? "☑" : "☐"} 선택지에 새 떡밥이 있을 때 함께 투척하기 (현재 미회수 ${unpaidCnt}개)</strong>
          <span class="choice-meta">떡밥이 너무 많으면 100% 회수가 불가능해져 감점됩니다. 감당할 핵심 떡밥만 골라 던지세요!</span>
        `;
        toggleBtn.addEventListener("click", () => {
          plantChoiceBait = !plantChoiceBait;
          drawChoices();
        });
        container.appendChild(toggleBtn);
      }

      const list = document.createElement("div");
      list.className = "choice-list";

      (cfg.choices || []).forEach((choice) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "choice-btn";

        const reqId = choice.requireForeshadowId;
        const hasReq = !reqId || ns.State.hasForeshadow(state, reqId);
        if (reqId && hasReq) btn.classList.add("payoff-choice");
        if (!hasReq) btn.disabled = true;

        const titleSpan = document.createElement("strong");
        titleSpan.textContent = ns.ProseStitcher.applyTokens(choice.label, state.heroName);
        btn.appendChild(titleSpan);

        const metaParts = [];
        if (reqId) {
          metaParts.push(hasReq ? "★ 미니게임 클리어 시 떡밥회수! (보너스 & 영감 +1)" : "🔒 잠김: 선행 떡밥 미보유");
        }
        if (choice.giveForeshadow && choice.giveForeshadow.label) {
          metaParts.push(plantChoiceBait ? `떡밥 투척: ${choice.giveForeshadow.label}` : `떡밥 생략(깔끔한 전개)`);
        }
        if (ns.MinigameRouter) {
          const hint = ns.MinigameRouter.formatCandidateHint(choice.label + " " + card.title, "narrative");
          metaParts.push(`🎲 예상 게임: ${hint}`);
        }

        const metaSpan = document.createElement("span");
        metaSpan.className = "choice-meta";
        metaSpan.textContent = metaParts.join(" · ");
        btn.appendChild(metaSpan);

        btn.addEventListener("click", () => {
          const contextText = choice.label + " " + card.title;
          activeCleanup = ns.MinigameRouter.launchWithRoulette(container, state, contextText, card, (mgRes) => {
            let hpDelta = Number(choice.hpDelta || 0);
            let inkDelta = Number(choice.inkDelta || 0);
            let badge = null;
            let isPayoff = false;
            let extraNote = "";
            const succeeded = mgRes.tier !== "fail";

            if (activeTwist && activeTwist.id === "mist_veil" && hpDelta < 0) {
              hpDelta = 0;
              extraNote += " 은신 장막 덕분에 위험한 반격을 흘려보냈다.";
            }

            state.tacticalStats.attempts += 1;
            if (mgRes.tier === "great") {
              state.tacticalStats.wins += 1;
              state.tacticalStats.greats += 1;
              hpDelta = Math.max(0, hpDelta);
              inkDelta += 1;
              extraNote += ` [${mgRes.gameName} 대성공] 완벽한 실력으로 한 치의 빈틈도 없이 국면을 장악했다.`;
            } else if (succeeded) {
              state.tacticalStats.wins += 1;
              extraNote += ` [${mgRes.gameName} ${mgRes.tier === "rewrite" ? "잉크 역전" : "돌파"}]` + (mgRes.note ? " " + mgRes.note : "");
            } else {
              hpDelta -= 2;
              extraNote += ` [${mgRes.gameName} 실패] 적의 압박에 상처를 입으며 물러났다.`;
            }

            if (reqId && hasReq) {
              if (succeeded) {
                const paid = ns.State.payOffForeshadow(state, reqId, chNo);
                inkDelta += 1;
                if (ns.State.hasRelic(state, "case_notebook")) {
                  hpDelta += 2;
                  inkDelta += 1;
                }
                isPayoff = true;
                badge = paid ? `떡밥회수: ${paid.label}` : "떡밥회수";
              } else {
                extraNote += " 떡밥을 회수해 매듭지으려 했으나 위기에 밀려 끝내 기회를 놓치고 말았다.";
                badge = "떡밥회수 실패";
              }
            } else if (plantChoiceBait && choice.giveForeshadow && choice.giveForeshadow.id) {
              const planted = ns.State.plantForeshadow(state, choice.giveForeshadow, chNo);
              if (planted) badge = `떡밥 투척: ${choice.giveForeshadow.label}`;
            }

            badge = (badge ? badge + " · " : "") + `${mgRes.gameName}`;
            ns.State.applyStatDelta(state, hpDelta, inkDelta);

            const baseProse = mgRes.arenaResult ? mgRes.arenaResult.prose : (choice.outcomeProse || "");
            onComplete({
              prose: baseProse + extraNote,
              badge,
              isPayoff,
              tone: isPayoff ? "payoff" : (mgRes.tier === "fail" ? "wound" : (mgRes.tier === "rewrite" ? "rewrite" : "triumph")),
            });
          });
        });

        list.appendChild(btn);
      });

      container.appendChild(list);
    }

    drawChoices();
    return function cleanup() {
      if (typeof activeCleanup === "function") {
        try { activeCleanup(); } catch (_) {}
      }
    };
  }

  ns.NarrativeMode = { render };
})(window.Inkbound);
