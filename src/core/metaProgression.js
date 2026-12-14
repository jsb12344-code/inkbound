// 로그라이트 메타 성장(작가 명성, 9종 특전, 전체 스토리라인 도감, 신규 개념, 동행 페르소나)
window.Inkbound = window.Inkbound || {};

(function (ns) {
  const META_KEY = "inkbound_meta_v1";

  const PERKS = [
    {
      id: "perk_compass",
      category: "미니게임 특전",
      name: "야광 나침반",
      cost: 60,
      desc: "미로찾기 시야 +1.5칸 확장 및 출구 방향 힌트 · 2D 스테이지 이동속도 +15%",
    },
    {
      id: "perk_chronos",
      category: "미니게임 특전",
      name: "황금 태엽",
      cost: 60,
      desc: "선로 연결 퍼즐 · 삼중 자물쇠 제한시간 +8초 · 기억 짝맞추기 실수 허용 +2회",
    },
    {
      id: "perk_tarot",
      category: "미니게임 특전",
      name: "예언자의 타로",
      cost: 60,
      desc: "운명 뽑기에서 함정 패에 붉은 위험 테두리 힌트 표시 · 기본 +1점 시작",
    },
    {
      id: "perk_blade",
      category: "미니게임 특전",
      name: "검호의 만년필 촉",
      cost: 60,
      desc: "일섬 타이밍 결투 급소·방어 구간 35% 확장 · 탄막 회피 첫 피격 1회 보호막",
    },
    {
      id: "perk_atlas",
      category: "스토리 개방 · 도약",
      name: "전지적 작가 도감",
      cost: 70,
      desc: "3대 장르 36장 전체 스토리라인 열람 오픈 · 새 집필 시 1막/2막/3막 시작점 자유 선택",
    },
    {
      id: "perk_dimension",
      category: "스토리 교차 전환",
      name: "평행세계의 책갈피",
      cost: 80,
      desc: "집필 중 다른 장르 스토리라인으로 세계관 차원 전환 가능 · 이전 떡밥 차원 공명 호환",
    },
    {
      id: "concept_corruption",
      category: "신규 개념 추가",
      name: "금기 침식도와 심연",
      cost: 80,
      desc: "제6 스탯 '침식' 및 [금기 잉크 주입] 추가 · 미니게임 강력 버프 & 침식 60%↑ 히든 진엔딩",
    },
    {
      id: "concept_companion",
      category: "신규 개념 추가",
      name: "자아를 가진 동행 페르소나",
      cost: 80,
      desc: "각 장르 고유 동료 합류 · 장당 1회 미니게임 위기 원호 및 원고에 동료 대사 문장 추가",
    },
    {
      id: "concept_legacy",
      category: "신규 개념 추가",
      name: "전생 원고의 잔향",
      cost: 70,
      desc: "서재의 이전 출간작이 선구자 전설로 언급 · 시작 영감 +1 & 전생 떡밥 선택 보유 (회수해야 100%)",
    },
  ];

  const COMPANIONS = {
    gothic: {
      name: "은촛대 정령 루시안",
      rescueNote: "은촛대의 푸른 불꽃이 흔들리며 루시안이 위험한 틈새를 비추어 주었다.",
      lines: [
        "촛불의 그림자 속에서 루시안이 속삭였다. \"아직 마침표를 찍을 때가 아닙니다, 작가님.\"",
        "\"저들의 맹세는 오래전에 썩어 버렸죠.\" 루시안의 작은 불꽃이 어둠을 가르며 길을 열었다.",
        "\"조심하세요. 다음 페이지의 잉크 냄새가 유독 짙군요.\" 루시안이 소매 끝에서 조용히 경고했다.",
      ],
    },
    cyberpunk: {
      name: "고스트 AI 에코-7",
      rescueNote: "에코-7이 적의 연산 회선에 역재밍을 걸어 위기의 찰나를 되돌렸다.",
      lines: [
        "고막 진동자를 통해 에코-7의 차분한 음성이 울렸다. \"확률 계산 완료. 아직 역전 가능합니다.\"",
        "\"기업의 방화벽도 결국 사람이 짠 문장일 뿐이죠.\" 에코-7이 시야에 푸른 우회로를 띄웠다.",
        "\"생체 수치가 흔들리고 있어요. 다음 섹터에선 제가 백업을 맡죠.\" 에코-7의 빛이 깜빡였다.",
      ],
    },
    murim: {
      name: "청명검령 청하",
      rescueNote: "검집 속에서 청하의 맑은 검명이 울려 퍼지며 적의 사기를 흩트렸다.",
      lines: [
        "청명한 검명과 함께 청하의 목소리가 귓가에 닿았다. \"기죽지 마시오. 그대의 검길은 아직 꺾이지 않았소.\"",
        "\"마교의 진법 따위, 선대 장문인의 일검 앞에선 낡은 종이일 뿐이오.\" 청하가 서늘하게 웃었다.",
        "\"숨을 고르시오. 진정한 승부는 다음 초식부터 시작이오.\" 검자루에서 온기가 전해졌다.",
      ],
    },
  };

  function defaultMeta() {
    return {
      xp: 140,
      totalRuns: 0,
      visitedChapters: {},
      unlockedPerks: [],
    };
  }

  function loadMeta() {
    try {
      if (typeof localStorage === "undefined") return defaultMeta();
      const raw = localStorage.getItem(META_KEY);
      if (!raw) {
        const init = defaultMeta();
        saveMeta(init);
        return init;
      }
      const parsed = JSON.parse(raw);
      return {
        xp: typeof parsed.xp === "number" ? parsed.xp : 140,
        totalRuns: Number(parsed.totalRuns || 0),
        visitedChapters: parsed.visitedChapters || {},
        unlockedPerks: Array.isArray(parsed.unlockedPerks) ? parsed.unlockedPerks : [],
      };
    } catch (_) {
      return defaultMeta();
    }
  }

  function saveMeta(meta) {
    try {
      if (typeof localStorage !== "undefined") {
        localStorage.setItem(META_KEY, JSON.stringify(meta));
      }
    } catch (_) {}
  }

  function hasPerk(perkId) {
    const meta = loadMeta();
    return meta.unlockedPerks.includes(perkId);
  }

  function unlockPerk(perkId) {
    const perk = PERKS.find((p) => p.id === perkId);
    if (!perk) return { ok: false, reason: "존재하지 않는 특전" };
    const meta = loadMeta();
    if (meta.unlockedPerks.includes(perkId)) return { ok: true, already: true, meta };
    if (meta.xp < perk.cost) return { ok: false, reason: "작가 명성(P)이 부족합니다", meta };
    meta.xp -= perk.cost;
    meta.unlockedPerks.push(perkId);
    saveMeta(meta);
    return { ok: true, perk, meta };
  }

  function addXp(amount) {
    const meta = loadMeta();
    meta.xp = Math.max(0, meta.xp + Number(amount || 0));
    saveMeta(meta);
    return meta.xp;
  }

  function markChapterVisited(genreId, chapterNo) {
    const meta = loadMeta();
    meta.visitedChapters[`${genreId}:${chapterNo}`] = true;
    saveMeta(meta);
  }

  function isChapterVisited(genreId, chapterNo) {
    const meta = loadMeta();
    return Boolean(meta.visitedChapters[`${genreId}:${chapterNo}`]);
  }

  function recordRunComplete(totalScore) {
    const meta = loadMeta();
    const reward = 40 + Math.round((Number(totalScore || 50) / 100) * 60);
    meta.xp += reward;
    meta.totalRuns += 1;
    saveMeta(meta);
    return { reward, meta };
  }

  function getCompanion(genreId) {
    return COMPANIONS[genreId] || COMPANIONS.gothic;
  }

  ns.Meta = {
    PERKS,
    COMPANIONS,
    loadMeta,
    saveMeta,
    hasPerk,
    unlockPerk,
    addXp,
    markChapterVisited,
    isChapterVisited,
    recordRunComplete,
    getCompanion,
  };
})(window.Inkbound);
