// 동적 스토리렛(QBN) 선택지·조립 문장 확장·전술 접근법·막간 이벤트 엔진
window.Inkbound = window.Inkbound || {};

(function (ns) {
  function rj(str) {
    return ns.Humanizer && typeof ns.Humanizer.resolveJosa === "function"
      ? ns.Humanizer.resolveJosa(str)
      : String(str || "");
  }

  function shuffleCopy(arr) {
    const out = (arr || []).slice();
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = out[i];
      out[i] = out[j];
      out[j] = tmp;
    }
    return out;
  }

  function ensureMem(state) {
    if (!state.storyMemory) {
      state.storyMemory = { usedFollowups: [], usedBattleLines: [], recentGames: [] };
    }
    if (!Array.isArray(state.storyMemory.usedTwists)) state.storyMemory.usedTwists = [];
    if (!Array.isArray(state.storyMemory.usedSpecialCards)) state.storyMemory.usedSpecialCards = [];
    if (!Array.isArray(state.storyMemory.usedWildcards)) state.storyMemory.usedWildcards = [];
    return state.storyMemory;
  }

  // 장르별 추가 수식 문장 8종씩 (총 24종 확장 → 장르당 14종)
  const EXTRA_TWISTS = {
    gothic: [
      {
        id: "free_rewrite",
        name: "여백에 남긴 보험의 인장",
        effectTag: "무료 고쳐쓰기",
        effectDesc: "이번 장 미니게임/전술 실패 시 첫 '문장 고쳐쓰기' 영감 소모 0",
        clauseText: "{hero}은(는) 만일의 사태에 대비해 외투 소매 안에 작은 은빛 예비 인장을 몰래 감춰 두었다.",
        hpDelta: 0,
        inkDelta: 0,
      },
      {
        id: "relic_resonance",
        name: "고서와 유물의 은은한 공명",
        effectTag: "유물 비례 회복",
        effectDesc: "즉시 영감 +1 · 보유 유물 수만큼 체력 회복 (최소 +1)",
        clauseText: "지니고 있던 기이한 소지품이 저택의 차가운 공기와 맞물려 {hero}의 지친 맥박을 조용히 북돋아 주었다.",
        hpDelta: 0,
        inkDelta: 0,
      },
      {
        id: "shadow_trade",
        name: "은촉의 등불로 바꾼 숨결",
        effectTag: "영감-1 → 체력+4",
        effectDesc: "즉시 영감 -1 소모 · 체력 +4 회복",
        clauseText: "{hero}은(는) 쥐고 있던 마력 잔향을 태워 어둠을 물리치고 상처 입은 몸의 기력을 되찾았다.",
        hpDelta: 4,
        inkDelta: -1,
      },
      {
        id: "fate_gamble",
        name: "피로 젖은 타로 카드 한 장",
        effectTag: "무작위 운명",
        effectDesc: "즉시 영감 +1 · 체력 -1~+4 무작위 변동",
        clauseText: "바닥에 떨어진 빛바랜 점술 카드를 집어 든 {hero}은(는) 무슨 변수가 닥치든 받아들이기로 마음먹었다.",
        hpDelta: 0,
        inkDelta: 0,
      },
      {
        id: "secret_hunter",
        name: "열쇠구멍 너머의 숨은 단서",
        effectTag: "비밀 파편 +1",
        effectDesc: "이번 장 돌파 성공 시 숨겨진 비밀 파편 +1 확정 획득",
        clauseText: "{hero}의 예리한 시선이 벽면 틈새에 숨겨진 미세한 균열과 비밀 서랍의 흔적을 포착했다.",
        hpDelta: 0,
        inkDelta: 0,
      },
      {
        id: "berserk_tempo",
        name: "심야 종소리의 광적인 재촉",
        effectTag: "긴장+14% · 영감+2",
        effectDesc: "긴장도 +14% 상승 · 이번 장 돌파 성공 시 영감 +2 추가 획득",
        clauseText: "어디선가 울려 퍼지는 묵직한 종소리가 {hero}의 신경을 극한까지 벼려 놓았다.",
        hpDelta: 0,
        inkDelta: 0,
      },
      {
        id: "vital_insight",
        name: "차가운 촛농과 냉철한 계산",
        effectTag: "체력+1 · 퍼즐/자물쇠 여유",
        effectDesc: "즉시 체력 +1 회복 · 미니게임 제한 시간/기회 여유 보너스",
        clauseText: "{hero}은(는) 떨리는 손끝을 다잡고 눈앞의 장치와 톱니바퀴 구조를 머릿속에서 차분히 분해해 보았다.",
        hpDelta: 1,
        inkDelta: 0,
      },
      {
        id: "iron_poise",
        name: "검은 벨벳 망토의 완충",
        effectTag: "체력+1 · 피해 절반",
        effectDesc: "즉시 체력 +1 회복 · 이번 장 실패 시 받는 피해 절반 경감",
        clauseText: "두꺼운 검은 망토를 팔에 단단히 감아 쥔 {hero}은(는) 어떤 기습이 오더라도 치명상만은 막아낼 태세를 갖추었다.",
        hpDelta: 1,
        inkDelta: 0,
      },
    ],
    cyberpunk: [
      {
        id: "free_rewrite",
        name: "백업 서브루틴 상주",
        effectTag: "무료 고쳐쓰기",
        effectDesc: "이번 장 실패 시 첫 '문장 고쳐쓰기' 영감 소모 0",
        clauseText: "{hero}은(는) 신경 직결 포트에 응급 복구 서브루틴을 미리 띄워 치명적 오류를 즉시 되돌릴 수 있게 해 두었다.",
        hpDelta: 0,
        inkDelta: 0,
      },
      {
        id: "relic_resonance",
        name: "하드웨어 오버링크 공명",
        effectTag: "유물 비례 회복",
        effectDesc: "즉시 영감 +1 · 보유 유물 수만큼 체력 회복 (최소 +1)",
        clauseText: "장착한 보조 칩과 특수 장비들이 일제히 동기화되며 {hero}의 손상된 생체 신호를 안정시켰다.",
        hpDelta: 0,
        inkDelta: 0,
      },
      {
        id: "shadow_trade",
        name: "배터리 방전 응급 수복",
        effectTag: "영감-1 → 체력+4",
        effectDesc: "즉시 영감 -1 소모 · 체력 +4 회복",
        clauseText: "{hero}은(는) 연산 전력을 나노 수복 캡슐로 돌려 지친 육체의 출혈을 순식간에 봉합했다.",
        hpDelta: 4,
        inkDelta: -1,
      },
      {
        id: "fate_gamble",
        name: "미확인 블랙마켓 펌웨어",
        effectTag: "무작위 운명",
        effectDesc: "즉시 영감 +1 · 체력 -1~+4 무작위 변동",
        clauseText: "출처를 알 수 없는 암호화 패치를 의체에 밀어 넣자 시야가 깜빡이며 예측할 수 없는 출력 파동이 번졌다.",
        hpDelta: 0,
        inkDelta: 0,
      },
      {
        id: "secret_hunter",
        name: "패킷 스니퍼 심층 탐색",
        effectTag: "비밀 파편 +1",
        effectDesc: "이번 장 돌파 성공 시 숨겨진 비밀 파편 +1 확정 획득",
        clauseText: "망막 위 스니퍼 프로그램이 적의 통신망에 숨어 있던 기밀 데이터 파편의 좌표를 정확히 짚어 냈다.",
        hpDelta: 0,
        inkDelta: 0,
      },
      {
        id: "berserk_tempo",
        name: "네온 과전류 역류",
        effectTag: "긴장+14% · 영감+2",
        effectDesc: "긴장도 +14% 상승 · 이번 장 돌파 성공 시 영감 +2 추가 획득",
        clauseText: "구역 전체의 네온이 붉게 요동치는 가운데, {hero}은(는) 위험한 고전압을 그대로 동력으로 삼아 앞으로 뛰어들었다.",
        hpDelta: 0,
        inkDelta: 0,
      },
      {
        id: "vital_insight",
        name: "전술 HUD 슬로우 분석",
        effectTag: "체력+1 · 퍼즐/자물쇠 여유",
        effectDesc: "즉시 체력 +1 회복 · 미니게임 제한 시간/기회 여유 보너스",
        clauseText: "{hero}은(는) 안구 렌즈의 분석 배율을 끌어올려 자물쇠 핀과 배선 회로의 미세한 오차를 미리 계산했다.",
        hpDelta: 1,
        inkDelta: 0,
      },
      {
        id: "iron_poise",
        name: "티타늄 외피 보강",
        effectTag: "체력+1 · 피해 절반",
        effectDesc: "즉시 체력 +1 회복 · 이번 장 실패 시 받는 피해 절반 경감",
        clauseText: "팔뚝의 구형 티타늄 장갑판을 전면으로 세운 {hero}은(는) 기습 타격을 받아낼 방어 각도를 확보했다.",
        hpDelta: 1,
        inkDelta: 0,
      },
    ],
    murim: [
      {
        id: "free_rewrite",
        name: "수식간에 남겨 둔 호신 부적",
        effectTag: "무료 고쳐쓰기",
        effectDesc: "이번 장 실패 시 첫 '문장 고쳐쓰기' 영감 소모 0",
        clauseText: "{hero}은(는) 절체절명의 위기에서 한 차례 몸을 바꿀 수 있는 선대 사부의 낡은 호신부를 손바닥 안에 쥐어 두었다.",
        hpDelta: 0,
        inkDelta: 0,
      },
      {
        id: "relic_resonance",
        name: "보물과 진기의 은은한 호응",
        effectTag: "유물 비례 회복",
        effectDesc: "즉시 영감 +1 · 보유 유물 수만큼 체력 회복 (최소 +1)",
        clauseText: "품속에 지닌 영험한 기물들이 저마다 맑은 기운을 내뿜으며 {hero}의 고갈된 기혈을 조용히 채워 주었다.",
        hpDelta: 0,
        inkDelta: 0,
      },
      {
        id: "shadow_trade",
        name: "단전 내공 환기 요법",
        effectTag: "영감-1 → 체력+4",
        effectDesc: "즉시 영감 -1 소모 · 체력 +4 회복",
        clauseText: "{hero}은(는) 흩어진 기운을 모아 상처 난 경맥에 직접 불어넣으며 쓰라린 외상을 급히 다스렸다.",
        hpDelta: 4,
        inkDelta: -1,
      },
      {
        id: "fate_gamble",
        name: "강호 괴인의 낡은 옥패",
        effectTag: "무작위 운명",
        effectDesc: "즉시 영감 +1 · 체력 -1~+4 무작위 변동",
        clauseText: "길목에서 주웠던 정체 모를 옥패가 갑자기 뜨거워지며 {hero}의 기운을 예측 불가능한 소용돌이로 이끌었다.",
        hpDelta: 0,
        inkDelta: 0,
      },
      {
        id: "secret_hunter",
        name: "청명검안의 기맥 간파",
        effectTag: "비밀 파편 +1",
        effectDesc: "이번 장 돌파 성공 시 숨겨진 비밀 파편 +1 확정 획득",
        clauseText: "{hero}의 맑아진 눈빛이 적의 초식 너머에 감춰진 비전의 단서와 은밀한 흔적을 놓치지 않고 짚어 냈다.",
        hpDelta: 0,
        inkDelta: 0,
      },
      {
        id: "berserk_tempo",
        name: "살기 속의 투혼 점화",
        effectTag: "긴장+14% · 영감+2",
        effectDesc: "긴장도 +14% 상승 · 이번 장 돌파 성공 시 영감 +2 추가 획득",
        clauseText: "사방에서 죄어오는 흉흉한 살기를 오히려 호기로 삼은 {hero}은(는) 검집을 당겨 쥐며 숨 막히는 승부에 몸을 던졌다.",
        hpDelta: 0,
        inkDelta: 0,
      },
      {
        id: "vital_insight",
        name: "태극 원리의 흐름 간파",
        effectTag: "체력+1 · 퍼즐/자물쇠 여유",
        effectDesc: "즉시 체력 +1 회복 · 미니게임 제한 시간/기회 여유 보너스",
        clauseText: "{hero}은(는) 적의 기관과 진법이 뻗어 나가는 음양의 이치를 가만히 헤아리며 가장 느슨한 빈틈을 찾아냈다.",
        hpDelta: 1,
        inkDelta: 0,
      },
      {
        id: "iron_poise",
        name: "금강 호신강의 수비",
        effectTag: "체력+1 · 피해 절반",
        effectDesc: "즉시 체력 +1 회복 · 이번 장 실패 시 받는 피해 절반 경감",
        clauseText: "단전의 진기를 피부 바깥으로 얇게 둘러 호신강을 세운 {hero}은(는) 어떤 암습에도 버틸 단단한 방패를 세웠다.",
        hpDelta: 1,
        inkDelta: 0,
      },
    ],
  };

  function getTwistPool(genre) {
    const gId = (genre && genre.id) || "gothic";
    const base = (genre && genre.twistClauses) || [];
    const extras = EXTRA_TWISTS[gId] || EXTRA_TWISTS.gothic;
    return base.concat(extras);
  }

  function pickFreshTwists(state, genre, count) {
    const pool = getTwistPool(genre);
    const mem = ensureMem(state);
    const canSpendInk = (state.stats && state.stats.ink > 0);
    const usable = pool.filter((t) => canSpendInk || t.id !== "shadow_trade");
    let fresh = usable.filter((t) => !mem.usedTwists.includes(t.id));
    if (fresh.length < count) {
      mem.usedTwists = [];
      fresh = usable;
    }
    return shuffleCopy(fresh).slice(0, count);
  }

  function applyTwistImmediateEffects(state, twist) {
    if (!twist) return;
    const mem = ensureMem(state);
    if (!mem.usedTwists.includes(twist.id)) mem.usedTwists.push(twist.id);

    state._freeRewriteThisChapter = twist.id === "free_rewrite";
    state._halfDamageThisChapter = twist.id === "iron_poise";
    state._bonusSecretOnWin = twist.id === "secret_hunter";
    state._bonusInkOnWin = twist.id === "berserk_tempo" ? 2 : 0;
    state._chapterTimeBonusSec = twist.id === "vital_insight" ? 6 : 0;

    if (twist.id === "relic_resonance") {
      const heal = Math.max(1, (state.relics || []).length);
      ns.State.applyStatDelta(state, heal, 1);
    } else if (twist.id === "fate_gamble") {
      const roll = Math.floor(Math.random() * 6) - 1; // -1 ~ +4
      ns.State.applyStatDelta(state, roll, 1);
    } else if (twist.id === "berserk_tempo") {
      state.stats.tension = Math.min(100, (state.stats.tension || 0) + 14);
    }
  }

  // 장르별 돌발 기연(4번째 와일드카드 사건) 6종씩 (총 18종)
  const SPECIAL_CARDS = {
    gothic: [
      {
        id: "sp_gothic_mirror",
        mode: "narrative",
        title: "은빛 거울 속 또 다른 자신의 거래",
        summary: "복도 끝 대형 전신거울 속 그림자가 걸어 나오며 끔찍한 흥정을 제안합니다.",
        tensionDelta: 8,
        draftProse: "금테가 벗겨진 전신거울 앞을 지나치던 순간, 거울 속 {hero}의 모습만이 혼자 움직이며 차가운 유리창을 두드렸다. 거울 너머의 쌍둥이는 핏기 없는 미소를 지으며 소중한 무언가를 내놓으면 강력한 저택의 보물을 내주겠다고 속삭였다.",
        narrativeConfig: {
          prompt: "거울 속 또 다른 자아의 거래 앞에서 {hero}은(는) 어떤 결정을 내리겠습니까?",
          choices: [
            {
              label: "생명력 일부(체력 -3)를 바쳐 거울 너머의 고대 유물을 받아 든다",
              hpDelta: -3,
              inkDelta: 1,
              preferredGames: ["lockpick_dial", "fate_draw"],
              grantRandomRelicOnWin: true,
              archetypeTag: "🩸 피의 거래 · 유물 획득",
              outcomeProse: "{hero}은(는) 찬 유리창에 손바닥을 얹고 서늘한 한기가 혈관을 타고 빠져나가는 고통을 견뎌 냈다. 이윽고 거울이 물결처럼 갈라지며 차가운 빛을 띤 고대의 유물 하나가 손아귀로 묵직하게 떨어졌다.",
            },
            {
              label: "거울의 환상을 역이용해 숨겨진 마력의 비밀을 꿰뚫는다",
              hpDelta: 0,
              inkDelta: 2,
              preferredGames: ["memory_match", "pipe_puzzle"],
              bonusStatOnWin: { key: "wit", val: 1 },
              archetypeTag: "🧠 지략 성장 (+1)",
              outcomeProse: "거울의 이면에 새겨진 거꾸로 된 라틴어 술식을 간파한 {hero}은(는) 촛불 각도를 틀어 환상의 술수를 깨뜨렸다. 산산이 흩어지는 거울 빛 속에서 서고 전체를 꿰뚫는 날카로운 통찰이 피어올랐다.",
            },
            {
              label: "은장도로 거울 면을 정면으로 내리쳐 단번에 박살 낸다",
              hpDelta: 1,
              inkDelta: 0,
              preferredGames: ["clash_timing", "bullet_dodge"],
              bonusStatOnWin: { key: "prowess", val: 1 },
              archetypeTag: "⚔️ 기백 성장 (+1)",
              outcomeProse: "{hero}은(는) 망설임 없이 거울 한복판을 향해 강하게 일격을 꽂아 넣었다. 굉음과 함께 유리 조각이 비처럼 쏟아지며 불길한 유혹은 완전히 소멸했고 오히려 주저 없는 기백이 온몸에 차올랐다.",
            },
          ],
        },
      },
      {
        id: "sp_gothic_auction",
        mode: "narrative",
        title: "촛불 꺼진 심야 서고의 유령 경매",
        summary: "가면 쓴 망령들의 은밀한 경매장에 휩쓸려 귀한 물품이나 안식을 걸고 내기를 벌입니다.",
        tensionDelta: 7,
        draftProse: "닫힌 문 틈으로 은화 부딪히는 소리가 들려 들여다보니, 반투명한 망령들이 둥근 탁자 주위에 둘러앉아 기이한 촛불 경매를 열고 있었다. {hero}이(가) 발을 들이자 검은 가면을 쓴 경매사가 정중히 고개를 숙이며 빈 좌석을 가리켰다.",
        narrativeConfig: {
          prompt: "기괴한 망령들의 경매장에서 {hero}은(는) 무엇을 얻어 나오겠습니까?",
          choices: [
            {
              label: "영감 1을 내걸고 희귀한 비밀 유물 상자에 입찰한다",
              hpDelta: 0,
              inkDelta: -1,
              preferredGames: ["fate_draw"],
              grantRandomRelicOnWin: true,
              archetypeTag: "🎰 도박수 · 유물 낙찰",
              outcomeProse: "{hero}은(는) 영력의 잔향을 판돈으로 걸어 가위바위보처럼 아슬아슬한 경매의 판을 주도했다. 낙찰봉이 세 번 울리자 경매사가 바친 검은 상자 안에서 진귀한 집필 유물이 모습을 드러냈다.",
            },
            {
              label: "망령들의 허세를 간파해 피로 회복의 비약을 빼앗는다",
              hpDelta: 4,
              inkDelta: 0,
              preferredGames: ["memory_match", "lockpick_dial"],
              archetypeTag: "💊 체력 대량 회복",
              outcomeProse: "경매품 중 하나가 평범한 유리병에 담긴 붉은 생명의 비약임을 알아본 {hero}은(는) 정교한 속임수로 시선을 돌린 뒤 단숨에 비약을 낚아챘다. 목을 타고 흐른 따뜻한 기운이 지친 몸을 깊이 달래 주었다.",
            },
            {
              label: "탁자 아래 숨겨진 비밀 통로 지도를 몰래 베껴 나온다",
              hpDelta: 1,
              inkDelta: 1,
              preferredGames: ["maze_escape"],
              tensionDeltaOnWin: -10,
              archetypeTag: "🌀 은신 탈출 · 긴장 완화",
              outcomeProse: "망령들이 경매 물품에 정신이 팔린 틈을 타 탁자 밑에 새겨진 우회 통로 도면을 손에 넣은 {hero}은(는) 아무 소리도 남기지 않고 다음 복도로 미끄러지듯 빠져나왔다.",
            },
          ],
        },
      },
      {
        id: "sp_gothic_orgel",
        mode: "narrative",
        title: "저주받은 황동 오르골과 악사의 유령",
        summary: "홀로 선율을 뿜어내는 오르골을 다뤄 어긋난 운명의 매듭을 정리합니다.",
        tensionDelta: 6,
        draftProse: "어두운 응접실 구석에서 뚜껑이 열린 황동 오르골 하나가 주인 없이 처연한 자장가를 연주하고 있었다. {hero}이(가) 다가가자 음률에 이끌린 검은 실오라기들이 방 안의 어지러운 기운을 둥글게 감아 들이기 시작했다.",
        narrativeConfig: {
          prompt: "울려 퍼지는 오르골 선율 앞에서 {hero}은(는) 어떤 수를 쓰겠습니까?",
          choices: [
            {
              label: "어지러운 단서 하나를 악사의 선율에 실어 깨끗이 봉인한다",
              hpDelta: 2,
              inkDelta: 2,
              preferredGames: ["pipe_puzzle", "memory_match"],
              pruneOldestBaitOnWin: true,
              archetypeTag: "✂️ 미회수 떡밥 정리 · +2 회복",
              outcomeProse: "{hero}은(는) 오르골의 태엽을 반대로 감으며 그동안 발목을 잡던 묵은 의문 하나를 맑은 화음 속으로 조용히 흘려보냈다. 어지럽던 실타래가 풀리자 가슴속을 짓누르던 답답함까지 말끔히 가셨다.",
            },
            {
              label: "음률의 박자에 맞춰 오르골 속 숨은 태엽 열쇠를 꺼낸다",
              hpDelta: 0,
              inkDelta: 2,
              preferredGames: ["lockpick_dial", "clash_timing"],
              archetypeTag: "🗝 영감 보충 (+2)",
              outcomeProse: "오르골 톱니바퀴가 맞물리는 미세한 순간을 정확히 노려 이중 바닥을 열어젖힌 {hero}은(는) 그 안에서 당주의 인장이 찍힌 맑은 수정 잉크병을 건져 올렸다.",
            },
            {
              label: "악사의 잔향을 진정시켜 축복의 노래를 듣는다",
              hpDelta: 3,
              inkDelta: 1,
              preferredGames: ["fate_draw", "maze_escape"],
              archetypeTag: "🕯 체력 +3 · 영감 +1",
              outcomeProse: "부러진 현을 손수 이어 주자 눈물을 훔치던 유령 악사는 고개를 끄덕이며 부드러운 치유의 선율을 한 소절 연주해 주고 연기처럼 사라졌다.",
            },
          ],
        },
      },
      {
        id: "sp_gothic_confessional",
        mode: "narrative",
        title: "은촛대 밀실의 무인 고해소",
        summary: "낡은 참나무 고해소 너머에서 들려오는 정체불명의 속삭임에 응답합니다.",
        tensionDelta: 7,
        draftProse: "예배당 복도 한쪽에 자리한 참나무 고해소 문이 저절로 삐걱거리며 열렸다. 격자 너머에 아무도 앉아 있지 않음에도 {hero}의 귀에는 저택 과거의 비밀을 거래하려는 낮은 속삭임이 똑똑히 울려 퍼졌다.",
        narrativeConfig: {
          prompt: "어둠의 고해소 너머 목소리에게 {hero}은(는) 무엇을 답하겠습니까?",
          choices: [
            {
              label: "숨겨진 비밀을 캐묻고 운명의 주사위를 던진다",
              hpDelta: 0,
              inkDelta: 1,
              preferredGames: ["fate_draw"],
              bonusSecretOnWin: true,
              archetypeTag: "🎲 도박수 · 비밀 파편 +1",
              outcomeProse: "{hero}이(가) 날카로운 질문으로 목소리의 정체를 찌르자, 격자 틈새로 봉인된 문서 조각 하나가 미끄러져 나왔다. 누구도 알지 못했던 가문의 숨은 이면이 손안에 쥐어졌다.",
            },
            {
              label: "격자를 부수고 들어가 숨어 있던 밀실 약재를 확보한다",
              hpDelta: 4,
              inkDelta: 0,
              preferredGames: ["clash_timing", "bullet_dodge"],
              archetypeTag: "⚔️ 돌파 · 체력 +4",
              outcomeProse: "속삭임의 근원지를 간파하고 참나무 문을 걷어찬 {hero}은(는) 빈 의자 뒤에 숨겨진 비상 약상자와 붕대를 찾아내 깊은 상처를 깨끗이 처치했다.",
            },
            {
              label: "목소리의 주파수를 역추적해 저주 결계를 약화한다",
              hpDelta: 1,
              inkDelta: 1,
              preferredGames: ["pipe_puzzle"],
              tensionDeltaOnWin: -12,
              archetypeTag: "🧩 퍼즐 · 긴장도 대폭 하락",
              outcomeProse: "고해소 바닥을 따라 흐르던 낡은 은선의 연결을 고쳐 꽂자 예배당 전체를 짓누르던 불길한 압박감이 눈에 띄게 잦아들었다.",
            },
          ],
        },
      },
      {
        id: "sp_gothic_clockbox",
        mode: "narrative",
        title: "시계공의 잊혀진 삼중 태엽 함",
        summary: "복도 바닥에 떨어진 정교한 태엽 상자를 해체하거나 역이용합니다.",
        tensionDelta: 6,
        draftProse: "누군가 황급히 도망치다 떨어뜨린 듯한 호두나무 태엽 상자가 붉은 양탄자 위에 놓여 있었다. 뚜껑에는 '열 수 있는 자만이 시간을 거스른다'는 은빛 각인이 희미하게 반짝이고 있었다.",
        narrativeConfig: {
          prompt: "정교한 삼중 태엽 상자 앞에서 {hero}은(는) 어떻게 움직이겠습니까?",
          choices: [
            {
              label: "삼중 핀을 정밀하게 풀어 숨겨진 태엽 유물을 회수한다",
              hpDelta: 0,
              inkDelta: 1,
              preferredGames: ["lockpick_dial"],
              grantRandomRelicOnWin: true,
              archetypeTag: "🔐 자물쇠 · 유물 획득",
              outcomeProse: "숨을 죽이고 세 개의 미세한 스프링을 순서대로 젖히자 경쾌한 소리와 함께 상자가 열렸다. 벨벳 안감 위로 기묘한 힘을 지닌 유물이 모습을 드러냈다.",
            },
            {
              label: "톱니 구조를 분석해 지략을 한 단계 끌어올린다",
              hpDelta: 0,
              inkDelta: 1,
              preferredGames: ["pipe_puzzle", "memory_match"],
              bonusStatOnWin: { key: "wit", val: 1 },
              archetypeTag: "🧠 지략 성장 (+1)",
              outcomeProse: "상자 내부의 시간 차 작동 방식을 끝까지 추적해 낸 {hero}은(는) 블랙우드 저택 전체의 시계탑 기계 구조까지 단번에 유추할 수 있는 날카로운 안목을 얻었다.",
            },
            {
              label: "상자의 영력을 흡수해 지친 심신을 즉시 회복한다",
              hpDelta: 3,
              inkDelta: 1,
              preferredGames: ["fate_draw"],
              archetypeTag: "✨ 균형 회복",
              outcomeProse: "잠금장치를 여는 대신 내부의 마력 핵을 조심스레 풀어내자 맑고 따뜻한 빛이 흩어지며 지쳐 있던 호흡과 상처를 고르게 어루만져 주었다.",
            },
          ],
        },
      },
      {
        id: "sp_gothic_bloodcontract",
        mode: "narrative",
        title: "금서고 구석의 백지 혈서",
        summary: "아무것도 적히지 않은 양피지 계약서 앞에서 운명의 대가를 선택합니다.",
        tensionDelta: 9,
        draftProse: "촛불이 꺼질 듯 흔들리는 책장 모서리에 깃펜 한 자루와 백지 양피지가 정갈하게 놓여 있었다. 양피지 가장자리에는 이전 방문객들이 흘린 듯한 핏자국이 겹겹이 말라붙어 섬뜩한 무게감을 뿜어냈다.",
        narrativeConfig: {
          prompt: "백지 계약서와 깃펜을 앞에 두고 {hero}은(는) 어떤 선택을 하겠습니까?",
          choices: [
            {
              label: "체력을 내걸고(체력 -2) 막강한 힘(기백+1 · 영감+2)을 얻는다",
              hpDelta: -2,
              inkDelta: 2,
              preferredGames: ["fate_draw", "bullet_dodge"],
              bonusStatOnWin: { key: "prowess", val: 1 },
              archetypeTag: "🩸 고위험 · 기백+1 영감+2",
              outcomeProse: "차가운 깃펜을 들어 서늘한 서약의 틈을 돌파한 {hero}의 온몸으로 거침없는 기운이 휘몰아쳤다. 손끝이 쓰라렸으나 어떤 적 앞에서도 밀리지 않을 단단한 힘이 자리 잡았다.",
            },
            {
              label: "계약서의 허점을 찢어 버려 얽힌 의문의 매듭을 풀어 버린다",
              hpDelta: 1,
              inkDelta: 1,
              preferredGames: ["clash_timing"],
              pruneOldestBaitOnWin: true,
              archetypeTag: "✂️ 미회수 떡밥 1건 정리",
              outcomeProse: "계약서가 요구하는 속박을 단칼에 베어 넘기자, 오랫동안 발목을 잡던 묵은 수수께끼의 그림자 하나가 연기와 함께 깨끗이 지워졌다.",
            },
            {
              label: "함정만 남기고 깃펜 아래 숨은 붕대와 비밀 메모를 챙긴다",
              hpDelta: 3,
              inkDelta: 0,
              preferredGames: ["maze_escape"],
              bonusSecretOnWin: true,
              archetypeTag: "🌀 회복 + 비밀 파편",
              outcomeProse: "위험한 계약은 외면한 채 책상 밑에 꽂혀 있던 비밀 조각과 비상 치료약을 챙긴 {hero}은(는) 침착하게 다음 회랑으로 발걸음을 옮겼다.",
            },
          ],
        },
      },
    ],
    cyberpunk: [
      {
        id: "sp_cp_riper",
        mode: "narrative",
        title: "뒷골목 암시장 신경 개조 브로커",
        summary: "낡은 컨테이너 안에서 의체 리미터와 불법 유물 칩을 거래하는 괴짜 브로커를 만납니다.",
        tensionDelta: 8,
        draftProse: "비 쏟아지는 골목 깊숙한 컨테이너 문이 열리자 푸른 수술등 아래 네 개의 로봇 팔을 단 브로커가 고글을 들어 올렸다. \"이 구역에서 오래 살려면 구형 부품으론 어림없지. 뭘 걸고 거래할 텐가?\"",
        narrativeConfig: {
          prompt: "암시장 브로커의 제안에 {hero}은(는) 무엇을 택하겠습니까?",
          choices: [
            {
              label: "생체 내구도 일부(체력 -3)를 떼어 주고 군용 유물 모듈을 이식한다",
              hpDelta: -3,
              inkDelta: 1,
              preferredGames: ["lockpick_dial", "pipe_puzzle"],
              grantRandomRelicOnWin: true,
              archetypeTag: "🩸 의체 거래 · 유물 획득",
              outcomeProse: "마취도 없이 신경 단자를 잇는 격통을 이빨을 악물고 버텨 내자 시야 한켠에 낯선 고성능 모듈이 매끄럽게 기동했다. 대가는 컸지만 이제 기업의 정예와도 맞설 무기가 손에 들어왔다.",
            },
            {
              label: "브로커의 연산 코어를 해킹해 역으로 지략 모듈(+1)을 얻어낸다",
              hpDelta: 0,
              inkDelta: 2,
              preferredGames: ["pipe_puzzle", "memory_match"],
              bonusStatOnWin: { key: "wit", val: 1 },
              archetypeTag: "🧠 지략 성장 (+1)",
              outcomeProse: "브로커가 방심한 틈을 타 작업대 단말기에 숨겨진 기업 보안 우회 알고리즘을 통째로 복사해 낸 {hero}은(는) 한층 날카로워진 해킹 감각을 챙겨 골목을 빠져나왔다.",
            },
            {
              label: "무료 나노 수복 키트를 흥정해 상처를 말끔히 고친다",
              hpDelta: 4,
              inkDelta: 0,
              preferredGames: ["fate_draw"],
              archetypeTag: "💊 체력 +4 회복",
              outcomeProse: "예전 의뢰인의 이름을 넌지시 꺼내 브로커를 압박하자 놈은 투덜거리면서도 최고급 나노 수복 패치를 던져 주었다. 손상된 피부와 근육이 빠르게 재생되었다.",
            },
          ],
        },
      },
      {
        id: "sp_cp_ai_core",
        mode: "narrative",
        title: "폐기 구역의 자각한 예언 AI 코어",
        summary: "스스로 작동을 멈추기 직전의 구형 인공지능 코어와 마지막 데이터를 교환합니다.",
        tensionDelta: 7,
        draftProse: "누전되는 전선 더미 한가운데에서 금이 간 홀로그램 프로젝터가 희미하게 깜빡이며 {hero}을(를) 불러 세웠다. 기업이 폐기한 초기 확률 연산 AI가 마지막 배터리를 짜내어 도시의 변수들을 계산하고 있었다.",
        narrativeConfig: {
          prompt: "꺼져 가는 예언 AI 앞에서 {hero}은(는) 어떤 작업을 수행하겠습니까?",
          choices: [
            {
              label: "얽힌 추적 신호 하나를 소거해 추적망의 꼬리를 자른다",
              hpDelta: 2,
              inkDelta: 2,
              preferredGames: ["pipe_puzzle", "lockpick_dial"],
              pruneOldestBaitOnWin: true,
              archetypeTag: "✂️ 미회수 떡밥 정리 · +2 회복",
              outcomeProse: "AI의 남은 연산력을 빌려 발목을 잡던 묵은 데이터 흔적 하나를 영구 삭제하자, 경보 망막에 떠 있던 경고 수치가 한결 가벼워졌다.",
            },
            {
              label: "AI의 확률 도박 엔진에 접속해 비밀 유물을 찾아낸다",
              hpDelta: 0,
              inkDelta: 1,
              preferredGames: ["fate_draw"],
              grantRandomRelicOnWin: true,
              archetypeTag: "🎰 도박수 · 유물 획득",
              outcomeProse: "난수 배열을 정확한 박자로 끊어 내자 코어 하단 금고가 열리며 아크 타워 초기 설계자가 숨겨 둔 특수 유물이 손안에 떨어졌다.",
            },
            {
              label: "AI가 남긴 기밀 메모리 파편을 다운로드하고 전원을 내린다",
              hpDelta: 1,
              inkDelta: 2,
              preferredGames: ["memory_match"],
              bonusSecretOnWin: true,
              archetypeTag: "🃏 비밀 파편 +1 · 영감 +2",
              outcomeProse: "AI가 마지막으로 내민 진실의 메모리 파편을 안전하게 받아 적은 {hero}은(는) 고요해진 폐기 구역을 뒤로하고 다음 구역으로 이동했다.",
            },
          ],
        },
      },
      {
        id: "sp_cp_laundry",
        mode: "narrative",
        title: "24시 기억 세탁소의 타인의 기억",
        summary: "네온 간판이 깜빡이는 무인 기억 세탁소에서 낯선 전투 본능이나 회피 경로를 내려받습니다.",
        tensionDelta: 6,
        draftProse: "산성비를 피해 들어선 무인 기억 세탁소에는 텅 빈 캡슐 의자 두 개와 주인 없는 백금 칩 세 개가 진열되어 있었다. 모니터 화면에는 '남의 기억 한 조각, 당신의 상처 혹은 영감과 교환하세요'라는 문구가 깜빡였다.",
        narrativeConfig: {
          prompt: "주인 없는 백금 칩 앞에서 {hero}은(는) 무엇을 선택하겠습니까?",
          choices: [
            {
              label: "구형 용병의 전투 반사신경 칩을 삽입한다 (기백 +1)",
              hpDelta: -1,
              inkDelta: 1,
              preferredGames: ["clash_timing", "bullet_dodge"],
              bonusStatOnWin: { key: "prowess", val: 1 },
              archetypeTag: "⚔️ 기백 성장 (+1)",
              outcomeProse: "관자놀이를 찌르는 두통이 지나가자, 낯선 전장의 총성과 탄도를 읽는 본능이 근육 깊숙이 각인되었다. 주먹을 쥐는 감각부터 달라져 있었다.",
            },
            {
              label: "캡슐의 생체 회복 기능을 가동해 상처를 치료한다",
              hpDelta: 4,
              inkDelta: 0,
              preferredGames: ["lockpick_dial"],
              archetypeTag: "💊 체력 +4 회복",
              outcomeProse: "캡슐 제어 코드를 우회해 의료 세정 모드를 켜자 푸른 안개가 전신을 감싸며 타박상과 화상을 빠르게 가라앉혔다.",
            },
            {
              label: "도시 지하 암흑 지도 데이터를 빼내 긴장도를 낮춘다",
              hpDelta: 1,
              inkDelta: 1,
              preferredGames: ["maze_escape"],
              tensionDeltaOnWin: -12,
              archetypeTag: "🌀 은신 경로 · 긴장 -12%",
              outcomeProse: "캡슐 메모리에서 감시 드론의 사각 순찰 지도를 빼낸 {hero}은(는) 한결 여유로운 발걸음으로 빗속을 빠져나갔다.",
            },
          ],
        },
      },
      {
        id: "sp_cp_drone_broker",
        mode: "narrative",
        title: "옥상 드론 해커의 은밀한 투하",
        summary: "옥상 환풍구 틈에서 드론을 조종하는 익명의 해커와 공중 보급 상자를 두고 거래합니다.",
        tensionDelta: 7,
        draftProse: "빗방울을 가르는 작은 회전익 소리와 함께 스텔스 드론 한 기가 {hero} 앞 바닥에 낙하산을 매단 철제 상자를 내려놓았다. 작은 스피커에서 변조된 목소리가 흘러나왔다. \"네가 아크 타워를 치려는 그 녀석인가? 공짜는 없다.\"",
        narrativeConfig: {
          prompt: "드론 해커가 보낸 상자 앞에서 {hero}은(는) 어떻게 대응하겠습니까?",
          choices: [
            {
              label: "영감 1을 내주고 상자 속 특수 유물 장비를 챙긴다",
              hpDelta: 0,
              inkDelta: -1,
              preferredGames: ["lockpick_dial", "fate_draw"],
              grantRandomRelicOnWin: true,
              archetypeTag: "📦 유물 획득",
              outcomeProse: "요구한 암호 키를 송신하자 상자의 전자 잠금장치가 풀리며 제9구역에서 좀처럼 구할 수 없는 희귀 특수 장비가 모습을 드러냈다.",
            },
            {
              label: "드론의 역추적 주파수를 끊고 배터리 팩만 낚아챈다",
              hpDelta: 2,
              inkDelta: 2,
              preferredGames: ["clash_timing"],
              archetypeTag: "⚡ 체력+2 · 영감+2",
              outcomeProse: "수상한 발신기를 순식간에 떼어 낸 뒤 상자 안의 고효율 에너지 팩과 응급 젤을 확보한 {hero}은(는) 흔적도 남기지 않고 사라졌다.",
            },
            {
              label: "드론 카메라 너머 해커의 지략 패턴을 읽어낸다",
              hpDelta: 0,
              inkDelta: 1,
              preferredGames: ["pipe_puzzle"],
              bonusStatOnWin: { key: "wit", val: 1 },
              archetypeTag: "🧠 지략 성장 (+1)",
              outcomeProse: "상대 해커가 사용한 다중 프록시 구조를 거꾸로 분석해 낸 {hero}은(는) 기업 보안망까지 뚫을 수 있는 새로운 기법을 체득했다.",
            },
          ],
        },
      },
      {
        id: "sp_cp_roulette",
        mode: "narrative",
        title: "지하 술집의 네온 러시안 룰렛",
        summary: "무법자들의 아지트에서 한 판의 운명 내기를 벌여 판을 뒤집을 보상을 노립니다.",
        tensionDelta: 9,
        draftProse: "녹슨 철문 너머 지하 술집 테이블 위로 붉은 네온이 어른거렸다. 흉터투성이 용병들이 구형 리볼버와 고액 칩을 올려놓고 도발하듯 {hero}을(를) 손짓했다.",
        narrativeConfig: {
          prompt: "위험한 네온 도박판 앞에서 {hero}은(는) 어떤 패를 잡겠습니까?",
          choices: [
            {
              label: "목숨을 건 운명의 승부로 유물 또는 대형 성장을 노린다",
              hpDelta: 0,
              inkDelta: 1,
              preferredGames: ["fate_draw"],
              grantRandomRelicOnWin: true,
              archetypeTag: "🎰 하이리스크 · 유물 획득",
              outcomeProse: "차가운 방아쇠 울림마저 계산에 넣고 판돈을 밀어붙인 {hero}은(는) 숨 막히는 정적 끝에 판을 쓸어 담고 놈들이 감춰 둔 유물을 차지했다.",
            },
            {
              label: "눈속임을 간파해 난장판 속에서 기백을 단련한다",
              hpDelta: -1,
              inkDelta: 1,
              preferredGames: ["bullet_dodge", "clash_timing"],
              bonusStatOnWin: { key: "prowess", val: 1 },
              archetypeTag: "🔥 난투 · 기백+1",
              outcomeProse: "상대의 속임수를 단번에 들춰낸 뒤 뒤집힌 테이블 사이로 날아드는 흉기를 피하며 주동자를 제압한 {hero}의 움직임이 한층 거침없어졌다.",
            },
            {
              label: "술집 뒤편 비밀 출구를 확보하며 쏠쏠한 보급품을 챙긴다",
              hpDelta: 3,
              inkDelta: 1,
              preferredGames: ["maze_escape"],
              archetypeTag: "🌀 안전한 이득 (+3 회복)",
              outcomeProse: "도박판의 소란을 틈타 술집 카운터 뒤의 의료 보급품과 통행 암호를 손에 넣은 {hero}은(는) 조용히 뒷문으로 빠져나갔다.",
            },
          ],
        },
      },
      {
        id: "sp_cp_courier",
        mode: "narrative",
        title: "탈주 연구원이 떨군 암호 케이스",
        summary: "고속도로 교각 아래서 총상을 입고 사라진 연구원의 잠긴 가방을 발견합니다.",
        tensionDelta: 7,
        draftProse: "빗물에 씻겨 나가는 핏자국을 따라가자 교각 기둥 뒤에 누군가 버리고 간 티타늄 암호 케이스가 놓여 있었다. 바이오 락 타이머가 10초 뒤 자폭 모드로 넘어가려 붉게 깜빡이고 있었다.",
        narrativeConfig: {
          prompt: "자폭 직전의 암호 케이스 앞에서 {hero}은(는) 어떻게 움직이겠습니까?",
          choices: [
            {
              label: "회로를 해체해 기밀 파편과 영감을 확보한다",
              hpDelta: 0,
              inkDelta: 2,
              preferredGames: ["lockpick_dial", "pipe_puzzle"],
              bonusSecretOnWin: true,
              archetypeTag: "🔐 비밀 파편 +1 · 영감 +2",
              outcomeProse: "폭발 1초 전 마지막 핀을 뽑아 내자 연기와 함께 열린 케이스 안에서 기업의 아킬레스건이 담긴 비밀 데이터 칩이 모습을 드러냈다.",
            },
            {
              label: "케이스 안의 응급 주사기와 군용 배터리를 챙긴다",
              hpDelta: 4,
              inkDelta: 0,
              preferredGames: ["memory_match"],
              archetypeTag: "💊 체력 +4 회복",
              outcomeProse: "데이터는 포기하고 의료 실린더 구획만 안전하게 분리한 {hero}은(는) 고순도 합성 혈장을 투여해 떨어진 체력을 크게 회복했다.",
            },
            {
              label: "중복된 단서 신호를 지워 추적 경보를 초기화한다",
              hpDelta: 1,
              inkDelta: 1,
              preferredGames: ["maze_escape"],
              pruneOldestBaitOnWin: true,
              archetypeTag: "✂️ 미회수 떡밥 정리",
              outcomeProse: "가방에 내장된 위치 발신기에 묵은 추적 코드 하나를 덮어씌워 날려 버리자 추격자들의 포위망에 커다란 빈틈이 생겼다.",
            },
          ],
        },
      },
    ],
    murim: [
      {
        id: "sp_murim_gibo",
        mode: "narrative",
        title: "바위 위 기인과의 안개 속 반상 대국",
        summary: "백발의 은거 기인이 바둑판 한 수를 두고 내기를 청해 옵니다.",
        tensionDelta: 6,
        draftProse: "안개가 자욱한 바위 능선 위, 한 백발 노인이 바둑돌을 쥔 채 미동도 없이 {hero}을(를) 기다리고 있었다. \"이 앞을 지나가려거든 내 마지막 사활 문제 한 수만 풀어 보거라. 값진 선물을 주지.\"",
        narrativeConfig: {
          prompt: "은거 기인의 반상 대국 앞에서 {hero}은(는) 어떻게 응수하겠습니까?",
          choices: [
            {
              label: "천변만화의 수읽기로 기인의 사활을 깨뜨린다 (지략 +1)",
              hpDelta: 1,
              inkDelta: 1,
              preferredGames: ["pipe_puzzle", "memory_match"],
              bonusStatOnWin: { key: "wit", val: 1 },
              archetypeTag: "🧠 지략 성장 (+1)",
              outcomeProse: "{hero}이(가) 단 하나의 흑돌을 허허실실의 자리에 놓자 백발 기인이 무릎을 탁 치며 크게 웃었다. 세상의 이치와 수싸움을 꿰뚫는 안목이 한층 깊어졌다.",
            },
            {
              label: "진기로 바둑돌에 내공을 실어 내기를 건다 (유물 획득)",
              hpDelta: -1,
              inkDelta: 1,
              preferredGames: ["fate_draw", "clash_timing"],
              grantRandomRelicOnWin: true,
              archetypeTag: "🎲 기인의 보물 (유물 획득)",
              outcomeProse: "정갈한 검기 한 줄기로 바둑판 한 켠에 수를 두자, 기인은 \"훌륭한 배짱이다\"라며 소매에서 오래 아껴 온 기문 보물 하나를 내어 주었다.",
            },
            {
              label: "기인이 끓여 둔 영약 차를 나누어 마시며 내상을 씻는다",
              hpDelta: 4,
              inkDelta: 0,
              preferredGames: ["lockpick_dial"],
              archetypeTag: "🍵 체력 +4 회복",
              outcomeProse: "승부를 다투는 대신 정중히 예를 갖추어 차 한 잔을 청하자 은거 기인은 부드럽게 웃으며 영험한 약차가 담긴 잔을 권했다. 묵은 내상이 눈 녹듯 풀렸다.",
            },
          ],
        },
      },
      {
        id: "sp_murim_merchant",
        mode: "narrative",
        title: "귀면 보부상의 달빛 야시장",
        summary: "붉은 귀신 가면을 쓴 보부상이 보물과 환약을 꺼내 놓고 거래를 제안합니다.",
        tensionDelta: 7,
        draftProse: "무너진 성황당 처마 아래 붉은 가면을 쓴 보부상이 봇짐을 풀어 놓고 콧노래를 부르고 있었다. 밤안개 속에서도 반짝이는 기이한 기물들이 {hero}의 발걸음을 붙잡았다.",
        narrativeConfig: {
          prompt: "귀면 상인의 봇짐 앞에서 {hero}은(는) 무엇을 고르겠습니까?",
          choices: [
            {
              label: "영감 1을 내어 주고 신비한 비전 유물을 건진다",
              hpDelta: 0,
              inkDelta: -1,
              preferredGames: ["fate_draw"],
              grantRandomRelicOnWin: true,
              archetypeTag: "🎰 도박 · 유물 획득",
              outcomeProse: "귀면 상인이 늘어놓은 세 개의 비단 주머니 중 진기가 깃든 하나를 정확히 짚어 내자 놈은 혀를 차며 진귀한 보물을 건네주었다.",
            },
            {
              label: "불필요하게 얽힌 의문의 증표 하나를 팔아 넘긴다",
              hpDelta: 2,
              inkDelta: 2,
              preferredGames: ["lockpick_dial", "memory_match"],
              pruneOldestBaitOnWin: true,
              archetypeTag: "✂️ 미회수 떡밥 정리 · +2 회복",
              outcomeProse: "품속에서 어지럽기만 하던 낡은 단서 하나를 상인에게 넘기고 맑은 영단과 영감을 받아 오자 마음 한구석이 한결 홀가분해졌다.",
            },
            {
              label: "상인이 숨긴 비밀 밀봉 궤짝의 비문을 훔쳐 본다",
              hpDelta: 0,
              inkDelta: 2,
              preferredGames: ["maze_escape"],
              bonusSecretOnWin: true,
              archetypeTag: "🌀 비밀 파편 +1 · 영감 +2",
              outcomeProse: "상인의 눈을 피해 봇짐 아래 숨겨진 철갑 비문을 빠르게 훑어 낸 {hero}은(는) 마교의 숨겨진 내막까지 덤으로 손에 넣었다.",
            },
          ],
        },
      },
      {
        id: "sp_murim_sword_tomb",
        mode: "narrative",
        title: "황폐한 검총에서 울리는 무명고검",
        summary: "수백 자루 부러진 검이 꽂힌 무덤 한복판에서 맑은 검명을 들은 {hero}이(가) 검의 주인을 가립니다.",
        tensionDelta: 8,
        draftProse: "이끼 낀 돌무덤 위에 꽂힌 녹슨 고검 한 자루가 {hero}의 발소리에 반응하듯 웅웅거리며 떨리기 시작했다. 뿜어져 나오는 날 선 검기가 주위의 안개를 두 동강 내며 실력을 시험하려 들었다.",
        narrativeConfig: {
          prompt: "포효하는 무명고검 앞에서 {hero}은(는) 어떻게 맞서겠습니까?",
          choices: [
            {
              label: "검기를 온몸으로 받아 내며 일검의 경지를 깨우친다 (기백 +1)",
              hpDelta: -2,
              inkDelta: 1,
              preferredGames: ["clash_timing", "bullet_dodge"],
              bonusStatOnWin: { key: "prowess", val: 1 },
              archetypeTag: "⚔️ 기백 성장 (+1)",
              outcomeProse: "무수한 허공의 검압을 정면으로 베어 가르며 버텨 내자 무명고검이 마침내 고개를 숙이듯 멈추었다. 선대 고수의 날카로운 기세가 {hero}의 손목에 온전히 배어들었다.",
            },
            {
              label: "검총의 진법을 풀어 봉인된 호신 보물을 꺼낸다",
              hpDelta: 0,
              inkDelta: 1,
              preferredGames: ["pipe_puzzle"],
              grantRandomRelicOnWin: true,
              archetypeTag: "🧩 진법 해제 · 유물 획득",
              outcomeProse: "사방에 꽂힌 검들의 각도를 바로잡아 오행 진법을 완성하자 돌무덤 중앙이 열리며 숨겨진 비전의 유물이 모습을 드러냈다.",
            },
            {
              label: "고검의 맑은 검명만 빌려 흐트러진 내공을 가다듬는다",
              hpDelta: 3,
              inkDelta: 1,
              preferredGames: ["memory_match"],
              tensionDeltaOnWin: -10,
              archetypeTag: "🕯 회복 +3 · 긴장 완화",
              outcomeProse: "검명의 울림에 맞추어 호흡을 가다듬자 들끓던 화기와 긴장이 순식간에 가라앉으며 몸이 한결 가벼워졌다.",
            },
          ],
        },
      },
      {
        id: "sp_murim_elixir",
        mode: "narrative",
        title: "약선 노인의 석굴 약로 시험",
        summary: "산중 약초 냄새가 진동하는 석굴에서 노인의 탕약 시험에 도전합니다.",
        tensionDelta: 6,
        draftProse: "깊은 계곡 절벽 아래 연기가 모락모락 피어오르는 석굴 안에서 약선(藥仙)이라 불리는 노인이 커다란 청동 약탕기를 휘젓고 있었다. \"내 약방의 독초와 영약을 가려낼 눈이 있다면 단약 한 알 내어 주마.\"",
        narrativeConfig: {
          prompt: "약선 노인의 시험 앞에서 {hero}은(는) 무엇을 택하겠습니까?",
          choices: [
            {
              label: "정확한 기억력으로 영약만 가려내 체력을 크게 회복한다",
              hpDelta: 5,
              inkDelta: 0,
              preferredGames: ["memory_match"],
              archetypeTag: "💊 체력 +5 대폭 회복",
              outcomeProse: "수십 가지 약초 향 속에서 오직 해독과 재생의 영초만을 단숨에 짚어 내자 노인이 껄껄 웃으며 손수 빚은 귀한 환약을 건넸다. 온몸에 새 살이 돋듯 기력이 솟구쳤다.",
            },
            {
              label: "약로의 불길을 다루어 내공의 그릇(영감 +2)을 넓힌다",
              hpDelta: 0,
              inkDelta: 2,
              preferredGames: ["lockpick_dial", "pipe_puzzle"],
              archetypeTag: "🔥 영감 +2",
              outcomeProse: "꺼져 가는 장작 불씨의 강약을 손바닥 바람으로 세밀하게 조율하자 약선 노인은 내공 조절의 솜씨를 극찬하며 진귀한 영초액을 보태 주었다.",
            },
            {
              label: "노인이 감춰 둔 고서 한 권을 베껴 지략(+1)을 얻는다",
              hpDelta: 0,
              inkDelta: 1,
              preferredGames: ["fate_draw"],
              bonusStatOnWin: { key: "wit", val: 1 },
              archetypeTag: "🧠 지략 +1",
              outcomeProse: "약초 도감 여백에 적힌 혈교 진법의 해독법을 꼼꼼히 익힌 {hero}의 시야가 전보다 훨씬 날카로워졌다.",
            },
          ],
        },
      },
      {
        id: "sp_murim_inn_spy",
        mode: "narrative",
        title: "객잔 들보 위의 암살자 밀서",
        summary: "비 내리는 야간 객잔 천장에서 엿듣고 있던 자객과 마주쳐 패권을 빼앗습니다.",
        tensionDelta: 8,
        draftProse: "술잔을 기울이며 잠시 숨을 돌리던 객잔의 들보 위에서 빗소리 사이로 쇠가 스치는 미세한 기척이 들렸다. 천장을 노려본 {hero}의 시선과 검은 복면을 쓴 자객의 눈빛이 정면으로 마주쳤다.",
        narrativeConfig: {
          prompt: "들보 위의 자객과 암살 밀서 앞에서 {hero}은(는) 어떻게 움직이겠습니까?",
          choices: [
            {
              label: "단숨에 날아올라 자객을 제압하고 비밀 밀서를 빼앗는다",
              hpDelta: 0,
              inkDelta: 2,
              preferredGames: ["clash_timing", "bullet_dodge"],
              bonusSecretOnWin: true,
              archetypeTag: "⚔️ 비밀 파편 +1 · 영감 +2",
              outcomeProse: "지붕을 뚫고 도망치려는 자객의 소매를 일격에 끊어 낸 {hero}은(는) 피 묻은 품속에서 암살단 수뇌부의 암호 밀서를 온전히 회수했다.",
            },
            {
              label: "미끼 문서를 역으로 쥐여 보내 꼬리를 떼어 놓는다",
              hpDelta: 2,
              inkDelta: 1,
              preferredGames: ["maze_escape"],
              pruneOldestBaitOnWin: true,
              archetypeTag: "✂️ 미회수 떡밥 정리",
              outcomeProse: "가짜 거짓 단서 하나를 자객의 품에 넘긴 채 어둠 속으로 따돌리자 추격자들의 시선이 완전히 엉뚱한 계곡으로 쏠렸다.",
            },
            {
              label: "객잔 창고에서 자객이 떨어뜨린 명품 행낭을 챙긴다",
              hpDelta: 2,
              inkDelta: 1,
              preferredGames: ["lockpick_dial"],
              grantRandomRelicOnWin: true,
              archetypeTag: "🔐 유물 획득",
              outcomeProse: "자객이 혼비백산 달아나며 남긴 철제 행낭의 자물쇠를 풀어젖히자 강호에서도 귀한 비전 유물이 모습을 드러냈다.",
            },
          ],
        },
      },
      {
        id: "sp_murim_stele",
        mode: "narrative",
        title: "무너진 석실의 고대 심법 비석",
        summary: "돌먼지 아래 묻혀 있던 선대 장문인의 심법 비문을 발견해 깨달음을 얻습니다.",
        tensionDelta: 7,
        draftProse: "우연히 발을 디딘 벽돌이 꺼지며 드러난 좁은 석실 벽면에 천 년은 묵었을 법한 푸른 돌비석이 세워져 있었다. 세월에도 바래지 않은 깊은 검흔이 마치 살아 있는 초식처럼 꿈틀거렸다.",
        narrativeConfig: {
          prompt: "고대의 검흔이 새겨진 비석 앞에서 {hero}은(는) 무엇을 취하겠습니까?",
          choices: [
            {
              label: "검흔의 흐름을 따라 익혀 기백(+1)을 한 단계 높인다",
              hpDelta: 0,
              inkDelta: 1,
              preferredGames: ["clash_timing"],
              bonusStatOnWin: { key: "prowess", val: 1 },
              archetypeTag: "⚔️ 기백 성장 (+1)",
              outcomeProse: "돌비석에 새겨진 아홉 줄기 검흔을 손끝으로 짚으며 세 번 내리 긋자 막혔던 임독양맥이 시원하게 뚫리며 강렬한 기백이 차올랐다.",
            },
            {
              label: "비문 아래 암호 구조를 풀어 지략(+1)과 영감을 얻는다",
              hpDelta: 0,
              inkDelta: 2,
              preferredGames: ["pipe_puzzle", "memory_match"],
              bonusStatOnWin: { key: "wit", val: 1 },
              archetypeTag: "🧠 지략 +1 · 영감 +2",
              outcomeProse: "비석 뒷면에 거꾸로 새겨진 포진의 원리를 끝까지 해독해 낸 {hero}은(는) 어떤 험지에서도 길을 잃지 않을 날카로운 통찰을 얻었다.",
            },
            {
              label: "비석 받침의 비밀 홈을 열어 영약과 비보를 꺼낸다",
              hpDelta: 3,
              inkDelta: 1,
              preferredGames: ["lockpick_dial", "fate_draw"],
              grantRandomRelicOnWin: true,
              archetypeTag: "🗝 체력 +3 · 유물 획득",
              outcomeProse: "음각된 용문양을 눌러 비밀 받침을 열자 맑은 영약 한 병과 오래된 선대의 유물이 찬란한 빛을 띠며 모습을 드러냈다.",
            },
          ],
        },
      },
    ],
  };

  function getChapterCards(state, genre, chapter) {
    if (!state._chapterCardCache) state._chapterCardCache = {};
    const chKey = String(chapter.chapterNo || state.chapterIndex + 1);
    if (state._chapterCardCache[chKey]) return state._chapterCardCache[chKey];

    const baseCards = shuffleCopy(chapter.cards || []);
    const mem = ensureMem(state);
    const chNo = Number(chapter.chapterNo || 1);

    // 2~11장 중 65%(붉은 실 특전 시 95%) 확률로 4번째 '기연 · 돌발 분기' 카드 출현
    const forceSpecial = [3, 6, 9].includes(chNo) && mem.usedSpecialCards.length < 2;
    const specialProb = (ns.Meta && ns.Meta.hasPerk("perk_encounter_magnet")) ? 0.95 : 0.65;
    if (chNo >= 2 && chNo <= 11 && (forceSpecial || Math.random() < specialProb)) {
      const pool = SPECIAL_CARDS[(genre && genre.id) || "gothic"] || SPECIAL_CARDS.gothic;
      const avail = pool.filter((c) => !mem.usedSpecialCards.includes(c.id));
      if (avail.length > 0) {
        const picked = avail[Math.floor(Math.random() * avail.length)];
        mem.usedSpecialCards.push(picked.id);
        baseCards.push(Object.assign({}, picked, { _isWildcardEncounter: true }));
      }
    }

    state._chapterCardCache[chKey] = baseCards;
    return baseCards;
  }

  // 상태 기반(QBN) 돌발 서사 선택지 풀 (선택지 다변화 핵심)
  function buildWildcardPool(state, card) {
    const unpaid = ns.State.getUnpaidForeshadows(state);
    const relics = state.relics || [];
    const relicObj = relics.length > 0 ? (ns.RELICS || []).find((r) => r.id === relics[0]) : null;
    const gId = state.genreId || "gothic";

    const pool = [];

    // 1. 동료 연계 (동료 해금 시 최우선)
    if (state.companionName) {
      pool.push({
        id: "wc_companion",
        archetypeTag: `🤝 동료 연계: ${state.companionName}`,
        label: `${state.companionName}에게 시선 교란을 맡기고 그 틈을 파고든다`,
        hpDelta: 1,
        inkDelta: 1,
        preferredGames: ["maze_escape", "memory_match", "clash_timing"],
        companionSafeWin: true,
        outcomeProse: `{hero}이(가) 눈짓을 보내자 '${state.companionName}'이(가) 정반대 방향에서 요란한 미끼를 던져 주의력을 흩어 놓았다. 적의 시선이 쏠린 결정적 빈틈을 파고든 {hero}은(는) 거의 손상 없이 핵심 목표를 확보하며 여유롭게 다음 국면으로 나아갔다.`,
      });
    }

    // 2. 유물 발동 (유물 1개 이상 보유 시)
    if (relicObj) {
      pool.push({
        id: `wc_relic_${relicObj.id}`,
        archetypeTag: `✦ 유물 활용: ${relicObj.name}`,
        label: `지니고 있던 '${relicObj.name}'의 특수 효력을 끌어내 정면 돌파한다`,
        hpDelta: 2,
        inkDelta: 1,
        preferredGames: ["lockpick_dial", "pipe_puzzle"],
        outcomeProse: `{hero}이(가) 품속의 '${relicObj.name}'을(를) 꺼내 들자 기이한 공명이 일며 앞길을 막던 장애와 위협이 힘없이 어긋났다. 유물이 열어 준 안전한 틈을 타 {hero}은(는) 지친 숨을 고르며 단번에 유리한 고지를 점령했다.`,
      });
    }

    // 3. 체력이 낮을 때 위기 역전 거래
    if ((state.stats && state.stats.hp <= 11)) {
      pool.push({
        id: "wc_desperate_heal",
        archetypeTag: "🩸 위기 역전 · +4 회복",
        label: "위험을 감수하고 비상 보급처·은신처부터 찾아 상처를 봉합한다",
        hpDelta: 4,
        inkDelta: 0,
        preferredGames: ["maze_escape", "lockpick_dial"],
        tensionDeltaOnWin: 6,
        outcomeProse: `이대로 무리했다간 쓰러질 것이라 판단한 {hero}은(는) 정면 대치 대신 구석진 비상 구획으로 몸을 날려 붕대와 회복약을 낚아챘다. 상처는 빠르게 다스렸지만 어둠 속에서 추격의 긴장감은 한층 높아졌다.`,
      });
    }

    // 4. 지략 특화 간파
    if ((state.stats && state.stats.wit >= 3)) {
      pool.push({
        id: "wc_wit_exploit",
        archetypeTag: "🧠 지략 특화 · +2 영감",
        label: `'${card.title}'의 구조와 장치의 맹점을 역산해 단번에 무력화한다`,
        hpDelta: 0,
        inkDelta: 2,
        preferredGames: ["pipe_puzzle", "memory_match"],
        tensionDeltaOnWin: -8,
        outcomeProse: `평소 단련해 둔 날카로운 수읽기로 사방에 깔린 장치와 적의 움직임을 한눈에 꿰뚫은 {hero}은(는) 힘들이지 않고 핵심 급소 하나만을 건드려 국면을 단숨에 뒤집었다.`,
      });
    }

    // 5. 기백 특화 강행 돌파
    if ((state.stats && state.stats.prowess >= 3)) {
      pool.push({
        id: "wc_prowess_blitz",
        archetypeTag: "⚔️ 기백 특화 · 일섬",
        label: "망설임 없이 정면에서 기선을 제압해 길을 강제로 열어젖힌다",
        hpDelta: -1,
        inkDelta: 1,
        preferredGames: ["clash_timing", "ward_shatter", "lane_defense", "bullet_dodge"],
        bonusStatOnGreat: { key: "prowess", val: 1 },
        outcomeProse: `구차한 계략 따위는 필요 없다는 듯 정면으로 쇄도한 {hero}의 거침없는 기세가 상대를 압도했다. 작은 생채기가 남았으나 공포를 짓누른 일격은 그 어떤 길보다 빠르게 출구를 열어젖혔다.`,
      });
    }

    // 6. 운명의 도박수
    pool.push({
      id: "wc_fate_gamble",
      archetypeTag: "🎲 운명의 도박수 (대성공 시 유물)",
      label: "모든 변수를 운명의 판 위에 올려놓고 승부수를 띄운다",
      hpDelta: 0,
      inkDelta: 1,
      preferredGames: ["fate_draw"],
      grantRelicOnGreat: true,
      extraFailHp: -2,
      outcomeProse: `합리적인 계산을 잠시 내려놓고 직감 하나만을 믿은 {hero}의 과감한 도박수가 절묘하게 들어맞았다. 예기치 못한 행운이 겹치며 막혀 있던 활로가 거짓말처럼 뚫려 나갔다.`,
    });

    // 7. 은밀 우회 (장르 맞춤 분위기)
    const stealthLabel = gId === "cyberpunk"
      ? "환기 덕트와 보안 사각을 타고 은밀히 우회해 나간다"
      : gId === "murim"
      ? "벽면의 그림자를 밟는 경신술로 들키지 않고 우회한다"
      : "어둠에 몸을 녹여 불필요한 충돌을 피해 조용히 빠져나간다";
    pool.push({
      id: "wc_shadow_bypass",
      archetypeTag: "🌀 은신 우회 · 긴장 -10%",
      label: stealthLabel,
      hpDelta: 2,
      inkDelta: 0,
      preferredGames: ["maze_escape", "lockpick_dial"],
      tensionDeltaOnWin: -10,
      outcomeProse: `굳이 요란한 소란을 일으킬 필요가 없었던 {hero}은(는) 좁은 틈새와 그림자에 몸을 감춘 채 숨죽여 이동했다. 아무런 경보도 울리지 않은 고요 속에서 흐트러졌던 숨결을 고르게 가다듬었다.`,
    });

    // 8. 떡밥 과적 시 가지치기(정리) 선택지
    if (unpaid.length >= 2) {
      const oldest = unpaid[0];
      pool.push({
        id: "wc_prune_bait",
        archetypeTag: `✂️ 떡밥 가지치기 ('${oldest.label}' 정리)`,
        label: `부담이 되던 '${oldest.label}' 단서를 과감히 폐기하고 당장의 활로를 확보한다`,
        hpDelta: 2,
        inkDelta: 2,
        preferredGames: ["lockpick_dial", "pipe_puzzle"],
        pruneBaitId: oldest.id,
        outcomeProse: `모든 의문을 끝까지 짊어질 순 없다고 판단한 {hero}은(는) 품속에서 무겁게 짐이 되던 '${oldest.label}' 단서를 미련 없이 놓아주었다. 마음이 가벼워지자 오히려 눈앞의 활로가 한층 선명하게 드러났다.`,
      });
    }

    return pool;
  }

  function buildNarrativeChoices(state, card) {
    const cacheKey = `${state.chapterIndex}_${card.id}`;
    if (state._activeNarrativeChoices && state._activeNarrativeChoices.key === cacheKey) {
      return state._activeNarrativeChoices.choices;
    }

    const mem = ensureMem(state);
    const rawChoices = (card.narrativeConfig && card.narrativeConfig.choices) || [];
    const unlockedBase = [];
    const lockedBase = [];

    for (let i = 0; i < rawChoices.length; i++) {
      const c = Object.assign({}, rawChoices[i]);
      if (c.requireForeshadowId) {
        if (ns.State.hasForeshadow(state, c.requireForeshadowId)) {
          c.archetypeTag = c.archetypeTag || "★ 전용 떡밥회수";
          unlockedBase.push(c);
        } else {
          lockedBase.push(c);
        }
      } else {
        unlockedBase.push(c);
      }
    }

    // 잠긴 전용 떡밥 슬롯이 있고, 플레이어가 보유한 다른 미회수 떡밥이 있으면 '응용 회수 분기' 합성!
    const unpaid = ns.State.getUnpaidForeshadows(state);
    const alreadyReadyIds = unlockedBase.filter((x) => x.requireForeshadowId).map((x) => x.requireForeshadowId);
    const flexBait = unpaid.find((b) => !alreadyReadyIds.includes(b.id));
    if (lockedBase.length > 0 && flexBait && state.chapterIndex >= 2) {
      const gId = state.genreId || "gothic";
      const flexOutcome = gId === "murim"
        ? `적당한 비책이 보이지 않던 찰나, {hero}은(는) 품속에 아껴 둔 '${flexBait.label}'을(를) 꺼내 들어 빈틈을 찔렀다. 예상을 빗나간 기발한 수가 정확히 먹혀들며 난관이 단숨에 풀려 나갔다.`
        : gId === "cyberpunk"
        ? `정규 권한이 없던 {hero}은(는) 앞서 확보한 '${flexBait.label}'을(를) 우회 열쇠로 변조해 단말기에 꽂아 넣었다. 시스템이 허점을 허용하며 막혀 있던 경로가 순식간에 열렸다.`
        : `상황에 꼭 맞는 열쇠는 없었으나 {hero}은(는) 지니고 있던 '${flexBait.label}'의 비밀을 이 국면에 대입해 실마리를 풀어냈다. 어긋난 톱니바퀴가 맞물리듯 진실의 문이 묵직하게 열렸다.`;
      const flexChoice = {
        id: `flex_payoff_${flexBait.id}`,
        label: rj(`'${flexBait.label}'을(를) 이 국면의 우회 열쇠로 응용한다`),
        requireForeshadowId: flexBait.id,
        hpDelta: 0,
        inkDelta: 1,
        preferredGames: ["lockpick_dial", "pipe_puzzle", "memory_match"],
        archetypeTag: `★ 떡밥회수 응용: ${flexBait.label}`,
        outcomeProse: flexOutcome,
      };
      unlockedBase.push(flexChoice);
    }

    // 상태 기반 동적 와일드카드 선택지 1~2개 추가하여 선택지 수를 4~5개로 유지
    const wildcardPool = buildWildcardPool(state, card);
    let freshWildcards = wildcardPool.filter((w) => !mem.usedWildcards.includes(w.id));
    if (freshWildcards.length < 2) {
      mem.usedWildcards = [];
      freshWildcards = wildcardPool;
    }
    const pickedWildcards = shuffleCopy(freshWildcards).slice(0, unlockedBase.length >= 4 ? 1 : 2);

    const finalChoices = unlockedBase.concat(pickedWildcards);
    // 잠긴 선택지는 정보 제공용으로 최대 1개만 맨 아래 배치
    if (lockedBase.length > 0) {
      finalChoices.push(lockedBase[0]);
    }

    state._activeNarrativeChoices = { key: cacheKey, choices: finalChoices };
    return finalChoices;
  }

  // 전술 / 2D 카드용 4~5개 접근 방식(Approach) 선택지 생성
  function buildActionApproaches(state, card) {
    const cacheKey = `${state.chapterIndex}_${card.id}`;
    if (state._activeActionApproaches && state._activeActionApproaches.key === cacheKey) {
      return state._activeActionApproaches.approaches;
    }

    const isArena = card.mode === "arena2d";
    const unpaid = ns.State.getUnpaidForeshadows(state);
    const approaches = [];

    // 1. 정면 일합 / 난전 돌입
    approaches.push({
      id: "app_clash",
      title: "⚔️ 정면 격돌 · 날 선 일합으로 제압한다",
      archetypeTag: "기백 중심 · 대성공 시 +1 기백",
      meta: "일섬 결투 / 급소 격파 / 삼연 요격 / 탄막 반사 계열 · 대성공 시 영구 기백 +1",
      preferredGames: ["clash_timing", "ward_shatter", "lane_defense", "bullet_dodge"],
      bonusStatOnGreat: { key: "prowess", val: 1 },
      leadProse: "{hero}은(는) 피할 곳을 찾는 대신 숨을 짧게 내뱉으며 정면으로 거리를 좁혔다.",
    });

    // 2. 원작 전용 모드 (전술: 2d6 주사위 전술 / 2D: 현장 돌파)
    if (!isArena) {
      approaches.push({
        id: "app_tactical_duel",
        title: "🎲 주사위 전술 지휘 (2d6 태세 공방전)",
        archetypeTag: "정통 턴제 결투 · 태세 변경",
        meta: "적의 예고 행동을 읽고 공세/정석/우회 태세로 합을 겨룹니다 (떡밥 인용 일격 가능)",
        directMode: "tactical2d6",
        leadProse: "",
      });
    } else {
      approaches.push({
        id: "app_arena_blitz",
        title: "🏃 2D 현장 강행 돌파 (빠른 파편 회수)",
        archetypeTag: "목표 파편 -1 · 가속 돌파",
        meta: "실전 2D 맵에서 목표 파편 수량을 1개 줄여 빠르게 돌파합니다 (비밀 파편 탐색 가능)",
        directMode: "arena2d",
        arenaMod: { fragmentDelta: -1, timeBonus: 4 },
        leadProse: "",
      });
    }

    // 3. 지략 · 허점 해부
    approaches.push({
      id: "app_wit_sabotage",
      title: "🧩 허점 해부 · 주변 기관과 지형을 역이용한다",
      archetypeTag: "지략 중심 · 영감 +1 / 실패 피해 경감",
      meta: "수정 회로 / 공명 금고 / 단서 수색 / 급소 격파 계열 · 성공 시 영감 +1, 실패 피해 -2 경감",
      preferredGames: ["pipe_puzzle", "lockpick_dial", "memory_match", "ward_shatter"],
      inkBonusOnWin: 1,
      failDamageReduce: 2,
      leadProse: "{hero}은(는) 섣불리 부딪치기보다 주변의 기둥과 장치, 적의 호흡 박자부터 낱낱이 계산해 내기 시작했다.",
    });

    // 4. 은밀 우회 · 체력 보존
    approaches.push({
      id: "app_stealth_bypass",
      title: "🌀 사각 잠입 · 어둠 속으로 기척을 지우고 파고든다",
      archetypeTag: "생존 중심 · 성공 시 체력 +2 & 긴장 -8%",
      meta: "미로 탈출 / 2D 잠입 계열 · 성공 시 체력 +2 회복 및 긴장도 완화",
      preferredGames: ["maze_escape", "arena2d"],
      hpBonusOnWin: 2,
      tensionBonusOnWin: -8,
      leadProse: "{hero}은(는) 정면 충돌을 피한 채 벽면의 어두운 사각지대로 몸을 낮추어 조용히 틈을 노렸다.",
    });

    // 5. 2~3막에서 보유 떡밥이 있을 때 전용 회수 승부수 추가
    if (unpaid.length > 0 && state.chapterIndex >= 3) {
      const targetBait = unpaid[0];
      approaches.push({
        id: `app_payoff_${targetBait.id}`,
        title: rj(`★ [떡밥회수 승부수] '${targetBait.label}'을(를) 꺼내 들어 판세를 뒤집는다`),
        archetypeTag: "클리어 시 100% 떡밥회수 · 영감 +1",
        meta: `미니게임 돌파 시 '${targetBait.label}' 떡밥이 즉시 회수되며 서사가 극적으로 뒤집힙니다`,
        preferredGames: ["clash_timing", "fate_draw", "lockpick_dial"],
        payoffBaitId: targetBait.id,
        leadProse: `절체절명의 대치 속에서 {hero}은(는) 오래전부터 품속 깊이 아껴 두었던 '${targetBait.label}'에 손을 뻗었다.`,
      });
    }

    state._activeActionApproaches = { key: cacheKey, approaches };
    return approaches;
  }

  // 장르 및 상태 맞춤 막간 이벤트 5종 생성
  function buildIntermissionActions(state, genre) {
    const gId = (genre && genre.id) || "gothic";
    const unpaid = ns.State.getUnpaidForeshadows(state);
    const ownedIds = state.relics || [];
    const unownedRelics = (ns.RELICS || []).filter((r) => !ownedIds.includes(r.id));

    const healByGenre = {
      gothic: {
        title: "은촛대 아래 따뜻한 홍차와 휴식 (체력 +5 회복)",
        meta: "음습한 저택의 한기를 잠시 물리치고 깊은 상처를 동여맵니다.",
        prose: "촛불이 흔들리는 좁은 휴게실 구석에서 {hero}은(는) 떨리는 손으로 잔을 쥐어 온기를 삼키며 찢어진 상처를 차분히 동여맸다.",
      },
      cyberpunk: {
        title: "은신처 나노 수복 및 냉각수 교체 (체력 +5 회복)",
        meta: "과열된 의체 회로를 식히고 손상된 생체 조직을 재생합니다.",
        prose: "빗소리가 닿지 않는 안전가옥에서 {hero}은(는) 낡은 신경 접속부를 세척하고 나노 수복 패치를 붙여 체력을 빠르게 되돌렸다.",
      },
      murim: {
        title: "조식(調息) 운기와 금창약 처방 (체력 +5 회복)",
        meta: "단전에 흩어진 진기를 고르게 모아 외상과 내상을 다스립니다.",
        prose: "가부좌를 틀고 눈을 감은 {hero}은(는) 흩어졌던 단전의 숨결을 천천히 끌어올리며 찢어진 어깨에 비전 금창약을 고루 발랐다.",
      },
    };

    const inkByGenre = {
      gothic: {
        title: "붉은 가죽 수첩과 단서 복기 (영감 +2 회복)",
        meta: "고쳐쓰기 자원을 보충해 막판 위기에서 운명을 되돌릴 힘을 모읍니다.",
        prose: "가물거리는 등잔 아래에서 그동안 모은 메모의 맥락을 되짚자, 어지럽던 사건의 인과가 한 줄의 선명한 직감으로 정리되었다.",
      },
      cyberpunk: {
        title: "암호 로그 정리 및 시뮬레이션 (영감 +2 회복)",
        meta: "고쳐쓰기 및 역전 연산 자원을 2포인트 보충합니다.",
        prose: "단말기 화면에 누적된 감시 로그와 패킷 조각을 한데 엮어 돌리자 다음 구역의 함정을 꿰뚫을 완벽한 시나리오가 머릿속에 그려졌다.",
      },
      murim: {
        title: "허공 수검과 초식 되새김 (영감 +2 회복)",
        meta: "지나온 싸움의 이치를 복기해 임기응변의 영감을 2포인트 채웁니다.",
        prose: "소맷자락을 스친 적의 검로를 허공에 다시 그려 보며 손목을 비틀자, 어떤 변칙에도 막히지 않을 묘수가 맑게 떠올랐다.",
      },
    };

    const trainByGenre = {
      gothic: {
        title: "은장도 숙련 및 고어 해독 수련 (기백 +1 · 지략 +1)",
        meta: "전투·서사 모든 판정의 기본 능력치를 영구히 끌어올립니다.",
        prose: "짧은 숨 고르기 시간조차 허투루 쓰지 않은 {hero}은(는) 무기의 중심을 다시 가다듬고 금서의 고어 문형을 곱씹으며 한 단계 성장했다.",
      },
      cyberpunk: {
        title: "전술 클럭 튜닝 및 해킹 매크로 최적화 (기백 +1 · 지략 +1)",
        meta: "신체 반응 속도와 전자전 연산 능력을 모두 영구 강화합니다.",
        prose: "{hero}은(는) 의체 팔의 구동 지연을 0.02초 단위로 교정하고 침투용 스크립트를 손보며 다음 공방에 대비했다.",
      },
      murim: {
        title: "화경(化境)을 향한 내공·수읽기 정진 (기백 +1 · 지략 +1)",
        meta: "모든 무공 합 판정과 지략 간파의 기본 능력을 영구 강화합니다.",
        prose: "몇 번의 생사 기로를 넘긴 {hero}의 심지는 강철처럼 단단해졌고, 한층 맑아진 직관과 기세가 전신 경맥에 고르게 자리 잡았다.",
      },
    };

    const h = healByGenre[gId] || healByGenre.gothic;
    const ink = inkByGenre[gId] || inkByGenre.gothic;
    const tr = trainByGenre[gId] || trainByGenre.gothic;

    const actions = [
      {
        title: h.title,
        meta: h.meta,
        apply: () => {
          ns.State.applyStatDelta(state, 5, 0);
          return h.prose;
        },
      },
      {
        title: ink.title,
        meta: ink.meta,
        apply: () => {
          ns.State.applyStatDelta(state, 0, 2);
          return ink.prose;
        },
      },
      {
        title: tr.title,
        meta: tr.meta,
        apply: () => {
          state.stats.prowess += 1;
          state.stats.wit += 1;
          return tr.prose;
        },
      },
    ];

    if (unpaid.length >= 2) {
      const oldest = unpaid[0];
      actions.push({
        title: `✂️ [가지치기 퇴고] '${oldest.label}' 단서 정리 (체력 +2 · 영감 +2)`,
        meta: rj(`과적된 미회수 떡밥 '${oldest.label}'을(를) 서사에서 깔끔히 정리해 100% 회수 달성을 돕습니다.`),
        highlight: true,
        apply: () => {
          state.foreshadowsPlanted = state.foreshadowsPlanted.filter((x) => x.id !== oldest.id);
          ns.State.applyStatDelta(state, 2, 2);
          return `잠시 걸음을 멈춘 {hero}은(는) 억지로 쥐고 있던 '${oldest.label}'의 미련을 내려놓고, 오직 눈앞의 진짜 목적에만 집중하기로 결심했다.`;
        },
      });
    } else if (state.companionName) {
      actions.push({
        title: rj(`🤝 '${state.companionName}'와(과)의 심야 작전 회의 (체력 +4 · 영감 +1)`),
        meta: "동행 동료와 앞길을 점검하며 몸과 정신을 함께 회복합니다.",
        highlight: true,
        apply: () => {
          ns.State.applyStatDelta(state, 4, 1);
          return `짧은 침묵 속에서 '${state.companionName}'와(과) 다음 행선지의 위험 요소를 짚어 본 {hero}은(는) 든든한 연대감을 느끼며 기력을 회복했다.`;
        },
      });
    }

    if (unownedRelics.length > 0 && state.stats.hp > 5) {
      actions.push({
        title: "🕯️ 은밀한 암시장 거래: 체력 -3 소모 → 무작위 유물 1개 획득",
        meta: "막간에서만 열리는 비공식 거래로 강력한 패시브 집필 유물을 즉시 손에 넣습니다.",
        highlight: true,
        apply: () => {
          ns.State.applyStatDelta(state, -3, 0);
          const pick = unownedRelics[Math.floor(Math.random() * unownedRelics.length)];
          ns.State.grantRelic(state, pick.id);
          return `어둠 속 암거래상에게 적잖은 대가를 치른 {hero}은(는) 희귀한 '${pick.name}'을(를) 품속 깊숙이 챙기며 매서운 눈빛으로 다음 문 앞에 섰다.`;
        },
      });
    } else if (!state.companionName) {
      actions.push({
        title: "🎲 심야의 묵상 도박 (무작위 능력치 +1 & 체력 +3)",
        meta: "기백 또는 지략 중 하나가 영구 +1 오르고 체력을 +3 회복합니다.",
        apply: () => {
          const isWit = Math.random() < 0.5;
          state.stats[isWit ? "wit" : "prowess"] += 1;
          ns.State.applyStatDelta(state, 3, 0);
          return isWit
            ? "깊은 사색 끝에 번뜩인 깨달음이 {hero}의 지력을 한층 예리하게 갈아 놓았고 지친 몸에도 맑은 생기가 돌았다."
            : "고된 몸을 풀어 주며 내공을 다진 {hero}의 손끝에 한층 묵직하고 날 선 기백이 실렸다.";
        },
      });
    }

    return actions;
  }

  ns.ChoiceEngine = {
    getTwistPool,
    pickFreshTwists,
    applyTwistImmediateEffects,
    getChapterCards,
    buildNarrativeChoices,
    buildActionApproaches,
    buildIntermissionActions,
  };
})(window.Inkbound);
