// 문단 결합, 토큰 치환, 자동 제목 및 완결 문장 생성
window.Inkbound = window.Inkbound || {};

(function (ns) {
  function applyTokens(text, heroName) {
    const safeHero = heroName || "주인공";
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

  function appendBridgeIfNeeded(state, nextStepNo) {
    const bridges = [
      "잉크가 채 마르기도 전에, 다음 장의 페이지가 서늘한 바람을 타고 저절로 넘어가기 시작했다.",
      "방금 지나온 사건의 잔향이 가라앉자마자, 보이지 않던 톱니바퀴가 맞물리듯 새로운 국면이 열렸다.",
      "흩어져 있던 단서들의 윤곽이 어둠 속에서 조금씩 이어지며 심상치 않은 예감을 자아냈다.",
      "가슴속에 쌓인 긴장과 상처가 묵직하게 박동했다. 이제 첫 번째 관문을 마주할 순간이었다.",
      "숨 고를 틈도 없이 서사의 흐름은 더욱 깊고 어두운 안쪽을 향해 가라앉아 갔다.",
      "어제의 선택이 오늘의 그림자가 되어 돌아왔다. 주인공의 발끝 아래로 새로운 시험대가 놓였다.",
      "돌이킬 수 없는 균열이 시작되었다. 사소한 우연이라 믿었던 조각들이 서늘한 필연으로 변모하고 있었다.",
      "갈등이 임계점에 다다르며 공기가 무겁게 가라앉았다. 정면으로 부딪쳐야만 다음 장으로 나아갈 수 있었다.",
      "긴 여정의 막바지가 시야에 들어오기 시작했다. 모든 거짓과 진실이 폭풍처럼 한곳으로 몰려들었다.",
      "수수께끼의 마지막 열쇠가 손끝에 스쳤다. 지금까지 심어 둔 모든 실마리가 하나의 답을 가리키고 있었다.",
      "마지막 마침표가 코앞에 어른거렸다. 이제 남은 것은 목숨을 건 최종 결단뿐이었다.",
    ];
    const line = bridges[(nextStepNo - 2) % bridges.length];
    if (line && nextStepNo >= 2) {
      state.paragraphs.push({
        chapterNo: nextStepNo,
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
        `결국 {hero}의 심장 박동이 잦아드는 순간, 원고지 위를 달리던 만년필 촉도 소리 없이 꺾이고 말았다. 끝내 마침표를 찍지 못한 마지막 문장 위로 검은 잉크 방울만이 묵직한 여백처럼 번져 나갔다. 미처 쓰이지 못한 뒷이야기는 오래도록 읽는 이의 가슴속에 서늘한 잔상으로 남았다.`,
        "주인공 사망 · 미완의 유작",
        false
      );
    } else if (state.foreshadowsPaidOff.length >= 2) {
      appendParagraph(
        state,
        state.maxChapters + 1,
        "완결 · 대단원 에필로그",
        `여정의 초입부터 겹겹이 숨겨 두었던 복선들이 마침내 단 하나의 어긋남도 없이 완벽하게 맞물려 돌아갔다. {hero}은(는) 치열했던 사투와 고뇌의 끝에서 비로소 모든 진실의 무게를 감당해 내며, 스스로의 손으로 찬란한 마침표를 찍었다. 원고지의 마지막 줄은 황금빛 잉크로 굳어 한 편의 걸작으로 영원히 남았다.`,
        `완전 복선 완결 (${state.foreshadowsPaidOff.length}건 회수)`,
        true
      );
    } else if (state.foreshadowsPaidOff.length === 1) {
      appendParagraph(
        state,
        state.maxChapters + 1,
        "완결 · 에필로그",
        `처음부터 심어 두었던 결정적인 단서가 마침내 마지막 열쇠가 되어 긴 이야기를 닫아 주었다. {hero}은(는) 자신이 살아온 이 치열한 사건의 끝에 조용히 숨을 고르며 마침표를 찍었고, 원고지의 여백에는 긴 여운이 내려앉았다.`,
        "복선 완결",
        true
      );
    } else {
      appendParagraph(
        state,
        state.maxChapters + 1,
        "완결 · 에필로그",
        `수많은 선택과 치열한 위기를 정면으로 돌파한 {hero}은(는) 드디어 긴 여정의 끝에 다다랐다. 비록 세상 모든 비밀이 낱낱이 밝혀진 것은 아니었으나, 잉크와 땀으로 써 내려간 생생한 생존의 기록은 한 권의 당당한 소설로 온전히 완성되었다.`,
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
