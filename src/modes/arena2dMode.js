// 모드 2: 2D 현실 강림 스테이지 (비밀 원고 파편 + 후반 봉인 석판 + 유물 연동)
window.Inkbound = window.Inkbound || {};

(function (ns) {
  const COLS = 15;
  const ROWS = 11;
  const TILE = 40;

  function buildReachableMap(rngSeed, hazardCount, fragmentCount, includeSealPlate) {
    let seed = rngSeed || 1337;
    function rand() {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    }

    for (let attempt = 0; attempt < 25; attempt++) {
      const grid = [];
      for (let r = 0; r < ROWS; r++) {
        const row = [];
        for (let c = 0; c < COLS; c++) {
          row.push(r === 0 || r === ROWS - 1 || c === 0 || c === COLS - 1 ? 1 : 0);
        }
        grid.push(row);
      }

      const pillarCount = 14;
      for (let i = 0; i < pillarCount; i++) {
        const r = 1 + Math.floor(rand() * (ROWS - 2));
        const c = 2 + Math.floor(rand() * (COLS - 4));
        if ((r === 5 && c <= 2) || (r === 5 && c >= COLS - 3)) continue;
        grid[r][c] = 1;
      }

      const visited = Array.from({ length: ROWS }, () => Array(COLS).fill(false));
      const queue = [[5, 1]];
      visited[5][1] = true;
      const openCells = [];
      while (queue.length > 0) {
        const [cr, cc] = queue.shift();
        if (!(cr === 5 && cc === 1) && !(cr === 5 && cc === COLS - 2)) {
          openCells.push([cr, cc]);
        }
        const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
        for (let i = 0; i < dirs.length; i++) {
          const nr = cr + dirs[i][0];
          const nc = cc + dirs[i][1];
          if (nr >= 1 && nr < ROWS - 1 && nc >= 1 && nc < COLS - 1 && grid[nr][nc] === 0 && !visited[nr][nc]) {
            visited[nr][nc] = true;
            queue.push([nr, nc]);
          }
        }
      }

      if (!visited[5][COLS - 2] || openCells.length < fragmentCount + hazardCount + 10) {
        continue;
      }

      for (let i = openCells.length - 1; i > 0; i--) {
        const j = Math.floor(rand() * (i + 1));
        const tmp = openCells[i];
        openCells[i] = openCells[j];
        openCells[j] = tmp;
      }

      const fragments = openCells.slice(0, fragmentCount).map(([r, c]) => ({
        x: c * TILE + TILE / 2,
        y: r * TILE + TILE / 2,
        collected: false,
      }));

      const secretCell = openCells[fragmentCount];
      const secretFragment = {
        x: secretCell[1] * TILE + TILE / 2,
        y: secretCell[0] * TILE + TILE / 2,
        collected: false,
      };

      const sealCell = openCells[fragmentCount + 1];
      const sealPlate = includeSealPlate
        ? { x: sealCell[1] * TILE + TILE / 2, y: sealCell[0] * TILE + TILE / 2, activated: false }
        : null;

      const hazardStart = fragmentCount + 2;
      const hazards = openCells.slice(hazardStart, hazardStart + hazardCount).map(([r, c]) => ({
        r,
        c,
        x: c * TILE + TILE / 2,
        y: r * TILE + TILE / 2,
      }));

      const enemySpawns = openCells.filter(([_, c]) => c >= 5).slice(0, 6);
      return { grid, fragments, secretFragment, sealPlate, hazards, enemySpawns };
    }

    const grid = Array.from({ length: ROWS }, (_, r) =>
      Array.from({ length: COLS }, (_, c) =>
        r === 0 || r === ROWS - 1 || c === 0 || c === COLS - 1 ? 1 : 0
      )
    );
    return {
      grid,
      fragments: [
        { x: 4 * TILE + 20, y: 2 * TILE + 20, collected: false },
        { x: 7 * TILE + 20, y: 8 * TILE + 20, collected: false },
        { x: 10 * TILE + 20, y: 3 * TILE + 20, collected: false },
      ],
      secretFragment: { x: 8 * TILE + 20, y: 2 * TILE + 20, collected: false },
      sealPlate: includeSealPlate ? { x: 6 * TILE + 20, y: 5 * TILE + 20, activated: false } : null,
      hazards: [{ r: 5, c: 8, x: 8 * TILE + 20, y: 5 * TILE + 20 }],
      enemySpawns: [[2, 10], [8, 10], [5, 11]],
    };
  }

  function render(container, state, card, onComplete) {
    const cfg = card.arenaConfig || {};
    const chNo = state.currentChapterNo || state.chapterIndex + 1;
    const includeSealPlate = chNo >= 5;
    const hasLuminous = ns.State.hasRelic(state, "luminous_ink");
    const pulseMaxCooldown = hasLuminous ? 2400 : 3400;

    const palette = state.themePalette || {
      bg: "#151924",
      wall: "#313A4F",
      accent: "#C69C47",
      enemy: "#A63A3A",
    };

    const fragmentTarget = Number(cfg.fragmentCount || 3);
    const hazardTarget = Number(cfg.hazardCount || 3);
    const enemyTarget = Number(cfg.enemyCount || 3);
    const timeLimit = Number(cfg.timeLimitSec || 42);
    const enemySpeed = Number(cfg.enemySpeed || 1.5);

    const mapData = buildReachableMap(
      Date.now() % 100000 + chNo * 97,
      hazardTarget,
      fragmentTarget,
      includeSealPlate
    );

    container.innerHTML = "";

    const heading = document.createElement("h3");
    heading.className = "stage-heading";
    heading.textContent = `2D 현실 강림 · ${cfg.mapTheme || card.title}`;
    container.appendChild(heading);

    const sub = document.createElement("p");
    sub.className = "stage-sub";
    sub.textContent = `${cfg.objectiveText || "원고 파편을 모아 탈출 관문으로 이동하세요"}${includeSealPlate ? " (청록 봉인 석판도 밟아 해제해야 합니다)" : ""} · 보라색 비밀 파편은 영감+1 보너스!`;
    container.appendChild(sub);

    const wrap = document.createElement("div");
    wrap.className = "arena-wrap";

    const hud = document.createElement("div");
    hud.className = "arena-hud";
    wrap.appendChild(hud);

    const canvas = document.createElement("canvas");
    canvas.id = "arena-canvas";
    canvas.width = COLS * TILE;
    canvas.height = ROWS * TILE;
    wrap.appendChild(canvas);

    const touchRow = document.createElement("div");
    touchRow.className = "touch-controls";
    touchRow.innerHTML = `
      <div class="dpad">
        <button type="button" class="btn btn-sm up" data-dir="up">▲</button>
        <button type="button" class="btn btn-sm left" data-dir="left">◀</button>
        <button type="button" class="btn btn-sm down" data-dir="down">▼</button>
        <button type="button" class="btn btn-sm right" data-dir="right">▶</button>
      </div>
      <div style="display:flex;gap:8px;align-items:center;">
        <button type="button" class="btn btn-primary" id="arena-pulse-btn">✒ 잉크 충격파 (Space)</button>
      </div>
    `;
    wrap.appendChild(touchRow);
    container.appendChild(wrap);

    const ctx = canvas.getContext("2d");
    const keys = { up: false, down: false, left: false, right: false };
    const player = {
      x: 1 * TILE + TILE / 2,
      y: 5 * TILE + TILE / 2,
      radius: 12,
      speed: hasLuminous ? 3.3 : 2.75,
      invulnMs: 0,
      hitsTaken: 0,
    };
    const exitPos = { x: (COLS - 2) * TILE + TILE / 2, y: 5 * TILE + TILE / 2 };

    const enemies = [];
    for (let i = 0; i < enemyTarget; i++) {
      const sp = mapData.enemySpawns[i % mapData.enemySpawns.length] || [3 + i, 10];
      enemies.push({
        x: sp[1] * TILE + TILE / 2,
        y: sp[0] * TILE + TILE / 2,
        radius: 12,
        vx: (i % 2 === 0 ? 1 : -1) * enemySpeed,
        vy: (i % 2 === 0 ? -0.7 : 0.7) * enemySpeed,
        stunMs: 0,
      });
    }

    let timeLeft = timeLimit;
    let pulseCooldownMs = 0;
    let pulseVisualMs = 0;
    let rafId = null;
    let lastTs = performance.now();
    let ended = false;

    function canOccupy(nx, ny, rad) {
      const corners = [
        [nx - rad, ny - rad],
        [nx + rad, ny - rad],
        [nx - rad, ny + rad],
        [nx + rad, ny + rad],
      ];
      for (let i = 0; i < corners.length; i++) {
        const c = Math.floor(corners[i][0] / TILE);
        const r = Math.floor(corners[i][1] / TILE);
        if (r < 0 || r >= ROWS || c < 0 || c >= COLS || mapData.grid[r][c] === 1) {
          return false;
        }
      }
      return true;
    }

    function triggerPulse() {
      if (ended || pulseCooldownMs > 0) return;
      pulseCooldownMs = pulseMaxCooldown;
      pulseVisualMs = 380;
      enemies.forEach((en) => {
        const dx = en.x - player.x;
        const dy = en.y - player.y;
        if (Math.hypot(dx, dy) <= 130) {
          en.stunMs = 2200;
        }
      });
    }

    function onKeyDown(e) {
      const code = e.code;
      if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(code)) {
        e.preventDefault();
      }
      if (code === "ArrowUp" || code === "KeyW") keys.up = true;
      if (code === "ArrowDown" || code === "KeyS") keys.down = true;
      if (code === "ArrowLeft" || code === "KeyA") keys.left = true;
      if (code === "ArrowRight" || code === "KeyD") keys.right = true;
      if (code === "Space") triggerPulse();
    }

    function onKeyUp(e) {
      const code = e.code;
      if (code === "ArrowUp" || code === "KeyW") keys.up = false;
      if (code === "ArrowDown" || code === "KeyS") keys.down = false;
      if (code === "ArrowLeft" || code === "KeyA") keys.left = false;
      if (code === "ArrowRight" || code === "KeyD") keys.right = false;
    }

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);

    const dpadBtns = touchRow.querySelectorAll("[data-dir]");
    dpadBtns.forEach((btn) => {
      const dir = btn.getAttribute("data-dir");
      const start = (ev) => {
        ev.preventDefault();
        keys[dir] = true;
      };
      const stop = () => {
        keys[dir] = false;
      };
      btn.addEventListener("pointerdown", start);
      btn.addEventListener("pointerup", stop);
      btn.addEventListener("pointerleave", stop);
      btn.addEventListener("pointercancel", stop);
    });

    const pulseBtn = touchRow.querySelector("#arena-pulse-btn");
    if (pulseBtn) {
      pulseBtn.addEventListener("click", triggerPulse);
    }

    function cleanup() {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    }

    function finishStage(cleared) {
      if (ended) return;
      ended = true;
      cleanup();

      const collected = mapData.fragments.filter((f) => f.collected).length;
      const totalFrag = mapData.fragments.length;
      const gotSecret = mapData.secretFragment && mapData.secretFragment.collected;

      state.arenaStats.attempts += 1;
      state.arenaStats.fragmentsCollected += collected;
      state.arenaStats.fragmentsTotal += totalFrag;

      if (collected >= totalFrag) {
        ns.State.applyStatDelta(state, 0, 1);
      }
      if (gotSecret) {
        state.secretFragmentsFound = (state.secretFragmentsFound || 0) + 1;
        ns.State.applyStatDelta(state, 0, 1);
      }

      const secretProse = gotSecret
        ? " 탈출 직전 구석에 숨어 있던 비밀 원고 파편까지 손에 넣은 {hero}의 머릿속으로 잊혀졌던 뒷이야기의 조각이 섬광처럼 스쳐 지나갔다."
        : "";

      if (cleared && player.hitsTaken === 0) {
        state.arenaStats.clears += 1;
        state.arenaStats.flawless += 1;
        onComplete({
          prose: (cfg.flawlessProse || "") + secretProse,
          badge: `2D 무피격 완파${gotSecret ? " · 비밀 파편" : ""}`,
          isPayoff: false,
        });
      } else if (cleared) {
        state.arenaStats.clears += 1;
        onComplete({
          prose: (cfg.clearProse || "") + secretProse,
          badge: `2D 돌파 (피격 ${player.hitsTaken}회)${gotSecret ? " · 비밀 파편" : ""}`,
          isPayoff: false,
        });
      } else {
        if (player.hitsTaken === 0) {
          ns.State.applyStatDelta(state, -2, 0);
        }
        onComplete({
          prose: (cfg.hurtProse || "") + secretProse,
          badge: `2D 간신히 탈출 (파편 ${collected}/${totalFrag})`,
          isPayoff: false,
        });
      }
    }

    function update(dtMs) {
      const scale = Math.min(2.2, dtMs / 16.67);
      timeLeft -= dtMs / 1000;
      if (player.invulnMs > 0) player.invulnMs -= dtMs;
      if (pulseCooldownMs > 0) pulseCooldownMs = Math.max(0, pulseCooldownMs - dtMs);
      if (pulseVisualMs > 0) pulseVisualMs = Math.max(0, pulseVisualMs - dtMs);

      let dx = 0;
      let dy = 0;
      if (keys.left) dx -= 1;
      if (keys.right) dx += 1;
      if (keys.up) dy -= 1;
      if (keys.down) dy += 1;
      if (dx !== 0 && dy !== 0) {
        dx *= 0.7071;
        dy *= 0.7071;
      }

      const nx = player.x + dx * player.speed * scale;
      if (canOccupy(nx, player.y, player.radius)) player.x = nx;
      const ny = player.y + dy * player.speed * scale;
      if (canOccupy(player.x, ny, player.radius)) player.y = ny;

      mapData.fragments.forEach((f) => {
        if (!f.collected && Math.hypot(player.x - f.x, player.y - f.y) < player.radius + 13) {
          f.collected = true;
        }
      });

      if (mapData.secretFragment && !mapData.secretFragment.collected) {
        if (Math.hypot(player.x - mapData.secretFragment.x, player.y - mapData.secretFragment.y) < player.radius + 13) {
          mapData.secretFragment.collected = true;
        }
      }

      if (mapData.sealPlate && !mapData.sealPlate.activated) {
        if (Math.hypot(player.x - mapData.sealPlate.x, player.y - mapData.sealPlate.y) < player.radius + 15) {
          mapData.sealPlate.activated = true;
        }
      }

      if (player.invulnMs <= 0) {
        for (let i = 0; i < mapData.hazards.length; i++) {
          const h = mapData.hazards[i];
          if (Math.hypot(player.x - h.x, player.y - h.y) < player.radius + 11) {
            player.hitsTaken += 1;
            player.invulnMs = 1100;
            ns.State.applyStatDelta(state, -2, 0);
            break;
          }
        }
      }

      enemies.forEach((en) => {
        if (en.stunMs > 0) {
          en.stunMs -= dtMs;
          return;
        }
        const distToPlayer = Math.hypot(player.x - en.x, player.y - en.y);
        let mvx = en.vx;
        let mvy = en.vy;
        if (distToPlayer < 170 && distToPlayer > 1) {
          mvx = ((player.x - en.x) / distToPlayer) * enemySpeed;
          mvy = ((player.y - en.y) / distToPlayer) * enemySpeed;
        }
        if (canOccupy(en.x + mvx * scale, en.y, en.radius)) {
          en.x += mvx * scale;
        } else {
          en.vx = -en.vx;
        }
        if (canOccupy(en.x, en.y + mvy * scale, en.radius)) {
          en.y += mvy * scale;
        } else {
          en.vy = -en.vy;
        }

        if (player.invulnMs <= 0 && Math.hypot(player.x - en.x, player.y - en.y) < player.radius + en.radius - 2) {
          player.hitsTaken += 1;
          player.invulnMs = 1200;
          ns.State.applyStatDelta(state, -2, 0);
        }
      });

      const collectedCount = mapData.fragments.filter((f) => f.collected).length;
      const allCollected = collectedCount >= mapData.fragments.length;
      const sealOk = !mapData.sealPlate || mapData.sealPlate.activated;

      if (state.stats.hp <= 0 || player.hitsTaken >= 3 || timeLeft <= 0) {
        finishStage(false);
        return;
      }

      if (allCollected && sealOk && Math.hypot(player.x - exitPos.x, player.y - exitPos.y) < player.radius + 16) {
        finishStage(true);
      }
    }

    function drawFrame() {
      ctx.fillStyle = palette.bg;
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      ctx.strokeStyle = "rgba(255,255,255,0.04)";
      ctx.lineWidth = 1;
      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          if (mapData.grid[r][c] === 1) {
            ctx.fillStyle = palette.wall;
            ctx.fillRect(c * TILE + 1, r * TILE + 1, TILE - 2, TILE - 2);
          } else {
            ctx.strokeRect(c * TILE, r * TILE, TILE, TILE);
          }
        }
      }

      // 봉인 석판 (5장 이후)
      if (mapData.sealPlate) {
        const sp = mapData.sealPlate;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, 15, 0, Math.PI * 2);
        ctx.fillStyle = sp.activated ? "rgba(45, 212, 191, 0.45)" : "rgba(45, 212, 191, 0.14)";
        ctx.fill();
        ctx.strokeStyle = sp.activated ? "#5EEAD4" : "#2DD4BF";
        ctx.lineWidth = 2.5;
        ctx.stroke();
        ctx.fillStyle = "#CCFBF1";
        ctx.font = "bold 10px sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(sp.activated ? "해제" : "석판", sp.x, sp.y + 3);
      }

      // 위험지대
      mapData.hazards.forEach((h) => {
        ctx.beginPath();
        ctx.arc(h.x, h.y, 13, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(166, 58, 58, 0.35)";
        ctx.fill();
        ctx.strokeStyle = "#E06C75";
        ctx.lineWidth = 2;
        ctx.stroke();
      });

      // 탈출 관문
      const collectedCount = mapData.fragments.filter((f) => f.collected).length;
      const sealOk = !mapData.sealPlate || mapData.sealPlate.activated;
      const unlocked = collectedCount >= mapData.fragments.length && sealOk;
      ctx.beginPath();
      ctx.arc(exitPos.x, exitPos.y, 16, 0, Math.PI * 2);
      ctx.fillStyle = unlocked ? "rgba(198, 156, 71, 0.45)" : "rgba(120, 130, 145, 0.25)";
      ctx.fill();
      ctx.strokeStyle = unlocked ? "#F5D076" : "#6B7B8F";
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.fillStyle = "#FBF9F3";
      ctx.font = "bold 11px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(unlocked ? "출구" : "봉인", exitPos.x, exitPos.y + 4);

      // 필수 원고 파편
      mapData.fragments.forEach((f) => {
        if (f.collected) return;
        ctx.fillStyle = palette.accent;
        ctx.fillRect(f.x - 9, f.y - 11, 18, 22);
        ctx.strokeStyle = "#FBF9F3";
        ctx.lineWidth = 1.5;
        ctx.strokeRect(f.x - 9, f.y - 11, 18, 22);
      });

      // 비밀 원고 파편
      if (mapData.secretFragment && !mapData.secretFragment.collected) {
        const sf = mapData.secretFragment;
        ctx.fillStyle = "#A78BFA";
        ctx.fillRect(sf.x - 8, sf.y - 10, 16, 20);
        ctx.strokeStyle = "#F3E8FF";
        ctx.lineWidth = 2;
        ctx.strokeRect(sf.x - 8, sf.y - 10, 16, 20);
      }

      if (pulseVisualMs > 0) {
        const progress = 1 - pulseVisualMs / 380;
        ctx.beginPath();
        ctx.arc(player.x, player.y, 20 + progress * 110, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(198, 156, 71, ${1 - progress})`;
        ctx.lineWidth = 4;
        ctx.stroke();
      }

      enemies.forEach((en) => {
        ctx.beginPath();
        ctx.arc(en.x, en.y, en.radius, 0, Math.PI * 2);
        ctx.fillStyle = en.stunMs > 0 ? "#6C7A89" : palette.enemy;
        ctx.fill();
        ctx.strokeStyle = "#111";
        ctx.lineWidth = 2;
        ctx.stroke();
      });

      ctx.beginPath();
      ctx.arc(player.x, player.y, player.radius, 0, Math.PI * 2);
      ctx.fillStyle = player.invulnMs > 0 && Math.floor(player.invulnMs / 90) % 2 === 0 ? "#F28B82" : "#FBF9F3";
      ctx.fill();
      ctx.strokeStyle = palette.accent;
      ctx.lineWidth = 3;
      ctx.stroke();

      const sealText = mapData.sealPlate ? ` · 석판: <strong>${mapData.sealPlate.activated ? "해제" : "미해제"}</strong>` : "";
      const secretText = mapData.secretFragment && mapData.secretFragment.collected ? " · ★비밀파편 획득" : "";
      hud.innerHTML = `
        <span>파편: <strong>${collectedCount}/${mapData.fragments.length}</strong>${sealText}${secretText}</span>
        <span>체력: <strong>${state.stats.hp}</strong> (피격 ${player.hitsTaken}/3)</span>
        <span>남은 시간: <strong>${Math.max(0, Math.ceil(timeLeft))}초</strong></span>
      `;
      if (pulseBtn) {
        pulseBtn.disabled = pulseCooldownMs > 0;
        pulseBtn.textContent =
          pulseCooldownMs > 0
            ? `충격파 충전 (${(pulseCooldownMs / 1000).toFixed(1)}초)`
            : "✒ 잉크 충격파 (Space)";
      }
    }

    function loop(now) {
      if (ended) return;
      const dt = now - lastTs;
      lastTs = now;
      update(dt);
      if (!ended) {
        drawFrame();
        rafId = requestAnimationFrame(loop);
      }
    }

    rafId = requestAnimationFrame(loop);
    return cleanup;
  }

  ns.Arena2dMode = { render };
})(window.Inkbound);
