// 문단 결합, 토큰 치환, 자동 제목 및 완결 문장 생성
window.Inkbound = window.Inkbound || {};

(function (ns) {
  function applyTokens(text, heroName) {
    const safeHero = heroName || "주인공";
    if (ns.Humanizer && typeof ns.Humanizer.humanizeParagraph === "function") {
      return ns.Humanizer.humanizeParagraph(text, safeHero);
    }
    return String(text || "").replace(/\{hero\}/g, safeHero);
  }

  function appendParagraph(state, chapterNo, stageLabel, rawText, badge, isPayoff) {
    const text = applyTokens(rawText, state.heroName);
    if (!text.trim()) return;
    state.paragraphs.push({
      chapterNo: chapterNo,
      stageLabel: stageLabel,
      text: text,
      badge: badge || null,
      isPayoff: Boolean(isPayoff),
    });
  }

  function appendCausalBridge(state, genre, fromOrderIdx, toOrderIdx) {
    const mem = state.storyMemory || {};
    const title = mem.lastCardTitle || "앞선 사건";
    const tone = mem.lastOutcomeTone || "normal";

    let opener = `'${title}'의 여파를 뒤로하고 숨을 고른 뒤, `;
    if (tone === "payoff") {
      opener = `'${title}'에서 오래도록 품어 온 비밀의 매듭을 풀어낸 여운이 채 가시기도 전에, `;
    } else if (tone === "triumph") {
      opener = `'${title}'의 난관을 흐트러짐 없이 돌파해 낸 기세를 몰아, `;
    } else if (tone === "rewrite") {
      opener = `만년필로 인과의 궤적을 억지로 고쳐 써 '${title}'을(를) 넘어선 대가가 손끝에 묵직이 남아 있었으나, `;
    } else if (tone === "wound") {
      opener = `'${title}'에서 입은 상처의 통증을 꾹 누르며 지친 몸을 추스른 채, `;
    } else if (tone === "stealth") {
      opener = `'${title}'의 어둠 속에서 자취를 감추고 무사히 빠져나온 뒤, `;
    }

    const transitions = (genre && genre.routeTransitions) || [];
    const transIdx = Math.max(0, Math.min(transitions.length - 1, toOrderIdx - 1));
    const routeLine =
      transitions[transIdx] ||
      "앞선 사건에서 얻은 단서와 상흔을 안은 채 주인공은 다음 무대를 향해 발걸음을 옮겼다.";

    state.paragraphs.push({
      chapterNo: toOrderIdx + 1,
      stageLabel: "",
      text: applyTokens(opener + routeLine, state.heroName),
      badge: null,
      isPayoff: false,
    });
  }

  function appendBridgeIfNeeded(state, nextStepNo) {
    // 하위 호환용 래퍼
    appendCausalBridge(state, null, Math.max(0, nextStepNo - 2), Math.max(1, nextStepNo - 1));
  }

  function finalizeEpilogue(state) {
    const plantedCnt = state.foreshadowsPlanted ? state.foreshadowsPlanted.length : 0;
    const paidCnt = state.foreshadowsPaidOff ? state.foreshadowsPaidOff.length : 0;
    const unpaidCnt = Math.max(0, plantedCnt - paidCnt);
    const looseNote =
      unpaidCnt >= 2
        ? ` 다만 여정의 길목에서 마주쳤던 ${unpaidCnt}가지 비밀은 끝내 베일을 벗지 못한 채 어둠 너머의 수수께끼로 남았다.`
        : unpaidCnt === 1
        ? " 다만 길목에서 스쳐 지나간 한 가지 비밀만큼은 끝내 풀리지 않은 수수께끼로 여운 뒤에 남았다."
        : "";

    if (state.isDead) {
      appendParagraph(
        state,
        state.chapterIndex + 1,
        "비극적 절필",
        `결국 {hero}의 심장 박동이 잦아드는 순간, 원고지 위를 달리던 만년필 촉도 소리 없이 꺾이고 말았다. 끝내 마침표를 찍지 못한 마지막 문장 위로 검은 잉크 방울만이 묵직한 여백처럼 번져 나갔다. 미처 쓰이지 못한 뒷이야기는 오래도록 읽는 이의 가슴속에 서늘한 잔상으로 남았다.`,
        "주인공 사망 · 미완의 유작",
        false
      );
    } else if ((state.corruption || 0) >= 60) {
      appendParagraph(
        state,
        state.maxChapters + 1,
        "히든 진엔딩 · 심연의 저자",
        `금기 잉크의 검은 파동이 {hero}의 온몸과 세계의 경계를 집어삼켰다. {hero}은(는) 더 이상 누군가가 써 둔 이야기 속 주인공에 머물지 않고, 스스로 만년필을 움켜쥐어 새로운 세계의 법칙을 고쳐 쓰는 심연의 저자로 다시 태어났다. 원고의 마지막 장은 붉고 검은 금빛으로 영원히 봉인되었다.${looseNote}`,
        `히든 진엔딩 (침식도 ${state.corruption}%)`,
        true
      );
    } else if (plantedCnt > 0 && unpaidCnt === 0) {
      appendParagraph(
        state,
        state.maxChapters + 1,
        "완결 · 100% 떡밥회수 에필로그",
        `여정의 초입부터 흩어져 있던 단서와 비밀의 조각들이 마침내 하나의 선으로 이어지며 빈틈없이 제자리를 찾았다. {hero}은(는) 치열했던 사투와 고뇌의 끝에서 비로소 모든 진실의 매듭을 지으며, 스스로의 손으로 찬란한 마침표를 찍었다. 원고지의 마지막 줄은 황금빛 잉크로 굳어 영원히 남았다.`,
        `완전 떡밥회수 100% (${paidCnt}/${plantedCnt}건)`,
        true
      );
    } else if (paidCnt >= 1) {
      appendParagraph(
        state,
        state.maxChapters + 1,
        "완결 · 에필로그",
        `초반에 던져 둔 결정적인 단서가 마침내 마지막 열쇠가 되어 긴 이야기를 닫아 주었다. {hero}은(는) 자신이 살아온 이 치열한 사건의 끝에 조용히 숨을 고르며 마침표를 찍었다.${looseNote}`,
        `떡밥회수 완결 (${paidCnt}/${plantedCnt}건)`,
        unpaidCnt === 0
      );
    } else {
      appendParagraph(
        state,
        state.maxChapters + 1,
        "완결 · 에필로그",
        `수많은 선택과 치열한 위기를 정면으로 돌파한 {hero}은(는) 드디어 긴 여정의 끝에 다다랐다. 흩어진 의문을 억지로 늘리지 않고 오직 생존과 돌파의 기록만으로 한 권의 소설을 담백하게 완성했다.${looseNote}`,
        "탈고 완료",
        false
      );
    }
  }

  function generateTitle(state, genre) {
    if (state.customTitle && state.customTitle.trim()) {
      return state.customTitle.trim();
    }
    const templates = (genre && genre.titleTemplates) || ["{hero}의 기록"];
    const seed =
      state.paragraphs.length +
      state.foreshadowsPaidOff.length * 3 +
      state.stats.tension;
    const raw = templates[seed % templates.length];
    const base = applyTokens(raw, state.heroName);
    return state.isDead ? `${base} (미완의 유작)` : base;
  }

  function toPlainText(novelRecord) {
    const lines = [
      `제목: ${novelRecord.title}`,
      `장르: ${novelRecord.genreTitle} | 작가: ${novelRecord.penName} | 주인공: ${novelRecord.heroName}`,
      `문학 비평 점수: ${novelRecord.evaluation.totalScore}점 (${novelRecord.evaluation.grade}등급 · ${novelRecord.evaluation.gradeTitle})`,
      "============================================================",
      "",
    ];
    let lastStage = "";
    novelRecord.paragraphs.forEach((p) => {
      if (p.stageLabel && p.stageLabel !== lastStage) {
        lines.push(`[ ${p.stageLabel} ]`);
        lastStage = p.stageLabel;
      }
      lines.push(p.text);
      lines.push("");
    });
    lines.push("============================================================");
    lines.push("[작품 평론 요약]");
    (novelRecord.evaluation.critics || []).forEach((c) => {
      lines.push(`- ${c.name}: ${c.comment}`);
    });
    return lines.join("\n");
  }

  function toMarkdown(novelRecord) {
    const lines = [
      `# ${novelRecord.title}`,
      "",
      `- **장르**: ${novelRecord.genreTitle}`,
      `- **작가**: ${novelRecord.penName} · **주인공**: ${novelRecord.heroName}`,
      `- **평가**: **${novelRecord.evaluation.totalScore}점 / 100점** (${novelRecord.evaluation.grade} · ${novelRecord.evaluation.gradeTitle})`,
      "",
      "---",
      "",
    ];
    let lastStage = "";
    novelRecord.paragraphs.forEach((p) => {
      if (p.stageLabel && p.stageLabel !== lastStage) {
        lines.push(`## ${p.stageLabel}`);
        lines.push("");
        lastStage = p.stageLabel;
      }
      lines.push(p.text);
      lines.push("");
    });
    lines.push("---");
    lines.push("## 문학 비평 성적표");
    (novelRecord.evaluation.axes || []).forEach((a) => {
      lines.push(`- **${a.name}**: ${a.score} / ${a.max}`);
    });
    lines.push("");
    (novelRecord.evaluation.critics || []).forEach((c) => {
      lines.push(`> **${c.name}**: "${c.comment}"`);
      lines.push("");
    });
    return lines.join("\n");
  }

  ns.ProseStitcher = {
    applyTokens,
    appendParagraph,
    appendCausalBridge,
    appendBridgeIfNeeded,
    finalizeEpilogue,
    generateTitle,
    toPlainText,
    toMarkdown,
  };
})(window.Inkbound);
