// 프로시저럴 Web Audio 효과음 + 캔버스 파티클/화면 흔들림(Juice) + 장르 스킨 엔진
window.Inkbound = window.Inkbound || {};

(function (ns) {
  const MUTE_KEY = "inkbound_sfx_mute";
  let audioCtx = null;

  function isMuted() {
    try {
      return typeof localStorage !== "undefined" && localStorage.getItem(MUTE_KEY) === "1";
    } catch (_) {
      return false;
    }
  }

  function setMuted(val) {
    try {
      if (typeof localStorage !== "undefined") {
        localStorage.setItem(MUTE_KEY, val ? "1" : "0");
      }
    } catch (_) {}
  }

  function toggleMute() {
    const next = !isMuted();
    setMuted(next);
    if (!next) sfx("click");
    return next;
  }

  function getAudioCtx() {
    if (isMuted()) return null;
    if (typeof window === "undefined") return null;
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    if (!audioCtx) {
      try {
        audioCtx = new Ctx();
      } catch (_) {
        return null;
      }
    }
    if (audioCtx && audioCtx.state === "suspended") {
      try { audioCtx.resume(); } catch (_) {}
    }
    return audioCtx;
  }

  function tone(ctx, freq, endFreq, dur, type, vol, delay) {
    const t0 = ctx.currentTime + (delay || 0);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type || "triangle";
    osc.frequency.setValueAtTime(Math.max(40, freq), t0);
    if (endFreq && endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), t0 + dur);
    }
    gain.gain.setValueAtTime(Math.max(0.001, vol || 0.12), t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.01);
  }

  function noiseBurst(ctx, dur, vol, filterFreq, delay) {
    const t0 = ctx.currentTime + (delay || 0);
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(filterFreq || 1200, t0);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(Math.max(0.001, vol || 0.12), t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(t0);
    src.stop(t0 + dur + 0.01);
  }

  function sfx(kind, comboLevel) {
    const ctx = getAudioCtx();
    if (!ctx) return;
    try {
      const pitchShift = Math.min(1.8, 1 + Number(comboLevel || 0) * 0.08);
      if (kind === "click" || kind === "flip") {
        tone(ctx, 640 * pitchShift, 420, 0.05, "triangle", 0.07);
      } else if (kind === "slash") {
        noiseBurst(ctx, 0.09, 0.13, 1800);
        tone(ctx, 720, 220, 0.09, "sawtooth", 0.09);
      } else if (kind === "parry") {
        tone(ctx, 1180 * pitchShift, 1760 * pitchShift, 0.12, "sine", 0.14);
        tone(ctx, 1760 * pitchShift, 2240, 0.18, "triangle", 0.11, 0.02);
      } else if (kind === "hit") {
        tone(ctx, 190, 58, 0.16, "sawtooth", 0.16);
        noiseBurst(ctx, 0.08, 0.12, 420);
      } else if (kind === "lock") {
        tone(ctx, 520, 780, 0.06, "square", 0.08);
        tone(ctx, 880, 1120, 0.08, "triangle", 0.1, 0.055);
      } else if (kind === "coin" || kind === "combo") {
        const base = 523.25 * pitchShift;
        tone(ctx, base, base * 1.25, 0.08, "sine", 0.1);
        tone(ctx, base * 1.25, base * 1.5, 0.11, "triangle", 0.1, 0.05);
      } else if (kind === "boom") {
        noiseBurst(ctx, 0.24, 0.18, 340);
        tone(ctx, 160, 42, 0.26, "sawtooth", 0.16);
      } else if (kind === "win") {
        tone(ctx, 523.25, 523.25, 0.1, "triangle", 0.11, 0);
        tone(ctx, 659.25, 659.25, 0.1, "triangle", 0.11, 0.08);
        tone(ctx, 783.99, 1046.5, 0.22, "sine", 0.13, 0.16);
      } else if (kind === "fail") {
        tone(ctx, 360, 260, 0.13, "sawtooth", 0.1, 0);
        tone(ctx, 250, 145, 0.24, "sawtooth", 0.11, 0.11);
      }
    } catch (_) {}
  }

  function bindMuteButton(container) {
    if (!container || typeof document === "undefined") return;
    const h = container.querySelector(".stage-heading") || container.firstElementChild;
    if (!h) return;
    if (container.querySelector(".sfx-mute-btn")) return;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "btn btn-sm sfx-mute-btn";
    btn.style.cssText = "float:right;font-size:0.75rem;padding:4px 9px;opacity:0.9;";
    function syncLabel() {
      btn.textContent = isMuted() ? "🔇 효과음 끔" : "🔊 효과음 켬";
    }
    syncLabel();
    btn.addEventListener("click", () => {
      toggleMute();
      syncLabel();
    });
    h.insertBefore(btn, h.firstChild);
  }

  function createFx() {
    const particles = [];
    const popups = [];
    let shakeMs = 0;
    let shakeAmp = 0;
    let flashColor = null;
    let flashAlpha = 0;
    let shaking = false;

    function burst(x, y, color, count, speed) {
      const n = count || 12;
      const spd = speed || 140;
      for (let i = 0; i < n; i++) {
        const ang = (Math.PI * 2 * i) / n + (Math.random() - 0.5) * 0.4;
        const v = spd * (0.45 + Math.random() * 0.75);
        particles.push({
          x,
          y,
          vx: Math.cos(ang) * v,
          vy: Math.sin(ang) * v,
          r: 2 + Math.random() * 3,
          color: color || "#FACC15",
          life: 0.28 + Math.random() * 0.24,
          maxLife: 0.52,
        });
      }
    }

    function popup(x, y, text, color) {
      popups.push({
        x,
        y,
        text: String(text || ""),
        color: color || "#FACC15",
        life: 0.75,
        maxLife: 0.75,
      });
    }

    function shake(amp, ms) {
      shakeAmp = Math.max(shakeAmp, amp || 6);
      shakeMs = Math.max(shakeMs, ms || 140);
    }

    function flash(color, alpha) {
      flashColor = color || "#FFFFFF";
      flashAlpha = Math.max(flashAlpha, alpha || 0.28);
    }

    function update(dt) {
      const s = Math.min(0.05, dt || 0.016);
      if (shakeMs > 0) {
        shakeMs = Math.max(0, shakeMs - s * 1000);
        if (shakeMs <= 0) shakeAmp = 0;
      }
      if (flashAlpha > 0) {
        flashAlpha = Math.max(0, flashAlpha - s * 1.4);
      }
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx * s;
        p.y += p.vy * s;
        p.vx *= 0.94;
        p.vy *= 0.94;
        p.life -= s;
        if (p.life <= 0) particles.splice(i, 1);
      }
      for (let i = popups.length - 1; i >= 0; i--) {
        const pop = popups[i];
        pop.y -= 34 * s;
        pop.life -= s;
        if (pop.life <= 0) popups.splice(i, 1);
      }
    }

    function applyShake(ctx) {
      if (shakeMs > 0 && shakeAmp > 0) {
        shaking = true;
        ctx.save();
        ctx.translate((Math.random() - 0.5) * shakeAmp * 2, (Math.random() - 0.5) * shakeAmp * 2);
      } else {
        shaking = false;
      }
    }

    function restoreShake(ctx) {
      if (shaking) {
        ctx.restore();
        shaking = false;
      }
    }

    function draw(ctx, w, h) {
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      for (let i = 0; i < popups.length; i++) {
        const pop = popups[i];
        ctx.globalAlpha = Math.max(0, Math.min(1, pop.life / pop.maxLife));
        ctx.font = "bold 13px sans-serif";
        ctx.textAlign = "center";
        ctx.fillStyle = "#081018";
        ctx.fillText(pop.text, pop.x + 1, pop.y + 1);
        ctx.fillStyle = pop.color;
        ctx.fillText(pop.text, pop.x, pop.y);
      }
      ctx.globalAlpha = 1;

      if (flashAlpha > 0 && flashColor) {
        ctx.globalAlpha = flashAlpha;
        ctx.fillStyle = flashColor;
        ctx.fillRect(0, 0, w, h);
        ctx.globalAlpha = 1;
      }
    }

    return { burst, popup, shake, flash, update, applyShake, restoreShake, draw };
  }

  const SKINS = {
    gothic: {
      accent: "#E5B85C",
      sub: "#C084FC",
      danger: "#E14D5C",
      bg: "#100D18",
      wall: "#332944",
      weapon: "은장도",
      energy: "봉인 마력",
      target: "망령 핵",
      dealer: "가면 딜러",
      symbols: ["🕯️", "🗝️", "📖", "⌚", "🩸", "⚖️"],
    },
    cyberpunk: {
      accent: "#22D3EE",
      sub: "#F472B6",
      danger: "#FB7185",
      bg: "#09131E",
      wall: "#1F3549",
      weapon: "고주파 블레이드",
      energy: "EMP 펄스",
      target: "방화벽 코어",
      dealer: "홀로그램 딜러",
      symbols: ["💾", "🔋", "📡", "🧬", "🔐", "⚡"],
    },
    murim: {
      accent: "#F5C451",
      sub: "#34D399",
      danger: "#EF4444",
      bg: "#0E1618",
      wall: "#2B3D38",
      weapon: "청명검기",
      energy: "호신강기",
      target: "호법 진안",
      dealer: "도박 노인",
      symbols: ["⚔️", "📜", "🏮", "☯️", "🍶", "🐉"],
    },
  };

  function getSkin(genreId) {
    return SKINS[genreId] || SKINS.gothic;
  }

  function getActLevel(state) {
    const ch = Number((state && (state.currentChapterNo || (state.chapterIndex + 1))) || 1);
    if (ch >= 9) return 3;
    if (ch >= 5) return 2;
    return 1;
  }

  ns.Juice = {
    sfx,
    isMuted,
    toggleMute,
    bindMuteButton,
    createFx,
    getSkin,
    getActLevel,
  };
})(window.Inkbound);
