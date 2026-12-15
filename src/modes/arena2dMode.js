// 모드 2: 2D 현실 강림 스테이지 (3종 미션: 은신 회수 / 화염 추격 질주 / 결계 석판 정화 + 수식어 기믹)
window.Inkbound = window.Inkbound || {};

(function (ns) {
  const COLS = 15;
  const ROWS = 11;
  const TILE = 40;

  function makeRng(seedVal) {
    let seed = seedVal || 1337;
    return function () {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
  }

  function shuffle(arr, rand) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      const tmp = arr[i];
      arr[i] = arr[j];
      arr[j] = tmp;
    }
  }

  function buildMissionMap(arenaType, rngSeed, cfg, hasTrapTwist) {
    const rand = makeRng(rngSeed);
    const fragmentTarget = arenaType === "bridge_rush" ? 2 : Number(cfg.fragmentCount || 3);
    const hazardTarget = arenaType === "bridge_rush" ? 2 : Number(cfg.hazardCount || 3);
    const sealCount = arenaType === "seal_purge" ? 3 : 0;

    for (let attempt = 0; attempt < 25; attempt++) {
      const grid = [];
      for (let r = 0; r < ROWS; r++) {
        const row = [];
        for (let c = 0; c < COLS; c++) {
          if (r === 0 || r === ROWS - 1 || c === 0 || c === COLS - 1) {
            row.push(1);
          } else if (arenaType === "bridge_rush" && (r === 1 || r === ROWS - 2)) {
            row.push(1); // 좁고 긴 교량/통로 형태
          } else {
            row.push(0);
          }
        }
        grid.push(row);
      }

      if (arenaType === "seal_purge") {
        // 대칭형 제단 아레나 기둥
        [[3, 4], [3, 10], [7, 4], [7, 10], [5, 7]].forEach(([r, c]) => {
          grid[r][c] = 1;
        });
      } else if (arenaType === "bridge_rush") {
        // 교량 장애물 6개
        for (let i = 0; i < 6; i++) {
          const r = 2 + Math.floor(rand() * (ROWS - 4));
          const c = 3 + Math.floor(rand() * (COLS - 6));
          if (r === 5 && (c <= 2 || c >= COLS - 3)) continue;
          grid[r][c] = 1;
        }
      } else {
        for (let i = 0; i < 14; i++) {
          const r = 1 + Math.floor(rand() * (ROWS - 2));
          const c = 2 + Math.floor(rand() * (COLS - 4));
          if ((r === 5 && c <= 2) || (r === 5 && c >= COLS - 3)) continue;
          grid[r][c] = 1;
        }
      }

      // BFS 도달성 검증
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

      if (!visited[5][COLS - 2] || openCells.length < fragmentTarget + hazardTarget + sealCount + 6) {
        continue;
      }

      shuffle(openCells, rand);

      let cursor = 0;
      const fragments = openCells.slice(cursor, cursor + fragmentTarget).map(([r, c]) => ({
        x: c * TILE + TILE / 2,
        y: r * TILE + TILE / 2,
        collected: false,
      }));
      cursor += fragmentTarget;

      const secretCell = openCells[cursor++];
      const secretFragment = {
        x: secretCell[1] * TILE + TILE / 2,
        y: secretCell[0] * TILE + TILE / 2,
        collected: false,
      };

      const sealPlates = [];
      for (let i = 0; i < sealCount; i++) {
        const sc = openCells[cursor++];
        sealPlates.push({
          x: sc[1] * TILE + TILE / 2,
          y: sc[0] * TILE + TILE / 2,
          progress: 0,
          activated: false,
        });
      }

      const blastSeals = [];
      if (hasTrapTwist) {
        for (let i = 0; i < 2 && cursor < openCells.length; i++) {
          const bc = openCells[cursor++];
          blastSeals.push({
            x: bc[1] * TILE + TILE / 2,
            y: bc[0] * TILE + TILE / 2,
            used: false,
          });
        }
      }

      const hazards = openCells.slice(cursor, cursor + hazardTarget).map(([r, c]) => ({
        x: c * TILE + TILE / 2,
        y: r * TILE + TILE / 2,
      }));

      const enemySpawns = openCells.filter(([_, c]) => c >= 5).slice(0, 6);
      return { grid, fragments, secretFragment, sealPlates, blastSeals, hazards, enemySpawns };
    }

    // 폴백 맵
    const grid = Array.from({ length: ROWS }, (_, r) =>
      Array.from({ length: COLS }, (_, c) =>
        r === 0 || r === ROWS - 1 || c === 0 || c === COLS - 1 ? 1 : 0
      )
    );
    return {
      grid,
      fragments: [
        { x: 5 * TILE + 20, y: 3 * TILE + 20, collected: false },
        { x: 9 * TILE + 20, y: 7 * TILE + 20, collected: false },
      ],
      secretFragment: { x: 8 * TILE + 20, y: 2 * TILE + 20, collected: false },
      sealPlates: sealCount ? [
        { x: 5 * TILE + 20, y: 5 * TILE + 20, progress: 0, activated: false },
        { x: 8 * TILE + 20, y: 3 * TILE + 20, progress: 0, activated: false },
        { x: 10 * TILE + 20, y: 7 * TILE + 20, progress: 0, activated: false },
      ] : [],
      blastSeals: hasTrapTwist ? [{ x: 4 * TILE + 20, y: 5 * TILE + 20, used: false }] : [],
      hazards: [{ x: 7 * TILE + 20, y: 5 * TILE + 20 }],
      enemySpawns: [[2, 10], [8, 10], [5, 11]],
    };
  }

  function render(container, state, card, onComplete) {
    const cfg = card.arenaConfig || {};
    const chNo = state.currentChapterNo || state.chapterIndex + 1;
    const arenaType = cfg.arenaType || "stealth_hunt";
    const activeTwist = state.storyMemory && state.storyMemory.activeTwist;
    const twistId = activeTwist ? activeTwist.id : "";

    const hasLuminous = ns.State.hasRelic(state, "luminous_ink");
    const pulseMaxCooldown = hasLuminous ? 2400 : 3400;

    const palette = state.themePalette || {
      bg: "#151924",
      wall: "#313A4F",
      accent: "#C69C47",
      enemy: "#A63A3A",
    };

    const mod = state._arenaApproachMod || {};
    const cfgAdjusted = Object.assign({}, cfg, {
      fragmentCount: Math.max(1, Number(cfg.fragmentCount || 3) + Number(mod.fragmentDelta || 0)),
    });
    const enemyTarget = Math.min(5, Number(cfg.enemyCount || 3) + (twistId === "dire_ambush" ? 1 : 0));
    let timeLimit = Number(cfg.timeLimitSec || 42) + Number(mod.timeBonus || 0) + Number(state._chapterTimeBonusSec || 0);
    if (twistId === "dire_ambush") timeLimit = Math.max(25, timeLimit - 5);
    const enemySpeed = Number(cfg.enemySpeed || 1.5);
    const detectRadius = twistId === "mist_veil" ? 95 : 170;

    const mapData = buildMissionMap(
      arenaType,
      Date.now() % 100000 + chNo * 97,
      cfgAdjusted,
      twistId === "trap_blast"
    );

    const missionTitle =
      arenaType === "bridge_rush"
        ? "화염 추격 질주"
        : arenaType === "seal_purge"
        ? "결계 석판 정화"
        : "은신 파편 회수";

    const missionHint =
      arenaType === "bridge_rush"
        ? "왼쪽에서 밀려오는 붕괴 장벽을 피해 파편 2개를 낚아채 우측 출구로 돌파하세요!"
        : arenaType === "seal_purge"
        ? "파편 수집 + 청록 결계 석판 3곳 위에서 잠시 머물러 정화(100%)하면 출구가 열립니다!"
        : "적의 붉은 감지 반경을 피해 원고 파편을 모아 우측 출구로 빠져나가세요!";

    container.innerHTML = "";

    const heading = document.createElement("h3");
    heading.className = "stage-heading";
    heading.textContent = `2D ${missionTitle} · ${cfg.mapTheme || card.title}`;
    container.appendChild(heading);

    const sub = document.createElement("p");
    sub.className = "stage-sub";
    sub.textContent = missionHint + (activeTwist ? ` [수식어: ${activeTwist.name}]` : "");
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
    if (ns.Juice && typeof ns.Juice.bindMuteButton === "function") ns.Juice.bindMuteButton(container);

    const ctx = canvas.getContext("2d");
    const keys = { up: false, down: false, left: false, right: false };
    let baseSpeed = hasLuminous ? 3.85 : 3.25;
    if (twistId === "blood_focus") baseSpeed *= 1.25;

    const player = {
      x: 1 * TILE + TILE / 2,
      y: 5 * TILE + TILE / 2,
      radius: 12,
      speed: baseSpeed,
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
    let collapseX = arenaType === "bridge_rush" ? -20 : -999;
    let pulseCooldownMs = 0;
    let pulseVisualMs = 0;
    let blastVisualMs = 0;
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
      if (ns.Juice) ns.Juice.sfx("boom");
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
          tone: "triumph",
        });
      } else if (cleared) {
        state.arenaStats.clears += 1;
        onComplete({
          prose: (cfg.clearProse || "") + secretProse,
          badge: `2D 돌파 (피격 ${player.hitsTaken}회)${gotSecret ? " · 비밀 파편" : ""}`,
          isPayoff: false,
          tone: player.hitsTaken > 0 ? "wound" : "triumph",
        });
      } else {
        if (player.hitsTaken === 0) {
          ns.State.applyStatDelta(state, -2, 0);
        }
        onComplete({
          prose: (cfg.hurtProse || "") + secretProse,
          badge: `2D 간신히 탈출 (파편 ${collected}/${totalFrag})`,
          isPayoff: false,
          tone: "wound",
        });
      }
    }

    function update(dtMs) {
      const scale = Math.min(2.2, dtMs / 16.67);
      timeLeft -= dtMs / 1000;
      if (player.invulnMs > 0) player.invulnMs -= dtMs;
      if (pulseCooldownMs > 0) pulseCooldownMs = Math.max(0, pulseCooldownMs - dtMs);
      if (pulseVisualMs > 0) pulseVisualMs = Math.max(0, pulseVisualMs - dtMs);
      if (blastVisualMs > 0) blastVisualMs = Math.max(0, blastVisualMs - dtMs);

      if (arenaType === "bridge_rush") {
        collapseX += (dtMs / 1000) * 14.5;
        if (player.invulnMs <= 0 && player.x - player.radius < collapseX) {
          player.hitsTaken += 1;
          player.invulnMs = 1100;
          ns.State.applyStatDelta(state, -2, 0);
          player.x = Math.min(canvas.width - 40, Math.max(player.x, collapseX + 26));
        }
      }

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
          if (ns.Juice) ns.Juice.sfx("coin");
        }
      });

      if (mapData.secretFragment && !mapData.secretFragment.collected) {
        if (Math.hypot(player.x - mapData.secretFragment.x, player.y - mapData.secretFragment.y) < player.radius + 13) {
          mapData.secretFragment.collected = true;
          if (ns.Juice) ns.Juice.sfx("lock");
        }
      }

      // 결계 석판 정화 (머무르면 게이지 상승)
      mapData.sealPlates.forEach((sp) => {
        if (!sp.activated && Math.hypot(player.x - sp.x, player.y - sp.y) < player.radius + 18) {
          sp.progress = Math.min(100, sp.progress + (dtMs / 750) * 100);
          if (sp.progress >= 100) {
            sp.activated = true;
          }
        }
      });

      // 기폭 인장 (trap_blast 수식어 효과)
      mapData.blastSeals.forEach((bs) => {
        if (!bs.used && Math.hypot(player.x - bs.x, player.y - bs.y) < player.radius + 15) {
          bs.used = true;
          blastVisualMs = 500;
          enemies.forEach((en) => {
            en.stunMs = 2800;
          });
        }
      });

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
        if (distToPlayer < detectRadius && distToPlayer > 1) {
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
          if (ns.Juice) ns.Juice.sfx("hit");
          ns.State.applyStatDelta(state, -2, 0);
        }
      });

      const collectedCount = mapData.fragments.filter((f) => f.collected).length;
      const allCollected = collectedCount >= mapData.fragments.length;
      const sealsOk = mapData.sealPlates.every((sp) => sp.activated);

      if (state.stats.hp <= 0 || player.hitsTaken >= 3 || timeLeft <= 0) {
        finishStage(false);
        return;
      }

      if (allCollected && sealsOk && Math.hypot(player.x - exitPos.x, player.y - exitPos.y) < player.radius + 16) {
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

      // 붕괴 화염 장벽 (bridge_rush)
      if (arenaType === "bridge_rush" && collapseX > 0) {
        const grad = ctx.createLinearGradient(0, 0, collapseX, 0);
        grad.addColorStop(0, "rgba(166, 58, 58, 0.85)");
        grad.addColorStop(1, "rgba(230, 90, 50, 0.55)");
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, collapseX, canvas.height);
        ctx.strokeStyle = "#FDBA74";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(collapseX, 0);
        ctx.lineTo(collapseX, canvas.height);
        ctx.stroke();
      }

      // 결계 석판 (seal_purge)
      mapData.sealPlates.forEach((sp) => {
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, 17, 0, Math.PI * 2);
        ctx.fillStyle = sp.activated ? "rgba(45, 212, 191, 0.45)" : "rgba(45, 212, 191, 0.14)";
        ctx.fill();
        ctx.strokeStyle = sp.activated ? "#5EEAD4" : "#2DD4BF";
        ctx.lineWidth = 2.5;
        ctx.stroke();
        if (!sp.activated && sp.progress > 0) {
          ctx.beginPath();
          ctx.arc(sp.x, sp.y, 20, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * sp.progress) / 100);
          ctx.strokeStyle = "#FDE047";
          ctx.lineWidth = 3;
          ctx.stroke();
        }
        ctx.fillStyle = "#CCFBF1";
        ctx.font = "bold 10px sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(sp.activated ? "정화됨" : "석판", sp.x, sp.y + 3);
      });

      // 기폭 인장 (trap_blast)
      mapData.blastSeals.forEach((bs) => {
        if (bs.used) return;
        ctx.beginPath();
        ctx.arc(bs.x, bs.y, 14, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(250, 204, 21, 0.35)";
        ctx.fill();
        ctx.strokeStyle = "#FACC15";
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = "#FEF08A";
        ctx.font = "bold 12px sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("✸", bs.x, bs.y + 4);
      });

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
      const sealsOk = mapData.sealPlates.every((sp) => sp.activated);
      const unlocked = collectedCount >= mapData.fragments.length && sealsOk;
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

      // 필수 파편
      mapData.fragments.forEach((f) => {
        if (f.collected) return;
        ctx.fillStyle = palette.accent;
        ctx.fillRect(f.x - 9, f.y - 11, 18, 22);
        ctx.strokeStyle = "#FBF9F3";
        ctx.lineWidth = 1.5;
        ctx.strokeRect(f.x - 9, f.y - 11, 18, 22);
      });

      // 비밀 파편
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

      if (blastVisualMs > 0) {
        ctx.fillStyle = `rgba(250, 204, 21, ${(blastVisualMs / 500) * 0.25})`;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }

      // 적 + 감지 반경(은신 모드)
      enemies.forEach((en) => {
        if (arenaType === "stealth_hunt" && en.stunMs <= 0) {
          ctx.beginPath();
          ctx.arc(en.x, en.y, detectRadius, 0, Math.PI * 2);
          ctx.strokeStyle = "rgba(225, 77, 92, 0.16)";
          ctx.lineWidth = 1;
          ctx.stroke();
        }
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

      const sealText = mapData.sealPlates.length > 0
        ? ` · 정화: <strong>${mapData.sealPlates.filter((s) => s.activated).length}/${mapData.sealPlates.length}</strong>`
        : "";
      const secretText = mapData.secretFragment && mapData.secretFragment.collected ? " · ★비밀파편" : "";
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
