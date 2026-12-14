// 자체 5축 문학 비평 채점 시스템 (6장/12장 동적 정규화 · 유물 효과 반영)
window.Inkbound = window.Inkbound || {};

(function (ns) {
  function clamp(val, min, max) {
    return Math.max(min, Math.min(max, Math.round(val)));
  }

  function evaluateRun(state) {
    const totalChapters = Math.max(1, state.maxChapters || 5);
    const completedChapters = state.isDead
      ? state.chapterIndex
      : Math.min(totalChapters, state.chapterIndex);
    const startOffset = state.startAct === 2 ? (state.lengthMode === "short" ? 2 : 4) : state.startAct === 3 ? (state.lengthMode === "short" ? 4 : 8) : 0;
    const playedCount = Math.max(1, completedChapters - startOffset);
    const neededCount = Math.max(1, totalChapters - startOffset);
    const completedRatio = state.isDead ? completedChapters / totalChapters : Math.min(1, playedCount / neededCount);

    // 1. 기승전결 구조미 (25점)
    let structureScore = Math.round(completedRatio * 20);
    if (!state.isDead && completedRatio >= 1) {
      const hist = state.tensionHistory || [10];
      const peak = Math.max.apply(null, hist);
      structureScore += peak >= 55 ? 5 : 3;
    }
    structureScore = clamp(structureScore, 4, 25);

    // 2. 복선 회수율 (25점)
    const plantedCnt = state.foreshadowsPlanted.length;
    const paidCnt = state.foreshadowsPaidOff.length;
    let foreshadowScore = 10;
    if (plantedCnt > 0) {
      const ratio = Math.min(1, paidCnt / plantedCnt);
      foreshadowScore = 8 + Math.round(ratio * 13) + Math.min(4, paidCnt * 2);
    }
    foreshadowScore = clamp(foreshadowScore, 5, 25);

    // 3. 개연성 (20점) — 붉은 교정지 유물 보유 시 첫 2회 고쳐쓰기 감점 면제
    const waiver = ns.State.hasRelic(state, "red_proof") ? 2 : 0;
    const effectiveRewrites = Math.max(0, state.rewritesUsed - waiver);
    let plausibilityScore = 20 - effectiveRewrites * 2;
    if (state.modeHistory.includes("narrative") && state.modeHistory.includes("tactical")) {
      plausibilityScore += 1;
    }
    plausibilityScore = clamp(plausibilityScore, 6, 20);

    // 4. 극적 긴장감 (15점)
    const tensionBonus = Math.round((state.stats.tension / 100) * 10);
    const riskBonus = Math.min(5, state.highRiskCount * 1.5 + (state.stats.hp <= 6 ? 2 : 0) + ((state.corruption || 0) >= 60 ? 3 : 0));
    const tensionScore = clamp(tensionBonus + riskBonus, 4, 15);

    // 5. 주인공 활약도 (15점)
    let actionScore = 6;
    if (state.tacticalStats.attempts > 0) {
      actionScore += Math.round((state.tacticalStats.wins / state.tacticalStats.attempts) * 4);
      actionScore += Math.min(2, state.tacticalStats.greats);
    } else {
      actionScore += 2;
    }
    if (state.arenaStats.attempts > 0) {
      actionScore += Math.round((state.arenaStats.clears / state.arenaStats.attempts) * 3);
      if (state.arenaStats.flawless > 0) actionScore += 1;
    } else {
      actionScore += 2;
    }
    if (state.secretFragmentsFound > 0) {
      actionScore += Math.min(2, state.secretFragmentsFound);
    }
    if (state.dimensionShifts > 0) {
      actionScore += 1;
    }
    actionScore = clamp(actionScore, 4, 15);

    const hiddenBonus = (!state.isDead && (state.corruption || 0) >= 60 ? 3 : 0) + (state.dimensionShifts > 0 ? 2 : 0);
    const totalScore = Math.min(100, structureScore + foreshadowScore + plausibilityScore + tensionScore + actionScore + hiddenBonus);

    let grade = "C";
    let gradeTitle = "실험적 습작";
    if (state.isDead) {
      grade = "미완";
      gradeTitle = "비극적 절필";
    } else if (totalScore >= 90) {
      grade = "S";
      gradeTitle = "불멸의 걸작";
    } else if (totalScore >= 78) {
      grade = "A";
      gradeTitle = "베스트셀러 화제작";
    } else if (totalScore >= 65) {
      grade = "B";
      gradeTitle = "탄탄한 가작";
    }

    const critics = buildCritics(state, {
      totalScore,
      structureScore,
      foreshadowScore,
      plausibilityScore,
      tensionScore,
      actionScore,
    });

    return {
      totalScore,
      grade,
      gradeTitle,
      axes: [
        { name: "기승전결 구조미", score: structureScore, max: 25, desc: `${completedChapters}/${totalChapters}장 서사 완결성` },
        { name: "복선 회수율", score: foreshadowScore, max: 25, desc: `심은 복선 ${plantedCnt}건 중 ${paidCnt}건 회수` },
        { name: "개연성", score: plausibilityScore, max: 20, desc: `잉크 고쳐쓰기 ${state.rewritesUsed}회 사용` },
        { name: "극적 긴장감", score: tensionScore, max: 15, desc: `최종 긴장도 ${state.stats.tension}%` },
        { name: "주인공 활약도", score: actionScore, max: 15, desc: `전술·2D 돌파 및 비밀 파편 ${state.secretFragmentsFound || 0}건` },
      ],
      critics,
    };
  }

  function buildCritics(state, s) {
    const hero = state.heroName;
    const critics = [];

    if ((state.corruption || 0) >= 60 && !state.isDead) {
      critics.push({
        name: "문예 비평가 한서연",
        comment: `금기 잉크의 침식을 끝내 예술로 승화시킨 충격적인 히든 진엔딩입니다. 기존 세계의 법칙을 부수고 저자가 된 ${hero}의 서사는 압도적입니다.`,
      });
    } else if ((state.dimensionShifts || 0) > 0 && !state.isDead) {
      critics.push({
        name: "문예 비평가 한서연",
        comment: `서로 다른 세계관(${state.dimensionShifts}회 차원 전환)의 복선을 한 줄기로 엮어 낸 대담한 크로스오버 서사입니다. 장르의 경계를 허문 수작이군요.`,
      });
    } else if (state.isDead) {
      critics.push({
        name: "문예 비평가 한서연",
        comment: `${hero}의 비극적인 퇴장으로 완결에는 이르지 못했으나, 꺾여 버린 여백 자체가 독자에게 짙은 잔상을 남기는 미완의 수작입니다.`,
      });
    } else if (s.foreshadowScore >= 21) {
      critics.push({
        name: "문예 비평가 한서연",
        comment: `초·중반에 흩뿌린 복선들을 후반부 결정적 순간에 회수해 내는 솜씨가 탁월합니다. 서사적 설계가 매우 정교합니다.`,
      });
    } else if (s.plausibilityScore <= 14) {
      critics.push({
        name: "문예 비평가 한서연",
        comment: `위기마다 작가의 개입(문장 고쳐쓰기)이 잦아 인과율이 흔들리는 대목이 보입니다. 다음 집필에서는 필연성을 조금 더 믿어 보세요.`,
      });
    } else {
      critics.push({
        name: "문예 비평가 한서연",
        comment: `여러 막에 걸친 기승전결의 호흡이 흐트러지지 않고 매끄럽게 이어집니다. 대담한 복선 회수를 더한다면 평단의 극찬을 받을 것입니다.`,
      });
    }

    if (s.tensionScore >= 12) {
      critics.push({
        name: "웹소설 편집장 강태오",
        comment: `페이지 터너 그 자체! 막이 넘어갈수록 긴장감이 치솟아 다음 화 결제 버튼이 절로 눌리는 호흡입니다. 당장 연재 계약을 제안하고 싶네요.`,
      });
    } else {
      critics.push({
        name: "웹소설 편집장 강태오",
        comment: `안정적인 필치는 좋지만 독자의 심장을 쥐고 흔드는 과감한 위기 카드를 한두 번 더 던져 보셨으면 더욱 폭발력이 컸을 겁니다.`,
      });
    }

    if (state.secretFragmentsFound > 0) {
      critics.push({
        name: "독자 '만년필중독자'",
        comment: `${hero}이(가) 2D 무대에서 숨겨진 비밀 파편까지 찾아내며 뒷이야기를 파헤칠 때 전율이 돋았습니다! 숨은 디테일 찾기가 최고네요.`,
      });
    } else if (state.arenaStats.flawless > 0) {
      critics.push({
        name: "독자 '만년필중독자'",
        comment: `${hero}이(가) 현실 무대에서 단 한 대도 안 맞고 파편을 싹 쓸어 나올 때 소름 돋았습니다! 이 장면만 열 번 다시 읽었어요.`,
      });
    } else if (state.tacticalStats.greats > 0) {
      critics.push({
        name: "독자 '만년필중독자'",
        comment: `다합 공방전 끝에 결정타로 판을 뒤집는 장면이 진짜 통쾌했습니다. 2부 외전도 꼭 써주세요!`,
      });
    } else {
      critics.push({
        name: "독자 '만년필중독자'",
        comment: `${hero}이(가) 상처 입으면서도 끝까지 버텨 내는 모습이 현실감 있어서 몰입됐어요. 별점 5개 남기고 갑니다!`,
      });
    }

    return critics;
  }

  ns.Evaluator = {
    evaluateRun,
  };
})(window.Inkbound);
