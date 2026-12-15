// 모드 3: 서사 · 떡밥 분기 → 선택적 떡밥 투척 + 선택지 내용 연동 랜덤 실전 미니게임 + 성공 시 떡밥회수
window.Inkbound = window.Inkbound || {};

(function (ns) {
  function render(container, state, card, onComplete) {
    const cfg = card.narrativeConfig || { prompt: "", choices: [] };
    const chNo = state.currentChapterNo || state.chapterIndex + 1;
    const activeTwist = state.storyMemory && state.storyMemory.activeTwist;
    let activeCleanup = null;
    const choices = (ns.ChoiceEngine && typeof ns.ChoiceEngine.buildNarrativeChoices === "function")
      ? ns.ChoiceEngine.buildNarrativeChoices(state, card)
      : (cfg.choices || []);
    const hasAnyGiveBait = choices.some((c) => c.giveForeshadow && c.giveForeshadow.id);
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

      choices.forEach((choice) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "choice-btn";

        const reqId = choice.requireForeshadowId;
        const hasReq = !reqId || ns.State.hasForeshadow(state, reqId);
        if ((reqId && hasReq) || choice.archetypeTag) {
          if (reqId && hasReq) btn.classList.add("payoff-choice");
        }
        if (!hasReq) btn.disabled = true;

        const titleRow = document.createElement("div");
        titleRow.style.cssText = "display:flex;justify-content:space-between;align-items:flex-start;gap:8px;flex-wrap:wrap;margin-bottom:2px;";
        const titleSpan = document.createElement("strong");
        titleSpan.textContent = ns.ProseStitcher.applyTokens(choice.label, state.heroName);
        titleRow.appendChild(titleSpan);
        if (choice.archetypeTag) {
          const tagEl = document.createElement("span");
          tagEl.className = "mode-badge " + (reqId && hasReq ? "mode-arena2d" : "mode-narrative");
          tagEl.textContent = choice.archetypeTag;
          titleRow.appendChild(tagEl);
        }
        btn.appendChild(titleRow);

        const metaParts = [];
        if (reqId) {
          metaParts.push(hasReq ? "★ 미니게임 클리어 시 떡밥회수! (보너스 & 영감 +1)" : "🔒 잠김: 선행 떡밥 미보유");
        }
        if (choice.giveForeshadow && choice.giveForeshadow.label) {
          metaParts.push(plantChoiceBait ? `떡밥 투척: ${choice.giveForeshadow.label}` : `떡밥 생략(깔끔한 전개)`);
        }
        if (ns.MinigameRouter) {
          const hint = ns.MinigameRouter.formatCandidateHint(choice.label + " " + card.title, "narrative", choice.preferredGames);
          metaParts.push(`🎲 예상 게임: ${hint}`);
        }

        const metaSpan = document.createElement("span");
        metaSpan.className = "choice-meta";
        metaSpan.textContent = metaParts.join(" · ");
        btn.appendChild(metaSpan);

        btn.addEventListener("click", () => {
          if (choice.id && state.storyMemory && Array.isArray(state.storyMemory.usedWildcards)) {
            if (!state.storyMemory.usedWildcards.includes(choice.id)) {
              state.storyMemory.usedWildcards.push(choice.id);
            }
          }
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
            } else if (succeeded) {
              state.tacticalStats.wins += 1;
              if (mgRes.rescuedByCompanion && mgRes.note) extraNote += " " + mgRes.note;
            } else if (choice.companionSafeWin && state.companionName) {
              badge = `동료 보호 (${state.companionName})`;
              extraNote += ` 위기의 찰나 '${state.companionName}'이(가) 앞을 가로막아 치명상을 온전히 막아 냈다.`;
            } else {
              const baseFailLoss = state._halfDamageThisChapter ? -1 : -2;
              hpDelta += baseFailLoss + Number(choice.extraFailHp || 0);
              extraNote += " 그러나 거센 저항과 압박에 밀려 끝내 상처를 입은 채 한 발 물러서야 했다.";
            }

            if (succeeded) {
              if (choice.bonusStatOnWin && choice.bonusStatOnWin.key) {
                state.stats[choice.bonusStatOnWin.key] = (state.stats[choice.bonusStatOnWin.key] || 0) + Number(choice.bonusStatOnWin.val || 1);
                badge = (badge ? badge + " · " : "") + `${choice.bonusStatOnWin.key === "wit" ? "지략" : "기백"} +${choice.bonusStatOnWin.val || 1}`;
              }
              if (mgRes.tier === "great" && choice.bonusStatOnGreat && choice.bonusStatOnGreat.key) {
                state.stats[choice.bonusStatOnGreat.key] = (state.stats[choice.bonusStatOnGreat.key] || 0) + Number(choice.bonusStatOnGreat.val || 1);
                badge = (badge ? badge + " · " : "") + `${choice.bonusStatOnGreat.key === "wit" ? "지략" : "기백"} +${choice.bonusStatOnGreat.val || 1}`;
              }
              if (choice.grantRandomRelicOnWin || (mgRes.tier === "great" && choice.grantRelicOnGreat)) {
                const unowned = (ns.RELICS || []).filter((r) => !ns.State.hasRelic(state, r.id));
                if (unowned.length > 0) {
                  const picked = unowned[Math.floor(Math.random() * unowned.length)];
                  ns.State.grantRelic(state, picked.id);
                  badge = (badge ? badge + " · " : "") + `유물 획득: ${picked.name}`;
                  extraNote += ` 그 과정에서 손에 넣은 '${picked.name}'이(가) 앞으로의 여정에 든든한 버팀목이 되어 줄 것이었다.`;
                } else {
                  inkDelta += 2;
                }
              }
              if (choice.bonusSecretOnWin) {
                state.secretFragmentsFound = (state.secretFragmentsFound || 0) + 1;
                badge = (badge ? badge + " · " : "") + "비밀 파편 +1";
              }
              if (choice.tensionDeltaOnWin) {
                state.stats.tension = Math.max(0, Math.min(100, (state.stats.tension || 0) + Number(choice.tensionDeltaOnWin)));
              }
              if (choice.pruneBaitId) {
                state.foreshadowsPlanted = (state.foreshadowsPlanted || []).filter((x) => x.id !== choice.pruneBaitId);
                badge = (badge ? badge + " · " : "") + "떡밥 가지치기 완료";
              } else if (choice.pruneOldestBaitOnWin && state.foreshadowsPlanted && state.foreshadowsPlanted.length > 0) {
                const unpaidFirst = ns.State.getUnpaidForeshadows(state)[0];
                if (unpaidFirst) {
                  state.foreshadowsPlanted = state.foreshadowsPlanted.filter((x) => x.id !== unpaidFirst.id);
                  badge = (badge ? badge + " · " : "") + `떡밥 정리: ${unpaidFirst.label}`;
                }
              }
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
                extraNote += " 품어 온 단서로 승부수를 띄우려 했으나 위기에 밀려 끝내 기회를 놓치고 말았다.";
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
          }, choice.preferredGames);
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
