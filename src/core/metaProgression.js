// 로그라이트 메타 성장(작가 명성 경제 리밸런싱, 5티어 22종 특전, 선행 조건, 도감, 동행 페르소나)
window.Inkbound = window.Inkbound || {};

(function (ns) {
  const META_KEY = "inkbound_meta_v1";

  const TIER_INFO = {
    1: { label: "T1 입문", color: "#94A3B8" },
    2: { label: "T2 숙련", color: "#38BDF8" },
    3: { label: "T3 전문", color: "#34D399" },
    4: { label: "T4 대가", color: "#C084FC" },
    5: { label: "T5 신화", color: "#FACC15" },
  };

  const PERKS = [
    // === Tier 1 · 입문 (45 ~ 80 P) ===
    {
      id: "perk_stamina_1",
      tier: 1,
      category: "기초 스탯",
      name: "튼튼한 만년필대",
      cost: 45,
      requires: [],
      desc: "모든 새 집필 시작 시 기본·최대 체력 +3 영구 증가",
    },
    {
      id: "perk_inkwell_1",
      tier: 1,
      category: "기초 스탯",
      name: "심야의 여분 잉크병",
      cost: 55,
      requires: [],
      desc: "모든 새 집필 시작 시 영감(잉크) +1 추가 보유",
    },
    {
      id: "perk_reroll_plus",
      tier: 1,
      category: "집필 편의",
      name: "퇴고자의 파지함",
      cost: 65,
      requires: [],
      desc: "매 장 전개 수식 문장 리롤 횟수 +2회 추가 (기본 2회 → 4회)",
    },
    {
      id: "perk_bait_slot",
      tier: 1,
      category: "서사 전략",
      name: "치밀한 복선 수첩",
      cost: 80,
      requires: [],
      desc: "3막 '자유 떡밥회수 집필 슬롯' 기본 사용 기회 +1회 추가",
    },

    // === Tier 2 · 숙련 (110 ~ 175 P) ===
    {
      id: "perk_compass",
      tier: 2,
      category: "미니게임 특전",
      name: "야광 나침반",
      cost: 110,
      requires: [],
      desc: "암영 미로 시야 +1.5칸 & 목표 방향 힌트 · 2D 현실 강림 이동속도 +15%",
    },
    {
      id: "perk_chronos",
      tier: 2,
      category: "미니게임 특전",
      name: "황금 태엽",
      cost: 120,
      requires: [],
      desc: "회로 퍼즐·공명 금고 제한시간 +8초 & 강제 해정 1회 · 단서 수색 실수 허용 +2회",
    },
    {
      id: "perk_tarot",
      tier: 2,
      category: "미니게임 특전",
      name: "예언자의 타로",
      cost: 130,
      requires: [],
      desc: "심연의 21(블랙잭) 패 투시 횟수 +1회 추가",
    },
    {
      id: "perk_blade",
      tier: 2,
      category: "미니게임 특전",
      name: "검호의 만년필 촉",
      cost: 145,
      requires: [],
      desc: "일섬 공방 패링 판정 30% 확장 · 탄막 반사 첫 피격 보호막 1회",
    },
    {
      id: "perk_ward_eye",
      tier: 2,
      category: "미니게임 특전",
      name: "파마의 동체시력",
      cost: 155,
      requires: [],
      desc: "결계 급소 격파 PERFECT 판정 확장 · 삼연 요격전 시작 분노 게이지 65% 충전",
    },
    {
      id: "perk_wit_mastery",
      tier: 2,
      category: "능력치 특화",
      name: "현자의 주석서",
      cost: 175,
      requires: [],
      desc: "모든 새 집필 시작 시 기본 지략(wit) +1 영구 증가",
    },
    {
      id: "perk_prowess_mastery",
      tier: 2,
      category: "능력치 특화",
      name: "무신의 필적",
      cost: 175,
      requires: [],
      desc: "모든 새 집필 시작 시 기본 기백(prowess) +1 영구 증가",
    },

    // === Tier 3 · 전문 (240 ~ 360 P) ===
    {
      id: "perk_starter_relic",
      tier: 3,
      category: "유물 개방",
      name: "가문의 비전 유물함",
      cost: 240,
      requires: ["perk_stamina_1"],
      desc: "새 집필 시작과 동시에 무작위 집필 유물 1개 장착 (선행: 튼튼한 만년필대)",
    },
    {
      id: "perk_intermission_master",
      tier: 3,
      category: "여정 보강",
      name: "심야 살롱의 단골",
      cost: 260,
      requires: [],
      desc: "막간 퇴고실 유물 선택지 4개로 확장 & 막간 진입 시 체력 +2 자동 회복",
    },
    {
      id: "perk_encounter_magnet",
      tier: 3,
      category: "사건 확장",
      name: "기연을 부르는 붉은 실",
      cost: 285,
      requires: [],
      desc: "2~11장에서 4번째 특수 사건('✦ 기연 · 돌발 분기') 출현 확률 95%로 대폭 상승",
    },
    {
      id: "concept_legacy",
      tier: 3,
      category: "신규 개념 추가",
      name: "전생 원고의 잔향",
      cost: 320,
      requires: [],
      desc: "서재의 이전 출간작이 선구자 전설로 언급 · 시작 영감 +1 & 전생 떡밥 선택 (회수 필요)",
    },
    {
      id: "perk_golden_rewrite",
      tier: 3,
      category: "운명 조작",
      name: "무결점 퇴고술",
      cost: 360,
      requires: ["perk_inkwell_1"],
      desc: "매 막 첫 1회 '문장 고쳐쓰기' 영감 소모 0 · 비평 시 고쳐쓰기 감점 2회 추가 면제 (선행: 여분 잉크병)",
    },

    // === Tier 4 · 대가 (440 ~ 540 P) ===
    {
      id: "concept_companion",
      tier: 4,
      category: "신규 개념 추가",
      name: "자아를 가진 동행 페르소나",
      cost: 440,
      requires: [],
      desc: "장르 고유 동료 합류 · 장당 1회 실패 자동 원호 및 동료 전용 선택지·대사 추가",
    },
    {
      id: "perk_fame_patron",
      tier: 4,
      category: "메타 성장",
      name: "왕립 문학회의 후원 계약",
      cost: 480,
      requires: [],
      desc: "미니게임 및 탈고 완주 시 획득하는 작가 명성(P) 영구 +35% 증가",
    },
    {
      id: "perk_atlas",
      tier: 4,
      category: "스토리 개방 · 도약",
      name: "전지적 작가 도감",
      cost: 540,
      requires: [],
      desc: "3대 장르 36장 전체 스토리라인 열람 개방 · 새 집필 시 1막/2막/3막 시작점 자유 선택",
    },

    // === Tier 5 · 신화 (680 ~ 950 P) ===
    {
      id: "perk_dimension",
      tier: 5,
      category: "스토리 교차 전환",
      name: "평행세계의 책갈피",
      cost: 680,
      requires: ["perk_atlas"],
      desc: "집필 중 다른 장르 세계관으로 차원 전환 가능 · 이종 떡밥 공명 호환 (선행: 전지적 작가 도감)",
    },
    {
      id: "concept_corruption",
      tier: 5,
      category: "신규 개념 추가",
      name: "금기 침식도와 심연의 저자",
      cost: 780,
      requires: ["perk_blade"],
      desc: "제6 스탯 '침식' 및 [금기 잉크 주입] 해금 · 침식 60%↑ 완주 시 히든 진엔딩 (선행: 검호의 촉)",
    },
    {
      id: "perk_mythic_pen",
      tier: 5,
      category: "신화급 유산",
      name: "불멸의 황금 만년필",
      cost: 950,
      requires: ["perk_wit_mastery", "perk_prowess_mastery"],
      desc: "시작 체력 +4·영감 +1·기백 +1·지략 +1 영구 부여 & 문학 비평 총점 +4점 가산 (선행: 현자+무신)",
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
      xp: 20,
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
      const out = {
        xp: typeof parsed.xp === "number" ? parsed.xp : 20,
        totalRuns: Number(parsed.totalRuns || 0),
        visitedChapters: parsed.visitedChapters || {},
        unlockedPerks: Array.isArray(parsed.unlockedPerks) ? parsed.unlockedPerks : [],
      };
      // 구버전(v9 이하) 140P 미사용 초기 계정만 20P로 자연 전환 (이미 플레이한 계정 보호)
      if (out.totalRuns === 0 && out.unlockedPerks.length === 0 && out.xp === 140) {
        out.xp = 20;
        saveMeta(out);
      }
      return out;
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

  function getMissingPrereqs(perk, meta) {
    const unlocked = (meta && meta.unlockedPerks) || [];
    const reqs = Array.isArray(perk && perk.requires) ? perk.requires : [];
    return reqs
      .filter((rid) => !unlocked.includes(rid))
      .map((rid) => PERKS.find((p) => p.id === rid))
      .filter(Boolean);
  }

  function unlockPerk(perkId) {
    const perk = PERKS.find((p) => p.id === perkId);
    if (!perk) return { ok: false, reason: "존재하지 않는 특전입니다." };
    const meta = loadMeta();
    if (meta.unlockedPerks.includes(perkId)) return { ok: true, already: true, perk, meta };
    const missing = getMissingPrereqs(perk, meta);
    if (missing.length > 0) {
      return {
        ok: false,
        reason: `선행 특전(${missing.map((m) => m.name).join(", ")})을 먼저 해금해야 합니다.`,
        meta,
      };
    }
    if (meta.xp < perk.cost) return { ok: false, reason: `작가 명성이 부족합니다 (필요 ${perk.cost} P)`, meta };
    meta.xp -= perk.cost;
    meta.unlockedPerks.push(perkId);
    saveMeta(meta);
    return { ok: true, perk, meta };
  }

  function addXp(amount) {
    const meta = loadMeta();
    const mult = meta.unlockedPerks.includes("perk_fame_patron") ? 1.35 : 1;
    const gained = Math.round(Math.max(0, Number(amount || 0)) * mult);
    meta.xp = Math.max(0, meta.xp + gained);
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

  function recordRunComplete(totalScore, opts) {
    const meta = loadMeta();
    const o = opts || {};
    const score = Math.max(0, Math.min(100, Number(totalScore || 50)));
    let baseReward = 0;

    if (o.isDead) {
      baseReward = 8 + Math.min(22, Number(o.completedChapters || 1) * 2);
    } else if (o.lengthMode === "short") {
      baseReward = 18 + Math.round((score / 100) * 24) + (score >= 90 ? 8 : 0);
    } else {
      baseReward = 32 + Math.round((score / 100) * 48) + (score >= 90 ? 15 : 0);
    }

    const mult = meta.unlockedPerks.includes("perk_fame_patron") ? 1.35 : 1;
    const reward = Math.round(baseReward * mult);
    meta.xp += reward;
    meta.totalRuns += 1;
    saveMeta(meta);
    return { reward, meta };
  }

  function getCompanion(genreId) {
    return COMPANIONS[genreId] || COMPANIONS.gothic;
  }

  ns.Meta = {
    TIER_INFO,
    PERKS,
    COMPANIONS,
    loadMeta,
    saveMeta,
    hasPerk,
    getMissingPrereqs,
    unlockPerk,
    addXp,
    markChapterVisited,
    isChapterVisited,
    recordRunComplete,
    getCompanion,
  };
})(window.Inkbound);
