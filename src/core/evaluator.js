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

    // 2. 떡밥회수율 (25점) — 많이 던지는 것보다 엄선해서 100% 회수하는 것이 핵심
    const plantedCnt = state.foreshadowsPlanted.length;
    const paidCnt = state.foreshadowsPaidOff.length;
    const unpaidCnt = Math.max(0, plantedCnt - paidCnt);
    let foreshadowScore = 12;
    if (plantedCnt > 0) {
      if (unpaidCnt === 0) {
        foreshadowScore = plantedCnt >= 2 ? 25 : 21;
      } else {
        const ratio = Math.min(1, paidCnt / plantedCnt);
        foreshadowScore = clamp(Math.round(ratio * 20) - unpaidCnt * 3, 3, 22);
      }
    }

    // 3. 개연성 (20점) — 고쳐쓰기 감점 + 미회수 떡밥(맥거핀) 남발 감점 / 100% 회수 보너스
    const waiver = (ns.State.hasRelic(state, "red_proof") ? 2 : 0) + (ns.Meta && ns.Meta.hasPerk("perk_golden_rewrite") ? 2 : 0);
    const effectiveRewrites = Math.max(0, state.rewritesUsed - waiver);
    let plausibilityScore = 20 - effectiveRewrites * 2 - unpaidCnt * 3;
    if (plantedCnt >= 2 && unpaidCnt === 0) {
      plausibilityScore += 2;
    }
    if (state.modeHistory.includes("narrative") && state.modeHistory.includes("tactical")) {
      plausibilityScore += 1;
    }
    plausibilityScore = clamp(plausibilityScore, 4, 20);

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

    const hiddenBonus = (!state.isDead && (state.corruption || 0) >= 60 ? 3 : 0) + (state.dimensionShifts > 0 ? 2 : 0) + (ns.Meta && ns.Meta.hasPerk("perk_mythic_pen") ? 4 : 0);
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

    const pct = plantedCnt > 0 ? Math.round((paidCnt / plantedCnt) * 100) : 0;
    const baitDesc = plantedCnt === 0
      ? "떡밥 투척 없음 (담백한 전개)"
      : `투척 ${plantedCnt}건 중 ${paidCnt}건 회수 (${pct}%)${unpaidCnt > 0 ? ` · 미회수 ${unpaidCnt}건 감점` : " · 100% 회수!"}`;

    return {
      totalScore,
      grade,
      gradeTitle,
      axes: [
        { name: "기승전결 구조미", score: structureScore, max: 25, desc: `${completedChapters}/${totalChapters}장 서사 완결성` },
        { name: "떡밥회수율", score: foreshadowScore, max: 25, desc: baitDesc },
        { name: "개연성", score: plausibilityScore, max: 20, desc: `고쳐쓰기 ${state.rewritesUsed}회 · 미회수 떡밥 ${unpaidCnt}건` },
        { name: "극적 긴장감", score: tensionScore, max: 15, desc: `최종 긴장도 ${state.stats.tension}%` },
        { name: "주인공 활약도", score: actionScore, max: 15, desc: `미니게임 돌파 및 비밀 파편 ${state.secretFragmentsFound || 0}건` },
      ],
      critics,
    };
  }

  function buildCritics(state, s) {
    const hero = state.heroName;
    const plantedCnt = state.foreshadowsPlanted.length;
    const paidCnt = state.foreshadowsPaidOff.length;
    const unpaidCnt = Math.max(0, plantedCnt - paidCnt);
    const critics = [];

    if ((state.corruption || 0) >= 60 && !state.isDead) {
      critics.push({
        name: "문예 비평가 한서연",
        comment: `금기 잉크의 침식을 끝내 예술로 승화시킨 충격적인 히든 진엔딩입니다. 기존 세계의 법칙을 부수고 저자가 된 ${hero}의 서사는 압도적입니다.`,
      });
    } else if ((state.dimensionShifts || 0) > 0 && !state.isDead) {
      critics.push({
        name: "문예 비평가 한서연",
        comment: `서로 다른 세계관(${state.dimensionShifts}회 차원 전환)의 떡밥을 한 줄기로 엮어 낸 대담한 크로스오버 서사입니다. 장르의 경계를 허문 수작이군요.`,
      });
    } else if (state.isDead) {
      critics.push({
        name: "문예 비평가 한서연",
        comment: `${hero}의 비극적인 퇴장으로 완결에는 이르지 못했으나, 꺾여 버린 여백 자체가 독자에게 짙은 잔상을 남기는 미완의 수작입니다.`,
      });
    } else if (plantedCnt >= 2 && unpaidCnt === 0) {
      critics.push({
        name: "문예 비평가 한서연",
        comment: `초·중반에 엄선해 던진 ${plantedCnt}개의 떡밥을 단 하나도 버리지 않고 100% 회수해 낸 솜씨가 놀랍습니다. 빈틈없는 구성미입니다.`,
      });
    } else if (unpaidCnt >= 2) {
      critics.push({
        name: "문예 비평가 한서연",
        comment: `이야기 초반에 너무 많은 떡밥을 벌려 놓은 탓에 ${unpaidCnt}개나 맥거핀으로 남았습니다. 다음 작품에서는 감당할 만큼만 엄선해 보세요.`,
      });
    } else if (s.plausibilityScore <= 14) {
      critics.push({
        name: "문예 비평가 한서연",
        comment: `위기마다 작가의 개입(문장 고쳐쓰기)이 잦아 인과율이 흔들리는 대목이 보입니다. 다음 집필에서는 필연성을 조금 더 믿어 보세요.`,
      });
    } else {
      critics.push({
        name: "문예 비평가 한서연",
        comment: `여러 막에 걸친 기승전결의 호흡이 흐트러지지 않고 매끄럽게 이어집니다. 떡밥을 조금 더 대담하게 회수한다면 평단의 극찬을 받을 것입니다.`,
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

    if (plantedCnt >= 2 && unpaidCnt === 0) {
      critics.push({
        name: "독자 '만년필중독자'",
        comment: `뿌려 둔 떡밥을 단 하나도 안 빼먹고 100% 다 회수하다니 작가님 천재 아님?! 소름 돋아서 정주행 다시 합니다!`,
      });
    } else if (unpaidCnt >= 2) {
      critics.push({
        name: "독자 '만년필중독자'",
        comment: `재밌긴 한데 앞에서 잔뜩 뿌린 떡밥 ${unpaidCnt}개 안 줍고 완결 내시면 어떡해요 ㅠㅠ 외전으로 꼭 풀어주세요!`,
      });
    } else if (state.secretFragmentsFound > 0) {
      critics.push({
        name: "독자 '만년필중독자'",
        comment: `${hero}이(가) 현장 한복판에서 숨겨진 비밀 파편까지 찾아내며 뒷이야기를 파헤칠 때 전율이 돋았습니다! 숨은 디테일 찾기가 최고네요.`,
      });
    } else if (state.arenaStats.flawless > 0) {
      critics.push({
        name: "독자 '만년필중독자'",
        comment: `${hero}이(가) 현실 무대에서 단 한 대도 안 맞고 파편을 싹 쓸어 나올 때 소름 돋았습니다! 이 장면만 열 번 다시 읽었어요.`,
      });
    } else if (state.tacticalStats.greats > 0) {
      critics.push({
        name: "독자 '만년필중독자'",
        comment: `일섬 승부 끝에 결정타로 판을 뒤집는 장면이 진짜 통쾌했습니다. 2부 외전도 꼭 써주세요!`,
      });
    } else {
      critics.push({
        name: "독자 '만년필중독자'",
        comment: `${hero}이(가) 상처 입으면서도 끝까지 버텨 내는 모습이 현실감 있어서 몰입됐어요. 별점 5개 남기고 갑니다!`,
      });
    }

    if (ns.Humanizer && typeof ns.Humanizer.resolveJosa === "function") {
      return critics.map((c) => ({
        name: c.name,
        comment: ns.Humanizer.resolveJosa(c.comment),
      }));
    }
    return critics;
  }

  ns.Evaluator = {
    evaluateRun,
  };
})(window.Inkbound);
