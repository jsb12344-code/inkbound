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
      desc: "떡밥회수 성공 시 체력 +2, 영감 +1을 추가로 얻습니다.",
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

  function createRunState(genre, preset, heroName, penName, lengthMode, startAct, includeLegacyBait) {
    const cleanHero = (heroName || "").trim() || "서진";
    const cleanPen = (penName || "").trim() || "익명의 작가";
    const mode = lengthMode === "short" ? "short" : "full";
    const actNum = Number(startAct || 1);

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

    let startIndex = 0;
    if (actNum === 2) {
      startIndex = mode === "short" ? 2 : 4;
    } else if (actNum === 3) {
      startIndex = mode === "short" ? 4 : 8;
    }
    startIndex = Math.min(startIndex, Math.max(0, chapterOrder.length - 1));

    const hasLegacy = ns.Meta && ns.Meta.hasPerk("concept_legacy");
    const hasCompanion = ns.Meta && ns.Meta.hasPerk("concept_companion");
    const hasStamina = ns.Meta && ns.Meta.hasPerk("perk_stamina_1");
    const hasInkwell = ns.Meta && ns.Meta.hasPerk("perk_inkwell_1");
    const hasWitMaster = ns.Meta && ns.Meta.hasPerk("perk_wit_mastery");
    const hasProwessMaster = ns.Meta && ns.Meta.hasPerk("perk_prowess_mastery");
    const hasBaitSlot = ns.Meta && ns.Meta.hasPerk("perk_bait_slot");
    const hasStarterRelic = ns.Meta && ns.Meta.hasPerk("perk_starter_relic");
    const hasGoldenRewrite = ns.Meta && ns.Meta.hasPerk("perk_golden_rewrite");
    const hasMythicPen = ns.Meta && ns.Meta.hasPerk("perk_mythic_pen");

    const baseHp = preset.hp + (mode === "full" ? 4 : 0) + (actNum === 3 ? 2 : 0) + (hasStamina ? 3 : 0) + (hasMythicPen ? 4 : 0);
    const baseInk = preset.ink + (hasLegacy ? 1 : 0) + (hasInkwell ? 1 : 0) + (hasMythicPen ? 1 : 0);
    const startProwess = preset.prowess + (actNum - 1) + (hasProwessMaster ? 1 : 0) + (hasMythicPen ? 1 : 0);
    const startWit = preset.wit + (actNum - 1) + (hasWitMaster ? 1 : 0) + (hasMythicPen ? 1 : 0);

    const starterRelics = [];
    if (hasStarterRelic && RELICS.length > 0) {
      const pick = RELICS[Math.floor(Math.random() * RELICS.length)];
      starterRelics.push(pick.id);
    }

    const paragraphs = [
      {
        chapterNo: 0,
        stageLabel: "서문",
        text: ns.ProseStitcher.applyTokens(genre.openingPrologue, cleanHero),
        badge: null,
        isPayoff: false,
      },
    ];

    const planted = [];
    if (hasLegacy) {
      const lib = loadLibrary();
      const prevTitle = lib.length > 0 ? `『${lib[0].title}』` : "『이름 없는 선구자의 기록』";
      const takeBait = includeLegacyBait !== false;
      paragraphs.push({
        chapterNo: 0,
        stageLabel: "",
        text: ns.ProseStitcher.applyTokens(
          takeBait
            ? `원고의 첫 장 여백에는 과거에 쓰였던 전설 ${prevTitle}의 희미한 잉크 자국이 배어 있었다. {hero}은(는) 그 오래된 문장이 남긴 예언의 구절을 가슴에 품은 채 발을 떼었다.`
            : `과거의 기록 ${prevTitle}에서 얻은 맑은 영감이 {hero}의 붓끝에 조용히 스며들었다.`,
          cleanHero
        ),
        badge: takeBait ? "신규 개념: 전생 떡밥 투척 (영감 +1 · 회수 필요)" : "전생의 영감 계승 (영감 +1)",
        isPayoff: false,
      });
      if (takeBait) {
        planted.push({ id: "legacy_echo", label: "전생 원고의 예언", chapterNo: 0 });
      }
    }

    if (actNum >= 2) {
      const firstFp = genre.chapters[0] && genre.chapters[0].cards[0] && genre.chapters[0].cards[0].foreshadowPlant;
      if (firstFp) planted.push({ id: firstFp.id, label: firstFp.label, chapterNo: 1 });
      if (actNum === 3) {
        const midFp = genre.chapters[2] && genre.chapters[2].cards[1] && genre.chapters[2].cards[1].foreshadowPlant;
        if (midFp && !planted.some((x) => x.id === midFp.id)) {
          planted.push({ id: midFp.id, label: midFp.label, chapterNo: 3 });
        }
      }
      paragraphs.push({
        chapterNo: startIndex,
        stageLabel: "",
        text: ns.ProseStitcher.applyTokens(
          `이미 앞선 관문을 숱하게 돌파한 {hero}은(는) 거센 풍파가 몰아치는 여정의 한복판으로 거침없이 발을 들였다. 지나온 길목에서 얻은 단서와 단련된 감각이 온몸에 배어 있었다.`,
          cleanHero
        ),
        badge: `전지적 도약 · 제${actNum}막부터 시작`,
        isPayoff: false,
      });
    }

    const companionInfo = hasCompanion && ns.Meta ? ns.Meta.getCompanion(genre.id) : null;
    if (companionInfo) {
      paragraphs.push({
        chapterNo: startIndex,
        stageLabel: "",
        text: ns.ProseStitcher.applyTokens(
          `이번 여정에는 이 세계의 문장 속에서 깨어난 동행자 '${companionInfo.name}'이(가) {hero}의 곁에 함께한다.`,
          cleanHero
        ),
        badge: `동행 합류: ${companionInfo.name}`,
        isPayoff: false,
      });
    }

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
      startAct: actNum,
      chapterOrder: chapterOrder,
      intermissionAfter: intermissionAfter,
      customTitle: "",
      chapterIndex: startIndex,
      maxChapters: chapterOrder.length,
      phase: "choose_card", // choose_card | playing_mode | intermission | finished
      activeCard: null,
      isDead: false,
      stats: {
        hp: baseHp,
        maxHp: baseHp,
        ink: baseInk,
        maxInk: baseInk + 4,
        prowess: startProwess,
        wit: startWit,
        tension: actNum === 1 ? 10 : actNum === 2 ? 32 : 54,
      },
      corruption: 0,
      corruptionActiveThisChapter: false,
      dimensionShifts: 0,
      companionName: companionInfo ? companionInfo.name : null,
      paragraphs: paragraphs,
      tensionHistory: [actNum === 1 ? 10 : actNum === 2 ? 32 : 54],
      foreshadowsPlanted: planted,
      foreshadowsPaidOff: [],
      manualPayoffQuota: (mode === "short" ? 1 : 2) + (hasBaitSlot ? 1 : 0),
      relics: starterRelics,
      _freeActRewriteLeft: hasGoldenRewrite ? 1 : 0,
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
        recentGames: [],
      },
    };
  }

  function switchStorylineGenre(state, targetGenre) {
    if (!state || !targetGenre || state.genreId === targetGenre.id) return false;
    const prevTitle = state.genreTitle;
    state.genreId = targetGenre.id;
    state.genreTitle = targetGenre.title;
    state.themePalette = targetGenre.themePalette;
    state.dimensionShifts = (state.dimensionShifts || 0) + 1;

    if (state.companionName && ns.Meta) {
      state.companionName = ns.Meta.getCompanion(targetGenre.id).name;
    }

    state.paragraphs.push({
      chapterNo: state.chapterIndex + 1,
      stageLabel: "차원 전이 · 평행세계의 책갈피",
      text: ns.ProseStitcher.applyTokens(
        `원고의 페이지가 거세게 떨리더니 『${prevTitle}』의 배경이 잉크 안개처럼 흩어지고, 그 자리에 『${targetGenre.title}』의 차원이 겹쳐서기 시작했다. {hero}은(는) 다른 세계에서 건져 올린 단서를 손에 꼭 쥔 채 새로운 법칙의 땅을 밟았다.`,
        state.heroName
      ),
      badge: `스토리라인 전환: ${targetGenre.title}`,
      isPayoff: true,
    });
    return true;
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

  function getUnpaidForeshadows(state) {
    const paidIds = new Set((state.foreshadowsPaidOff || []).map((p) => p.id));
    return (state.foreshadowsPlanted || []).filter((f) => !paidIds.has(f.id));
  }

  function hasForeshadow(state, id) {
    if (!id) return false;
    if (state.foreshadowsPlanted.some((item) => item.id === id)) return true;
    const canResonate = state.dimensionShifts > 0 || state.foreshadowsPlanted.some((item) => item.id === "legacy_echo");
    if (canResonate) {
      return state.foreshadowsPlanted.some(
        (item) => !state.foreshadowsPaidOff.some((p) => p.id === item.id)
      );
    }
    return false;
  }

  function payOffForeshadow(state, id, chapterNo) {
    if (!id) return null;
    let found = state.foreshadowsPlanted.find((item) => item.id === id);
    let resonant = false;
    if (!found) {
      const canResonate = state.dimensionShifts > 0 || state.foreshadowsPlanted.some((item) => item.id === "legacy_echo");
      if (canResonate) {
        found = state.foreshadowsPlanted.find(
          (item) => !state.foreshadowsPaidOff.some((p) => p.id === item.id)
        );
        resonant = true;
      }
    }
    if (!found) return null;
    if (!state.foreshadowsPaidOff.some((item) => item.id === found.id)) {
      state.foreshadowsPaidOff.push({
        id: found.id,
        label: found.label + (resonant ? " (차원 공명)" : ""),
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
      if (typeof localStorage === "undefined" || !state || state.isDead || state.phase === "finished") return;
      localStorage.setItem(AUTOSAVE_KEY, JSON.stringify(state));
    } catch (_) {}
  }

  function loadAutoRun() {
    try {
      if (typeof localStorage === "undefined") return null;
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
      if (typeof localStorage !== "undefined") localStorage.removeItem(AUTOSAVE_KEY);
    } catch (_) {}
  }

  function loadLibrary() {
    try {
      if (typeof localStorage === "undefined") return [];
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
      if (typeof localStorage !== "undefined") {
        localStorage.setItem(LIBRARY_KEY, JSON.stringify(filtered.slice(0, 40)));
      }
    } catch (_) {
      if (typeof localStorage !== "undefined") {
        localStorage.setItem(LIBRARY_KEY, JSON.stringify(filtered.slice(0, 15)));
      }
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
    switchStorylineGenre,
    hasRelic,
    grantRelic,
    plantForeshadow,
    getUnpaidForeshadows,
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
