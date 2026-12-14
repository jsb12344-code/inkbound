// 모드 3: 서사 · 복선 어드벤처 (장르별 비반복 후속 묘사 풀 & 수식어 연동)
window.Inkbound = window.Inkbound || {};

(function (ns) {
  const FOLLOWUP_POOLS = {
    gothic: [
      { id: "g_f1", label: "낡은 가죽 수첩에 사건의 정황을 기록한다 (영감 +1)", inkDelta: 1, hpDelta: 0, line: "{hero}은(는) 젖은 가죽 수첩을 펼쳐 방금 목격한 단서와 저택의 기이한 연도를 잉크로 또렷이 눌러 적었다." },
      { id: "g_f2", label: "은촛대의 불빛 아래서 거친 호흡을 고른다 (체력 +1)", inkDelta: 0, hpDelta: 1, line: "흔들리는 촛불 그림자 속에서 {hero}은(는) 차가운 빗물이 스민 외투를 여미며 묵직한 심장 박동을 가라앉혔다." },
      { id: "g_f3", label: "벽면의 낡은 초상화 시선을 피해 그림자를 읽는다 (영감 +1)", inkDelta: 1, hpDelta: 0, line: "빛바랜 초상화의 눈동자가 등 뒤를 쫓는 듯한 착각 속에서, {hero}은(는) 벽 틈에 스민 푸른 곰팡이의 방향을 조용히 가늠했다." },
      { id: "g_f4", label: "시계탑에서 내려오는 태엽의 진동에 귀를 기울인다 (영감 +1)", inkDelta: 1, hpDelta: 0, line: "저택의 돌바닥을 타고 미세하게 울려 퍼지는 톱니바퀴의 여진을 느끼며, {hero}은(는) 다음 갈림길의 구조를 머릿속에 그렸다." },
      { id: "g_f5", label: "찢어진 양피지 조각으로 손의 핏기를 닦아 낸다 (체력 +1)", inkDelta: 0, hpDelta: 1, line: "{hero}은(는) 떨어져 있던 마른 천 조각으로 손등의 생채기를 감싸 매며 서늘한 밤공기를 깊게 들이마셨다." },
      { id: "g_f6", label: "금서의 문체 속에 숨겨진 저주의 문법을 되짚는다 (영감 +1)", inkDelta: 1, hpDelta: 0, line: "기괴한 라틴어 문장의 어순을 속으로 되뇌던 {hero}은(는) 이 저택의 모든 비극이 누군가의 의도된 각본임을 직감했다." },
      { id: "g_f7", label: "차가운 대리석 기둥에 기대어 시야를 확보한다 (체력 +1)", inkDelta: 0, hpDelta: 1, line: "안개가 잠시 걷히는 틈을 타 기둥 뒤에 몸을 숨긴 {hero}은(는) 삐걱거리던 관절과 지친 발걸음을 추슬렀다." },
      { id: "g_f8", label: "회중시계 소리가 끊긴 적막의 무게를 곱씹는다 (체력 +1)", inkDelta: 0, hpDelta: 1, line: "시간마저 얼어붙은 듯한 대저택의 정적 속에서 {hero}은(는) 흔들리던 마음을 단단히 다잡고 다음 문턱을 바라보았다." },
    ],
    cyberpunk: [
      { id: "c_f1", label: "안구 HUD에 방금 확보한 암호 로그를 백업한다 (영감 +1)", inkDelta: 1, hpDelta: 0, line: "{hero}는 시야 우측의 암호화 파티션에 방금 탈취한 패킷과 용의자의 생체 신호를 압축 저장했다." },
      { id: "c_f2", label: "구형 티타늄 의체의 과열된 서보를 식힌다 (체력 +1)", inkDelta: 0, hpDelta: 1, line: "산성비에 김이 피어오르는 의체 관절을 꺾어 정렬한 {hero}는 임시 안정제를 들이켜며 통증을 가라앉혔다." },
      { id: "c_f3", label: "네온 간판의 주파수 노이즈에서 드론 경로를 역산한다 (영감 +1)", inkDelta: 1, hpDelta: 0, line: "지직거리는 홀로그램 광고판의 전파 간섭을 훑어보던 {hero}는 기업 감시망의 사각지대가 어디인지 단번에 파악했다." },
      { id: "c_f4", label: "뒷골목 빗물 웅덩이에 비친 추적자의 그림자를 살핀다 (체력 +1)", inkDelta: 0, hpDelta: 1, line: "기름띠가 뜬 빗물 웅덩이 너머를 주시하며 잠시 숨을 죽인 {hero}는 찢어진 방수 코트의 지퍼를 끝까지 끌어올렸다." },
      { id: "c_f5", label: "기억 칩의 파손된 섹터를 수동으로 복구한다 (영감 +1)", inkDelta: 1, hpDelta: 0, line: "낡은 디코더 케이블을 손목 단자에 꽂은 {hero}는 끊겨 있던 기억의 타임라인을 하나씩 이어 맞추며 냉소를 지었다." },
      { id: "c_f6", label: "비상용 나노 패치로 스친 상처를 지혈한다 (체력 +1)", inkDelta: 0, hpDelta: 1, line: "목덜미를 타고 흐르던 피를 나노 지혈 패치로 눌러 막은 {hero}는 무너진 호흡을 전술 리듬으로 되돌렸다." },
      { id: "c_f7", label: "기업 타워의 전력 배분도를 머릿속에 재구성한다 (영감 +1)", inkDelta: 1, hpDelta: 0, line: "고압 송전선이 뻗어 나간 방향을 올려다본 {hero}는 상층부 보안 코어가 얼마나 많은 전력을 삼키고 있는지 계산해 냈다." },
      { id: "c_f8", label: "인공 심박수를 안정 모드로 전환하고 전방을 주시한다 (체력 +1)", inkDelta: 0, hpDelta: 1, line: "과부하 경고가 깜빡이던 심박 모니터를 수동으로 낮춘 {hero}는 빗속 너머 다음 구역의 그림자를 응시했다." },
    ],
    murim: [
      { id: "m_f1", label: "단전의 진기를 한 바퀴 돌려 내력을 정돈한다 (체력 +1)", inkDelta: 0, hpDelta: 1, line: "{hero}은(는) 발걸음을 늦추지 않은 채 천천히 호홉을 내리눌러 흩어졌던 단전의 진기를 고요히 수습했다." },
      { id: "m_f2", label: "적의 초식과 음모의 맥락을 마음속에 새긴다 (영감 +1)", inkDelta: 1, hpDelta: 0, line: "방금 마주친 무공의 결을 손끝으로 허공에 짚어 본 {hero}은(는) 배후 세력의 진정한 목적을 한 꺼풀 더 꿰뚫어 보았다." },
      { id: "m_f3", label: "부러진 검자루의 묵직한 감촉을 다시 쥐어 본다 (영감 +1)", inkDelta: 1, hpDelta: 0, line: "차갑게 식어 있던 칼자루를 고쳐 잡은 {hero}의 뇌리에 선대 사부님이 남기신 검결 한 구절이 섬광처럼 떠올랐다." },
      { id: "m_f4", label: "금창약을 꺼내 스친 상처를 단단히 동여맨다 (체력 +1)", inkDelta: 0, hpDelta: 1, line: "품속 작은 옥병에서 금창약을 덜어 상처에 바른 {hero}은(는) 찢어진 소매를 찢어 지혈하며 날카로운 시선을 거두지 않았다." },
      { id: "m_f5", label: "바람에 실려 오는 피비린내와 독향을 분별한다 (영감 +1)", inkDelta: 1, hpDelta: 0, line: "짙은 밤안개 사이로 희미하게 섞인 매화 독향의 출처를 짚어 낸 {hero}은(는) 다가올 매복의 방향을 미리 간파했다." },
      { id: "m_f6", label: "문파의 청명 심법으로 흐트러진 심마를 잠재운다 (체력 +1)", inkDelta: 0, hpDelta: 1, line: "눈을 감고 청명 심법의 구결을 세 번 읊조리자, 핏빛 분노로 흔들리던 마음의 수면이 유리처럼 고요해졌다." },
      { id: "m_f7", label: "강호 밀서의 행간에 숨겨진 암호를 되짚는다 (영감 +1)", inkDelta: 1, hpDelta: 0, line: "글자 사이사이에 찍힌 미세한 먹물 자국을 떠올린 {hero}은(는) 이 거대한 피바람의 진원지가 어디인지 확신했다." },
      { id: "m_f8", label: "어깨의 긴장을 풀고 무영 보법의 태세를 갖춘다 (체력 +1)", inkDelta: 0, hpDelta: 1, line: "어깨에 들어갔던 힘을 빼고 발끝에 가벼운 신법을 실은 {hero}은(는) 다음 관문을 향해 구름처럼 발을 떼었다." },
    ],
  };

  function pickFollowups(state) {
    const gid = state.genreId || "gothic";
    const pool = FOLLOWUP_POOLS[gid] || FOLLOWUP_POOLS.gothic;
    const mem = state.storyMemory || (state.storyMemory = { usedFollowups: [], usedBattleLines: [] });
    const used = mem.usedFollowups || [];

    let unused = pool.filter((item) => !used.includes(item.id));
    if (unused.length < 2) {
      mem.usedFollowups = [];
      unused = pool.slice();
    }

    const inkChoice = unused.find((x) => x.inkDelta > 0) || unused[0];
    const hpChoice = unused.find((x) => x.id !== inkChoice.id && x.hpDelta > 0) || unused.find((x) => x.id !== inkChoice.id) || unused[1];
    return [inkChoice, hpChoice].filter(Boolean);
  }

  function render(container, state, card, onComplete) {
    const cfg = card.narrativeConfig || { prompt: "", choices: [] };
    const chNo = state.currentChapterNo || state.chapterIndex + 1;
    const activeTwist = state.storyMemory && state.storyMemory.activeTwist;

    let stageStep = 1;
    let pendingResult = null;

    function drawStep1() {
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
          const effHp = activeTwist && activeTwist.id === "mist_veil" && choice.hpDelta < 0 ? 0 : choice.hpDelta;
          metaParts.push(`체력 ${effHp > 0 ? "+" + effHp : effHp}${effHp !== choice.hpDelta ? " (은신 방어!)" : ""}`);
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
          let twistNote = "";

          if (activeTwist && activeTwist.id === "mist_veil" && hpDelta < 0) {
            hpDelta = 0;
            twistNote += " 은신 장막에 몸을 숨긴 덕분에 위험한 반격을 고스란히 흘려보냈다.";
          }
          if (activeTwist && activeTwist.id === "trap_blast" && choice.statCheck === "prowess") {
            inkDelta += 1;
            twistNote += " 미리 심어 둔 기폭 장치가 절묘하게 터지며 완벽한 우위를 점했다.";
          }
          if (activeTwist && activeTwist.id === "calm_breath" && choice.statCheck === "wit") {
            inkDelta += 1;
            twistNote += " 차분한 호흡으로 가다듬은 통찰이 단서의 핵심을 정확히 짚어 냈다.";
          }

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
            prose: (choice.outcomeProse || "") + twistNote + extraNote,
            badge,
            isPayoff,
            tone: isPayoff ? "payoff" : (hpDelta < 0 ? "wound" : "triumph"),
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
      heading.textContent = `장면 갈무리 · ${card.title}`;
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
      sub.textContent = "다음 장소로 이동하기 전, 장면의 끝을 어떻게 갈무리할지 고르세요.";
      container.appendChild(sub);

      const followups = pickFollowups(state);
      const list = document.createElement("div");
      list.className = "choice-list";

      followups.forEach((ref) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "choice-btn";
        btn.innerHTML = `<strong>${ref.label}</strong><span class="choice-meta">${ns.ProseStitcher.applyTokens(ref.line, state.heroName)}</span>`;
        btn.addEventListener("click", () => {
          const mem = state.storyMemory || (state.storyMemory = { usedFollowups: [], usedBattleLines: [] });
          mem.usedFollowups = mem.usedFollowups || [];
          mem.usedFollowups.push(ref.id);

          ns.State.applyStatDelta(state, ref.hpDelta, ref.inkDelta);
          onComplete({
            prose: pendingResult.prose + " " + ref.line,
            badge: pendingResult.badge,
            isPayoff: pendingResult.isPayoff,
            tone: pendingResult.tone,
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
