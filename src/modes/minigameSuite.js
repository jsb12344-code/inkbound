// 7종 실전 미니게임 스위트 (미로찾기, 선로퍼즐, 기억짝맞추기, 운명뽑기, 일섬타이밍, 탄막회피, 삼중자물쇠)
window.Inkbound = window.Inkbound || {};

(function (ns) {
  function hasPerk(id) {
    return Boolean(ns.Meta && ns.Meta.hasPerk(id));
  }

  // 실패 시 '잉크로 문장 고쳐쓰기' / '동료 원호' 공통 처리
  function presentOutcome(container, state, result, onDone) {
    // 1) 동행 페르소나 원호 (장당 1회 실패 방어)
    if (result.tier === "fail" && state.companionName && !state._companionRescuedThisChapter) {
      state._companionRescuedThisChapter = true;
      const comp = ns.Meta ? ns.Meta.getCompanion(state.genreId) : { name: state.companionName, rescueNote: "동료가 위기를 막아냈다." };
      result.tier = "clear";
      result.rescuedByCompanion = true;
      result.note = (result.note ? result.note + " " : "") + comp.rescueNote;
    }

    const freeRewrite = Boolean(state._freeRewriteThisChapter);
    if (result.tier !== "fail" || (!freeRewrite && state.stats.ink <= 0)) {
      onDone(result);
      return;
    }

    const failDmgLabel = state._halfDamageThisChapter ? 1 : 2;
    const rewriteCostText = freeRewrite ? "영감 소모 0 · 인장의 보험!" : "영감 -1 · 성공으로 역전!";

    // 실패했지만 잉크(영감)가 남아 있거나 무료 고쳐쓰기 수식어가 있을 때 제안
    container.innerHTML = `
      <div class="tactical-box" style="text-align:center;padding:24px;">
        <div style="font-size:1.15rem;font-weight:700;color:#F28B82;margin-bottom:8px;">위기! 도전에 실패했습니다</div>
        <p class="stage-sub" style="margin-bottom:16px;">${result.summary || "적의 함정과 압박에 밀려 상처를 입을 위기입니다."}</p>
        <div style="display:flex;flex-wrap:wrap;gap:10px;justify-content:center;">
          <button type="button" class="btn btn-primary" id="mg-rewrite-btn">✒ 잉크로 문장 고쳐쓰기 (${rewriteCostText})</button>
          <button type="button" class="btn btn-danger" id="mg-accept-fail-btn">상처를 감수하고 계속 진행 (체력 -${failDmgLabel})</button>
        </div>
      </div>
    `;
    document.getElementById("mg-rewrite-btn").addEventListener("click", () => {
      if (freeRewrite) {
        state._freeRewriteThisChapter = false;
      } else {
        state.rewritesUsed = (state.rewritesUsed || 0) + 1;
        ns.State.applyStatDelta(state, 0, -1);
      }
      result.tier = "rewrite";
      onDone(result);
    });
    document.getElementById("mg-accept-fail-btn").addEventListener("click", () => {
      onDone(result);
    });
  }

  // 1. 미로찾기 (maze_escape) — 11x9 DFS 랜덤 미로 + 안개 시야 + 열쇠 + 순찰 파수꾼
  function generateDfsMaze(cols, rows) {
    const grid = Array.from({ length: rows }, () => Array(cols).fill(1));
    function carve(r, c) {
      grid[r][c] = 0;
      const dirs = [[0, 2], [0, -2], [2, 0], [-2, 0]];
      for (let i = dirs.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        const t = dirs[i]; dirs[i] = dirs[j]; dirs[j] = t;
      }
      for (let i = 0; i < dirs.length; i++) {
        const nr = r + dirs[i][0];
        const nc = c + dirs[i][1];
        if (nr > 0 && nr < rows - 1 && nc > 0 && nc < cols - 1 && grid[nr][nc] === 1) {
          grid[r + dirs[i][0] / 2][c + dirs[i][1] / 2] = 0;
          carve(nr, nc);
        }
      }
    }
    carve(1, 1);
    // 약간의 우회 통로 2곳 열어 답답함 완화
    for (let k = 0; k < 2; k++) {
      const rr = 2 + Math.floor(Math.random() * (rows - 4));
      const cc = 2 + Math.floor(Math.random() * (cols - 4));
      if ((rr + cc) % 2 === 1) grid[rr][cc] = 0;
    }
    grid[rows - 2][cols - 2] = 0;
    return grid;
  }

  function runMazeEscape(container, state, ctx, onDone) {
    const COLS = 11, ROWS = 9, TILE = 38;
    const grid = generateDfsMaze(COLS, ROWS);
    const openCells = [];
    for (let r = 1; r < ROWS - 1; r++) {
      for (let c = 1; c < COLS - 1; c++) {
        if (grid[r][c] === 0 && !(r === 1 && c === 1) && !(r === ROWS - 2 && c === COLS - 2)) {
          openCells.push([r, c]);
        }
      }
    }
    openCells.sort((a, b) => (b[0] + b[1]) - (a[0] + a[1]));
    const keyCell = openCells[Math.floor(openCells.length * 0.45)] || [3, 5];
    const guardCell = openCells[Math.floor(openCells.length * 0.25)] || [5, 7];

    const hasCompass = hasPerk("perk_compass");
    const isCorrupt = Boolean(state.corruptionActiveThisChapter);
    const twistId = state.storyMemory && state.storyMemory.activeTwist ? state.storyMemory.activeTwist.id : "";
    const visionRadius = 2.7 + (hasCompass ? 1.5 : 0) + (isCorrupt ? 1.2 : 0) + (twistId === "mist_veil" ? 1.0 : 0);

    let timeLeft = 32 + (isCorrupt ? 6 : 0) + Number(state._chapterTimeBonusSec || 0);
    let player = { r: 1, c: 1 };
    let hasKey = false;
    let guard = { r: guardCell[0], c: guardCell[1] };
    let visited = new Set(["1,1"]);
    let hits = 0;
    let ended = false;

    container.innerHTML = `
      <h3 class="stage-heading">🌀 어둠의 미로 탈출</h3>
      <p class="stage-sub">열쇠(🗝️)를 먼저 찾은 뒤 우측 하단 출구로 탈출하세요! ${hasCompass ? "[나침반 특전: 시야 확장 & 방향 힌트]" : ""}</p>
      <div class="arena-wrap">
        <div class="arena-hud" id="maze-hud"></div>
        <canvas id="maze-canvas" width="${COLS * TILE}" height="${ROWS * TILE}" style="display:block;width:100%;max-width:440px;height:auto;margin:0 auto;border:1px solid #2F4057;border-radius:6px;touch-action:none;"></canvas>
        <div class="touch-controls" style="justify-content:center;margin-top:10px;">
          <div class="dpad">
            <button type="button" class="btn btn-sm up" data-m="up">▲</button>
            <button type="button" class="btn btn-sm left" data-m="left">◀</button>
            <button type="button" class="btn btn-sm down" data-m="down">▼</button>
            <button type="button" class="btn btn-sm right" data-m="right">▶</button>
          </div>
        </div>
      </div>
    `;

    const canvas = container.querySelector("#maze-canvas");
    const ctx2 = canvas.getContext("2d");
    const hud = container.querySelector("#maze-hud");
    const palette = state.themePalette || { bg: "#151924", wall: "#313A4F", accent: "#C69C47", enemy: "#A63A3A" };

    function movePlayer(dr, dc) {
      if (ended) return;
      const nr = player.r + dr;
      const nc = player.c + dc;
      if (nr >= 0 && nr < ROWS && nc >= 0 && nc < COLS && grid[nr][nc] === 0) {
        player.r = nr;
        player.c = nc;
        visited.add(`${nr},${nc}`);
        if (!hasKey && nr === keyCell[0] && nc === keyCell[1]) {
          hasKey = true;
        }
        if (hasKey && nr === ROWS - 2 && nc === COLS - 2) {
          finishMaze(true);
        }
        drawMaze();
      }
    }

    function stepGuard() {
      if (ended) return;
      const dirs = [[0, 1], [0, -1], [1, 0], [-1, 0]].filter(([dr, dc]) => {
        const nr = guard.r + dr, nc = guard.c + dc;
        return nr > 0 && nr < ROWS - 1 && nc > 0 && nc < COLS - 1 && grid[nr][nc] === 0;
      });
      if (dirs.length > 0) {
        const pick = dirs[Math.floor(Math.random() * dirs.length)];
        guard.r += pick[0];
        guard.c += pick[1];
      }
      if (guard.r === player.r && guard.c === player.c) {
        hits += 1;
        player = { r: 1, c: 1 };
      }
    }

    function drawMaze() {
      ctx2.fillStyle = "#0B1018";
      ctx2.fillRect(0, 0, canvas.width, canvas.height);

      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          const dist = Math.hypot(r - player.r, c - player.c);
          const inSight = dist <= visionRadius;
          const seen = visited.has(`${r},${c}`);
          if (!inSight && !seen) continue;
          ctx2.globalAlpha = inSight ? 1 : 0.35;
          ctx2.fillStyle = grid[r][c] === 1 ? palette.wall : "#1D2838";
          ctx2.fillRect(c * TILE, r * TILE, TILE - 1, TILE - 1);
          ctx2.globalAlpha = 1;
        }
      }

      // 열쇠
      if (!hasKey && (Math.hypot(keyCell[0] - player.r, keyCell[1] - player.c) <= visionRadius || hasCompass)) {
        ctx2.font = "20px sans-serif";
        ctx2.textAlign = "center";
        ctx2.fillText("🗝️", keyCell[1] * TILE + TILE / 2, keyCell[0] * TILE + TILE / 2 + 7);
      }

      // 출구
      const exR = ROWS - 2, exC = COLS - 2;
      ctx2.fillStyle = hasKey ? "rgba(198,156,71,0.55)" : "rgba(100,116,139,0.35)";
      ctx2.fillRect(exC * TILE + 2, exR * TILE + 2, TILE - 5, TILE - 5);
      ctx2.fillStyle = "#FBF9F3";
      ctx2.font = "bold 11px sans-serif";
      ctx2.textAlign = "center";
      ctx2.fillText(hasKey ? "탈출" : "잠김", exC * TILE + TILE / 2, exR * TILE + TILE / 2 + 4);

      // 파수꾼
      if (Math.hypot(guard.r - player.r, guard.c - player.c) <= visionRadius) {
        ctx2.beginPath();
        ctx2.arc(guard.c * TILE + TILE / 2, guard.r * TILE + TILE / 2, 11, 0, Math.PI * 2);
        ctx2.fillStyle = palette.enemy;
        ctx2.fill();
      }

      // 주인공
      ctx2.beginPath();
      ctx2.arc(player.c * TILE + TILE / 2, player.r * TILE + TILE / 2, 11, 0, Math.PI * 2);
      ctx2.fillStyle = "#FBF9F3";
      ctx2.fill();
      ctx2.strokeStyle = palette.accent;
      ctx2.lineWidth = 3;
      ctx2.stroke();

      // 나침반 특전 힌트 화살표
      if (hasCompass) {
        const target = hasKey ? [exR, exC] : keyCell;
        const ang = Math.atan2(target[0] - player.r, target[1] - player.c);
        const px = player.c * TILE + TILE / 2 + Math.cos(ang) * 19;
        const py = player.r * TILE + TILE / 2 + Math.sin(ang) * 19;
        ctx2.beginPath();
        ctx2.arc(px, py, 4, 0, Math.PI * 2);
        ctx2.fillStyle = "#FACC15";
        ctx2.fill();
      }

      hud.innerHTML = `<span>열쇠: <strong>${hasKey ? "획득!" : "미획득"}</strong></span><span>피격: <strong>${hits}회</strong></span><span>남은 시간: <strong>${Math.ceil(timeLeft)}초</strong></span>`;
    }

    function onKey(e) {
      if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.code)) e.preventDefault();
      if (e.code === "ArrowUp" || e.code === "KeyW") movePlayer(-1, 0);
      if (e.code === "ArrowDown" || e.code === "KeyS") movePlayer(1, 0);
      if (e.code === "ArrowLeft" || e.code === "KeyA") movePlayer(0, -1);
      if (e.code === "ArrowRight" || e.code === "KeyD") movePlayer(0, 1);
    }
    window.addEventListener("keydown", onKey);

    canvas.addEventListener("pointerdown", (e) => {
      const rect = canvas.getBoundingClientRect();
      const tx = ((e.clientX - rect.left) / rect.width) * COLS;
      const ty = ((e.clientY - rect.top) / rect.height) * ROWS;
      const dx = tx - (player.c + 0.5);
      const dy = ty - (player.r + 0.5);
      if (Math.abs(dx) > Math.abs(dy)) movePlayer(0, dx > 0 ? 1 : -1);
      else movePlayer(dy > 0 ? 1 : -1, 0);
    });

    container.querySelectorAll("[data-m]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const d = btn.getAttribute("data-m");
        if (d === "up") movePlayer(-1, 0);
        if (d === "down") movePlayer(1, 0);
        if (d === "left") movePlayer(0, -1);
        if (d === "right") movePlayer(0, 1);
      });
    });

    let tickCount = 0;
    const timer = setInterval(() => {
      if (ended) return;
      timeLeft -= 0.5;
      tickCount += 1;
      if (tickCount % 2 === 0) stepGuard();
      if (timeLeft <= 0) {
        finishMaze(false);
        return;
      }
      drawMaze();
    }, 500);

    function cleanup() {
      clearInterval(timer);
      window.removeEventListener("keydown", onKey);
    }

    function finishMaze(cleared) {
      if (ended) return;
      ended = true;
      cleanup();
      const tier = !cleared ? "fail" : (hits === 0 && timeLeft >= 10 ? "great" : "clear");
      presentOutcome(container, state, {
        gameId: "maze_escape",
        gameName: "어둠의 미로 탈출",
        tier,
        summary: cleared ? "복잡한 어둠의 미로에서 열쇠를 찾아 무사히 빠져나왔습니다." : "어둠의 미로에 갇혀 출구를 찾지 못했습니다.",
      }, onDone);
    }

    drawMaze();
    return cleanup;
  }

  // 2. 봉인 선로 회전 퍼즐 (pipe_puzzle) — 4x4 보장된 해답 경로
  // N=1, E=2, S=4, W=8
  function rotateMask(m) {
    return ((m & 1) << 1) | ((m & 2) << 1) | ((m & 4) << 1) | ((m & 8) >> 3);
  }

  function buildSolvablePipes() {
    const N = 4;
    const path = [[0, 0]];
    const visited = new Set(["0,0"]);
    function dfs(r, c) {
      if (r === N - 1 && c === N - 1) return true;
      const dirs = [[0, 1], [1, 0], [-1, 0], [0, -1]];
      for (let i = dirs.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        const t = dirs[i]; dirs[i] = dirs[j]; dirs[j] = t;
      }
      for (const [dr, dc] of dirs) {
        const nr = r + dr, nc = c + dc;
        if (nr >= 0 && nr < N && nc >= 0 && nc < N && !visited.has(`${nr},${nc}`)) {
          visited.add(`${nr},${nc}`);
          path.push([nr, nc]);
          if (dfs(nr, nc)) return true;
          path.pop();
        }
      }
      return false;
    }
    dfs(0, 0);

    const grid = Array.from({ length: N }, () => Array(N).fill(0));
    function dirBit(r1, c1, r2, c2) {
      if (r2 === r1 - 1) return 1;
      if (c2 === c1 + 1) return 2;
      if (r2 === r1 + 1) return 4;
      return 8;
    }
    grid[0][0] |= 8; // 좌측 입력 포트
    grid[N - 1][N - 1] |= 2; // 우측 출력 포트
    for (let i = 0; i < path.length - 1; i++) {
      const [r1, c1] = path[i];
      const [r2, c2] = path[i + 1];
      grid[r1][c1] |= dirBit(r1, c1, r2, c2);
      grid[r2][c2] |= dirBit(r2, c2, r1, c1);
    }
    const fillers = [5, 10, 3, 6, 12, 9];
    for (let r = 0; r < N; r++) {
      for (let c = 0; c < N; c++) {
        if (grid[r][c] === 0) {
          grid[r][c] = fillers[Math.floor(Math.random() * fillers.length)];
        } else {
          // 최소 1~3회 회전시켜 섞기
          const rot = 1 + Math.floor(Math.random() * 3);
          for (let k = 0; k < rot; k++) grid[r][c] = rotateMask(grid[r][c]);
        }
      }
    }
    return grid;
  }

  function runPipePuzzle(container, state, ctx, onDone) {
    const N = 4;
    const grid = buildSolvablePipes();
    const isCorrupt = Boolean(state.corruptionActiveThisChapter);
    let timeLeft = 28 + (hasPerk("perk_chronos") ? 8 : 0) + (isCorrupt ? 6 : 0) + Number(state._chapterTimeBonusSec || 0);
    let moves = 0;
    let ended = false;

    container.innerHTML = `
      <h3 class="stage-heading">🧩 봉인 선로 연결 퍼즐</h3>
      <p class="stage-sub">타일을 터치해 90°씩 돌려 좌상단(▶)에서 우하단(◈)까지 금빛 선로를 연결하세요!</p>
      <div class="arena-wrap">
        <div class="arena-hud" id="pipe-hud"></div>
        <div id="pipe-grid" style="display:grid;grid-template-columns:repeat(4,68px);gap:6px;justify-content:center;margin:10px auto;"></div>
      </div>
    `;

    const gridEl = container.querySelector("#pipe-grid");
    const hud = container.querySelector("#pipe-hud");

    function computePowered() {
      const powered = new Set();
      if ((grid[0][0] & 8) === 0) return powered;
      const q = [[0, 0]];
      powered.add("0,0");
      while (q.length > 0) {
        const [r, c] = q.shift();
        const m = grid[r][c];
        const checks = [
          [1, -1, 0, 4],
          [2, 0, 1, 8],
          [4, 1, 0, 1],
          [8, 0, -1, 2],
        ];
        for (const [bit, dr, dc, opp] of checks) {
          const nr = r + dr, nc = c + dc;
          if ((m & bit) && nr >= 0 && nr < N && nc >= 0 && nc < N && (grid[nr][nc] & opp) && !powered.has(`${nr},${nc}`)) {
            powered.add(`${nr},${nc}`);
            q.push([nr, nc]);
          }
        }
      }
      return powered;
    }

    function renderPipeSvg(mask, isLit, isStart, isEnd) {
      const color = isLit ? "#F5D076" : "#64748B";
      const lines = [];
      if (mask & 1) lines.push(`<line x1="34" y1="34" x2="34" y2="0" stroke="${color}" stroke-width="10" stroke-linecap="round"/>`);
      if (mask & 2) lines.push(`<line x1="34" y1="34" x2="68" y2="34" stroke="${color}" stroke-width="10" stroke-linecap="round"/>`);
      if (mask & 4) lines.push(`<line x1="34" y1="34" x2="34" y2="68" stroke="${color}" stroke-width="10" stroke-linecap="round"/>`);
      if (mask & 8) lines.push(`<line x1="34" y1="34" x2="0" y2="34" stroke="${color}" stroke-width="10" stroke-linecap="round"/>`);
      return `<svg width="68" height="68" viewBox="0 0 68 68">${lines.join("")}<circle cx="34" cy="34" r="6" fill="${color}"/>${isStart ? '<text x="6" y="16" fill="#5EEAD4" font-size="11" font-weight="bold">▶</text>' : ""}${isEnd ? '<text x="50" y="60" fill="#FDE047" font-size="12" font-weight="bold">◈</text>' : ""}</svg>`;
    }

    function draw() {
      const powered = computePowered();
      const solved = powered.has(`${N - 1},${N - 1}`) && (grid[N - 1][N - 1] & 2);
      hud.innerHTML = `<span>회전 횟수: <strong>${moves}회</strong></span><span>남은 시간: <strong>${Math.ceil(timeLeft)}초</strong></span>`;

      gridEl.innerHTML = "";
      for (let r = 0; r < N; r++) {
        for (let c = 0; c < N; c++) {
          const btn = document.createElement("button");
          btn.type = "button";
          btn.style.cssText = "width:68px;height:68px;padding:0;border-radius:8px;border:1px solid #334155;background:#162030;cursor:pointer;touch-action:manipulation;";
          if (powered.has(`${r},${c}`)) btn.style.borderColor = "#C69C47";
          btn.innerHTML = renderPipeSvg(grid[r][c], powered.has(`${r},${c}`), r === 0 && c === 0, r === N - 1 && c === N - 1);
          btn.addEventListener("click", () => {
            if (ended) return;
            grid[r][c] = rotateMask(grid[r][c]);
            moves += 1;
            draw();
          });
          gridEl.appendChild(btn);
        }
      }

      if (solved && !ended) {
        finish(true);
      }
    }

    const timer = setInterval(() => {
      if (ended) return;
      timeLeft -= 0.5;
      if (timeLeft <= 0) {
        finish(false);
        return;
      }
      hud.innerHTML = `<span>회전 횟수: <strong>${moves}회</strong></span><span>남은 시간: <strong>${Math.ceil(timeLeft)}초</strong></span>`;
    }, 500);

    function cleanup() {
      clearInterval(timer);
    }

    function finish(cleared) {
      if (ended) return;
      ended = true;
      cleanup();
      const tier = !cleared ? "fail" : (moves <= 15 ? "great" : "clear");
      presentOutcome(container, state, {
        gameId: "pipe_puzzle",
        gameName: "봉인 선로 연결 퍼즐",
        tier,
        summary: cleared ? `${moves}번의 조작 만에 고대 선로를 완벽하게 이어 봉인을 풀었습니다.` : "제한 시간 안에 봉인 회로를 잇지 못했습니다.",
      }, onDone);
    }

    draw();
    return cleanup;
  }

  // 3. 단서 기억 짝맞추기 (memory_match)
  function runMemoryMatch(container, state, ctx, onDone) {
    const symbols = ["⌚", "📖", "🕯️", "🗝️", "💮", "✒️"];
    const deck = symbols.concat(symbols).map((sym, i) => ({ id: i, sym, matched: false }));
    for (let i = deck.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const t = deck[i]; deck[i] = deck[j]; deck[j] = t;
    }

    const isCorrupt = Boolean(state.corruptionActiveThisChapter);
    const maxMistakes = 5 + (hasPerk("perk_chronos") ? 2 : 0) + (isCorrupt ? 2 : 0);
    let mistakes = 0;
    let previewing = true;
    let openIndices = [];
    let lockInput = false;
    let ended = false;

    // 보유 떡밥 있으면 1쌍 미리 오픈
    if (state.foreshadowsPlanted && state.foreshadowsPlanted.length > 0) {
      const firstSym = symbols[0];
      deck.forEach((c) => { if (c.sym === firstSym) c.matched = true; });
    }

    container.innerHTML = `
      <h3 class="stage-heading">🃏 단서 기억 짝맞추기</h3>
      <p class="stage-sub">잠시 뒤 카드가 뒤집힙니다. 허용 실수(${maxMistakes}회) 안에 모든 짝을 찾으세요!</p>
      <div class="arena-wrap">
        <div class="arena-hud" id="mem-hud"></div>
        <div id="mem-grid" style="display:grid;grid-template-columns:repeat(4,1fr);gap:8px;max-width:340px;margin:10px auto;"></div>
      </div>
    `;

    const gridEl = container.querySelector("#mem-grid");
    const hud = container.querySelector("#mem-hud");

    function draw() {
      const matchedPairs = deck.filter((c) => c.matched).length / 2;
      hud.innerHTML = `<span>짝 완성: <strong>${matchedPairs}/6</strong></span><span>남은 실수 여유: <strong>${Math.max(0, maxMistakes - mistakes)}회</strong></span>`;
      gridEl.innerHTML = "";
      deck.forEach((card, idx) => {
        const revealed = previewing || card.matched || openIndices.includes(idx);
        const btn = document.createElement("button");
        btn.type = "button";
        btn.style.cssText = "height:66px;border-radius:8px;font-size:1.55rem;cursor:pointer;border:1px solid #334155;touch-action:manipulation;";
        btn.style.background = card.matched ? "rgba(43,110,99,0.38)" : (revealed ? "#FBF9F3" : "#1D2838");
        btn.style.color = revealed ? "#182232" : "#C69C47";
        btn.textContent = revealed ? card.sym : "?";
        btn.addEventListener("click", () => {
          if (ended || previewing || lockInput || card.matched || openIndices.includes(idx)) return;
          openIndices.push(idx);
          draw();
          if (openIndices.length === 2) {
            const [i1, i2] = openIndices;
            if (deck[i1].sym === deck[i2].sym) {
              deck[i1].matched = true;
              deck[i2].matched = true;
              openIndices = [];
              draw();
              if (deck.every((c) => c.matched)) finish(true);
            } else {
              lockInput = true;
              mistakes += 1;
              setTimeout(() => {
                if (ended) return;
                openIndices = [];
                lockInput = false;
                if (mistakes > maxMistakes) {
                  finish(false);
                } else {
                  draw();
                }
              }, 550);
            }
          }
        });
        gridEl.appendChild(btn);
      });
    }

    const previewTimer = setTimeout(() => {
      if (ended) return;
      previewing = false;
      draw();
    }, isCorrupt ? 2300 : 1700);

    function cleanup() {
      clearTimeout(previewTimer);
    }

    function finish(cleared) {
      if (ended) return;
      ended = true;
      cleanup();
      const tier = !cleared ? "fail" : (mistakes <= 2 ? "great" : "clear");
      presentOutcome(container, state, {
        gameId: "memory_match",
        gameName: "단서 기억 짝맞추기",
        tier,
        summary: cleared ? "흩어진 기억과 단서들의 짝을 모두 맞추어 진실을 복원했습니다." : "기억의 미궁 속에서 단서가 뒤섞여 혼란에 빠졌습니다.",
      }, onDone);
    }

    draw();
    return cleanup;
  }

  // 4. 운명의 랜덤 뽑기 · 야바위 타로 (fate_draw)
  function runFateDraw(container, state, ctx, onDone) {
    const isCorrupt = Boolean(state.corruptionActiveThisChapter);
    const hasTarot = hasPerk("perk_tarot");
    const twistId = state.storyMemory && state.storyMemory.activeTwist ? state.storyMemory.activeTwist.id : "";
    const trapPurified = isCorrupt || twistId === "clue_echo";

    const cards = [
      { id: "gold", label: "황금 만년필", pts: 4, icon: "✒️", trap: false },
      { id: "key", label: "진실의 열쇠", pts: 3, icon: "🗝️", trap: false },
      { id: "ink", label: "맑은 잉크", pts: 2, icon: "💧", trap: false },
      { id: "lamp", label: "등불", pts: 1, icon: "🕯️", trap: false },
      trapPurified
        ? { id: "purified", label: "정화된 행운", pts: 2, icon: "✨", trap: false }
        : { id: "trap", label: "저주의 함정", pts: -99, icon: "💀", trap: true },
    ];

    let phase = "preview"; // preview | shuffle | pick | decide
    let score = hasTarot ? 1 : 0;
    let pickedIndices = [];
    let ended = false;
    let statusMsg = "패의 위치를 기억하세요! 곧 좌우로 섞입니다.";

    container.innerHTML = `
      <h3 class="stage-heading">🎰 운명의 랜덤 뽑기</h3>
      <p class="stage-sub" id="fate-sub">${statusMsg}</p>
      <div class="arena-wrap">
        <div class="arena-hud" id="fate-hud"></div>
        <div id="fate-row" style="display:grid;grid-template-columns:repeat(5,1fr);gap:8px;margin:14px 0;"></div>
        <div id="fate-actions" style="display:flex;justify-content:center;gap:10px;min-height:38px;"></div>
      </div>
    `;

    const rowEl = container.querySelector("#fate-row");
    const hud = container.querySelector("#fate-hud");
    const subEl = container.querySelector("#fate-sub");
    const actEl = container.querySelector("#fate-actions");

    function draw() {
      subEl.textContent = statusMsg;
      hud.innerHTML = `<span>현재 점수: <strong>${score}점</strong> (2점↑ 성공 · 5점↑ 대성공)</span><span>${hasTarot ? "예언자 타로 (+1점 시작 & 함정 힌트)" : ""}</span>`;
      rowEl.innerHTML = "";
      cards.forEach((c, idx) => {
        const isOpened = phase === "preview" || pickedIndices.includes(idx);
        const btn = document.createElement("button");
        btn.type = "button";
        btn.style.cssText = "height:92px;border-radius:8px;padding:6px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;cursor:pointer;border:2px solid #334155;transition:transform 0.18s ease;";
        btn.style.background = isOpened ? (c.trap ? "rgba(166,58,58,0.4)" : "#FBF9F3") : "#1B2638";
        btn.style.color = isOpened ? (c.trap ? "#FCA5A5" : "#182232") : "#C69C47";
        if (!isOpened && hasTarot && c.trap) {
          btn.style.borderColor = "rgba(224,108,117,0.55)";
        }
        if (isOpened) {
          btn.innerHTML = `<span style="font-size:1.5rem;">${c.icon}</span><span style="font-size:0.72rem;font-weight:700;">${c.trap ? "함정!" : "+" + c.pts + "점"}</span>`;
        } else {
          btn.innerHTML = `<span style="font-size:1.3rem;">🎴</span><span style="font-size:0.72rem;">선택</span>`;
        }
        btn.addEventListener("click", () => {
          if (ended || (phase !== "pick" && phase !== "decide") || pickedIndices.includes(idx)) return;
          pickedIndices.push(idx);
          if (c.trap) {
            score = 0;
            phase = "done";
            draw();
            setTimeout(() => finish(false), 550);
            return;
          }
          score += c.pts;
          if (score >= 5 || pickedIndices.length >= 2) {
            phase = "done";
            draw();
            setTimeout(() => finish(true), 450);
          } else {
            phase = "decide";
            statusMsg = `'${c.label}'(+${c.pts}점)을 뽑았습니다! 여기서 확정하거나 한 장 더 뽑아 대성공(5점↑)을 노리세요.`;
            draw();
          }
        });
        rowEl.appendChild(btn);
      });

      actEl.innerHTML = "";
      if (phase === "decide") {
        const stopBtn = document.createElement("button");
        stopBtn.type = "button";
        stopBtn.className = "btn btn-primary";
        stopBtn.textContent = `여기서 결과 확정 (${score}점)`;
        stopBtn.addEventListener("click", () => finish(score >= 2));
        actEl.appendChild(stopBtn);
      }
    }

    let shuffleCount = 0;
    let shuffleInterval = null;
    const t1 = setTimeout(() => {
      if (ended) return;
      phase = "shuffle";
      statusMsg = "운명의 패가 섞이고 있습니다...";
      draw();
      shuffleInterval = setInterval(() => {
        if (ended) return;
        const a = Math.floor(Math.random() * cards.length);
        const b = Math.floor(Math.random() * cards.length);
        const tmp = cards[a]; cards[a] = cards[b]; cards[b] = tmp;
        shuffleCount += 1;
        draw();
        if (shuffleCount >= 6) {
          clearInterval(shuffleInterval);
          phase = "pick";
          statusMsg = "원하는 카드 한 장을 직접 터치해 뽑으세요!";
          draw();
        }
      }, 180);
    }, 1500);

    function cleanup() {
      clearTimeout(t1);
      if (shuffleInterval) clearInterval(shuffleInterval);
    }

    function finish(cleared) {
      if (ended) return;
      ended = true;
      cleanup();
      const tier = !cleared ? "fail" : (score >= 5 ? "great" : "clear");
      presentOutcome(container, state, {
        gameId: "fate_draw",
        gameName: "운명의 랜덤 뽑기",
        tier,
        summary: cleared ? `운명의 카드에서 ${score}점을 끌어내며 유리한 국면을 잡았습니다.` : "저주의 함정 패를 뽑아 위기에 몰렸습니다.",
      }, onDone);
    }

    draw();
    return cleanup;
  }

  // 5. 일섬 타이밍 결투 (clash_timing)
  function runClashTiming(container, state, ctx, onDone) {
    const hasBlade = hasPerk("perk_blade");
    const isCorrupt = Boolean(state.corruptionActiveThisChapter);
    const twistId = state.storyMemory && state.storyMemory.activeTwist ? state.storyMemory.activeTwist.id : "";
    const zoneScale = (hasBlade ? 1.35 : 1) * (twistId === "blood_focus" ? 1.2 : 1) * (isCorrupt ? 1.2 : 1);

    const guardW = Math.min(0.44, 0.28 * zoneScale);
    const critW = Math.min(0.18, 0.09 * zoneScale);
    const speeds = [1.15, 1.5, 1.85];

    let round = 0;
    let totalPts = 0;
    let pos = 0.1;
    let dir = 1;
    let ended = false;
    let rafId = null;
    let lastTs = performance.now();
    let msg = "커서가 중앙 황금 구간에 닿는 순간 베기 버튼을 누르세요!";

    container.innerHTML = `
      <h3 class="stage-heading">⚔️ 일섬 타이밍 결투 (3합 승부)</h3>
      <p class="stage-sub" id="clash-sub">${msg}</p>
      <div class="arena-wrap" style="text-align:center;">
        <div class="arena-hud" id="clash-hud"></div>
        <canvas id="clash-canvas" width="440" height="84" style="display:block;width:100%;max-width:440px;height:auto;margin:12px auto;border:1px solid #2F4057;border-radius:8px;background:#0F1722;"></canvas>
        <button type="button" class="btn btn-primary" id="clash-hit-btn" style="width:100%;max-width:300px;padding:13px;font-size:1rem;">⚔️ 지금 베기! (터치 / Space)</button>
      </div>
    `;

    const canvas = container.querySelector("#clash-canvas");
    const ctx2 = canvas.getContext("2d");
    const hud = container.querySelector("#clash-hud");
    const subEl = container.querySelector("#clash-sub");

    function strike() {
      if (ended) return;
      const dist = Math.abs(pos - 0.5);
      if (dist <= critW / 2) {
        totalPts += 2;
        msg = `⚡ ${round + 1}합 일섬 대성공! (+2점)`;
      } else if (dist <= guardW / 2) {
        totalPts += 1;
        msg = `⚔️ ${round + 1}합 유효타! (+1점)`;
      } else {
        ns.State.applyStatDelta(state, -1, 0);
        msg = `💥 ${round + 1}합 빗나감! 적의 반격 (체력 -1)`;
      }
      round += 1;
      if (round >= 3 || state.isDead) {
        finish();
      } else {
        subEl.textContent = msg;
      }
    }

    function onKey(e) {
      if (e.code === "Space") {
        e.preventDefault();
        strike();
      }
    }
    window.addEventListener("keydown", onKey);
    container.querySelector("#clash-hit-btn").addEventListener("click", strike);

    function loop(now) {
      if (ended) return;
      const dt = (now - lastTs) / 1000;
      lastTs = now;
      const spd = speeds[Math.min(2, round)];
      pos += dir * spd * dt;
      if (pos >= 0.96) { pos = 0.96; dir = -1; }
      if (pos <= 0.04) { pos = 0.04; dir = 1; }

      ctx2.clearRect(0, 0, canvas.width, canvas.height);
      const w = canvas.width, h = canvas.height;
      ctx2.fillStyle = "#1E293B";
      ctx2.fillRect(16, 26, w - 32, 32);

      // 방어 구간 (파랑)
      const gw = guardW * (w - 32);
      ctx2.fillStyle = "rgba(56, 189, 248, 0.35)";
      ctx2.fillRect(w / 2 - gw / 2, 26, gw, 32);

      // 급소 구간 (금색)
      const cw = critW * (w - 32);
      ctx2.fillStyle = "#C69C47";
      ctx2.fillRect(w / 2 - cw / 2, 22, cw, 40);

      // 커서
      const cx = 16 + pos * (w - 32);
      ctx2.fillStyle = "#FBF9F3";
      ctx2.fillRect(cx - 4, 14, 8, 56);

      hud.innerHTML = `<span>진행: <strong>${Math.min(3, round + 1)}/3합</strong></span><span>누적 점수: <strong>${totalPts}점</strong> (2점↑ 성공 · 4점↑ 대성공)</span>`;
      rafId = requestAnimationFrame(loop);
    }

    function cleanup() {
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener("keydown", onKey);
    }

    function finish() {
      if (ended) return;
      ended = true;
      cleanup();
      const tier = (state.isDead || totalPts < 2) ? "fail" : (totalPts >= 4 ? "great" : "clear");
      presentOutcome(container, state, {
        gameId: "clash_timing",
        gameName: "일섬 타이밍 결투",
        tier,
        summary: tier !== "fail" ? `3합의 타이밍 승부에서 ${totalPts}점을 거두며 적을 제압했습니다.` : "검기 타이밍이 어긋나 적의 반격에 밀렸습니다.",
      }, onDone);
    }

    rafId = requestAnimationFrame(loop);
    return cleanup;
  }

  // 6. 탄막 · 함정 회피 서바이벌 (bullet_dodge)
  function runBulletDodge(container, state, ctx, onDone) {
    const W = 480, H = 300;
    const hasBlade = hasPerk("perk_blade");
    const isCorrupt = Boolean(state.corruptionActiveThisChapter);
    let timeLeft = isCorrupt ? 10 : 13;
    let shield = hasBlade ? 1 : 0;
    let hits = 0;
    let invulnMs = 0;
    let collectedDrops = 0;
    let ended = false;

    const player = { x: W / 2, y: H / 2, r: 11, targetX: null, targetY: null };
    const keys = { up: false, down: false, left: false, right: false };
    const bullets = [];
    const drops = [
      { x: 90, y: 70, got: false },
      { x: 390, y: 80, got: false },
      { x: 240, y: 240, got: false },
    ];

    container.innerHTML = `
      <h3 class="stage-heading">🔥 탄막 · 함정 회피 서바이벌</h3>
      <p class="stage-sub">캔버스 위를 손가락/마우스로 끌거나 방향키로 이동해 ${Math.ceil(timeLeft)}초간 버티며 황금 방울을 모으세요!</p>
      <div class="arena-wrap">
        <div class="arena-hud" id="dodge-hud"></div>
        <canvas id="dodge-canvas" width="${W}" height="${H}" style="display:block;width:100%;max-width:480px;height:auto;margin:0 auto;border:1px solid #2F4057;border-radius:8px;background:#0D131D;touch-action:none;"></canvas>
      </div>
    `;

    const canvas = container.querySelector("#dodge-canvas");
    const ctx2 = canvas.getContext("2d");
    const hud = container.querySelector("#dodge-hud");

    function setPointer(e) {
      const rect = canvas.getBoundingClientRect();
      player.targetX = ((e.clientX - rect.left) / rect.width) * W;
      player.targetY = ((e.clientY - rect.top) / rect.height) * H;
    }
    let dragging = false;
    canvas.addEventListener("pointerdown", (e) => { dragging = true; setPointer(e); });
    canvas.addEventListener("pointermove", (e) => { if (dragging) setPointer(e); });
    window.addEventListener("pointerup", () => { dragging = false; player.targetX = null; player.targetY = null; });

    function onKeyDown(e) {
      if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.code)) e.preventDefault();
      if (e.code === "ArrowUp" || e.code === "KeyW") keys.up = true;
      if (e.code === "ArrowDown" || e.code === "KeyS") keys.down = true;
      if (e.code === "ArrowLeft" || e.code === "KeyA") keys.left = true;
      if (e.code === "ArrowRight" || e.code === "KeyD") keys.right = true;
    }
    function onKeyUp(e) {
      if (e.code === "ArrowUp" || e.code === "KeyW") keys.up = false;
      if (e.code === "ArrowDown" || e.code === "KeyS") keys.down = false;
      if (e.code === "ArrowLeft" || e.code === "KeyA") keys.left = false;
      if (e.code === "ArrowRight" || e.code === "KeyD") keys.right = false;
    }
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);

    function spawnBullet() {
      const side = Math.floor(Math.random() * 4);
      let x, y;
      if (side === 0) { x = Math.random() * W; y = -10; }
      else if (side === 1) { x = W + 10; y = Math.random() * H; }
      else if (side === 2) { x = Math.random() * W; y = H + 10; }
      else { x = -10; y = Math.random() * H; }
      const ang = Math.atan2(player.y - y, player.x - x) + (Math.random() - 0.5) * 0.45;
      const spd = 2.1 + Math.random() * 1.1;
      bullets.push({ x, y, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd, r: 6 });
    }

    let spawnAcc = 0;
    let lastTs = performance.now();
    let rafId = null;

    function loop(now) {
      if (ended) return;
      const dtMs = now - lastTs;
      lastTs = now;
      const scale = Math.min(2.2, dtMs / 16.67);

      timeLeft -= dtMs / 1000;
      if (invulnMs > 0) invulnMs -= dtMs;
      spawnAcc += dtMs;
      if (spawnAcc >= 440) {
        spawnAcc = 0;
        spawnBullet();
      }

      if (player.targetX !== null) {
        const dx = player.targetX - player.x;
        const dy = player.targetY - player.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 3) {
          const step = Math.min(dist, 4.2 * scale);
          player.x += (dx / dist) * step;
          player.y += (dy / dist) * step;
        }
      } else {
        let kx = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
        let ky = (keys.down ? 1 : 0) - (keys.up ? 1 : 0);
        if (kx && ky) { kx *= 0.707; ky *= 0.707; }
        player.x += kx * 3.6 * scale;
        player.y += ky * 3.6 * scale;
      }
      player.x = Math.max(14, Math.min(W - 14, player.x));
      player.y = Math.max(14, Math.min(H - 14, player.y));

      drops.forEach((d) => {
        if (!d.got && Math.hypot(player.x - d.x, player.y - d.y) < player.r + 12) {
          d.got = true;
          collectedDrops += 1;
        }
      });

      for (let i = bullets.length - 1; i >= 0; i--) {
        const b = bullets[i];
        b.x += b.vx * scale;
        b.y += b.vy * scale;
        if (b.x < -30 || b.x > W + 30 || b.y < -30 || b.y > H + 30) {
          bullets.splice(i, 1);
          continue;
        }
        if (invulnMs <= 0 && Math.hypot(player.x - b.x, player.y - b.y) < player.r + b.r - 1) {
          bullets.splice(i, 1);
          invulnMs = 950;
          if (shield > 0) {
            shield -= 1;
          } else {
            hits += 1;
          }
        }
      }

      if (hits >= 3) { finish(false); return; }
      if (timeLeft <= 0) { finish(true); return; }

      ctx2.clearRect(0, 0, W, H);
      drops.forEach((d) => {
        if (d.got) return;
        ctx2.beginPath();
        ctx2.arc(d.x, d.y, 9, 0, Math.PI * 2);
        ctx2.fillStyle = "#FACC15";
        ctx2.fill();
      });
      bullets.forEach((b) => {
        ctx2.beginPath();
        ctx2.arc(b.x, b.y, b.r, 0, Math.PI * 2);
        ctx2.fillStyle = "#E14D5C";
        ctx2.fill();
      });
      ctx2.beginPath();
      ctx2.arc(player.x, player.y, player.r, 0, Math.PI * 2);
      ctx2.fillStyle = invulnMs > 0 ? "#F28B82" : "#FBF9F3";
      ctx2.fill();
      ctx2.strokeStyle = shield > 0 ? "#38BDF8" : "#C69C47";
      ctx2.lineWidth = 3;
      ctx2.stroke();

      hud.innerHTML = `<span>남은 시간: <strong>${Math.ceil(timeLeft)}초</strong></span><span>잉크 방울: <strong>${collectedDrops}/3</strong></span><span>피격: <strong>${hits}/3</strong>${shield ? " (보호막 1)" : ""}</span>`;
      rafId = requestAnimationFrame(loop);
    }

    function cleanup() {
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    }

    function finish(survived) {
      if (ended) return;
      ended = true;
      cleanup();
      if (collectedDrops >= 2) ns.State.applyStatDelta(state, 0, 1);
      const tier = !survived ? "fail" : (hits === 0 && collectedDrops >= 2 ? "great" : "clear");
      presentOutcome(container, state, {
        gameId: "bullet_dodge",
        gameName: "탄막 · 함정 회피",
        tier,
        summary: survived ? `빗발치는 공격을 끝까지 피해 내며 잉크 방울 ${collectedDrops}개를 거두었습니다.` : "쏟아지는 탄막에 휩쓸려 큰 충격을 입었습니다.",
      }, onDone);
    }

    rafId = requestAnimationFrame(loop);
    return cleanup;
  }

  // 7. 삼중 자물쇠 핀 맞추기 (lockpick_dial)
  function runLockpickDial(container, state, ctx, onDone) {
    const isCorrupt = Boolean(state.corruptionActiveThisChapter);
    const hasChronos = hasPerk("perk_chronos");
    const tol = 0.34 + (hasChronos ? 0.08 : 0) + (isCorrupt ? 0.08 : 0);
    let timeLeft = 24 + (hasChronos ? 8 : 0) + (isCorrupt ? 6 : 0) + Number(state._chapterTimeBonusSec || 0);
    let misses = 0;
    const maxMisses = 3;
    let activeRing = 0;
    const rings = [
      { r: 96, angle: 0.9, speed: 1.9, locked: false },
      { r: 68, angle: 2.8, speed: -2.4, locked: false },
      { r: 40, angle: 4.5, speed: 3.0, locked: false },
    ];
    let ended = false;
    let rafId = null;
    let lastTs = performance.now();

    container.innerHTML = `
      <h3 class="stage-heading">🔐 삼중 자물쇠 핀 맞추기</h3>
      <p class="stage-sub">빛나는 금빛 핀이 12시 방향(▲) 홈과 겹치는 순간 버튼을 눌러 3개 링을 모두 잠금 해제하세요!</p>
      <div class="arena-wrap" style="text-align:center;">
        <div class="arena-hud" id="lock-hud"></div>
        <canvas id="lock-canvas" width="320" height="250" style="display:block;width:100%;max-width:320px;height:auto;margin:8px auto;border:1px solid #2F4057;border-radius:8px;background:#0F1722;"></canvas>
        <button type="button" class="btn btn-primary" id="lock-pin-btn" style="width:100%;max-width:280px;padding:12px;">🔓 핀 고정! (터치 / Space)</button>
      </div>
    `;

    const canvas = container.querySelector("#lock-canvas");
    const ctx2 = canvas.getContext("2d");
    const hud = container.querySelector("#lock-hud");

    function tryLock() {
      if (ended || activeRing >= 3) return;
      const ring = rings[activeRing];
      const target = -Math.PI / 2;
      let diff = Math.atan2(Math.sin(ring.angle - target), Math.cos(ring.angle - target));
      if (Math.abs(diff) <= tol) {
        ring.locked = true;
        ring.angle = target;
        activeRing += 1;
        if (activeRing >= 3) finish(true);
      } else {
        misses += 1;
        if (misses > maxMisses) finish(false);
      }
    }

    function onKey(e) {
      if (e.code === "Space") {
        e.preventDefault();
        tryLock();
      }
    }
    window.addEventListener("keydown", onKey);
    container.querySelector("#lock-pin-btn").addEventListener("click", tryLock);

    function loop(now) {
      if (ended) return;
      const dt = (now - lastTs) / 1000;
      lastTs = now;
      timeLeft -= dt;
      if (timeLeft <= 0) { finish(false); return; }

      const cx = 160, cy = 128;
      ctx2.clearRect(0, 0, 320, 250);

      // 12시 타겟 홈
      ctx2.fillStyle = "#FACC15";
      ctx2.fillRect(cx - 5, 14, 10, 18);

      rings.forEach((rg, idx) => {
        if (!rg.locked) rg.angle += rg.speed * dt;
        ctx2.beginPath();
        ctx2.arc(cx, cy, rg.r, 0, Math.PI * 2);
        ctx2.strokeStyle = rg.locked ? "#2DD4BF" : (idx === activeRing ? "#C69C47" : "#334155");
        ctx2.lineWidth = idx === activeRing ? 6 : 4;
        ctx2.stroke();

        const px = cx + Math.cos(rg.angle) * rg.r;
        const py = cy + Math.sin(rg.angle) * rg.r;
        ctx2.beginPath();
        ctx2.arc(px, py, 8, 0, Math.PI * 2);
        ctx2.fillStyle = rg.locked ? "#5EEAD4" : "#FDE047";
        ctx2.fill();
      });

      hud.innerHTML = `<span>해제 단계: <strong>${activeRing}/3</strong></span><span>실수: <strong>${misses}/${maxMisses}</strong></span><span>남은 시간: <strong>${Math.ceil(timeLeft)}초</strong></span>`;
      rafId = requestAnimationFrame(loop);
    }

    function cleanup() {
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener("keydown", onKey);
    }

    function finish(cleared) {
      if (ended) return;
      ended = true;
      cleanup();
      const tier = !cleared ? "fail" : (misses === 0 ? "great" : "clear");
      presentOutcome(container, state, {
        gameId: "lockpick_dial",
        gameName: "삼중 자물쇠 따기",
        tier,
        summary: cleared ? "정교한 손놀림으로 삼중 봉인 핀을 모두 고정해 빗장을 열었습니다." : "자물쇠 핀이 부러지며 요란한 경보가 울리고 말았습니다.",
      }, onDone);
    }

    rafId = requestAnimationFrame(loop);
    return cleanup;
  }

  ns.MinigameSuite = {
    runMazeEscape,
    runPipePuzzle,
    runMemoryMatch,
    runFateDraw,
    runClashTiming,
    runBulletDodge,
    runLockpickDial,
    generateDfsMaze,
    buildSolvablePipes,
  };
})(window.Inkbound);
