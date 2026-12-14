// 런 상태 관리, 로컬 서재 저장소, URL 해시 직렬화
window.Inkbound = window.Inkbound || {};

(function (ns) {
  const LIBRARY_KEY = "inkbound_library_v1";
  const GAS_URL_KEY = "inkbound_gas_webapp_url_v1";

  function createRunState(genre, preset, heroName, penName) {
    const cleanHero = (heroName || "").trim() || "서진";
    const cleanPen = (penName || "").trim() || "익명의 작가";

    return {
      runId: "run_" + Date.now() + "_" + Math.random().toString(36).slice(2, 7),
      createdAt: new Date().toISOString(),
      genreId: genre.id,
      genreTitle: genre.title,
      themePalette: genre.themePalette,
      heroName: cleanHero,
      penName: cleanPen,
      presetName: preset.name,
      customTitle: "",
      chapterIndex: 0,
      maxChapters: genre.chapters.length,
      phase: "choose_card", // choose_card | playing_mode | finished
      activeCard: null,
      isDead: false,
      stats: {
        hp: preset.hp,
        maxHp: preset.hp,
        ink: preset.ink,
        maxInk: preset.ink + 3,
        prowess: preset.prowess,
        wit: preset.wit,
        tension: 12,
      },
      paragraphs: [
        {
          chapterNo: 0,
          stageLabel: "서문",
          text: ns.ProseStitcher.applyTokens(genre.openingPrologue, cleanHero),
          badge: null,
          isPayoff: false,
        },
      ],
      tensionHistory: [12],
      foreshadowsPlanted: [], // {id, label, chapterNo}
      foreshadowsPaidOff: [], // {id, label, chapterNo}
      rewritesUsed: 0,
      modeHistory: [],
      tacticalStats: { attempts: 0, wins: 0, greats: 0 },
      arenaStats: { attempts: 0, clears: 0, flawless: 0, fragmentsCollected: 0, fragmentsTotal: 0 },
      highRiskCount: 0,
    };
  }

  function plantForeshadow(state, fp, chapterNo) {
    if (!fp || !fp.id || !fp.label) return false;
    const exists = state.foreshadowsPlanted.some((item) => item.id === fp.id);
    if (!exists) {
      state.foreshadowsPlanted.push({
        id: fp.id,
        label: fp.label,
        chapterNo: chapterNo,
      });
      return true;
    }
    return false;
  }

  function hasForeshadow(state, id) {
    return Boolean(id) && state.foreshadowsPlanted.some((item) => item.id === id);
  }

  function payOffForeshadow(state, id, chapterNo) {
    if (!id) return null;
    const found = state.foreshadowsPlanted.find((item) => item.id === id);
    if (!found) return null;
    if (!state.foreshadowsPaidOff.some((item) => item.id === id)) {
      state.foreshadowsPaidOff.push({
        id: found.id,
        label: found.label,
        chapterNo: chapterNo,
      });
    }
    return found;
  }

  function applyStatDelta(state, hpDelta, inkDelta) {
    if (typeof hpDelta === "number" && hpDelta !== 0) {
      state.stats.hp = Math.max(0, Math.min(state.stats.maxHp, state.stats.hp + hpDelta));
    }
    if (typeof inkDelta === "number" && inkDelta !== 0) {
      state.stats.ink = Math.max(0, Math.min(state.stats.maxInk, state.stats.ink + inkDelta));
    }
    if (state.stats.hp <= 0) {
      state.isDead = true;
    }
  }

  function loadLibrary() {
    try {
      const raw = localStorage.getItem(LIBRARY_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (_) {
      return [];
    }
  }

  function saveToLibrary(novelRecord) {
    const list = loadLibrary();
    const filtered = list.filter((item) => item.id !== novelRecord.id);
    filtered.unshift(novelRecord);
    try {
      localStorage.setItem(LIBRARY_KEY, JSON.stringify(filtered.slice(0, 40)));
    } catch (_) {
      // 스토리지 용량 제한 시 가장 오래된 항목 제거 후 재시도
      localStorage.setItem(LIBRARY_KEY, JSON.stringify(filtered.slice(0, 15)));
    }
    return filtered;
  }

  function getGasUrl() {
    try {
      return localStorage.getItem(GAS_URL_KEY) || "";
    } catch (_) {
      return "";
    }
  }

  function setGasUrl(url) {
    try {
      localStorage.setItem(GAS_URL_KEY, (url || "").trim());
    } catch (_) {}
  }

  // UTF-8 Base64URL 직렬화 (URL 공유용)
  function encodeNovelToHash(novelRecord) {
    const payload = {
      v: 1,
      id: novelRecord.id,
      title: novelRecord.title,
      penName: novelRecord.penName,
      heroName: novelRecord.heroName,
      genreTitle: novelRecord.genreTitle,
      createdAt: novelRecord.createdAt,
      score: novelRecord.evaluation.totalScore,
      grade: novelRecord.evaluation.grade,
      gradeTitle: novelRecord.evaluation.gradeTitle,
      axes: novelRecord.evaluation.axes,
      critics: novelRecord.evaluation.critics,
      paragraphs: novelRecord.paragraphs.map((p) => ({
        s: p.stageLabel,
        t: p.text,
        b: p.badge || "",
        p: Boolean(p.isPayoff),
      })),
    };
    const json = JSON.stringify(payload);
    const bytes = new TextEncoder().encode(json);
    let bin = "";
    for (let i = 0; i < bytes.length; i++) {
      bin += String.fromCharCode(bytes[i]);
    }
    return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }

  function decodeNovelFromHash(hashStr) {
    try {
      const clean = (hashStr || "").replace(/^#story=/, "");
      if (!clean) return null;
      const b64 = clean.replace(/-/g, "+").replace(/_/g, "/");
      const bin = atob(b64);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) {
        bytes[i] = bin.charCodeAt(i);
      }
      const data = JSON.parse(new TextDecoder().decode(bytes));
      return {
        id: data.id || "shared_" + Date.now(),
        title: data.title || "공유받은 소설",
        penName: data.penName || "작가 미상",
        heroName: data.heroName || "주인공",
        genreTitle: data.genreTitle || "단편 소설",
        createdAt: data.createdAt || new Date().toISOString(),
        paragraphs: (data.paragraphs || []).map((p, idx) => ({
          chapterNo: idx,
          stageLabel: p.s || "",
          text: p.t || "",
          badge: p.b || null,
          isPayoff: Boolean(p.p),
        })),
        evaluation: {
          totalScore: data.score || 0,
          grade: data.grade || "B",
          gradeTitle: data.gradeTitle || "공유 원고",
          axes: data.axes || [],
          critics: data.critics || [],
        },
        isSharedView: true,
      };
    } catch (_) {
      return null;
    }
  }

  ns.State = {
    createRunState,
    plantForeshadow,
    hasForeshadow,
    payOffForeshadow,
    applyStatDelta,
    loadLibrary,
    saveToLibrary,
    getGasUrl,
    setGasUrl,
    encodeNovelToHash,
    decodeNovelFromHash,
  };
})(window.Inkbound);
