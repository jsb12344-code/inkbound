// 선택지/사건 문장 내용에 따라 8종 실전 미니게임 중 1종을 랜덤 추첨 및 실행하는 라우터
window.Inkbound = window.Inkbound || {};

(function (ns) {
  const GAME_META = {
    maze_escape: { id: "maze_escape", name: "암영 잠입 · 보물 탈취", icon: "🌀" },
    pipe_puzzle: { id: "pipe_puzzle", name: "과부하 회로 해킹", icon: "🧩" },
    memory_match: { id: "memory_match", name: "단서 추리 수색판", icon: "🃏" },
    fate_draw: { id: "fate_draw", name: "심연의 21 · 타로 대결", icon: "🎰" },
    clash_timing: { id: "clash_timing", name: "일섬 공방 결투", icon: "⚔️" },
    bullet_dodge: { id: "bullet_dodge", name: "탄막 반격 · 코어 격파", icon: "🔥" },
    lockpick_dial: { id: "lockpick_dial", name: "공명 금고 해정", icon: "🔐" },
    ward_shatter: { id: "ward_shatter", name: "결계 급소 연쇄 격파", icon: "💥" },
    lane_defense: { id: "lane_defense", name: "삼연 결계 요격전", icon: "⚡" },
    arena2d: { id: "arena2d", name: "2D 현실 강림 돌파", icon: "🏃" },
  };

  function getCandidateGames(text, cardMode, preferredGames) {
    if (Array.isArray(preferredGames) && preferredGames.length > 0) {
      return preferredGames.filter((id) => GAME_META[id]);
    }
    const t = String(text || "");

    if (cardMode === "arena2d" || /붕괴|질주|현수교|부교|고가도로|탈출|혈탑|첨탑|추격/.test(t)) {
      return ["arena2d", "lane_defense", "maze_escape", "bullet_dodge"];
    }
    if (/사냥개|백작|수호자|파수꾼|집행관|발렌타인|거신|군주|드론|카일|아폴론|세라핌|노아|레오나르드|아르카디아|척후|강귀|사수|진무|마장|호법|신장|흑살마군|무영천존|격돌|결전|습격|단검|노궁|검법|부수/.test(t)) {
      return ["clash_timing", "ward_shatter", "lane_defense", "bullet_dodge"];
    }
    if (/암호|해독|금서|장부|문양|비석|기억|서버|방화벽|동기화|진법|계약|거울|출납부|밀서|단말기|대조/.test(t)) {
      return ["pipe_puzzle", "memory_match", "ward_shatter", "lockpick_dial"];
    }
    if (/자물쇠|금고|문턱|석문|게이트|보석함|거래|암시장|유품|석관|회중시계|백옥|앰플|밀랍/.test(t)) {
      return ["lockpick_dial", "fate_draw", "ward_shatter", "pipe_puzzle"];
    }
    if (/안개|회랑|수로|죽림|뒷골목|환기구|계단|사당|객잔|은신|수색|정찰|나루터|복도/.test(t)) {
      return ["maze_escape", "lane_defense", "memory_match", "fate_draw"];
    }

    return ["clash_timing", "ward_shatter", "lane_defense", "pipe_puzzle", "memory_match", "fate_draw", "lockpick_dial", "maze_escape"];
  }

  function formatCandidateHint(text, cardMode, preferredGames) {
    const cands = getCandidateGames(text, cardMode, preferredGames).slice(0, 3);
    return cands.map((id) => `${GAME_META[id].icon} ${GAME_META[id].name.split(" ")[0]}`).join(" / ");
  }

  function rollGameForChoice(state, text, cardMode, preferredGames) {
    const cands = getCandidateGames(text, cardMode, preferredGames);
    const mem = state.storyMemory || (state.storyMemory = { recentGames: [] });
    const recent = mem.recentGames || [];

    let pool = cands.filter((id) => !recent.slice(-3).includes(id));
    if (pool.length === 0) pool = cands.filter((id) => !recent.slice(-1).includes(id));
    if (pool.length === 0) pool = cands;

    const chosen = pool[Math.floor(Math.random() * pool.length)];
    mem.recentGames = recent.concat([chosen]).slice(-6);
    return chosen;
  }

  function launchGameById(gameId, container, state, card, onFinish) {
    if (gameId === "arena2d") {
      return ns.Arena2dMode.render(container, state, card, (arenaRes) => {
        const tier = arenaRes.tone === "wound" ? "fail" : (arenaRes.badge && arenaRes.badge.includes("무피격") ? "great" : "clear");
        onFinish({
          gameId: "arena2d",
          gameName: "2D 현실 강림 돌파",
          tier,
          arenaResult: arenaRes,
        });
      });
    }
    const suite = ns.MinigameSuite;
    if (gameId === "maze_escape") return suite.runMazeEscape(container, state, card, onFinish);
    if (gameId === "pipe_puzzle") return suite.runPipePuzzle(container, state, card, onFinish);
    if (gameId === "memory_match") return suite.runMemoryMatch(container, state, card, onFinish);
    if (gameId === "fate_draw") return suite.runFateDraw(container, state, card, onFinish);
    if (gameId === "clash_timing") return suite.runClashTiming(container, state, card, onFinish);
    if (gameId === "bullet_dodge") return suite.runBulletDodge(container, state, card, onFinish);
    if (gameId === "ward_shatter") return suite.runWardShatter(container, state, card, onFinish);
    if (gameId === "lane_defense") return suite.runLaneDefense(container, state, card, onFinish);
    return suite.runLockpickDial(container, state, card, onFinish);
  }

  // 룰렛 추첨 연출 후 미니게임 실행
  function launchWithRoulette(container, state, text, card, onComplete, preferredGames) {
    const cands = getCandidateGames(text, card.mode, preferredGames);
    const chosenId = rollGameForChoice(state, text, card.mode, preferredGames);
    const chosenMeta = GAME_META[chosenId];

    let cancelled = false;
    let activeCleanup = null;

    container.innerHTML = `
      <div class="tactical-box" style="text-align:center;padding:28px 18px;">
        <div style="font-size:0.86rem;color:var(--gold-nib);margin-bottom:8px;">선택지 문장을 현실 게임으로 변환 중...</div>
        <div id="roulette-slot" style="font-family:var(--font-serif);font-size:1.55rem;color:var(--paper-sheet);margin:10px 0;">🎲 추첨 중</div>
        <div style="font-size:0.82rem;color:#9FB0C4;">후보: ${cands.map((id) => GAME_META[id].icon + " " + GAME_META[id].name).join(" · ")}</div>
      </div>
    `;

    const slotEl = container.querySelector("#roulette-slot");
    let step = 0;
    const spinTimer = setInterval(() => {
      if (cancelled) return;
      const g = GAME_META[cands[step % cands.length]];
      slotEl.textContent = `${g.icon} ${g.name}`;
      if (ns.Juice) ns.Juice.sfx("click");
      step += 1;
    }, 95);

    const launchTimer = setTimeout(() => {
      if (cancelled) return;
      clearInterval(spinTimer);
      if (ns.Juice) ns.Juice.sfx("lock");
      slotEl.innerHTML = `<span style="color:var(--gold-nib);">${chosenMeta.icon} ${chosenMeta.name} 발동!</span>`;
      setTimeout(() => {
        if (cancelled) return;
        activeCleanup = launchGameById(chosenId, container, state, card, (res) => {
          // 명성 적립 (경제 리밸런싱: 실패 0 / 역전 +1 / 클리어 +2 / 대성공 +4)
          if (ns.Meta) {
            const xpGain = res.tier === "great" ? 4 : res.tier === "clear" ? 2 : res.tier === "rewrite" ? 1 : 0;
            if (xpGain > 0) ns.Meta.addXp(xpGain);
          }
          onComplete(res);
        });
      }, 240);
    }, 580);

    return function cleanupRoulette() {
      cancelled = true;
      clearInterval(spinTimer);
      clearTimeout(launchTimer);
      if (typeof activeCleanup === "function") {
        try { activeCleanup(); } catch (_) {}
      }
    };
  }

  ns.MinigameRouter = {
    GAME_META,
    getCandidateGames,
    formatCandidateHint,
    rollGameForChoice,
    launchWithRoulette,
  };
})(window.Inkbound);
