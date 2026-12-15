// 한국어 휴머나이저 (KatFishNet 논문 40패턴 기반 실시간 윤문 + 한글 받침 조사 결합 + 자연도 등급 진단)
window.Inkbound = window.Inkbound || {};

(function (ns) {
  function getJongInfo(ch) {
    if (!ch) return { isHangul: false, hasBatchim: false, isRieul: false };
    const code = ch.charCodeAt(0);
    if (code >= 0xac00 && code <= 0xd7a3) {
      const jong = (code - 0xac00) % 28;
      return { isHangul: true, hasBatchim: jong !== 0, isRieul: jong === 8 };
    }
    if (/[013678lmnrLMNR]/.test(ch)) {
      return { isHangul: false, hasBatchim: true, isRieul: /[178lL]/.test(ch) };
    }
    return { isHangul: false, hasBatchim: false, isRieul: false };
  }

  // {hero} 토큰과 직결 조사(은/는, 이/가, 을/를, 과/와, (으)로, 이었/였, 아/야)를 치환 전에 먼저 받침 판별
  function replaceHeroTokens(text, heroName) {
    let out = String(text || "");
    if (!heroName) return out;
    const clean = String(heroName).trim() || "주인공";
    const j = getJongInfo(clean[clean.length - 1]);
    out = out
      .replace(/\{hero\}(?:은\(는\)|은|는)(?![가-힣])/g, clean + (j.hasBatchim ? "은" : "는"))
      .replace(/\{hero\}(?:이\(가\)|이|가)(?![가-힣])/g, clean + (j.hasBatchim ? "이" : "가"))
      .replace(/\{hero\}(?:을\(를\)|을|를)(?![가-힣])/g, clean + (j.hasBatchim ? "을" : "를"))
      .replace(/\{hero\}(?:과\(와\)|과|와)(?![가-힣])/g, clean + (j.hasBatchim ? "과" : "와"))
      .replace(/\{hero\}(?:\(으\)로|으로\(로\)|으로|로)(?![가-힣])/g, clean + (!j.hasBatchim || j.isRieul ? "로" : "으로"))
      .replace(/\{hero\}(?:이었\(였\)|이었|였)(?=다|고|으나|지만|으며|던)/g, clean + (j.hasBatchim ? "이었" : "였"))
      .replace(/\{hero\}(?:아\(야\)|아|야)(?![가-힣])/g, clean + (j.hasBatchim ? "아" : "야"))
      .replace(/\{hero\}/g, clean);
    return out;
  }

  // 한글 유니코드 종성(받침) 판별 조사 결합 (따옴표/괄호 뒤 조사도 정확히 판별)
  function resolveJosa(text) {
    let out = String(text || "");
    const patterns = [
      [/([가-힣A-Za-z0-9])(['"’”』」]?)은\(는\)/g, (m, prev, q) => prev + q + (getJongInfo(prev).hasBatchim ? "은" : "는")],
      [/([가-힣A-Za-z0-9])(['"’”』」]?)이\(가\)/g, (m, prev, q) => prev + q + (getJongInfo(prev).hasBatchim ? "이" : "가")],
      [/([가-힣A-Za-z0-9])(['"’”』」]?)을\(를\)/g, (m, prev, q) => prev + q + (getJongInfo(prev).hasBatchim ? "을" : "를")],
      [/([가-힣A-Za-z0-9])(['"’”』」]?)과\(와\)/g, (m, prev, q) => prev + q + (getJongInfo(prev).hasBatchim ? "과" : "와")],
      [/([가-힣A-Za-z0-9])(['"’”』」]?)\(으\)로/g, (m, prev, q) => {
        const j = getJongInfo(prev);
        return prev + q + (!j.hasBatchim || j.isRieul ? "로" : "으로");
      }],
      [/([가-힣A-Za-z0-9])(['"’”』」]?)으로\(로\)/g, (m, prev, q) => {
        const j = getJongInfo(prev);
        return prev + q + (!j.hasBatchim || j.isRieul ? "로" : "으로");
      }],
      [/([가-힣A-Za-z0-9])(['"’”』」]?)이었\(였\)/g, (m, prev, q) => prev + q + (getJongInfo(prev).hasBatchim ? "이었" : "였")],
      [/([가-힣A-Za-z0-9])(['"’”』」]?)아\(야\)/g, (m, prev, q) => prev + q + (getJongInfo(prev).hasBatchim ? "아" : "야")],
    ];
    for (let i = 0; i < patterns.length; i++) {
      out = out.replace(patterns[i][0], patterns[i][1]);
    }
    return out;
  }

  const INANIMATE_PLURALS = [
    ["단서들", "단서"],
    ["파편들", "파편"],
    ["조각들", "조각"],
    ["흔적들", "흔적"],
    ["문장들", "문장"],
    ["기억들", "기억"],
    ["톱니바퀴들", "톱니바퀴"],
    ["그림자들", "그림자"],
    ["불꽃들", "불꽃"],
    ["빗방울들", "빗방울"],
    ["유품들", "유품"],
    ["비밀들", "비밀"],
    ["기록들", "기록"],
    ["의문들", "의문"],
    ["초식들", "초식"],
    ["전류들", "전류"],
    ["신호들", "신호"],
    ["장치들", "장치"],
    ["함정들", "함정"],
    ["돌풍들", "돌풍"],
    ["문구들", "문구"],
    ["시선들", "시선"],
    ["눈길들", "눈길"],
  ];

  // 무생물 복수형 '-들' 제거 시 받침 유무에 맞게 뒤따르는 조사까지 보정
  function stripInanimatePlurals(text) {
    let out = String(text || "");
    for (let i = 0; i < INANIMATE_PLURALS.length; i++) {
      const plural = INANIMATE_PLURALS[i][0];
      const singular = INANIMATE_PLURALS[i][1];
      if (!out.includes(plural)) continue;
      const j = getJongInfo(singular[singular.length - 1]);
      if (!j.hasBatchim) {
        out = out
          .replace(new RegExp(plural + "이(?![가-힣])", "g"), singular + "가")
          .replace(new RegExp(plural + "은(?![가-힣])", "g"), singular + "는")
          .replace(new RegExp(plural + "을(?![가-힣])", "g"), singular + "를")
          .replace(new RegExp(plural + "과(?![가-힣])", "g"), singular + "와")
          .replace(new RegExp(plural + "으로(?![가-힣])", "g"), singular + "로");
      } else if (j.isRieul) {
        out = out.replace(new RegExp(plural + "로(?![가-힣])", "g"), singular + "로");
      }
      out = out.split(plural).join(singular);
    }
    // 기존 원고에 남아 있을 수 있는 모음 체언 + 받침용 조사 오기 방어 보정
    out = out
      .replace(/그림자이(?![가-힣])/g, "그림자가")
      .replace(/톱니바퀴이(?![가-힣])/g, "톱니바퀴가")
      .replace(/그림자을(?![가-힣])/g, "그림자를")
      .replace(/단서이(?![가-힣])/g, "단서가");
    return out;
  }

  const TRANSLATIONESE_RULES = [
    // 조사/피동 번역투
    [/에 있어서/g, "에서"],
    [/되어졌다/g, "됐다"],
    [/되어진다/g, "된다"],
    [/가지고 있었다/g, "지녔다"],
    [/가지고 있다/g, "지녔다"],
    // 영어 분사구문 직역 (~하는 가운데,)
    [/([가-힣]+)하는 가운데,\s*/g, "$1하는 사이 "],
    [/([가-힣]+)한 가운데,\s*/g, "$1한 채 "],
    [/([가-힣]+)된 가운데,\s*/g, "$1된 채 "],
    [/([가-힣]+)인 가운데,\s*/g, "$1인 틈에 "],
    // 잉여 기동상 (~하기 시작했다)
    [/번지기 시작했다/g, "번졌다"],
    [/울리기 시작했다/g, "울렸다"],
    [/드러나기 시작했다/g, "드러났다"],
    [/밀려오기 시작했다/g, "밀려왔다"],
    [/떨리기 시작했다/g, "떨렸다"],
    [/흐르기 시작했다/g, "흘렀다"],
    [/피어오르기 시작했다/g, "피어올랐다"],
    [/무너지기 시작했다/g, "무너졌다"],
    [/움직이기 시작했다/g, "움직였다"],
    [/열리기 시작했다/g, "열렸다"],
    [/가라앉기 시작했다/g, "가라앉았다"],
    [/일렁이기 시작했다/g, "일렁였다"],
    // 잉여 소유 대명사
    [/자신의\s+(손|몸|검|눈|숨|앞|품|발|머리|어깨|목|심장)/g, "$1"],
    // 줄표 남용 정리
    [/\s*—\s*/g, ", "],
  ];

  function humanizeParagraph(rawText, heroName) {
    let text = String(rawText || "");
    if (heroName) {
      text = replaceHeroTokens(text, heroName);
    }
    text = resolveJosa(text);

    for (let i = 0; i < TRANSLATIONESE_RULES.length; i++) {
      text = text.replace(TRANSLATIONESE_RULES[i][0], TRANSLATIONESE_RULES[i][1]);
    }
    text = stripInanimatePlurals(text);

    // 연결어미 뒤 불필요한 영어식 쉼표 정리 (패턴 3)
    text = text.replace(/([가-힣]{1,6}(?:고|며|자|지만|으나|면서|아서|어서|는데)),\s+/g, "$1 ");

    // 동일 주어 연속 반복 생략 (패턴 20: Pro-drop — 문두 및 관형절 뒤 반복 주어까지 자연스럽게 정리)
    if (heroName && heroName.length >= 1) {
      const clean = String(heroName).trim() || "주인공";
      const escaped = clean.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const anyHeroTopicRegex = new RegExp(`(?:^|\\s)${escaped}(?:은|는)(?![가-힣])`);
      const leadSubjRegex = new RegExp(`^${escaped}(?:은|는)\\s+`);
      const midSubjRegex = new RegExp(`([가-힣]{2,}한)\\s+${escaped}(?:은|는)\\s+`);
      const sentences = text.split(/(?<=[.!?])\s+/);
      let prevMentionedHeroTopic = false;
      for (let i = 0; i < sentences.length; i++) {
        let s = sentences[i];
        const hasTopicHere = anyHeroTopicRegex.test(s);
        if (prevMentionedHeroTopic && s.length > clean.length + 8) {
          const leadM = s.match(leadSubjRegex);
          if (leadM) {
            s = s.slice(leadM[0].length);
          } else if (midSubjRegex.test(s)) {
            s = s.replace(midSubjRegex, "$1 뒤 ");
          }
          sentences[i] = s;
        }
        prevMentionedHeroTopic = hasTopicHere;
      }
      text = sentences.join(" ");
    }

    return text.replace(/\s{2,}/g, " ").trim();
  }

  function auditNovelNaturalness(paragraphs, heroName) {
    const fullText = (paragraphs || []).map((p) => p.text || "").join(" ");
    const sentences = fullText.split(/[.!?]+/).filter((s) => s.trim().length > 0);
    const sentenceCount = Math.max(1, sentences.length);
    const commaCount = (fullText.match(/,/g) || []).length;
    const commaRate = commaCount / sentenceCount;

    let s1Count = 0;
    let s2Count = 0;

    // S1 검사: 미치환 토큰, 미해결 조사 괄호, 격식/이중피동, 시스템 로그 및 제4의 벽 메타 표현 혼입
    if (/\{hero\}|은\(는\)|이\(가\)|을\(를\)|과\(와\)|\(으\)로/.test(fullText)) s1Count += 1;
    if (/에 있어서|되어지|가지고 있/.test(fullText)) s1Count += 1;
    if (/\[[^\]]+(?:대성공|돌파|실패|잉크 역전)\]/.test(fullText)) s1Count += 1;
    if (/떡밥|맥거핀|제[123]막|최종 보스|\(\+[0-9]+\)/.test(fullText)) s1Count += 1;
    if (heroName) {
      const clean = String(heroName).trim();
      if (clean) {
        const j = getJongInfo(clean[clean.length - 1]);
        const esc = clean.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        const badRegex = j.hasBatchim
          ? new RegExp(`${esc}(?:는|가|를|와)(?![가-힣])`)
          : new RegExp(`${esc}(?:은|이|을|과)(?![가-힣])`);
        if (badRegex.test(fullText)) s1Count += 1;
      }
    }

    // S2 검사: 과도한 쉼표 비율(> 0.45), 연결어미 뒤 쉼표 3회+, ~를 통해 3회+, 무생물 -들 3회+
    if (commaRate > 0.45) s2Count += 1;
    const connCommas = (fullText.match(/(?:고|며|자|지만|으나|면서|아서|어서),\s/g) || []).length;
    if (connCommas >= 3) s2Count += 1;
    const tonghae = (fullText.match(/통해/g) || []).length;
    if (tonghae >= 3) s2Count += 1;
    let plurals = 0;
    for (let i = 0; i < INANIMATE_PLURALS.length; i++) {
      if (fullText.includes(INANIMATE_PLURALS[i][0])) plurals += 1;
    }
    if (plurals >= 3) s2Count += 1;

    let grade = "A";
    let note = "번역투와 AI 쉼표 마커가 거의 없는 자연스러운 한국어 문체";
    if (s1Count >= 3 || s2Count >= 6) {
      grade = "D";
      note = "AI/번역체 마커 다수 감지";
    } else if (s1Count >= 1 || s2Count >= 3) {
      grade = "B";
      note = "전반적으로 자연스러우나 일부 반복 어휘 존재";
    }

    return {
      grade,
      s1Count,
      s2Count,
      commaRate: Number(commaRate.toFixed(2)),
      sentenceCount,
      note,
    };
  }

  ns.Humanizer = {
    resolveJosa,
    humanizeParagraph,
    auditNovelNaturalness,
  };
})(window.Inkbound);
