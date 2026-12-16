// 완성된 플레이 원고를 본격 문학/웹소설 단편 소설로 각색하는 AI 집필 스튜디오 엔진
window.Inkbound = window.Inkbound || {};

(function (ns) {
  const CFG_KEY = "inkbound_ai_cfg_v1";

  const STYLES = [
    {
      id: "literary",
      name: "정통 문학 단편",
      desc: "밀도 있는 심리 묘사와 정갈한 문장 호흡, 여운 있는 문학 단편지 스타일",
      promptRule: "한국 현대 문학 단편소설처럼 절제되고 밀도 높은 비유, 인물의 내면 심리, 긴장감 있는 장면 전환을 살려 쓰세요.",
    },
    {
      id: "webnovel",
      name: "몰입형 장르 웹소설",
      desc: "시원한 전개, 생동감 있는 대사 티키타카, 카타르시스가 살아 있는 연재 문체",
      promptRule: "상업 장르 웹소설처럼 속도감 있는 액션과 생동감 넘치는 인물 대사, 위기와 역전의 카타르시스를 선명하게 그려 내세요.",
    },
    {
      id: "lyrical",
      name: "서정적 느와르 · 미스터리",
      desc: "빗소리·촛불·그림자 등 감각적 미장센과 묵직한 운명의 여운을 강조",
      promptRule: "감각적인 빛과 소리, 냄새 묘사를 중심으로 몽환적이고 서늘한 느와르·미스터리 분위기를 끝까지 유지하세요.",
    },
    {
      id: "first_person",
      name: "1인칭 주인공 독백체",
      desc: "주인공 '나'의 시점에서 숨 가쁜 고백과 반전의 속내를 직접 들려주는 서사",
      promptRule: "전체를 주인공의 1인칭('나') 시점으로 재구성해, 위기 순간의 심정과 숨겨 두었던 패를 꺼내는 순간의 전율을 생생히 서술하세요.",
    },
  ];

  const LENGTHS = [
    { id: "compact", name: "압축 단편 (약 3,000자)", charGuide: "공백 포함 2,800~3,500자 내외, 3~4개 장면 소제목" },
    { id: "standard", name: "본격 단편 (약 5,500자)", charGuide: "공백 포함 4,800~6,200자 내외, 4~6개 장면 소제목" },
  ];

  function defaultConfig() {
    return {
      provider: "gemini", // gemini | gas | openai | manual
      model: "gemini-2.5-flash",
      apiKey: "",
      openaiUrl: "https://api.openai.com/v1/chat/completions",
      styleId: "literary",
      lengthId: "standard",
    };
  }

  function loadConfig() {
    try {
      if (typeof localStorage === "undefined") return defaultConfig();
      const raw = localStorage.getItem(CFG_KEY);
      if (!raw) return defaultConfig();
      return Object.assign(defaultConfig(), JSON.parse(raw));
    } catch (_) {
      return defaultConfig();
    }
  }

  function saveConfig(partial) {
    const next = Object.assign(loadConfig(), partial || {});
    try {
      if (typeof localStorage !== "undefined") {
        localStorage.setItem(CFG_KEY, JSON.stringify(next));
      }
    } catch (_) {}
    return next;
  }

  function clearApiKey() {
    return saveConfig({ apiKey: "" });
  }

  function extractStoryOutline(novel) {
    const paragraphs = (novel && novel.paragraphs) || [];
    const clues = [];
    const scenes = [];
    paragraphs.forEach((p, idx) => {
      if (p.badge) {
        const b = String(p.badge);
        if (b.includes("떡밥회수") || b.includes("유물") || b.includes("동행")) {
          clues.push(b);
        }
      }
      const head = p.stageLabel ? `[${p.stageLabel}] ` : "";
      scenes.push(`${idx + 1}. ${head}${p.text || ""}`);
    });
    return { clues, scenes };
  }

  function buildMasterPrompt(novel, styleId, lengthId) {
    const st = STYLES.find((s) => s.id === styleId) || STYLES[0];
    const len = LENGTHS.find((l) => l.id === lengthId) || LENGTHS[1];
    const outline = extractStoryOutline(novel);
    const clueText = outline.clues.length > 0 ? outline.clues.join(", ") : "특이 단서 없음";

    return [
      "당신은 한국 문단과 장르 소설계에서 손꼽히는 소설가입니다.",
      "아래 [플레이 원고 기록]은 로그라이크 게임 플레이로 생성된 사건의 뼈대입니다.",
      "이 뼈대의 핵심 사건·인과관계·주인공의 결정·회수된 핵심 단서를 모두 살려, 독자가 단숨에 빠져드는 완성된 **한 편의 한국어 단편 소설**로 재집필해 주세요.",
      "",
      "[작품 메타 정보]",
      `- 원제: ${(novel && novel.title) || "무제"}`,
      `- 세계관/장르: ${(novel && novel.genreTitle) || "미스터리"}`,
      `- 주인공 이름: ${(novel && novel.heroName) || "서진"}`,
      `- 작가 필명: ${(novel && novel.penName) || "익명"}`,
      `- 핵심 회수 단서/유물: ${clueText}`,
      "",
      "[집필 스타일 및 분량 지침]",
      `- 문체 스타일: ${st.name} — ${st.promptRule}`,
      `- 목표 분량: ${len.charGuide}`,
      "- 출력 형식: 첫 줄에 `# 새로운 단편 소설 제목` (원제를 살리거나 더 문학적으로 다듬기), 장면이 바뀔 때마다 `## Ⅰ. 소제목` 형식으로 구분하고, 본문에는 대사(\"...\")와 생생한 행동·감각 묘사를 풍부하게 넣으세요.",
      "",
      "[엄격한 금지 사항 (한국어 자연도 검수)]",
      "1. '떡밥', '떡밥회수', '맥거핀', '스탯', '체력', '영감', '기백', '지략', '미니게임', '제1막', '제2막', '제3막', '엔딩', '사건 카드' 같은 게임·메타 용어를 소설 본문에 절대 쓰지 마세요.",
      "2. '~에 있어서', '~되어지다', '~하는 가운데,', '가지고 있다', 과도한 쉼표, 무생물 복수형('단서들', '그림자들', '파편들') 같은 번역투를 피하고, 앞 문장과 주어가 같으면 자연스럽게 생략하세요.",
      "3. 원고에 없던 새로운 결말로 엉뚱하게 바꾸지 말고, 실제 플레이에서 일어난 사건 순서와 승패/결말의 정서(생존·승리·비극·침식)를 충실히 문학적으로 승화시키세요.",
      "",
      "[플레이 원고 기록 (시간순)]",
      outline.scenes.join("\n"),
    ].join("\n");
  }

  function parseMarkdownToEdition(rawText, novel, styleLabel, modelLabel) {
    const cleaned = String(rawText || "").replace(/\r\n/g, "\n").trim();
    if (!cleaned) {
      throw new Error("변환할 AI 소설 본문이 비어 있습니다.");
    }

    const lines = cleaned.split("\n");
    let title = (novel && novel.title) || "AI 단편소설";
    let currentSection = "본문";
    let buffer = [];
    const paragraphs = [];

    function flushBuffer() {
      const joined = buffer.join(" ").replace(/\s{2,}/g, " ").trim();
      buffer = [];
      if (!joined) return;
      const polished = (ns.Humanizer && typeof ns.Humanizer.humanizeParagraph === "function")
        ? ns.Humanizer.humanizeParagraph(joined, (novel && novel.heroName) || "주인공")
        : joined;
      paragraphs.push({
        chapterNo: paragraphs.length + 1,
        stageLabel: currentSection,
        text: polished,
        badge: null,
        isPayoff: false,
      });
      currentSection = "";
    }

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].trim();
      if (!line) {
        flushBuffer();
        continue;
      }
      if (/^#\s+/.test(line) && paragraphs.length === 0 && buffer.length === 0) {
        title = line.replace(/^#\s+/, "").replace(/\*\*/g, "").trim() || title;
        continue;
      }
      if (/^#{2,3}\s+/.test(line)) {
        flushBuffer();
        currentSection = line.replace(/^#{2,3}\s+/, "").replace(/\*\*/g, "").trim();
        continue;
      }
      if (/^---+$/.test(line)) {
        flushBuffer();
        continue;
      }
      buffer.push(line);
    }
    flushBuffer();

    if (paragraphs.length === 0) {
      paragraphs.push({
        chapterNo: 1,
        stageLabel: "단편소설",
        text: cleaned,
        badge: null,
        isPayoff: false,
      });
    }

    return {
      title,
      styleLabel: styleLabel || "AI 각색",
      model: modelLabel || "AI",
      createdAt: new Date().toISOString(),
      paragraphs,
    };
  }

  async function callGemini(prompt, apiKey, model) {
    const cleanModel = (model || "gemini-2.5-flash").trim();
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(cleanModel)}:generateContent?key=${encodeURIComponent(apiKey.trim())}`;
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: { temperature: 0.85, maxOutputTokens: 8192 },
      }),
    });
    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      if (res.status === 400 || res.status === 401 || res.status === 403) {
        throw new Error(`Gemini API 키 또는 모델 권한을 확인해 주세요 (HTTP ${res.status}).`);
      }
      if (res.status === 429) {
        throw new Error("Gemini API 요청 한도에 도달했습니다. 잠시 후 다시 시도하거나 프롬프트 복사 방식을 이용해 주세요.");
      }
      throw new Error(`Gemini API 오류 (HTTP ${res.status}): ${errText.slice(0, 140)}`);
    }
    const data = await res.json();
    const text = data && data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts
      ? data.candidates[0].content.parts.map((p) => p.text || "").join("\n")
      : "";
    if (!text.trim()) throw new Error("Gemini API가 빈 응답을 반환했습니다.");
    return text;
  }

  async function callOpenAiCompatible(prompt, apiKey, endpointUrl, model) {
    const url = (endpointUrl || "https://api.openai.com/v1/chat/completions").trim();
    const res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey.trim()}`,
      },
      body: JSON.stringify({
        model: (model || "gpt-4o-mini").trim(),
        temperature: 0.85,
        messages: [
          { role: "system", content: "당신은 자연스러운 한국어 단편소설 작가입니다." },
          { role: "user", content: prompt },
        ],
      }),
    });
    if (!res.ok) {
      throw new Error(`OpenAI 호환 API 오류 (HTTP ${res.status}). 키·URL·모델명을 확인해 주세요.`);
    }
    const data = await res.json();
    const text = data && data.choices && data.choices[0] && data.choices[0].message ? data.choices[0].message.content : "";
    if (!text.trim()) throw new Error("AI 응답 본문이 비어 있습니다.");
    return text;
  }

  async function callGasProxy(prompt, model) {
    const cleanModel = (model || "gemini-2.5-flash").trim();
    if (ns.ShareAndDrive && ns.ShareAndDrive.isGasServerEnvironment()) {
      return new Promise((resolve, reject) => {
        google.script.run
          .withSuccessHandler((res) => {
            if (res && res.ok && res.text) resolve(res.text);
            else reject(new Error((res && res.error) || "GAS 서버 AI 응답 실패"));
          })
          .withFailureHandler((err) => reject(err))
          .novelizeWithGemini(prompt, cleanModel);
      });
    }
    const gasUrl = ns.State && ns.State.getGasUrl ? ns.State.getGasUrl() : "";
    if (!gasUrl) {
      throw new Error("먼저 [GAS URL 설정]에 배포된 Google Apps Script 웹앱 주소를 등록해 주세요.");
    }
    const res = await fetch(gasUrl, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({ action: "ai_novelize", prompt, model: cleanModel }),
    });
    if (!res.ok) throw new Error(`GAS 서버 HTTP ${res.status} 오류`);
    const data = await res.json();
    if (!data || !data.ok || !data.text) {
      throw new Error((data && data.error) || "GAS 스크립트 속성(GEMINI_API_KEY)을 확인해 주세요.");
    }
    return data.text;
  }

  async function generateViaApi(novel, opts) {
    const cfg = Object.assign(loadConfig(), opts || {});
    const st = STYLES.find((s) => s.id === cfg.styleId) || STYLES[0];
    const prompt = buildMasterPrompt(novel, cfg.styleId, cfg.lengthId);

    let rawText = "";
    let usedModel = cfg.model || "gemini-2.5-flash";

    if (cfg.provider === "gemini") {
      if (!cfg.apiKey || !cfg.apiKey.trim()) {
        throw new Error("Google Gemini API 키를 입력하거나, 아래 [마스터 프롬프트 복사]로 외부 AI를 무료 이용해 주세요.");
      }
      rawText = await callGemini(prompt, cfg.apiKey, usedModel);
    } else if (cfg.provider === "openai") {
      if (!cfg.apiKey || !cfg.apiKey.trim()) {
        throw new Error("OpenAI 호환 API 키를 입력해 주세요.");
      }
      rawText = await callOpenAiCompatible(prompt, cfg.apiKey, cfg.openaiUrl, usedModel);
    } else if (cfg.provider === "gas") {
      usedModel = `GAS (${usedModel})`;
      rawText = await callGasProxy(prompt, cfg.model);
    } else {
      throw new Error("직접 호출할 AI 공급자를 선택해 주세요.");
    }

    return parseMarkdownToEdition(rawText, novel, st.name, usedModel);
  }

  ns.AiNovelist = {
    STYLES,
    LENGTHS,
    loadConfig,
    saveConfig,
    clearApiKey,
    buildMasterPrompt,
    parseMarkdownToEdition,
    generateViaApi,
  };
})(window.Inkbound);
