// 문단 결합, 토큰 치환, 자동 제목 및 완결 문장 생성
window.Inkbound = window.Inkbound || {};

(function (ns) {
  function applyTokens(text, heroName) {
    const safeHero = heroName || "주인공";
    return String(text || "").replace(/\{hero\}/g, safeHero);
  }

  function appendParagraph(state, chapterNo, stageLabel, rawText, badge, isPayoff) {
    const text = applyTokens(rawText, state.heroName);
    state.paragraphs.push({
      chapterNo: chapterNo,
      stageLabel: stageLabel,
      text: text,
      badge: badge || null,
      isPayoff: Boolean(isPayoff),
    });
  }

  function appendBridgeIfNeeded(state, nextChapterNo) {
    const bridges = [
      "잉크가 채 마르기도 전에, 다음 장의 페이지가 저절로 넘어가기 시작했다.",
      "숨 가쁘게 이어진 사건의 여운이 잦아들 무렵, 새로운 그림자가 문장 너머에서 고개를 들었다.",
      "이 모든 선택이 향하는 끝은 점점 선명해지고 있었다. 이제 돌이킬 수 없는 전환점이었다.",
      "마지막 마침표가 눈앞에 어른거렸다. 지금까지 쌓아 온 모든 단서와 상처가 한 줄기로 모였다.",
    ];
    const line = bridges[(nextChapterNo - 2) % bridges.length];
    if (line && nextChapterNo >= 2 && nextChapterNo <= 5) {
      state.paragraphs.push({
        chapterNo: nextChapterNo,
        stageLabel: "",
        text: line,
        badge: null,
        isPayoff: false,
      });
    }
  }

  function finalizeEpilogue(state) {
    if (state.isDead) {
      appendParagraph(
        state,
        state.chapterIndex + 1,
        "비극적 절필",
        `결국 {hero}의 심장 박동이 멈춤과 동시에, 원고지 위를 달리던 만년필 촉도 뚝 부러졌다. 미처 닫히지 못한 마지막 문장 위에 검은 잉크 방울만이 묵직한 침묵처럼 번져 나갔다.`,
        "주인공 사망 · 미완의 유작",
        false
      );
    } else if (state.foreshadowsPaidOff.length > 0) {
      appendParagraph(
        state,
        state.maxChapters + 1,
        "완결 · 에필로그",
        `처음부터 심어 두었던 모든 기이한 단서들이 마침내 하나의 완벽한 고리로 맞물렸다. {hero}은(는) 자신이 살아온 이 치열한 이야기 끝에 조용히 마침표를 찍었고, 원고지의 마지막 줄은 황금빛으로 굳어 영원한 기록이 되었다.`,
        "복선 완결",
        true
      );
    } else {
      appendParagraph(
        state,
        state.maxChapters + 1,
        "완결 · 에필로그",
        `수많은 선택과 위기를 정면으로 돌파한 {hero}은(는) 드디어 긴 여정의 끝에 다다랐다. 비록 모든 수수께끼가 풀린 것은 아니었으나, 잉크로 써 내려간 생생한 생존의 기록은 한 권의 소설로 온전히 남았다.`,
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
    appendBridgeIfNeeded,
    finalizeEpilogue,
    generateTitle,
    toPlainText,
    toMarkdown,
  };
})(window.Inkbound);
