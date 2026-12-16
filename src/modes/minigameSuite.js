// 9종 실전 아케이드 미니게임 스위트 (+ arena2dMode = 총 10종)
// 미로 잠입, 수정 회로 퍼즐, 단서 추리 수색, 심연 블랙잭 21, 일섬 공방 결투, 탄막 반사 코어 격파, 공명 금고 해정, 급소 연쇄 격파, 삼연 요격전
window.Inkbound = window.Inkbound || {};

(function (ns) {
  function hasPerk(id) {
    return Boolean(ns.Meta && ns.Meta.hasPerk(id));
  }

  function juiceSfx(kind, combo) {
    if (ns.Juice && typeof ns.Juice.sfx === "function") ns.Juice.sfx(kind, combo);
  }

  function juiceSkin(state) {
    return ns.Juice && typeof ns.Juice.getSkin === "function"
      ? ns.Juice.getSkin(state && state.genreId)
      : { accent: "#C69C47", sub: "#38BDF8", danger: "#E14D5C", bg: "#0E1622", wall: "#313A4F", weapon: "검기", energy: "마력", target: "코어", dealer: "그림자 딜러", symbols: ["⌚", "📖", "🕯️", "🗝️", "💮", "✒️"] };
  }

  function juiceAct(state) {
    return ns.Juice && typeof ns.Juice.getActLevel === "function" ? ns.Juice.getActLevel(state) : 1;
  }

  function makeFx() {
    return ns.Juice && typeof ns.Juice.createFx === "function"
      ? ns.Juice.createFx()
      : { burst() {}, popup() {}, shake() {}, flash() {}, update() {}, applyShake() {}, restoreShake() {}, draw() {} };
  }

  function attachMute(container) {
    if (ns.Juice && typeof ns.Juice.bindMuteButton === "function") ns.Juice.bindMuteButton(container);
  }

  // 실패 시 '잉크로 문장 고쳐쓰기' / '동료 원호' 공통 처리
  function presentOutcome(container, state, result, onDone) {
    if (result.tier === "fail") juiceSfx("fail");
    else juiceSfx("win");

    // 1) 동행 페르소나 원호 (장당 1회 실패 방어)
    if (result.tier === "fail" && state.companionName && !state._companionRescuedThisChapter) {
      state._companionRescuedThisChapter = true;
      const comp = ns.Meta ? ns.Meta.getCompanion(state.genreId) : { name: state.companionName, rescueNote: "동료가 위기를 막아냈다." };
      result.tier = "clear";
      result.rescuedByCompanion = true;
      result.note = (result.note ? result.note + " " : "") + comp.rescueNote;
    }

    const hasChapterFreeRewrite = Boolean(state._freeRewriteThisChapter);
    const hasActFreeRewrite = !hasChapterFreeRewrite && Number(state._freeActRewriteLeft || 0) > 0;
    const freeRewrite = hasChapterFreeRewrite || hasActFreeRewrite;
    if (result.tier !== "fail" || (!freeRewrite && state.stats.ink <= 0)) {
      onDone(result);
      return;
    }

    const failDmgLabel = state._halfDamageThisChapter ? 1 : 2;
    const rewriteCostText = hasChapterFreeRewrite
      ? "영감 소모 0 · 인장의 보험!"
      : hasActFreeRewrite
      ? "영감 소모 0 · 무결점 퇴고술!"
      : "영감 -1 · 성공으로 역전!";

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
      juiceSfx("lock");
      if (hasChapterFreeRewrite) {
        state._freeRewriteThisChapter = false;
      } else if (hasActFreeRewrite) {
        state._freeActRewriteLeft = Math.max(0, Number(state._freeActRewriteLeft || 0) - 1);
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

  // 1. 암영 잠입 · 보물 탈취 미로 (maze_escape) — 연속 이동 · 연막 기절탄 · 적 시야각 · 황금 비보 상자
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
    for (let k = 0; k < 3; k++) {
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
    const skin = juiceSkin(state);
    const act = juiceAct(state);
    const fx = makeFx();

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
    const chestCell = openCells[Math.floor(openCells.length * 0.72)] || [5, 3];
    const guardStart = openCells[Math.floor(openCells.length * 0.22)] || [5, 7];

    const hasCompass = hasPerk("perk_compass");
    const isCorrupt = Boolean(state.corruptionActiveThisChapter);
    const twistId = state.storyMemory && state.storyMemory.activeTwist ? state.storyMemory.activeTwist.id : "";
    const visionRadius = 2.9 + (hasCompass ? 1.5 : 0) + (isCorrupt ? 1.2 : 0) + (twistId === "mist_veil" ? 1.1 : 0);

    let timeLeft = 34 + (isCorrupt ? 6 : 0) + Number(state._chapterTimeBonusSec || 0);
    let player = { r: 1, c: 1 };
    let hasKey = false;
    let hasChest = false;
    let smokeAmmo = 2 + (isCorrupt ? 1 : 0);
    let guardStunSec = 0;
    let invulnSec = 0;
    let guard = { r: guardStart[0], c: guardStart[1], dr: 0, dc: -1 };
    let visited = new Set(["1,1"]);
    let hits = 0;
    let ended = false;
    let heldDir = null;
    let holdCooldown = 0;

    container.innerHTML = `
      <h3 class="stage-heading">🌀 암영 잠입 · 보물 탈취</h3>
      <p class="stage-sub">열쇠(🗝️)를 챙겨 우측 하단 출구로 탈출! 🎁 비보 상자는 즉시 체력 +2 · 연막탄(Space)으로 파수꾼을 기절시키세요.</p>
      <div class="arena-wrap">
        <div class="arena-hud" id="maze-hud"></div>
        <canvas id="maze-canvas" width="${COLS * TILE}" height="${ROWS * TILE}" style="display:block;width:100%;max-width:440px;height:auto;margin:0 auto;border:1px solid #2F4057;border-radius:6px;touch-action:none;"></canvas>
        <div class="touch-controls" style="justify-content:center;align-items:center;gap:14px;margin-top:10px;">
          <div class="dpad">
            <button type="button" class="btn btn-sm up" data-m="up">▲</button>
            <button type="button" class="btn btn-sm left" data-m="left">◀</button>
            <button type="button" class="btn btn-sm down" data-m="down">▼</button>
            <button type="button" class="btn btn-sm right" data-m="right">▶</button>
          </div>
          <button type="button" class="btn btn-primary btn-sm" id="maze-smoke-btn">💨 연막 기절탄 (${smokeAmmo})</button>
        </div>
      </div>
    `;
    attachMute(container);

    const canvas = container.querySelector("#maze-canvas");
    const ctx2 = canvas.getContext("2d");
    const hud = container.querySelector("#maze-hud");
    const smokeBtn = container.querySelector("#maze-smoke-btn");

    function triggerSmoke() {
      if (ended || smokeAmmo <= 0) return;
      smokeAmmo -= 1;
      guardStunSec = 3.5;
      invulnSec = Math.max(invulnSec, 2.0);
      juiceSfx("boom");
      fx.burst(player.c * TILE + TILE / 2, player.r * TILE + TILE / 2, "#94A3B8", 18, 120);
      fx.popup(player.c * TILE + TILE / 2, player.r * TILE + 8, "연막 기절! 3.5s", "#E2E8F0");
      smokeBtn.textContent = `💨 연막 기절탄 (${smokeAmmo})`;
      smokeBtn.disabled = smokeAmmo <= 0;
    }

    function movePlayer(dr, dc) {
      if (ended) return;
      const nr = player.r + dr;
      const nc = player.c + dc;
      if (nr >= 0 && nr < ROWS && nc >= 0 && nc < COLS && grid[nr][nc] === 0) {
        player.r = nr;
        player.c = nc;
        visited.add(`${nr},${nc}`);
        juiceSfx("click");
        if (!hasKey && nr === keyCell[0] && nc === keyCell[1]) {
          hasKey = true;
          juiceSfx("lock");
          fx.burst(nc * TILE + TILE / 2, nr * TILE + TILE / 2, skin.accent, 16, 110);
          fx.popup(nc * TILE + TILE / 2, nr * TILE + 8, "열쇠 획득!", skin.accent);
        }
        if (!hasChest && nr === chestCell[0] && nc === chestCell[1]) {
          hasChest = true;
          ns.State.applyStatDelta(state, 2, 0);
          juiceSfx("coin");
          fx.burst(nc * TILE + TILE / 2, nr * TILE + 18, "#34D399", 18, 130);
          fx.popup(nc * TILE + TILE / 2, nr * TILE + 6, "비보! 체력 +2", "#34D399");
        }
        if (hasKey && nr === ROWS - 2 && nc === COLS - 2) {
          finishMaze(true);
        }
      }
    }

    function damageHero(fromR, fromC) {
      if (invulnSec > 0 || ended) return;
      hits += 1;
      invulnSec = 1.6;
      juiceSfx("hit");
      fx.shake(7, 160);
      fx.flash(skin.danger, 0.25);
      fx.popup(player.c * TILE + TILE / 2, player.r * TILE + 6, "들킴! 피격", "#FCA5A5");
      // 적의 반대 방향으로 1칸 넉백 (시초로 텔레포트하지 않음)
      const kdr = Math.sign(player.r - fromR);
      const kdc = Math.sign(player.c - fromC);
      if (kdr || kdc) {
        const kr = player.r + kdr, kc = player.c + kdc;
        if (kr > 0 && kr < ROWS - 1 && kc > 0 && kc < COLS - 1 && grid[kr][kc] === 0) {
          player.r = kr;
          player.c = kc;
        }
      }
    }

    function stepGuard() {
      if (ended || guardStunSec > 0) return;
      const seesHero = Math.hypot(guard.r - player.r, guard.c - player.c) <= 3.3 && invulnSec <= 0;
      const dirs = [[0, 1], [0, -1], [1, 0], [-1, 0]].filter(([dr, dc]) => {
        const nr = guard.r + dr, nc = guard.c + dc;
        return nr > 0 && nr < ROWS - 1 && nc > 0 && nc < COLS - 1 && grid[nr][nc] === 0;
      });
      if (dirs.length > 0) {
        let pick;
        if (seesHero) {
          dirs.sort((a, b) =>
            Math.hypot(guard.r + a[0] - player.r, guard.c + a[1] - player.c) -
            Math.hypot(guard.r + b[0] - player.r, guard.c + b[1] - player.c)
          );
          pick = dirs[0];
        } else {
          pick = dirs[Math.floor(Math.random() * dirs.length)];
        }
        guard.dr = pick[0];
        guard.dc = pick[1];
        guard.r += pick[0];
        guard.c += pick[1];
      }
      if (guard.r === player.r && guard.c === player.c) {
        damageHero(guard.r - guard.dr, guard.c - guard.dc);
      }
    }

    function onKeyDown(e) {
      if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(e.code)) e.preventDefault();
      if (e.code === "Space") { triggerSmoke(); return; }
      let d = null;
      if (e.code === "ArrowUp" || e.code === "KeyW") d = [-1, 0];
      else if (e.code === "ArrowDown" || e.code === "KeyS") d = [1, 0];
      else if (e.code === "ArrowLeft" || e.code === "KeyA") d = [0, -1];
      else if (e.code === "ArrowRight" || e.code === "KeyD") d = [0, 1];
      if (d && !heldDir) {
        heldDir = d;
        movePlayer(d[0], d[1]);
        holdCooldown = 0.16;
      } else if (d) {
        heldDir = d;
      }
    }
    function onKeyUp(e) {
      if (["ArrowUp", "KeyW", "ArrowDown", "KeyS", "ArrowLeft", "KeyA", "ArrowRight", "KeyD"].includes(e.code)) {
        heldDir = null;
      }
    }
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    smokeBtn.addEventListener("click", triggerSmoke);

    let pointerHeld = false;
    function setPointerDir(e) {
      const rect = canvas.getBoundingClientRect();
      const tx = ((e.clientX - rect.left) / rect.width) * COLS;
      const ty = ((e.clientY - rect.top) / rect.height) * ROWS;
      const dx = tx - (player.c + 0.5);
      const dy = ty - (player.r + 0.5);
      if (Math.hypot(dx, dy) < 0.35) { heldDir = null; return; }
      heldDir = Math.abs(dx) > Math.abs(dy) ? [0, dx > 0 ? 1 : -1] : [dy > 0 ? 1 : -1, 0];
    }
    canvas.addEventListener("pointerdown", (e) => {
      pointerHeld = true;
      setPointerDir(e);
      if (heldDir) { movePlayer(heldDir[0], heldDir[1]); holdCooldown = 0.15; }
    });
    canvas.addEventListener("pointermove", (e) => { if (pointerHeld) setPointerDir(e); });
    window.addEventListener("pointerup", () => { if (pointerHeld) { pointerHeld = false; heldDir = null; } });

    const dirMap = { up: [-1, 0], down: [1, 0], left: [0, -1], right: [0, 1] };
    container.querySelectorAll("[data-m]").forEach((btn) => {
      const d = dirMap[btn.getAttribute("data-m")];
      btn.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        heldDir = d;
        movePlayer(d[0], d[1]);
        holdCooldown = 0.15;
      });
      btn.addEventListener("pointerup", () => { heldDir = null; });
      btn.addEventListener("pointerleave", () => { heldDir = null; });
    });

    let lastTs = typeof performance !== "undefined" ? performance.now() : Date.now();
    let guardAcc = 0;
    let rafId = null;

    function loop(now) {
      if (ended) return;
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;
      timeLeft -= dt;
      if (guardStunSec > 0) guardStunSec = Math.max(0, guardStunSec - dt);
      if (invulnSec > 0) invulnSec = Math.max(0, invulnSec - dt);
      fx.update(dt);

      if (heldDir) {
        holdCooldown -= dt;
        if (holdCooldown <= 0) {
          movePlayer(heldDir[0], heldDir[1]);
          holdCooldown = 0.125;
        }
      }

      guardAcc += dt;
      const guardInterval = act >= 3 ? 0.58 : act === 2 ? 0.68 : 0.78;
      if (guardAcc >= guardInterval) {
        guardAcc = 0;
        stepGuard();
      }

      if (timeLeft <= 0) { finishMaze(false); return; }

      // Draw
      ctx2.fillStyle = skin.bg;
      ctx2.fillRect(0, 0, canvas.width, canvas.height);
      fx.applyShake(ctx2);

      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          const dist = Math.hypot(r - player.r, c - player.c);
          const inSight = dist <= visionRadius;
          const seen = visited.has(`${r},${c}`);
          if (!inSight && !seen) continue;
          ctx2.globalAlpha = inSight ? 1 : 0.32;
          ctx2.fillStyle = grid[r][c] === 1 ? skin.wall : "#182334";
          ctx2.fillRect(c * TILE, r * TILE, TILE - 1, TILE - 1);
          ctx2.globalAlpha = 1;
        }
      }

      if (!hasKey && (Math.hypot(keyCell[0] - player.r, keyCell[1] - player.c) <= visionRadius || hasCompass)) {
        ctx2.font = "20px sans-serif";
        ctx2.textAlign = "center";
        ctx2.fillText("🗝️", keyCell[1] * TILE + TILE / 2, keyCell[0] * TILE + TILE / 2 + 7);
      }
      if (!hasChest && (Math.hypot(chestCell[0] - player.r, chestCell[1] - player.c) <= visionRadius || hasCompass)) {
        ctx2.font = "19px sans-serif";
        ctx2.textAlign = "center";
        ctx2.fillText("🎁", chestCell[1] * TILE + TILE / 2, chestCell[0] * TILE + TILE / 2 + 7);
      }

      const exR = ROWS - 2, exC = COLS - 2;
      ctx2.fillStyle = hasKey ? "rgba(198,156,71,0.6)" : "rgba(100,116,139,0.35)";
      ctx2.fillRect(exC * TILE + 2, exR * TILE + 2, TILE - 5, TILE - 5);
      ctx2.fillStyle = "#FBF9F3";
      ctx2.font = "bold 11px sans-serif";
      ctx2.textAlign = "center";
      ctx2.fillText(hasKey ? "탈출" : "잠김", exC * TILE + TILE / 2, exR * TILE + TILE / 2 + 4);

      if (Math.hypot(guard.r - player.r, guard.c - player.c) <= visionRadius + 1) {
        const gx = guard.c * TILE + TILE / 2;
        const gy = guard.r * TILE + TILE / 2;
        if (guardStunSec <= 0) {
          const face = Math.atan2(guard.dr || 0, guard.dc || -1);
          ctx2.beginPath();
          ctx2.moveTo(gx, gy);
          ctx2.arc(gx, gy, TILE * 2.1, face - 0.55, face + 0.55);
          ctx2.closePath();
          ctx2.fillStyle = "rgba(239,68,68,0.18)";
          ctx2.fill();
        }
        ctx2.beginPath();
        ctx2.arc(gx, gy, 11, 0, Math.PI * 2);
        ctx2.fillStyle = guardStunSec > 0 ? "#64748B" : skin.danger;
        ctx2.fill();
        if (guardStunSec > 0) {
          ctx2.fillStyle = "#E2E8F0";
          ctx2.font = "11px sans-serif";
          ctx2.fillText("💫", gx, gy - 14);
        }
      }

      ctx2.beginPath();
      ctx2.arc(player.c * TILE + TILE / 2, player.r * TILE + TILE / 2, 11, 0, Math.PI * 2);
      ctx2.fillStyle = invulnSec > 0 ? "#93C5FD" : "#FBF9F3";
      ctx2.fill();
      ctx2.strokeStyle = skin.accent;
      ctx2.lineWidth = 3;
      ctx2.stroke();

      if (hasCompass) {
        const target = hasKey ? [exR, exC] : keyCell;
        const ang = Math.atan2(target[0] - player.r, target[1] - player.c);
        ctx2.beginPath();
        ctx2.arc(player.c * TILE + TILE / 2 + Math.cos(ang) * 19, player.r * TILE + TILE / 2 + Math.sin(ang) * 19, 4, 0, Math.PI * 2);
        ctx2.fillStyle = "#FACC15";
        ctx2.fill();
      }

      fx.draw(ctx2, canvas.width, canvas.height);
      fx.restoreShake(ctx2);

      hud.innerHTML = `<span>열쇠: <strong>${hasKey ? "획득!" : "미획득"}</strong></span><span>비보: <strong>${hasChest ? "획득(+2)" : "미발견"}</strong></span><span>피격: <strong>${hits}회</strong></span><span>남은 시간: <strong>${Math.ceil(timeLeft)}초</strong></span>`;
      rafId = requestAnimationFrame(loop);
    }

    function cleanup() {
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    }

    function finishMaze(cleared) {
      if (ended) return;
      ended = true;
      cleanup();
      const tier = !cleared ? "fail" : (hasChest || (hits === 0 && timeLeft >= 9) ? "great" : "clear");
      presentOutcome(container, state, {
        gameId: "maze_escape",
        gameName: "암영 잠입 · 보물 탈취",
        tier,
        summary: cleared ? `열쇠를 확보하고${hasChest ? " 황금 비보까지 챙겨 " : " "}무사히 빠져나왔습니다.` : "제한 시간 안에 어둠의 미로를 빠져나오지 못했습니다.",
      }, onDone);
    }

    rafId = requestAnimationFrame(loop);
    return cleanup;
  }

  // 2. 과부하 회로 · 마력 수정 해킹 (pipe_puzzle) — 보너스 마력 수정(대성공 +1 영감) & 직관 자동 고정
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
    grid[0][0] |= 8;
    grid[N - 1][N - 1] |= 2;
    for (let i = 0; i < path.length - 1; i++) {
      const [r1, c1] = path[i];
      const [r2, c2] = path[i + 1];
      grid[r1][c1] |= dirBit(r1, c1, r2, c2);
      grid[r2][c2] |= dirBit(r2, c2, r1, c1);
    }

    // 수정 보너스 노드: 주 경로에서 1칸 인접한 빈 칸에 1개 연결 (삼거리 생성)
    let crystal = null;
    for (let i = 1; i < path.length - 1 && !crystal; i++) {
      const [pr, pc] = path[i];
      for (const [dr, dc] of [[0, 1], [1, 0], [-1, 0], [0, -1]]) {
        const cr = pr + dr, cc = pc + dc;
        if (cr >= 0 && cr < N && cc >= 0 && cc < N && grid[cr][cc] === 0) {
          grid[pr][pc] |= dirBit(pr, pc, cr, cc);
          grid[cr][cc] = dirBit(cr, cc, pr, pc) | ((dirBit(cr, cc, pr, pc) === 1 || dirBit(cr, cc, pr, pc) === 4) ? 2 : 1);
          crystal = [cr, cc];
          break;
        }
      }
    }

    const solutionGrid = grid.map((row) => row.slice());
    const fillers = [5, 10, 3, 6, 12, 9];
    for (let r = 0; r < N; r++) {
      for (let c = 0; c < N; c++) {
        if (grid[r][c] === 0) {
          const val = fillers[Math.floor(Math.random() * fillers.length)];
          grid[r][c] = val;
          solutionGrid[r][c] = val;
        } else {
          const rot = 1 + Math.floor(Math.random() * 3);
          for (let k = 0; k < rot; k++) grid[r][c] = rotateMask(grid[r][c]);
        }
      }
    }

    grid._solution = solutionGrid;
    grid._path = path;
    grid._crystal = crystal;
    return grid;
  }

  function runPipePuzzle(container, state, ctx, onDone) {
    const N = 4;
    const grid = buildSolvablePipes();
    const solution = grid._solution;
    const pathCells = grid._path || [];
    const crystal = grid._crystal;
    const lockedSet = new Set();
    const skin = juiceSkin(state);
    const isCorrupt = Boolean(state.corruptionActiveThisChapter);
    let timeLeft = 30 + (hasPerk("perk_chronos") ? 8 : 0) + (isCorrupt ? 6 : 0) + Number(state._chapterTimeBonusSec || 0);
    let autoFixes = 1 + ((state.stats && state.stats.wit >= 4) ? 1 : 0) + (isCorrupt ? 1 : 0);
    let moves = 0;
    let ended = false;

    container.innerHTML = `
      <h3 class="stage-heading">🧩 과부하 회로 · ${skin.energy} 연결</h3>
      <p class="stage-sub">타일을 돌려 좌상단(▶)에서 우하단(◈)까지 연결! 💎 보너스 수정까지 함께 켜면 <strong>대성공 + 영감 +1</strong>!</p>
      <div class="arena-wrap" style="text-align:center;">
        <div class="arena-hud" id="pipe-hud"></div>
        <div id="pipe-grid" style="display:grid;grid-template-columns:repeat(4,68px);gap:6px;justify-content:center;margin:10px auto;"></div>
        <button type="button" class="btn btn-sm" id="pipe-auto-btn" style="border-color:${skin.accent};">⚡ 직관 자동 고정 (${autoFixes}회)</button>
      </div>
    `;
    attachMute(container);

    const gridEl = container.querySelector("#pipe-grid");
    const hud = container.querySelector("#pipe-hud");
    const autoBtn = container.querySelector("#pipe-auto-btn");

    function computePowered() {
      const powered = new Set();
      if ((grid[0][0] & 8) === 0) return powered;
      const q = [[0, 0]];
      powered.add("0,0");
      while (q.length > 0) {
        const [r, c] = q.shift();
        const m = grid[r][c];
        const checks = [[1, -1, 0, 4], [2, 0, 1, 8], [4, 1, 0, 1], [8, 0, -1, 2]];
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

    function renderPipeSvg(mask, isLit, isStart, isEnd, isCrystal, isLocked) {
      const color = isLit ? skin.accent : "#64748B";
      const lines = [];
      if (mask & 1) lines.push(`<line x1="34" y1="34" x2="34" y2="0" stroke="${color}" stroke-width="10" stroke-linecap="round"/>`);
      if (mask & 2) lines.push(`<line x1="34" y1="34" x2="68" y2="34" stroke="${color}" stroke-width="10" stroke-linecap="round"/>`);
      if (mask & 4) lines.push(`<line x1="34" y1="34" x2="34" y2="68" stroke="${color}" stroke-width="10" stroke-linecap="round"/>`);
      if (mask & 8) lines.push(`<line x1="34" y1="34" x2="0" y2="34" stroke="${color}" stroke-width="10" stroke-linecap="round"/>`);
      return `<svg width="68" height="68" viewBox="0 0 68 68">${lines.join("")}<circle cx="34" cy="34" r="6" fill="${color}"/>${isStart ? '<text x="5" y="16" fill="#5EEAD4" font-size="11" font-weight="bold">▶</text>' : ""}${isEnd ? '<text x="49" y="60" fill="#FDE047" font-size="12" font-weight="bold">◈</text>' : ""}${isCrystal ? '<text x="46" y="18" font-size="13">💎</text>' : ""}${isLocked ? '<text x="5" y="60" font-size="11">🔒</text>' : ""}</svg>`;
    }

    autoBtn.addEventListener("click", () => {
      if (ended || autoFixes <= 0 || !solution) return;
      const cand = pathCells.find(([r, c]) => grid[r][c] !== solution[r][c] && !lockedSet.has(`${r},${c}`));
      if (!cand) return;
      const [r, c] = cand;
      grid[r][c] = solution[r][c];
      lockedSet.add(`${r},${c}`);
      autoFixes -= 1;
      juiceSfx("lock");
      autoBtn.textContent = `⚡ 직관 자동 고정 (${autoFixes}회)`;
      if (autoFixes <= 0) autoBtn.disabled = true;
      draw();
    });

    function draw() {
      const powered = computePowered();
      const solved = powered.has(`${N - 1},${N - 1}`) && (grid[N - 1][N - 1] & 2);
      const crystalLit = Boolean(crystal && powered.has(`${crystal[0]},${crystal[1]}`));
      hud.innerHTML = `<span>회전: <strong>${moves}회</strong></span><span>보너스 💎: <strong>${crystalLit ? "공명!" : "미연결"}</strong></span><span>시간: <strong>${Math.ceil(timeLeft)}초</strong></span>`;

      gridEl.innerHTML = "";
      for (let r = 0; r < N; r++) {
        for (let c = 0; c < N; c++) {
          const isCrystal = Boolean(crystal && crystal[0] === r && crystal[1] === c);
          const isLocked = lockedSet.has(`${r},${c}`);
          const btn = document.createElement("button");
          btn.type = "button";
          btn.style.cssText = "width:68px;height:68px;padding:0;border-radius:8px;border:1px solid #334155;background:#162030;cursor:pointer;touch-action:manipulation;";
          if (powered.has(`${r},${c}`)) btn.style.borderColor = skin.accent;
          if (isLocked) btn.style.background = "#1E2D3D";
          btn.innerHTML = renderPipeSvg(grid[r][c], powered.has(`${r},${c}`), r === 0 && c === 0, r === N - 1 && c === N - 1, isCrystal, isLocked);
          btn.addEventListener("click", () => {
            if (ended || isLocked) return;
            grid[r][c] = rotateMask(grid[r][c]);
            moves += 1;
            juiceSfx("click");
            draw();
          });
          gridEl.appendChild(btn);
        }
      }

      if (solved && !ended) {
        finish(true, crystalLit);
      }
    }

    const timer = setInterval(() => {
      if (ended) return;
      timeLeft -= 0.5;
      if (timeLeft <= 0) { finish(false, false); return; }
      const powered = computePowered();
      const crystalLit = Boolean(crystal && powered.has(`${crystal[0]},${crystal[1]}`));
      hud.innerHTML = `<span>회전: <strong>${moves}회</strong></span><span>보너스 💎: <strong>${crystalLit ? "공명!" : "미연결"}</strong></span><span>시간: <strong>${Math.ceil(timeLeft)}초</strong></span>`;
    }, 500);

    function cleanup() { clearInterval(timer); }

    function finish(cleared, crystalLit) {
      if (ended) return;
      ended = true;
      cleanup();
      if (cleared && crystalLit) ns.State.applyStatDelta(state, 0, 1);
      const tier = !cleared ? "fail" : (crystalLit || moves <= 15 ? "great" : "clear");
      presentOutcome(container, state, {
        gameId: "pipe_puzzle",
        gameName: "과부하 회로 해킹",
        tier,
        summary: cleared
          ? `${moves}번의 조작으로 회로를 연결했습니다.${crystalLit ? " (💎 마력 수정 공명: 영감 +1!)" : ""}`
          : "제한 시간 안에 봉인 회로를 잇지 못했습니다.",
      }, onDone);
    }

    draw();
    return cleanup;
  }

  // 3. 단서 추리 · 함정 수색판 (memory_match) — 4x4 (6쌍 + 만능패 + 투시패 + 함정 2 + 가로줄 레이더 + 콤보)
  function runMemoryMatch(container, state, ctx, onDone) {
    const skin = juiceSkin(state);
    const symbols = skin.symbols || ["⌚", "📖", "🕯️", "🗝️", "💮", "✒️"];
    const deck = [];
    symbols.forEach((sym) => {
      deck.push({ kind: "pair", sym, matched: false });
      deck.push({ kind: "pair", sym, matched: false });
    });
    deck.push({ kind: "wild", sym: "⚡", matched: false });
    deck.push({ kind: "peek", sym: "👁️", matched: false });
    deck.push({ kind: "bomb", sym: "💣", matched: false });
    deck.push({ kind: "bomb", sym: "💣", matched: false });

    for (let i = deck.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const t = deck[i]; deck[i] = deck[j]; deck[j] = t;
    }

    const isCorrupt = Boolean(state.corruptionActiveThisChapter);
    let maxMistakes = 5 + (hasPerk("perk_chronos") ? 2 : 0) + (isCorrupt ? 2 : 0);
    let mistakes = 0;
    let combo = 0;
    let maxCombo = 0;
    let previewing = true;
    let openIndices = [];
    let lockInput = false;
    let ended = false;

    if (state.foreshadowsPlanted && state.foreshadowsPlanted.length > 0) {
      const firstSym = symbols[0];
      deck.forEach((c) => { if (c.kind === "pair" && c.sym === firstSym) c.matched = true; });
    }

    container.innerHTML = `
      <h3 class="stage-heading">🃏 단서 추리 · 함정 수색판</h3>
      <p class="stage-sub">우측 ⚠️ 레이더로 각 줄의 함정(💣) 수를 파악해 피하고, ⚡(즉시 1쌍+체력+1) · 👁️(재투시)를 활용하세요!</p>
      <div class="arena-wrap">
        <div class="arena-hud" id="mem-hud"></div>
        <div id="mem-grid" style="display:grid;grid-template-columns:repeat(4,1fr) auto;gap:7px;max-width:390px;margin:10px auto;align-items:center;"></div>
      </div>
    `;
    attachMute(container);

    const gridEl = container.querySelector("#mem-grid");
    const hud = container.querySelector("#mem-hud");

    function pairCardsAllMatched() {
      return deck.filter((c) => c.kind === "pair").every((c) => c.matched);
    }

    function draw() {
      const matchedPairs = deck.filter((c) => c.kind === "pair" && c.matched).length / 2;
      hud.innerHTML = `<span>단서: <strong>${matchedPairs}/6쌍</strong></span><span>콤보: <strong style="color:${skin.accent};">${combo}x</strong></span><span>남은 실수 여유: <strong>${Math.max(0, maxMistakes - mistakes)}회</strong></span>`;
      gridEl.innerHTML = "";
      for (let r = 0; r < 4; r++) {
        let rowBombs = 0;
        for (let c = 0; c < 4; c++) {
          const idx = r * 4 + c;
          const card = deck[idx];
          if (card.kind === "bomb" && !card.matched) rowBombs += 1;
          const revealed = previewing || card.matched || openIndices.includes(idx);
          const btn = document.createElement("button");
          btn.type = "button";
          btn.style.cssText = "height:62px;border-radius:8px;font-size:1.45rem;cursor:pointer;border:1px solid #334155;touch-action:manipulation;";
          if (card.matched) {
            btn.style.background = card.kind === "bomb" ? "rgba(239,68,68,0.35)" : "rgba(43,110,99,0.42)";
          } else {
            btn.style.background = revealed ? "#FBF9F3" : "#1B2638";
          }
          btn.style.color = revealed ? "#182232" : skin.accent;
          btn.textContent = revealed ? card.sym : "?";
          btn.addEventListener("click", () => {
            if (ended || previewing || lockInput || card.matched || openIndices.includes(idx)) return;
            juiceSfx("flip");

            if (card.kind === "bomb") {
              card.matched = true;
              combo = 0;
              mistakes += 2;
              juiceSfx("hit");
              draw();
              if (mistakes > maxMistakes) finish(false);
              return;
            }
            if (card.kind === "wild") {
              card.matched = true;
              ns.State.applyStatDelta(state, 1, 0);
              const unm = deck.find((x) => x.kind === "pair" && !x.matched);
              if (unm) deck.forEach((x) => { if (x.sym === unm.sym) x.matched = true; });
              openIndices = [];
              combo += 1;
              maxCombo = Math.max(maxCombo, combo);
              juiceSfx("combo", combo);
              draw();
              if (pairCardsAllMatched()) finish(true);
              return;
            }
            if (card.kind === "peek") {
              card.matched = true;
              openIndices = [];
              previewing = true;
              juiceSfx("lock");
              draw();
              setTimeout(() => { if (!ended) { previewing = false; draw(); } }, 1150);
              return;
            }

            openIndices.push(idx);
            draw();
            if (openIndices.length === 2) {
              const [i1, i2] = openIndices;
              if (deck[i1].sym === deck[i2].sym) {
                deck[i1].matched = true;
                deck[i2].matched = true;
                openIndices = [];
                combo += 1;
                maxCombo = Math.max(maxCombo, combo);
                juiceSfx("combo", combo);
                draw();
                if (pairCardsAllMatched()) finish(true);
              } else {
                lockInput = true;
                combo = 0;
                mistakes += 1;
                setTimeout(() => {
                  if (ended) return;
                  openIndices = [];
                  lockInput = false;
                  if (mistakes > maxMistakes) finish(false);
                  else draw();
                }, 520);
              }
            }
          });
          gridEl.appendChild(btn);
        }
        const radar = document.createElement("div");
        radar.style.cssText = "font-size:0.74rem;color:#F87171;padding:0 4px;font-weight:700;white-space:nowrap;";
        radar.textContent = `💣${rowBombs}`;
        gridEl.appendChild(radar);
      }
    }

    const previewTimer = setTimeout(() => {
      if (ended) return;
      previewing = false;
      draw();
    }, isCorrupt ? 2400 : 1850);

    function cleanup() { clearTimeout(previewTimer); }

    function finish(cleared) {
      if (ended) return;
      ended = true;
      cleanup();
      const tier = !cleared ? "fail" : (mistakes <= 2 || maxCombo >= 3 ? "great" : "clear");
      presentOutcome(container, state, {
        gameId: "memory_match",
        gameName: "단서 추리 수색판",
        tier,
        summary: cleared ? `최대 ${maxCombo}콤보로 함정을 피해 진실의 단서 6쌍을 모두 맞췄습니다.` : "경보 함정을 밟거나 실수가 겹쳐 단서가 흩어졌습니다.",
      }, onDone);
    }

    draw();
    return cleanup;
  }

  // 4. 심연의 21 · 속임수 타로 대결 (fate_draw) — 전략형 블랙잭 21 + 투시 / ±2 변조 / 배팅
  function runFateDraw(container, state, ctx, onDone) {
    const skin = juiceSkin(state);
    const isCorrupt = Boolean(state.corruptionActiveThisChapter);
    const hasTarot = hasPerk("perk_tarot");

    const baseCards = [
      { v: 2, label: "2" }, { v: 3, label: "3" }, { v: 4, label: "4" }, { v: 5, label: "5" },
      { v: 6, label: "6" }, { v: 7, label: "7" }, { v: 8, label: "8" }, { v: 9, label: "9" },
      { v: 10, label: "10" }, { v: 10, label: "기사(10)" }, { v: 11, label: "아르카나(11)" },
    ];
    const deck = [];
    for (let k = 0; k < 2; k++) {
      baseCards.forEach((c) => deck.push(Object.assign({}, c)));
    }
    for (let i = deck.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const t = deck[i]; deck[i] = deck[j]; deck[j] = t;
    }

    function sumHand(h) {
      let s = 0, elevens = 0;
      h.forEach((c) => { s += c.v; if (c.v === 11) elevens += 1; });
      while (s > 21 && elevens > 0) { s -= 10; elevens -= 1; }
      return s;
    }

    const playerHand = [deck.pop(), deck.pop()];
    const dealerHand = [deck.pop(), deck.pop()];
    let cheatMod = 0;
    let peekUses = hasTarot || isCorrupt ? 2 : 1;
    let modUses = 1;
    let doubledDown = false;
    let revealed = false;
    let phase = "play"; // play | resolve | done
    let msg = "합 21을 넘기지 않고 딜러를 이기세요! 투시·숫자변조(±2)·배팅 기술을 쓸 수 있습니다.";
    let ended = false;

    container.innerHTML = `
      <h3 class="stage-heading">🎰 심연의 21 · 속임수 타로 대결</h3>
      <p class="stage-sub" id="fate-sub">${msg}</p>
      <div class="arena-wrap">
        <div class="arena-hud" id="fate-hud"></div>
        <div style="margin:10px 0;">
          <div style="font-size:0.8rem;color:#9FB0C4;margin-bottom:4px;">${skin.dealer}의 패</div>
          <div id="dealer-row" style="display:flex;gap:8px;flex-wrap:wrap;min-height:66px;"></div>
        </div>
        <div style="margin:10px 0;">
          <div style="font-size:0.8rem;color:${skin.accent};margin-bottom:4px;">내 패 (조작 보정 포함)</div>
          <div id="player-row" style="display:flex;gap:8px;flex-wrap:wrap;min-height:66px;"></div>
        </div>
        <div id="fate-actions" style="display:flex;flex-wrap:wrap;gap:8px;margin-top:12px;"></div>
      </div>
    `;
    attachMute(container);

    const subEl = container.querySelector("#fate-sub");
    const hud = container.querySelector("#fate-hud");
    const dRow = container.querySelector("#dealer-row");
    const pRow = container.querySelector("#player-row");
    const actEl = container.querySelector("#fate-actions");

    function playerTotal() { return sumHand(playerHand) + cheatMod; }
    function dealerTotal() { return sumHand(dealerHand); }

    function renderCardPill(c, hidden) {
      const div = document.createElement("div");
      div.style.cssText = "min-width:58px;height:66px;padding:6px 8px;border-radius:8px;border:2px solid #334155;display:flex;flex-direction:column;align-items:center;justify-content:center;font-weight:700;";
      if (hidden) {
        div.style.background = "#1B2638";
        div.style.color = skin.accent;
        div.innerHTML = `<span style="font-size:1.2rem;">🎴</span><span style="font-size:0.7rem;">비밀</span>`;
      } else {
        div.style.background = "#FBF9F3";
        div.style.color = "#182232";
        div.innerHTML = `<span style="font-size:1.05rem;">${c.label}</span>`;
      }
      return div;
    }

    function standAndResolve() {
      if (phase !== "play") return;
      phase = "resolve";
      revealed = true;
      while (dealerTotal() < 17 && deck.length > 0) {
        dealerHand.push(deck.pop());
      }
      const pt = playerTotal();
      const dt = dealerTotal();
      draw();
      const won = pt <= 21 && (dt > 21 || pt > dt || (pt === dt && pt >= 18));
      setTimeout(() => finish(won), 650);
    }

    function draw() {
      const pt = playerTotal();
      const dShow = revealed ? dealerTotal() : `${dealerHand[0].v} + ?`;
      subEl.textContent = msg;
      hud.innerHTML = `<span>내 점수: <strong style="color:${pt > 21 ? "#FCA5A5" : skin.accent};">${pt}</strong>${cheatMod ? ` (변조 ${cheatMod > 0 ? "+" : ""}${cheatMod})` : ""}</span><span>딜러: <strong>${dShow}</strong></span>${doubledDown ? `<span style="color:#FACC15;">🔥 승부수!</span>` : ""}`;

      dRow.innerHTML = "";
      dealerHand.forEach((c, idx) => dRow.appendChild(renderCardPill(c, idx === 1 && !revealed)));

      pRow.innerHTML = "";
      playerHand.forEach((c) => pRow.appendChild(renderCardPill(c, false)));

      actEl.innerHTML = "";
      if (phase !== "play") return;

      const isBust = pt > 21;
      if (!isBust) {
        const hitBtn = document.createElement("button");
        hitBtn.type = "button";
        hitBtn.className = "btn btn-primary btn-sm";
        hitBtn.textContent = "🎴 한 장 더 (Hit)";
        hitBtn.addEventListener("click", () => {
          if (deck.length > 0) playerHand.push(deck.pop());
          juiceSfx("flip");
          const nextPt = playerTotal();
          if (nextPt === 21) { msg = "정확히 21! 곧장 승부를 겨룹니다!"; standAndResolve(); return; }
          if (nextPt > 21 && modUses <= 0) { msg = `${nextPt}점으로 버스트되었습니다!`; finishAfterDelay(false); return; }
          if (nextPt > 21) { msg = `⚠️ ${nextPt}점! 지금 '숫자 변조(-2)'로 21 이하로 구출할 수 있습니다!`; }
          draw();
        });
        actEl.appendChild(hitBtn);

        const standBtn = document.createElement("button");
        standBtn.type = "button";
        standBtn.className = "btn btn-sm";
        standBtn.style.borderColor = skin.accent;
        standBtn.textContent = `⚖️ 승부 (${pt}점)`;
        standBtn.addEventListener("click", standAndResolve);
        actEl.appendChild(standBtn);

        if (playerHand.length === 2 && !doubledDown) {
          const dblBtn = document.createElement("button");
          dblBtn.type = "button";
          dblBtn.className = "btn btn-sm";
          dblBtn.style.borderColor = "#FACC15";
          dblBtn.textContent = "🔥 판돈 배팅 (승리 시 체력+2 & 대성공)";
          dblBtn.addEventListener("click", () => {
            doubledDown = true;
            if (deck.length > 0) playerHand.push(deck.pop());
            juiceSfx("parry");
            standAndResolve();
          });
          actEl.appendChild(dblBtn);
        }
      }

      if (peekUses > 0 && !revealed) {
        const peekBtn = document.createElement("button");
        peekBtn.type = "button";
        peekBtn.className = "btn btn-sm";
        peekBtn.textContent = `👁️ 패 투시 (${peekUses})`;
        peekBtn.addEventListener("click", () => {
          peekUses -= 1;
          revealed = true;
          const nextCard = deck[deck.length - 1];
          juiceSfx("lock");
          msg = `👁️ 투시 결과 — 딜러 총합 ${dealerTotal()} · 다음 덱 패 [${nextCard ? nextCard.label : "-"}]`;
          draw();
        });
        actEl.appendChild(peekBtn);
      }

      if (modUses > 0) {
        const plusBtn = document.createElement("button");
        plusBtn.type = "button";
        plusBtn.className = "btn btn-sm";
        plusBtn.textContent = "✒️ 변조 (+2)";
        plusBtn.addEventListener("click", () => {
          modUses -= 1;
          cheatMod += 2;
          juiceSfx("coin");
          msg = "만년필 잉크로 숫자 2를 덧그렸습니다!";
          draw();
        });
        const minusBtn = document.createElement("button");
        minusBtn.type = "button";
        minusBtn.className = "btn btn-sm";
        minusBtn.textContent = "✒️ 변조 (-2)";
        minusBtn.addEventListener("click", () => {
          modUses -= 1;
          cheatMod -= 2;
          juiceSfx("coin");
          msg = "숫자 2를 지워 냈습니다!";
          draw();
        });
        if (!isBust) actEl.appendChild(plusBtn);
        actEl.appendChild(minusBtn);
      }

      if (isBust && modUses <= 0) {
        finishAfterDelay(false);
      } else if (isBust) {
        const foldBtn = document.createElement("button");
        foldBtn.type = "button";
        foldBtn.className = "btn btn-danger btn-sm";
        foldBtn.textContent = "버스트 인정";
        foldBtn.addEventListener("click", () => finish(false));
        actEl.appendChild(foldBtn);
      }
    }

    function finishAfterDelay(won) {
      phase = "done";
      draw();
      setTimeout(() => finish(won), 550);
    }

    function cleanup() { ended = true; }

    function finish(won) {
      if (ended) return;
      ended = true;
      const pt = playerTotal();
      const dt = dealerTotal();
      const isGreat = won && (pt === 21 || doubledDown || (dt <= 21 && pt - dt >= 4));
      if (won && doubledDown) ns.State.applyStatDelta(state, 2, 0);
      const tier = !won ? "fail" : (isGreat ? "great" : "clear");
      presentOutcome(container, state, {
        gameId: "fate_draw",
        gameName: "심연의 21 · 타로 대결",
        tier,
        summary: won
          ? `내 점수 ${pt} 대 딜러 ${dt}!${doubledDown ? " 승부수로 체력 +2까지 챙겼습니다." : ""}`
          : `내 점수 ${pt} 대 딜러 ${dt}로 승부에서 밀렸습니다.`,
      }, onDone);
    }

    draw();
    return cleanup;
  }

  // 5. 일섬 공방 결투 (clash_timing) — 패링 / 회피역습 / 그로기 연격 보스전
  function runClashTiming(container, state, ctx, onDone) {
    const skin = juiceSkin(state);
    const act = juiceAct(state);
    const fx = makeFx();
    const hasBlade = hasPerk("perk_blade");
    const isCorrupt = Boolean(state.corruptionActiveThisChapter);
    const twistId = state.storyMemory && state.storyMemory.activeTwist ? state.storyMemory.activeTwist.id : "";
    const timingScale = (hasBlade ? 1.3 : 1) * (twistId === "blood_focus" ? 1.15 : 1) * (isCorrupt ? 1.2 : 1);

    let bossHp = 100;
    let timeLeft = 18;
    let hitsTaken = 0;
    let combo = 0;
    let groggySec = 0;
    let bonusInkDropped = false;
    let ended = false;

    const cycleDur = act >= 3 ? 1.25 : act === 2 ? 1.42 : 1.58;
    let attack = { kind: Math.random() < 0.6 ? "gold" : "red", t: 0, dur: cycleDur, resolved: false };
    let msg = "금빛 원이 모이면 [⚔️ 패링·베기], 붉은 경고엔 [💨 회피·역습]! 그로기 중엔 연타하세요!";

    container.innerHTML = `
      <h3 class="stage-heading">⚔️ 일섬 공방 결투 · ${skin.weapon}</h3>
      <p class="stage-sub" id="clash-sub">${msg}</p>
      <div class="arena-wrap" style="text-align:center;">
        <div class="arena-hud" id="clash-hud"></div>
        <canvas id="clash-canvas" width="460" height="220" style="display:block;width:100%;max-width:460px;height:auto;margin:8px auto;border:1px solid #2F4057;border-radius:8px;background:${skin.bg};touch-action:manipulation;"></canvas>
        <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;">
          <button type="button" class="btn btn-primary" id="clash-parry-btn" style="flex:1;min-width:140px;padding:12px;">⚔️ 패링 · 베기 (Space)</button>
          <button type="button" class="btn" id="clash-dodge-btn" style="flex:1;min-width:140px;padding:12px;border-color:${skin.sub};">💨 잔상 회피 · 역습 (Shift)</button>
        </div>
      </div>
    `;
    attachMute(container);

    const canvas = container.querySelector("#clash-canvas");
    const ctx2 = canvas.getContext("2d");
    const hud = container.querySelector("#clash-hud");
    const subEl = container.querySelector("#clash-sub");

    function nextAttack() {
      attack = { kind: Math.random() < 0.58 ? "gold" : "red", t: 0, dur: cycleDur, resolved: false };
    }

    function dealBoss(dmg, label, color) {
      bossHp = Math.max(0, bossHp - dmg);
      fx.burst(340, 115, color, 18, 170);
      fx.popup(340, 68, `${label} -${dmg}`, color);
      fx.shake(7, 130);
      if (bossHp <= 0) finish(true);
    }

    function heroHurt(reason) {
      hitsTaken += 1;
      combo = 0;
      juiceSfx("hit");
      fx.shake(10, 190);
      fx.flash(skin.danger, 0.3);
      fx.popup(115, 76, `${reason}!`, "#FCA5A5");
      if (hitsTaken >= 3) finish(false);
    }

    function doParry() {
      if (ended) return;
      if (groggySec > 0) {
        combo += 1;
        juiceSfx("slash", combo);
        dealBoss(9, "그로기 연격!", skin.accent);
        if (!bonusInkDropped && combo >= 6) {
          bonusInkDropped = true;
          ns.State.applyStatDelta(state, 0, 1);
          fx.popup(230, 46, "연격 6회! 영감 +1!", "#5EEAD4");
        }
        return;
      }
      if (attack.resolved) return;
      const ratio = attack.t / attack.dur;
      if (attack.kind === "red") {
        attack.resolved = true;
        heroHurt("가드 불가! 피격");
        nextAttack();
        return;
      }
      const dist = Math.abs(ratio - 0.8);
      if (dist <= 0.14 * timingScale) {
        attack.resolved = true;
        combo += 1;
        groggySec = 1.75;
        juiceSfx("parry", combo);
        fx.flash("#FDE047", 0.25);
        subEl.textContent = "⚡ 완벽 패링! 지금 1.7초간 적 그로기 — 아무 버튼이나 연타하세요!";
        dealBoss(38, "완벽 패링!!", "#FDE047");
      } else if (dist <= 0.28 * timingScale) {
        attack.resolved = true;
        combo += 1;
        juiceSfx("slash", combo);
        dealBoss(24, "방어 반격!", "#38BDF8");
        nextAttack();
      } else {
        attack.resolved = true;
        heroHurt("헛스윙 반격");
        nextAttack();
      }
    }

    function doDodge() {
      if (ended) return;
      if (groggySec > 0) {
        combo += 1;
        juiceSfx("slash", combo);
        dealBoss(9, "질풍 추격!", skin.sub);
        return;
      }
      if (attack.resolved) return;
      const ratio = attack.t / attack.dur;
      if (attack.kind === "red" && ratio >= 0.38 && ratio <= 0.96) {
        attack.resolved = true;
        combo += 1;
        juiceSfx("combo", combo);
        fx.flash(skin.sub, 0.2);
        dealBoss(34, "잔상 회피 역습!", skin.sub);
        nextAttack();
      } else if (attack.kind === "gold" && ratio >= 0.45 && ratio <= 0.96) {
        attack.resolved = true;
        juiceSfx("slash");
        dealBoss(14, "회피 찌르기", "#93C5FD");
        nextAttack();
      } else {
        attack.resolved = true;
        heroHurt("회피 실패");
        nextAttack();
      }
    }

    function onKey(e) {
      if (["Space", "KeyJ"].includes(e.code)) { e.preventDefault(); doParry(); }
      if (["ShiftLeft", "ShiftRight", "KeyK"].includes(e.code)) { e.preventDefault(); doDodge(); }
    }
    window.addEventListener("keydown", onKey);
    container.querySelector("#clash-parry-btn").addEventListener("click", doParry);
    container.querySelector("#clash-dodge-btn").addEventListener("click", doDodge);
    canvas.addEventListener("pointerdown", (e) => {
      const rect = canvas.getBoundingClientRect();
      if ((e.clientX - rect.left) / rect.width < 0.5) doParry();
      else doDodge();
    });

    let lastTs = typeof performance !== "undefined" ? performance.now() : Date.now();
    let rafId = null;

    function loop(now) {
      if (ended) return;
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;
      timeLeft -= dt;
      if (timeLeft <= 0) { finish(bossHp <= 25); return; }
      fx.update(dt);

      if (groggySec > 0) {
        groggySec = Math.max(0, groggySec - dt);
        if (groggySec === 0) {
          subEl.textContent = msg;
          nextAttack();
        }
      } else {
        attack.t += dt;
        if (attack.t >= attack.dur && !attack.resolved) {
          attack.resolved = true;
          heroHurt("방어 놓침");
          if (!ended) nextAttack();
        }
      }

      const w = canvas.width, h = canvas.height;
      ctx2.fillStyle = skin.bg;
      ctx2.fillRect(0, 0, w, h);
      fx.applyShake(ctx2);

      // 바닥선
      ctx2.strokeStyle = "#263549";
      ctx2.beginPath(); ctx2.moveTo(20, 178); ctx2.lineTo(w - 20, 178); ctx2.stroke();

      // 적 HP 바
      ctx2.fillStyle = "#1E293B";
      ctx2.fillRect(140, 16, 290, 14);
      ctx2.fillStyle = groggySec > 0 ? "#FACC15" : skin.danger;
      ctx2.fillRect(140, 16, 290 * (bossHp / 100), 14);

      // 영웅
      ctx2.beginPath(); ctx2.arc(110, 130, 22, 0, Math.PI * 2);
      ctx2.fillStyle = "#FBF9F3"; ctx2.fill();
      ctx2.strokeStyle = skin.accent; ctx2.lineWidth = 4; ctx2.stroke();
      ctx2.font = "bold 12px sans-serif"; ctx2.textAlign = "center"; ctx2.fillStyle = "#E2E8F0";
      ctx2.fillText("주인공", 110, 168);

      // 보스 실루엣
      const bx = 345, by = 115;
      ctx2.beginPath(); ctx2.arc(bx, by, 30, 0, Math.PI * 2);
      ctx2.fillStyle = groggySec > 0 ? "#475569" : "#2D1824"; ctx2.fill();
      ctx2.strokeStyle = groggySec > 0 ? "#FACC15" : skin.danger; ctx2.lineWidth = 4; ctx2.stroke();
      ctx2.fillStyle = "#FCA5A5";
      ctx2.fillText(groggySec > 0 ? "⚡ 그로기! 연타!" : "숙적", bx, 168);

      // 공격 텔레그래프 링
      if (groggySec <= 0) {
        const ratio = Math.min(1, attack.t / attack.dur);
        const col = attack.kind === "gold" ? "#FACC15" : "#EF4444";
        // 기준 타겟 원 (ratio 0.8 지점)
        ctx2.beginPath(); ctx2.arc(bx, by, 44, 0, Math.PI * 2);
        ctx2.strokeStyle = col; ctx2.lineWidth = 2; ctx2.globalAlpha = 0.45; ctx2.stroke(); ctx2.globalAlpha = 1;
        // 수축 링
        const r = Math.max(16, 118 - ratio * 92);
        ctx2.beginPath(); ctx2.arc(bx, by, r, 0, Math.PI * 2);
        ctx2.strokeStyle = col; ctx2.lineWidth = 5; ctx2.stroke();
        ctx2.fillStyle = col;
        ctx2.font = "bold 13px sans-serif";
        ctx2.fillText(attack.kind === "gold" ? "⚔️ 패링!" : "💨 회피!", 230, 108);
      }

      fx.draw(ctx2, w, h);
      fx.restoreShake(ctx2);

      hud.innerHTML = `<span>적 체력: <strong>${bossHp}%</strong></span><span>콤보: <strong style="color:${skin.accent};">${combo}x</strong></span><span>피격: <strong>${hitsTaken}/3</strong></span><span>남은 시간: <strong>${Math.ceil(timeLeft)}초</strong></span>`;
      rafId = requestAnimationFrame(loop);
    }

    function cleanup() {
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener("keydown", onKey);
    }

    function finish(won) {
      if (ended) return;
      ended = true;
      cleanup();
      const tier = !won ? "fail" : (hitsTaken === 0 ? "great" : "clear");
      presentOutcome(container, state, {
        gameId: "clash_timing",
        gameName: "일섬 공방 결투",
        tier,
        summary: won ? `화려한 패링과 회피 역습(${combo}연격)으로 적의 자세를 완전히 무너뜨렸습니다.` : "공방의 박자가 어긋나 적의 맹공에 무릎을 꿇었습니다.",
      }, onDone);
    }

    rafId = requestAnimationFrame(loop);
    return cleanup;
  }

  // 6. 탄막 반격 · 코어 격파 (bullet_dodge) — 스치기(Graze) 게이지 + 충격파 탄막 반사
  function runBulletDodge(container, state, ctx, onDone) {
    const W = 480, H = 300;
    const skin = juiceSkin(state);
    const act = juiceAct(state);
    const fx = makeFx();
    const hasBlade = hasPerk("perk_blade");
    const isCorrupt = Boolean(state.corruptionActiveThisChapter);

    let timeLeft = isCorrupt ? 11 : 13;
    let coreHp = 100;
    let shield = hasBlade ? 1 : 0;
    let hits = 0;
    let invulnMs = 0;
    let collectedDrops = 0;
    let grazeGauge = 55;
    let waveRing = null;
    let ended = false;

    const player = { x: W / 2, y: H - 48, r: 10, targetX: null, targetY: null };
    const keys = { up: false, down: false, left: false, right: false };
    const bullets = [];
    const allies = [];
    const drops = [
      { x: 95, y: 120, kind: "ink", got: false },
      { x: 385, y: 120, kind: "ink", got: false },
      { x: 240, y: 215, kind: "hp", got: false },
    ];

    container.innerHTML = `
      <h3 class="stage-heading">🔥 탄막 반격 · ${skin.target} 격파</h3>
      <p class="stage-sub">이동해 탄을 피하며 스치기(Graze)로 게이지를 모아 <strong>⚡ 충격파 반사(Space)</strong>로 적 탄막을 코어에 되돌려 쏘세요!</p>
      <div class="arena-wrap" style="text-align:center;">
        <div class="arena-hud" id="dodge-hud"></div>
        <canvas id="dodge-canvas" width="${W}" height="${H}" style="display:block;width:100%;max-width:480px;height:auto;margin:6px auto;border:1px solid #2F4057;border-radius:8px;background:${skin.bg};touch-action:none;"></canvas>
        <button type="button" class="btn btn-primary" id="dodge-pulse-btn" style="width:100%;max-width:300px;padding:11px;">⚡ 충격파 반사 (Space · 50% 이상)</button>
      </div>
    `;
    attachMute(container);

    const canvas = container.querySelector("#dodge-canvas");
    const ctx2 = canvas.getContext("2d");
    const hud = container.querySelector("#dodge-hud");
    const pulseBtn = container.querySelector("#dodge-pulse-btn");

    function triggerReflectPulse() {
      if (ended || grazeGauge < 50) return;
      grazeGauge = Math.max(0, grazeGauge - 50);
      invulnMs = Math.max(invulnMs, 650);
      waveRing = { x: player.x, y: player.y, r: 14, maxR: 170 };
      juiceSfx("boom");
      fx.shake(8, 150);
      let reflected = 0;
      for (let i = bullets.length - 1; i >= 0; i--) {
        const b = bullets[i];
        if (Math.hypot(b.x - player.x, b.y - player.y) < 165) {
          bullets.splice(i, 1);
          reflected += 1;
          allies.push({ x: b.x, y: b.y, vx: (W / 2 - b.x) * 0.05, vy: -8, dmg: 7 });
        }
      }
      if (reflected === 0) {
        allies.push({ x: player.x, y: player.y - 10, vx: (W / 2 - player.x) * 0.04, vy: -8, dmg: 18 });
      }
      fx.popup(player.x, player.y - 20, `반사 ${Math.max(1, reflected)}발!`, skin.accent);
    }

    function setPointer(e) {
      const rect = canvas.getBoundingClientRect();
      player.targetX = ((e.clientX - rect.left) / rect.width) * W;
      player.targetY = ((e.clientY - rect.top) / rect.height) * H;
    }
    let dragging = false;
    canvas.addEventListener("pointerdown", (e) => { dragging = true; setPointer(e); });
    canvas.addEventListener("pointermove", (e) => { if (dragging) setPointer(e); });
    window.addEventListener("pointerup", () => { dragging = false; player.targetX = null; player.targetY = null; });
    pulseBtn.addEventListener("click", triggerReflectPulse);

    function onKeyDown(e) {
      if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(e.code)) e.preventDefault();
      if (e.code === "Space") { triggerReflectPulse(); return; }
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

    let patternTick = 0;
    function fireCoreWave() {
      patternTick += 1;
      const cx = W / 2, cy = 42;
      if (patternTick % 3 === 0) {
        const count = act >= 3 ? 10 : 7;
        for (let i = 0; i < count; i++) {
          const ang = (Math.PI * 2 * i) / count + patternTick * 0.25;
          bullets.push({ x: cx, y: cy, vx: Math.cos(ang) * 2.4, vy: Math.sin(ang) * 2.4, r: 5.5, grazed: false });
        }
      } else {
        const baseAng = Math.atan2(player.y - cy, player.x - cx);
        [-0.28, 0, 0.28].forEach((off) => {
          bullets.push({ x: cx, y: cy, vx: Math.cos(baseAng + off) * 3.0, vy: Math.sin(baseAng + off) * 3.0, r: 5.5, grazed: false });
        });
      }
    }

    let spawnAcc = 0;
    let autoShotAcc = 0;
    let lastTs = typeof performance !== "undefined" ? performance.now() : Date.now();
    let rafId = null;

    function loop(now) {
      if (ended) return;
      const dtMs = now - lastTs;
      lastTs = now;
      const dt = Math.min(0.05, dtMs / 1000);
      const scale = Math.min(2.2, dtMs / 16.67);

      timeLeft -= dt;
      if (invulnMs > 0) invulnMs -= dtMs;
      fx.update(dt);

      spawnAcc += dtMs;
      if (spawnAcc >= (act >= 3 ? 650 : 780)) {
        spawnAcc = 0;
        fireCoreWave();
      }
      autoShotAcc += dtMs;
      if (autoShotAcc >= 380) {
        autoShotAcc = 0;
        allies.push({ x: player.x, y: player.y - 12, vx: (W / 2 - player.x) * 0.03, vy: -7, dmg: 3 });
      }

      if (player.targetX !== null) {
        const dx = player.targetX - player.x, dy = player.targetY - player.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 3) {
          const step = Math.min(dist, 4.6 * scale);
          player.x += (dx / dist) * step;
          player.y += (dy / dist) * step;
        }
      } else {
        let kx = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
        let ky = (keys.down ? 1 : 0) - (keys.up ? 1 : 0);
        if (kx && ky) { kx *= 0.707; ky *= 0.707; }
        player.x += kx * 4.0 * scale;
        player.y += ky * 4.0 * scale;
      }
      player.x = Math.max(14, Math.min(W - 14, player.x));
      player.y = Math.max(76, Math.min(H - 14, player.y));

      drops.forEach((d) => {
        if (!d.got && Math.hypot(player.x - d.x, player.y - d.y) < player.r + 12) {
          d.got = true;
          collectedDrops += 1;
          juiceSfx("coin");
          if (d.kind === "hp") {
            ns.State.applyStatDelta(state, 1, 0);
            fx.popup(d.x, d.y, "체력 +1!", "#34D399");
          } else {
            grazeGauge = Math.min(100, grazeGauge + 25);
            fx.popup(d.x, d.y, "방울 +게이지!", "#FACC15");
          }
        }
      });

      for (let i = allies.length - 1; i >= 0; i--) {
        const a = allies[i];
        a.x += a.vx * scale;
        a.y += a.vy * scale;
        if (Math.hypot(a.x - W / 2, a.y - 42) < 28) {
          coreHp = Math.max(0, coreHp - a.dmg);
          fx.burst(a.x, a.y, skin.accent, a.dmg >= 10 ? 12 : 4, 110);
          allies.splice(i, 1);
          if (coreHp <= 0) { finish(true, true); return; }
        } else if (a.y < -20) {
          allies.splice(i, 1);
        }
      }

      for (let i = bullets.length - 1; i >= 0; i--) {
        const b = bullets[i];
        b.x += b.vx * scale;
        b.y += b.vy * scale;
        if (b.x < -30 || b.x > W + 30 || b.y < -30 || b.y > H + 30) {
          bullets.splice(i, 1);
          continue;
        }
        const dist = Math.hypot(player.x - b.x, player.y - b.y);
        if (!b.grazed && dist < player.r + 22 && dist >= player.r + b.r) {
          b.grazed = true;
          grazeGauge = Math.min(100, grazeGauge + 8);
          fx.burst(b.x, b.y, skin.accent, 3, 60);
        }
        if (invulnMs <= 0 && dist < player.r + b.r - 1.5) {
          bullets.splice(i, 1);
          invulnMs = 950;
          juiceSfx("hit");
          fx.shake(7, 150);
          if (shield > 0) shield -= 1;
          else hits += 1;
        }
      }

      if (hits >= 3) { finish(false, false); return; }
      if (timeLeft <= 0) { finish(true, false); return; }

      ctx2.fillStyle = skin.bg;
      ctx2.fillRect(0, 0, W, H);
      fx.applyShake(ctx2);

      // 코어
      ctx2.fillStyle = "#1E293B"; ctx2.fillRect(W / 2 - 70, 8, 140, 8);
      ctx2.fillStyle = skin.danger; ctx2.fillRect(W / 2 - 70, 8, 140 * (coreHp / 100), 8);
      ctx2.beginPath(); ctx2.arc(W / 2, 42, 22, 0, Math.PI * 2);
      ctx2.fillStyle = "#3B1420"; ctx2.fill();
      ctx2.strokeStyle = skin.danger; ctx2.lineWidth = 3; ctx2.stroke();
      ctx2.fillStyle = "#FCA5A5"; ctx2.font = "bold 11px sans-serif"; ctx2.textAlign = "center";
      ctx2.fillText(`${skin.target} ${coreHp}%`, W / 2, 46);

      if (waveRing) {
        waveRing.r += 11 * scale;
        ctx2.beginPath(); ctx2.arc(waveRing.x, waveRing.y, waveRing.r, 0, Math.PI * 2);
        ctx2.strokeStyle = skin.accent; ctx2.lineWidth = 4; ctx2.stroke();
        if (waveRing.r >= waveRing.maxR) waveRing = null;
      }

      drops.forEach((d) => {
        if (d.got) return;
        ctx2.beginPath(); ctx2.arc(d.x, d.y, 9, 0, Math.PI * 2);
        ctx2.fillStyle = d.kind === "hp" ? "#34D399" : "#FACC15"; ctx2.fill();
      });
      allies.forEach((a) => {
        ctx2.beginPath(); ctx2.arc(a.x, a.y, a.dmg >= 10 ? 7 : 4, 0, Math.PI * 2);
        ctx2.fillStyle = skin.accent; ctx2.fill();
      });
      bullets.forEach((b) => {
        ctx2.beginPath(); ctx2.arc(b.x, b.y, b.r, 0, Math.PI * 2);
        ctx2.fillStyle = "#FB7185"; ctx2.fill();
      });

      ctx2.beginPath(); ctx2.arc(player.x, player.y, player.r, 0, Math.PI * 2);
      ctx2.fillStyle = invulnMs > 0 ? "#F28B82" : "#FBF9F3"; ctx2.fill();
      ctx2.strokeStyle = grazeGauge >= 50 ? skin.accent : "#64748B"; ctx2.lineWidth = 3; ctx2.stroke();

      fx.draw(ctx2, W, H);
      fx.restoreShake(ctx2);

      pulseBtn.disabled = grazeGauge < 50;
      hud.innerHTML = `<span>코어: <strong>${coreHp}%</strong></span><span>반사 게이지: <strong style="color:${skin.accent};">${Math.floor(grazeGauge)}%</strong></span><span>피격: <strong>${hits}/3</strong></span><span>시간: <strong>${Math.ceil(timeLeft)}초</strong></span>`;
      rafId = requestAnimationFrame(loop);
    }

    function cleanup() {
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    }

    function finish(survived, coreDestroyed) {
      if (ended) return;
      ended = true;
      cleanup();
      if (survived && (coreDestroyed || collectedDrops >= 2)) ns.State.applyStatDelta(state, 0, 1);
      const tier = !survived ? "fail" : ((coreDestroyed && hits <= 1) || hits === 0 ? "great" : "clear");
      presentOutcome(container, state, {
        gameId: "bullet_dodge",
        gameName: "탄막 반격 · 코어 격파",
        tier,
        summary: coreDestroyed
          ? `반사 충격파로 ${skin.target}를 산산이 부수고 영감(+1)을 거머쥐었습니다!`
          : survived ? `탄막 폭풍을 버텨 내며 ${collectedDrops}개의 방울을 회수했습니다.` : "쏟아지는 탄막을 피해 내지 못해 큰 충격을 입었습니다.",
      }, onDone);
    }

    rafId = requestAnimationFrame(loop);
    return cleanup;
  }

  // 7. 공명 금고 해정 (lockpick_dial) — 드래그/슬라이더/키로 주파수를 맞추고 파형 공명을 읽는 진짜 금고 해정
  function runLockpickDial(container, state, ctx, onDone) {
    const skin = juiceSkin(state);
    const fx = makeFx();
    const isCorrupt = Boolean(state.corruptionActiveThisChapter);
    const hasChronos = hasPerk("perk_chronos");
    const tol = 0.32 + (hasChronos ? 0.08 : 0) + (isCorrupt ? 0.08 : 0);

    let timeLeft = 28 + (hasChronos ? 8 : 0) + (isCorrupt ? 6 : 0) + Number(state._chapterTimeBonusSec || 0);
    let misses = 0;
    const maxMisses = 3;
    let unlocked = 0;
    let dialAngle = 0;
    let targetAngle = Math.PI * (0.4 + Math.random() * 1.4);
    let pulseSkipLeft = (hasChronos || isCorrupt || (state.stats && state.stats.wit >= 4)) ? 1 : 0;
    let ended = false;
    let rafId = null;
    let tickSoundCooldown = 0;

    container.innerHTML = `
      <h3 class="stage-heading">🔐 공명 금고 해정</h3>
      <p class="stage-sub">다이얼(슬라이더·드래그·◀▶)을 돌려 하단 파형과 진동이 <strong>황금 공명(100%)</strong>에 도달할 때 핀 고정!</p>
      <div class="arena-wrap" style="text-align:center;">
        <div class="arena-hud" id="lock-hud"></div>
        <canvas id="lock-canvas" width="340" height="235" style="display:block;width:100%;max-width:340px;height:auto;margin:6px auto;border:1px solid #2F4057;border-radius:8px;background:${skin.bg};touch-action:none;"></canvas>
        <input id="lock-slider" type="range" min="0" max="628" value="0" style="width:100%;max-width:320px;margin:8px auto;display:block;accent-color:${skin.accent};">
        <div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap;margin-top:6px;">
          <button type="button" class="btn btn-sm" id="lock-left-btn">◀ 좌회전</button>
          <button type="button" class="btn btn-primary" id="lock-pin-btn" style="min-width:165px;">🔓 핀 밀어 넣기 (Space)</button>
          <button type="button" class="btn btn-sm" id="lock-right-btn">우회전 ▶</button>
          ${pulseSkipLeft > 0 ? `<button type="button" class="btn btn-sm" id="lock-skip-btn" style="border-color:${skin.sub};">⚡ 강제 해정 (${pulseSkipLeft})</button>` : ""}
        </div>
      </div>
    `;
    attachMute(container);

    const canvas = container.querySelector("#lock-canvas");
    const ctx2 = canvas.getContext("2d");
    const hud = container.querySelector("#lock-hud");
    const slider = container.querySelector("#lock-slider");
    const skipBtn = container.querySelector("#lock-skip-btn");

    function angleDist() {
      return Math.abs(Math.atan2(Math.sin(dialAngle - targetAngle), Math.cos(dialAngle - targetAngle)));
    }

    function rotateBy(rad) {
      if (ended) return;
      dialAngle = (dialAngle + rad + Math.PI * 2) % (Math.PI * 2);
      slider.value = String(Math.round(dialAngle * 100));
      if (tickSoundCooldown <= 0) {
        juiceSfx("click", Math.max(0, (1 - angleDist() / Math.PI) * 5));
        tickSoundCooldown = 0.08;
      }
    }

    function advancePin() {
      unlocked += 1;
      juiceSfx("lock");
      fx.burst(170, 92, "#5EEAD4", 18, 130);
      fx.popup(170, 56, `핀 ${unlocked}/3 해제!`, "#5EEAD4");
      if (unlocked >= 3) { finish(true); return; }
      targetAngle = (dialAngle + Math.PI * (0.45 + Math.random() * 1.1)) % (Math.PI * 2);
    }

    function tryLock() {
      if (ended || unlocked >= 3) return;
      if (angleDist() <= tol) {
        advancePin();
      } else {
        misses += 1;
        juiceSfx("hit");
        fx.shake(6, 130);
        fx.popup(170, 62, "핀 미끄러짐!", "#FCA5A5");
        if (misses > maxMisses) finish(false);
      }
    }

    if (skipBtn) {
      skipBtn.addEventListener("click", () => {
        if (ended || pulseSkipLeft <= 0) return;
        pulseSkipLeft -= 1;
        skipBtn.disabled = true;
        advancePin();
      });
    }

    slider.addEventListener("input", () => {
      dialAngle = Number(slider.value) / 100;
      if (tickSoundCooldown <= 0) {
        juiceSfx("click", Math.max(0, (1 - angleDist() / Math.PI) * 5));
        tickSoundCooldown = 0.09;
      }
    });

    let draggingDial = false;
    canvas.addEventListener("pointerdown", (e) => { draggingDial = true; setDialFromPointer(e); });
    canvas.addEventListener("pointermove", (e) => { if (draggingDial) setDialFromPointer(e); });
    window.addEventListener("pointerup", () => { draggingDial = false; });
    function setDialFromPointer(e) {
      const rect = canvas.getBoundingClientRect();
      const px = ((e.clientX - rect.left) / rect.width) * canvas.width;
      const py = ((e.clientY - rect.top) / rect.height) * canvas.height;
      dialAngle = (Math.atan2(py - 92, px - 170) + Math.PI * 2) % (Math.PI * 2);
      slider.value = String(Math.round(dialAngle * 100));
    }

    container.querySelector("#lock-left-btn").addEventListener("click", () => rotateBy(-0.18));
    container.querySelector("#lock-right-btn").addEventListener("click", () => rotateBy(0.18));
    container.querySelector("#lock-pin-btn").addEventListener("click", tryLock);

    function onKey(e) {
      if (["Space", "ArrowLeft", "ArrowRight"].includes(e.code)) e.preventDefault();
      if (e.code === "Space") tryLock();
      else if (e.code === "ArrowLeft" || e.code === "KeyA") rotateBy(-0.14);
      else if (e.code === "ArrowRight" || e.code === "KeyD") rotateBy(0.14);
    }
    window.addEventListener("keydown", onKey);

    let lastTs = typeof performance !== "undefined" ? performance.now() : Date.now();
    function loop(now) {
      if (ended) return;
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;
      timeLeft -= dt;
      if (tickSoundCooldown > 0) tickSoundCooldown -= dt;
      fx.update(dt);
      if (timeLeft <= 0) { finish(false); return; }

      const dist = angleDist();
      const resonance = Math.max(0, Math.round((1 - dist / Math.PI) * 100));
      const inSweet = dist <= tol;

      const w = canvas.width, h = canvas.height;
      ctx2.fillStyle = skin.bg;
      ctx2.fillRect(0, 0, w, h);
      fx.applyShake(ctx2);

      // 다이얼 원형 본체
      const cx = 170, cy = 92, r = 64;
      ctx2.beginPath(); ctx2.arc(cx, cy, r, 0, Math.PI * 2);
      ctx2.strokeStyle = inSweet ? "#FACC15" : "#334155";
      ctx2.lineWidth = inSweet ? 8 : 5;
      ctx2.stroke();

      for (let i = 0; i < 12; i++) {
        const a = (Math.PI * 2 * i) / 12;
        ctx2.beginPath();
        ctx2.moveTo(cx + Math.cos(a) * (r - 10), cy + Math.sin(a) * (r - 10));
        ctx2.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
        ctx2.strokeStyle = "#475569"; ctx2.lineWidth = 2; ctx2.stroke();
      }

      // 다이얼 바늘
      const nx = cx + Math.cos(dialAngle) * (r - 4);
      const ny = cy + Math.sin(dialAngle) * (r - 4);
      ctx2.beginPath(); ctx2.moveTo(cx, cy); ctx2.lineTo(nx, ny);
      ctx2.strokeStyle = inSweet ? "#5EEAD4" : skin.accent; ctx2.lineWidth = 4; ctx2.stroke();
      ctx2.beginPath(); ctx2.arc(nx, ny, 7, 0, Math.PI * 2);
      ctx2.fillStyle = inSweet ? "#5EEAD4" : "#FDE047"; ctx2.fill();

      // 하단 실시간 오실로스코프 파형 (공명이 높을수록 금빛 강진폭!)
      ctx2.strokeStyle = inSweet ? "#5EEAD4" : (resonance >= 75 ? "#FACC15" : "#475569");
      ctx2.lineWidth = inSweet ? 3 : 2;
      ctx2.beginPath();
      const amp = 4 + (resonance / 100) * 26;
      const tNow = now * 0.012;
      for (let x = 20; x <= w - 20; x += 6) {
        const y = 198 + Math.sin(x * (0.04 + resonance * 0.0008) + tNow) * amp;
        if (x === 20) ctx2.moveTo(x, y);
        else ctx2.lineTo(x, y);
      }
      ctx2.stroke();
      ctx2.fillStyle = inSweet ? "#5EEAD4" : "#9FB0C4";
      ctx2.font = "bold 12px sans-serif"; ctx2.textAlign = "center";
      ctx2.fillText(inSweet ? "★ 공명 일치! 지금 핀을 누르세요!" : `공명도 ${resonance}%`, cx, 174);

      fx.draw(ctx2, w, h);
      fx.restoreShake(ctx2);

      hud.innerHTML = `<span>핀 해제: <strong>${unlocked}/3</strong></span><span>공명도: <strong style="color:${inSweet ? "#5EEAD4" : skin.accent};">${resonance}%</strong></span><span>실수: <strong>${misses}/${maxMisses}</strong></span><span>시간: <strong>${Math.ceil(timeLeft)}초</strong></span>`;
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
        gameName: "공명 금고 해정",
        tier,
        summary: cleared ? "미세한 파형 공명을 읽어 내 3중 금고를 완벽히 열었습니다." : "핀 위치가 어긋나 자물쇠 내부 잠금이 걸리고 말았습니다.",
      }, onDone);
    }

    rafId = requestAnimationFrame(loop);
    return cleanup;
  }

  // 8. (신규) 결계 급소 연쇄 격파 (ward_shatter) — 모바일/마우스 직관 리듬 타겟 브레이커
  function runWardShatter(container, state, ctx, onDone) {
    const W = 460, H = 270;
    const skin = juiceSkin(state);
    const act = juiceAct(state);
    const fx = makeFx();
    const isCorrupt = Boolean(state.corruptionActiveThisChapter);

    let timeLeft = 12.5 + (isCorrupt ? 2 : 0);
    let score = 0;
    let combo = 0;
    let ended = false;
    const targets = [];

    container.innerHTML = `
      <h3 class="stage-heading">💥 결계 급소 연쇄 격파</h3>
      <p class="stage-sub">수축하는 고리가 안쪽 원에 겹칠 때 터치·클릭해 급소를 깨뜨리세요! 💀 함정은 누르지 마세요 (10점↑ 돌파 · 17점↑ 대성공)</p>
      <div class="arena-wrap" style="text-align:center;">
        <div class="arena-hud" id="ward-hud"></div>
        <canvas id="ward-canvas" width="${W}" height="${H}" style="display:block;width:100%;max-width:460px;height:auto;margin:6px auto;border:1px solid #2F4057;border-radius:8px;background:${skin.bg};touch-action:none;cursor:crosshair;"></canvas>
      </div>
    `;
    attachMute(container);

    const canvas = container.querySelector("#ward-canvas");
    const ctx2 = canvas.getContext("2d");
    const hud = container.querySelector("#ward-hud");

    function spawnTarget() {
      const rRoll = Math.random();
      const kind = rRoll < 0.18 ? "trap" : (rRoll < 0.36 ? "armor" : "normal");
      targets.push({
        x: 52 + Math.random() * (W - 104),
        y: 48 + Math.random() * (H - 96),
        r: 22,
        ring: 48,
        speed: act >= 3 ? 32 : act === 2 ? 27 : 23,
        kind,
        hp: kind === "armor" ? 2 : 1,
      });
    }

    spawnTarget();
    spawnTarget();

    canvas.addEventListener("pointerdown", (e) => {
      if (ended) return;
      const rect = canvas.getBoundingClientRect();
      const px = ((e.clientX - rect.left) / rect.width) * W;
      const py = ((e.clientY - rect.top) / rect.height) * H;
      for (let i = targets.length - 1; i >= 0; i--) {
        const tg = targets[i];
        if (Math.hypot(px - tg.x, py - tg.y) <= tg.r + 16) {
          if (tg.kind === "trap") {
            combo = 0;
            score = Math.max(0, score - 2);
            juiceSfx("hit");
            fx.shake(7, 130);
            fx.popup(tg.x, tg.y, "함정 -2!", "#FCA5A5");
            targets.splice(i, 1);
            return;
          }
          tg.hp -= 1;
          if (tg.hp > 0) {
            juiceSfx("click");
            fx.burst(tg.x, tg.y, "#FACC15", 8, 90);
            fx.popup(tg.x, tg.y, "한 번 더!", "#FACC15");
            return;
          }
          const perfectWin = hasPerk("perk_ward_eye") ? 14.5 : 10;
          const isPerfect = Math.abs(tg.ring - tg.r) <= perfectWin;
          const pts = tg.kind === "armor" ? 3 : (isPerfect ? 2 : 1);
          score += pts;
          combo += 1;
          if (tg.kind === "armor") ns.State.applyStatDelta(state, 1, 0);
          juiceSfx(isPerfect ? "parry" : "slash", combo);
          fx.burst(tg.x, tg.y, tg.kind === "armor" ? "#34D399" : skin.accent, 14, 150);
          fx.popup(tg.x, tg.y, `${isPerfect ? "PERFECT" : "GOOD"} +${pts}${tg.kind === "armor" ? " (체력+1)" : ""}`, skin.accent);
          targets.splice(i, 1);
          return;
        }
      }
    });

    let spawnAcc = 0;
    let lastTs = typeof performance !== "undefined" ? performance.now() : Date.now();
    let rafId = null;

    function loop(now) {
      if (ended) return;
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;
      timeLeft -= dt;
      if (timeLeft <= 0) { finish(); return; }
      fx.update(dt);

      spawnAcc += dt;
      if (spawnAcc >= (act >= 3 ? 0.65 : 0.78) && targets.length < 5) {
        spawnAcc = 0;
        spawnTarget();
      }

      for (let i = targets.length - 1; i >= 0; i--) {
        const tg = targets[i];
        tg.ring -= tg.speed * dt;
        if (tg.ring <= 6) {
          targets.splice(i, 1);
          if (tg.kind !== "trap") combo = 0;
        }
      }

      ctx2.fillStyle = skin.bg;
      ctx2.fillRect(0, 0, W, H);
      fx.applyShake(ctx2);

      targets.forEach((tg) => {
        ctx2.beginPath();
        ctx2.arc(tg.x, tg.y, Math.max(4, tg.ring), 0, Math.PI * 2);
        ctx2.strokeStyle = tg.kind === "trap" ? "#EF4444" : "#FACC15";
        ctx2.lineWidth = 2.5;
        ctx2.stroke();

        ctx2.beginPath();
        ctx2.arc(tg.x, tg.y, tg.r, 0, Math.PI * 2);
        ctx2.fillStyle = tg.kind === "trap" ? "rgba(239,68,68,0.28)" : (tg.kind === "armor" ? "rgba(52,211,153,0.3)" : "rgba(56,189,248,0.24)");
        ctx2.fill();
        ctx2.strokeStyle = tg.kind === "trap" ? "#EF4444" : (tg.kind === "armor" ? "#34D399" : skin.accent);
        ctx2.lineWidth = 3;
        ctx2.stroke();

        ctx2.fillStyle = "#FBF9F3";
        ctx2.font = "bold 14px sans-serif";
        ctx2.textAlign = "center";
        ctx2.fillText(tg.kind === "trap" ? "💀" : (tg.kind === "armor" ? `🛡️${tg.hp}` : "✦"), tg.x, tg.y + 5);
      });

      fx.draw(ctx2, W, H);
      fx.restoreShake(ctx2);

      hud.innerHTML = `<span>점수: <strong>${score}점</strong></span><span>콤보: <strong style="color:${skin.accent};">${combo}x</strong></span><span>남은 시간: <strong>${Math.ceil(timeLeft)}초</strong></span>`;
      rafId = requestAnimationFrame(loop);
    }

    function cleanup() { if (rafId) cancelAnimationFrame(rafId); }

    function finish() {
      if (ended) return;
      ended = true;
      cleanup();
      const tier = score < 10 ? "fail" : (score >= 17 ? "great" : "clear");
      presentOutcome(container, state, {
        gameId: "ward_shatter",
        gameName: "결계 급소 연쇄 격파",
        tier,
        summary: score >= 10 ? `${score}점의 정확한 급소 연타로 적의 결계를 산산이 부수었습니다.` : `${score}점에 그쳐 결계의 핵심을 완전히 꺾지 못했습니다.`,
      }, onDone);
    }

    rafId = requestAnimationFrame(loop);
    return cleanup;
  }

  // 9. (신규) 삼연 결계 요격전 (lane_defense) — 3개 레인 공격 + 전열 필살기
  function runLaneDefense(container, state, ctx, onDone) {
    const W = 450, H = 285;
    const laneXs = [W * 0.2, W * 0.5, W * 0.8];
    const skin = juiceSkin(state);
    const act = juiceAct(state);
    const fx = makeFx();

    let timeLeft = 12.5;
    let breaches = 0;
    let kills = 0;
    let fury = hasPerk("perk_ward_eye") ? 65 : 40;
    let ended = false;
    const shots = [];
    const foes = [];

    container.innerHTML = `
      <h3 class="stage-heading">⚡ 삼연 결계 요격전</h3>
      <p class="stage-sub">3개의 선로로 돌진하는 적을 각 레인(A/S/D · ◀▼▶ · 레인 터치)으로 요격하세요! 게이지 100% 시 <strong>🔥 전열 일소(Space)</strong>!</p>
      <div class="arena-wrap" style="text-align:center;">
        <div class="arena-hud" id="lane-hud"></div>
        <canvas id="lane-canvas" width="${W}" height="${H}" style="display:block;width:100%;max-width:450px;height:auto;margin:6px auto;border:1px solid #2F4057;border-radius:8px;background:${skin.bg};touch-action:manipulation;"></canvas>
        <div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap;margin-top:6px;">
          <button type="button" class="btn btn-sm" data-lane="0" style="flex:1;min-width:80px;">1열 요격 (◀/A)</button>
          <button type="button" class="btn btn-sm" data-lane="1" style="flex:1;min-width:80px;">2열 요격 (▼/S)</button>
          <button type="button" class="btn btn-sm" data-lane="2" style="flex:1;min-width:80px;">3열 요격 (▶/D)</button>
          <button type="button" class="btn btn-primary btn-sm" id="lane-ult-btn" disabled>🔥 전열 일소 (${fury}%)</button>
        </div>
      </div>
    `;
    attachMute(container);

    const canvas = container.querySelector("#lane-canvas");
    const ctx2 = canvas.getContext("2d");
    const hud = container.querySelector("#lane-hud");
    const ultBtn = container.querySelector("#lane-ult-btn");

    function fireLane(laneIdx) {
      if (ended) return;
      juiceSfx("slash");
      shots.push({ lane: laneIdx, x: laneXs[laneIdx], y: H - 36, r: 9 });
      fx.burst(laneXs[laneIdx], H - 38, skin.accent, 5, 70);
    }

    function triggerUlt() {
      if (ended || fury < 100) return;
      fury = 0;
      juiceSfx("boom");
      fx.shake(10, 200);
      fx.flash(skin.accent, 0.35);
      for (let i = foes.length - 1; i >= 0; i--) {
        const f = foes[i];
        fx.burst(laneXs[f.lane], f.y, skin.accent, 14, 150);
        kills += 1;
      }
      foes.length = 0;
      fx.popup(W / 2, H / 2, "전열 일소!!", "#FDE047");
    }

    container.querySelectorAll("[data-lane]").forEach((b) => {
      b.addEventListener("click", () => fireLane(Number(b.getAttribute("data-lane"))));
    });
    ultBtn.addEventListener("click", triggerUlt);
    canvas.addEventListener("pointerdown", (e) => {
      const rect = canvas.getBoundingClientRect();
      const rx = (e.clientX - rect.left) / rect.width;
      if (rx < 0.34) fireLane(0);
      else if (rx < 0.67) fireLane(1);
      else fireLane(2);
    });

    function onKey(e) {
      if (["ArrowLeft", "ArrowDown", "ArrowRight", "Space"].includes(e.code)) e.preventDefault();
      if (e.code === "ArrowLeft" || e.code === "KeyA" || e.code === "Digit1") fireLane(0);
      if (e.code === "ArrowDown" || e.code === "KeyS" || e.code === "Digit2") fireLane(1);
      if (e.code === "ArrowRight" || e.code === "KeyD" || e.code === "Digit3") fireLane(2);
      if (e.code === "Space") triggerUlt();
    }
    window.addEventListener("keydown", onKey);

    let spawnAcc = 0;
    let lastTs = typeof performance !== "undefined" ? performance.now() : Date.now();
    let rafId = null;

    function loop(now) {
      if (ended) return;
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;
      timeLeft -= dt;
      if (timeLeft <= 0) { finish(true); return; }
      fx.update(dt);

      spawnAcc += dt;
      if (spawnAcc >= (act >= 3 ? 0.52 : act === 2 ? 0.62 : 0.72)) {
        spawnAcc = 0;
        const lane = Math.floor(Math.random() * 3);
        const r = Math.random();
        const kind = r < 0.16 ? "gold" : (r < 0.42 ? "heavy" : "normal");
        foes.push({
          lane,
          y: -14,
          spd: (kind === "gold" ? 135 : kind === "heavy" ? 78 : 104) + act * 10,
          hp: kind === "heavy" ? 2 : 1,
          kind,
        });
      }

      for (let i = shots.length - 1; i >= 0; i--) {
        const s = shots[i];
        s.y -= 440 * dt;
        if (s.y < -20) { shots.splice(i, 1); continue; }
        for (let j = foes.length - 1; j >= 0; j--) {
          const f = foes[j];
          if (f.lane === s.lane && Math.abs(f.y - s.y) < 22) {
            shots.splice(i, 1);
            f.hp -= 1;
            if (f.hp <= 0) {
              kills += 1;
              fury = Math.min(100, fury + (f.kind === "gold" ? 30 : 18));
              if (f.kind === "gold") {
                ns.State.applyStatDelta(state, 0, 1);
                fx.popup(laneXs[f.lane], f.y, "황금 적! 영감 +1", "#FACC15");
                juiceSfx("coin");
              } else {
                juiceSfx("parry", kills % 5);
              }
              fx.burst(laneXs[f.lane], f.y, f.kind === "gold" ? "#FACC15" : skin.accent, 12, 130);
              foes.splice(j, 1);
            } else {
              juiceSfx("click");
              fx.burst(laneXs[f.lane], f.y, "#94A3B8", 6, 80);
            }
            break;
          }
        }
      }

      for (let j = foes.length - 1; j >= 0; j--) {
        const f = foes[j];
        f.y += f.spd * dt;
        if (f.y >= H - 24) {
          foes.splice(j, 1);
          breaches += 1;
          juiceSfx("hit");
          fx.shake(8, 150);
          fx.flash(skin.danger, 0.25);
          if (breaches >= 3) { finish(false); return; }
        }
      }

      ctx2.fillStyle = skin.bg;
      ctx2.fillRect(0, 0, W, H);
      fx.applyShake(ctx2);

      // 3개 레인 가이드
      laneXs.forEach((lx, idx) => {
        ctx2.fillStyle = "rgba(255,255,255,0.03)";
        ctx2.fillRect(lx - 48, 0, 96, H);
        ctx2.strokeStyle = "#263549";
        ctx2.strokeRect(lx - 48, 0, 96, H);
        ctx2.beginPath(); ctx2.arc(lx, H - 22, 13, 0, Math.PI * 2);
        ctx2.fillStyle = skin.accent; ctx2.fill();
        ctx2.fillStyle = "#0F1722"; ctx2.font = "bold 11px sans-serif"; ctx2.textAlign = "center";
        ctx2.fillText(String(idx + 1), lx, H - 18);
      });

      shots.forEach((s) => {
        ctx2.fillStyle = skin.accent;
        ctx2.fillRect(s.x - 4, s.y - 12, 8, 22);
      });

      foes.forEach((f) => {
        const fxX = laneXs[f.lane];
        ctx2.beginPath();
        ctx2.arc(fxX, f.y, f.kind === "heavy" ? 17 : 13, 0, Math.PI * 2);
        ctx2.fillStyle = f.kind === "gold" ? "#FACC15" : (f.kind === "heavy" ? "#9333EA" : skin.danger);
        ctx2.fill();
        ctx2.fillStyle = "#FBF9F3";
        ctx2.font = "bold 12px sans-serif"; ctx2.textAlign = "center";
        ctx2.fillText(f.kind === "heavy" ? `🛡️${f.hp}` : (f.kind === "gold" ? "💰" : "👾"), fxX, f.y + 4);
      });

      fx.draw(ctx2, W, H);
      fx.restoreShake(ctx2);

      ultBtn.disabled = fury < 100;
      ultBtn.textContent = fury >= 100 ? "🔥 전열 일소 발동! (Space)" : `🔥 전열 일소 (${fury}%)`;
      hud.innerHTML = `<span>격파: <strong>${kills}</strong></span><span>게이지: <strong style="color:${skin.accent};">${fury}%</strong></span><span>돌파 허용: <strong>${breaches}/3</strong></span><span>시간: <strong>${Math.ceil(timeLeft)}초</strong></span>`;
      rafId = requestAnimationFrame(loop);
    }

    function cleanup() {
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener("keydown", onKey);
    }

    function finish(won) {
      if (ended) return;
      ended = true;
      cleanup();
      const tier = !won ? "fail" : (breaches === 0 && kills >= 10 ? "great" : "clear");
      presentOutcome(container, state, {
        gameId: "lane_defense",
        gameName: "삼연 결계 요격전",
        tier,
        summary: won ? `3개 전선에서 적 ${kills}기를 격파하며 한 치도 뚫리지 않았습니다.` : "전선이 3회 돌파당하며 후방으로 밀려났습니다.",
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
    runWardShatter,
    runLaneDefense,
    generateDfsMaze,
    buildSolvablePipes,
  };
})(window.Inkbound);
