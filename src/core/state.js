// 런 상태 관리, 집필 유물, 자동 임시저장, 로컬 서재 저장소, URL 해시 직렬화
window.Inkbound = window.Inkbound || {};

(function (ns) {
  const LIBRARY_KEY = "inkbound_library_v1";
  const AUTOSAVE_KEY = "inkbound_autosave_v1";
  const GAS_URL_KEY = "inkbound_gas_webapp_url_v1";

  const RELICS = [
    {
      id: "gold_nib",
      name: "금빛 만년필 촉",
      desc: "모든 전술 주사위 판정 결과에 항상 +1 보정을 받습니다.",
    },
    {
      id: "red_proof",
      name: "붉은 교정지",
      desc: "'잉크로 문장 고쳐쓰기' 사용 시 개연성 감점이 첫 2회까지 면제됩니다.",
    },
    {
      id: "case_notebook",
      name: "사건 취재 수첩",
      desc: "복선 회수 선택지 성공 시 체력 +2, 영감 +1을 추가로 얻습니다.",
    },
    {
      id: "leather_cover",
      name: "가죽 장정 표지",
      desc: "획득 즉시 최대 체력이 +4 증가하고 체력을 +4 회복합니다.",
    },
    {
      id: "luminous_ink",
      name: "야광 잉크병",
      desc: "2D 현실 스테이지에서 이동속도 +20%, 충격파 쿨타임이 1초 단축됩니다.",
    },
    {
      id: "silver_bookmark",
      name: "은제 책갈피",
      desc: "한 장을 마칠 때마다 체력을 +1 자동 회복합니다.",
    },
  ];

  function createRunState(genre, preset, heroName, penName, lengthMode) {
    const cleanHero = (heroName || "").trim() || "서진";
    const cleanPen = (penName || "").trim() || "익명의 작가";
    const mode = lengthMode === "short" ? "short" : "full";

    const totalAvail = (genre.chapters && genre.chapters.length) || 5;
    let chapterOrder;
    let intermissionAfter;
    if (mode === "short" && totalAvail >= 12) {
      chapterOrder = [0, 2, 4, 7, 10, 11];
      intermissionAfter = [3];
    } else {
      chapterOrder = Array.from({ length: totalAvail }, (_, i) => i);
      intermissionAfter = totalAvail >= 12 ? [4, 8] : [];
    }

    const baseHp = preset.hp + (mode === "full" ? 4 : 0);

    return {
      runId: "run_" + Date.now() + "_" + Math.random().toString(36).slice(2, 7),
      createdAt: new Date().toISOString(),
      genreId: genre.id,
      genreTitle: genre.title,
      themePalette: genre.themePalette,
      heroName: cleanHero,
      penName: cleanPen,
      presetName: preset.name,
      lengthMode: mode,
      chapterOrder: chapterOrder,
      intermissionAfter: intermissionAfter,
      customTitle: "",
      chapterIndex: 0,
      maxChapters: chapterOrder.length,
      phase: "choose_card", // choose_card | playing_mode | intermission | finished
      activeCard: null,
      isDead: false,
      stats: {
        hp: baseHp,
        maxHp: baseHp,
        ink: preset.ink,
        maxInk: preset.ink + 4,
        prowess: preset.prowess,
        wit: preset.wit,
        tension: 10,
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
      tensionHistory: [10],
      foreshadowsPlanted: [], // {id, label, chapterNo}
      foreshadowsPaidOff: [], // {id, label, chapterNo}
      relics: [], // relic id list
      rewritesUsed: 0,
      modeHistory: [],
      tacticalStats: { attempts: 0, wins: 0, greats: 0 },
      arenaStats: { attempts: 0, clears: 0, flawless: 0, fragmentsCollected: 0, fragmentsTotal: 0 },
      secretFragmentsFound: 0,
      highRiskCount: 0,
      storyMemory: {
        lastCardTitle: "",
        lastMode: "",
        lastOutcomeTone: "normal",
        activeTwist: null,
        usedFollowups: [],
        usedBattleLines: [],
      },
    };
  }

  function hasRelic(state, relicId) {
    return Array.isArray(state.relics) && state.relics.includes(relicId);
  }

  function grantRelic(state, relicId) {
    if (!Array.isArray(state.relics)) state.relics = [];
    if (state.relics.includes(relicId)) return null;
    const relic = RELICS.find((r) => r.id === relicId);
    if (!relic) return null;
    state.relics.push(relicId);
    if (relicId === "leather_cover") {
      state.stats.maxHp += 4;
      state.stats.hp = Math.min(state.stats.maxHp, state.stats.hp + 4);
    }
    return relic;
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

  function saveAutoRun(state) {
    try {
      if (!state || state.isDead || state.phase === "finished") return;
      localStorage.setItem(AUTOSAVE_KEY, JSON.stringify(state));
    } catch (_) {}
  }

  function loadAutoRun() {
    try {
      const raw = localStorage.getItem(AUTOSAVE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return parsed && parsed.runId && Array.isArray(parsed.chapterOrder) ? parsed : null;
    } catch (_) {
      return null;
    }
  }

  function clearAutoRun() {
    try {
      localStorage.removeItem(AUTOSAVE_KEY);
    } catch (_) {}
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

  ns.RELICS = RELICS;
  ns.State = {
    createRunState,
    hasRelic,
    grantRelic,
    plantForeshadow,
    hasForeshadow,
    payOffForeshadow,
    applyStatDelta,
    saveAutoRun,
    loadAutoRun,
    clearAutoRun,
    loadLibrary,
    saveToLibrary,
    getGasUrl,
    setGasUrl,
    encodeNovelToHash,
    decodeNovelFromHash,
  };
})(window.Inkbound);
