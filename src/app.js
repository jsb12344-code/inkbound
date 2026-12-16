// 메인 애플리케이션 컨트롤러
window.Inkbound = window.Inkbound || {};

(function (ns) {
  const MODE_LABEL = {
    narrative: "서사 · 떡밥 분기",
    tactical: "전술 위기 · 개입",
    arena2d: "2D 현실 강림",
  };

  let genres = [];
  let selectedGenreId = "";
  let selectedPresetIdx = 0;
  let selectedLengthMode = "full";
  let selectedStartAct = 1;
  let includeLegacyBait = true;
  let metaModalTab = "perks";
  let metaTierFilter = 0; // 0 = 전체, 1..5
  let activeEdition = "raw"; // raw | ai
  let reportReadOnly = false;
  let runState = null;
  let currentNovel = null;
  let libraryTab = "local"; // local | online
  let onlineCache = null;
  let activeCleanup = null;
  let deferredInstallPrompt = null;
  let intermissionState = null; // { relicChoices: [], pickedRelic: null }
  let composerState = null; // { card, twistOptions, selectedTwistId }

  const RANDOM_COMPLICATIONS = [
    { id: "blackout", name: "갑작스러운 암전", desc: "긴장도 +5 · 영감 +1", hpDelta: 0, inkDelta: 1, tensionDelta: 5, line: "불현듯 사방의 빛이 한꺼번에 꺼지며 짙은 어둠이 내려앉았다." },
    { id: "shortcut", name: "우연한 샛길 발견", desc: "체력 +1 회복", hpDelta: 1, inkDelta: 0, tensionDelta: 0, line: "무너진 벽 틈새로 인적이 끊긴 좁은 샛길이 희미하게 열려 있었다." },
    { id: "whisper", name: "옛 기억의 환청", desc: "영감 +1 회복", hpDelta: 0, inkDelta: 1, tensionDelta: 3, line: "스산한 바람결을 타고 낯익은 속삭임이 귓가를 스치고 지나갔다." },
    { id: "infight", name: "적들의 내부 균열", desc: "체력 +1 · 영감 +1", hpDelta: 1, inkDelta: 1, tensionDelta: 4, line: "어둠 너머에서 적들끼리 날 선 고성이 오가며 경계망이 순간 느슨해졌다." },
    { id: "omen", name: "서늘한 흉조", desc: "긴장도 +8 · 체력 -1", hpDelta: -1, inkDelta: 0, tensionDelta: 8, line: "등골을 타고 흐르는 서늘한 한기가 앞날의 위기를 무겁게 예고했다." },
    { id: "ink_surge", name: "만년필의 공명", desc: "영감 +1 충전", hpDelta: 0, inkDelta: 1, tensionDelta: 2, line: "만년필 촉이 가늘게 떨리더니 맑은 잉크가 저절로 고여 들었다." },
    { id: "faded_memo", name: "선행자의 흔적", desc: "영감 +1 · 긴장도 +3", hpDelta: 0, inkDelta: 1, tensionDelta: 3, line: "바닥 모서리에 앞선 누군가가 급히 남긴 짧은 메모가 눈에 띄었다." },
    { id: "broken_trap", name: "오래된 함정의 오작동", desc: "긴장도 +5", hpDelta: 0, inkDelta: 0, tensionDelta: 5, line: "멀지 않은 곳에서 낡은 함정이 혼자 작동하며 요란한 파열음을 울렸다." },
    { id: "cold_rain", name: "차가운 빗방울", desc: "체력 +1 회복", hpDelta: 1, inkDelta: 0, tensionDelta: 0, line: "서늘한 물방울이 뺨을 적시며 흐려지던 정신을 단번에 일깨웠다." },
  ];

  const $ = (id) => document.getElementById(id);

  function clearActiveMode() {
    if (typeof activeCleanup === "function") {
      try {
        activeCleanup();
      } catch (_) {}
      activeCleanup = null;
    }
  }

  function showToast(msg) {
    const el = $("toast-banner");
    if (!el) return;
    el.textContent = msg;
    el.classList.remove("hidden");
    clearTimeout(el._timer);
    el._timer = setTimeout(() => el.classList.add("hidden"), 3200);
  }

  function setView(viewName) {
    ["view-intro", "view-play", "view-eval"].forEach((id) => {
      const node = $(id);
      if (node) node.classList.toggle("hidden", id !== viewName);
    });
  }

  function getSelectedGenre() {
    return genres.find((g) => g.id === selectedGenreId) || genres[0];
  }

  function renderIntro() {
    clearActiveMode();
    setView("view-intro");

    const savedRun = ns.State.loadAutoRun();
    const resumeBanner = $("resume-banner");
    if (resumeBanner) {
      if (savedRun) {
        resumeBanner.classList.remove("hidden");
        resumeBanner.innerHTML = `
          <div class="resume-card">
            <div>
              <strong style="color:var(--paper-sheet);">집필 중인 원고가 있습니다</strong>
              <div style="font-size:0.84rem;color:#D8E2EE;">
                ${escapeHtml(savedRun.genreTitle)} · 주인공 ${escapeHtml(savedRun.heroName)} (${savedRun.chapterIndex + 1}/${savedRun.maxChapters}장 진행 중)
              </div>
            </div>
            <div style="display:flex;gap:8px;">
              <button type="button" class="btn btn-primary btn-sm" id="btn-resume-run">이어서 집필하기</button>
              <button type="button" class="btn btn-sm" id="btn-discard-run">버리기</button>
            </div>
          </div>
        `;
        $("btn-resume-run").addEventListener("click", () => {
          runState = savedRun;
          selectedGenreId = savedRun.genreId;
          intermissionState = null;
          setView("view-play");
          renderPlayView();
        });
        $("btn-discard-run").addEventListener("click", () => {
          ns.State.clearAutoRun();
          renderIntro();
        });
      } else {
        resumeBanner.classList.add("hidden");
        resumeBanner.innerHTML = "";
      }
    }

    $("btn-len-full").classList.toggle("selected", selectedLengthMode === "full");
    $("btn-len-short").classList.toggle("selected", selectedLengthMode === "short");

    refreshMetaBadge();
    const actBox = $("start-act-box");
    if (actBox) {
      const canJump = Boolean(ns.Meta && ns.Meta.hasPerk("perk_atlas"));
      actBox.classList.toggle("hidden", !canJump);
      if (!canJump) selectedStartAct = 1;
      actBox.querySelectorAll("[data-act]").forEach((b) => {
        b.classList.toggle("selected", Number(b.getAttribute("data-act")) === selectedStartAct);
      });
    }

    const legacyBox = $("legacy-bait-box");
    const legacyBtn = $("btn-toggle-legacy-bait");
    if (legacyBox && legacyBtn) {
      const hasLegacy = Boolean(ns.Meta && ns.Meta.hasPerk("concept_legacy"));
      legacyBox.classList.toggle("hidden", !hasLegacy);
      legacyBtn.classList.toggle("payoff-choice", includeLegacyBait);
      legacyBtn.innerHTML = `
        <strong>${includeLegacyBait ? "☑" : "☐"} 전생 원고 떡밥('전생 원고의 예언') 들고 시작하기</strong>
        <span class="choice-meta">전생 떡밥을 가져가면 회수해야 100% 달성 가능 · 해제 시 영감 +1만 계승</span>
      `;
    }

    const genreList = $("genre-list");
    genreList.innerHTML = "";
    genres.forEach((g) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "genre-option" + (g.id === selectedGenreId ? " selected" : "");
      btn.innerHTML = `
        <div class="genre-option-title">${escapeHtml(g.title)}</div>
        <div class="genre-option-sub">${escapeHtml(g.subtitle)}</div>
      `;
      btn.addEventListener("click", () => {
        selectedGenreId = g.id;
        selectedPresetIdx = 0;
        renderIntro();
      });
      genreList.appendChild(btn);
    });

    const genre = getSelectedGenre();
    const presetRow = $("preset-row");
    presetRow.innerHTML = "";
    if (genre && genre.protagonistPresets) {
      genre.protagonistPresets.forEach((p, idx) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "preset-btn" + (idx === selectedPresetIdx ? " selected" : "");
        btn.innerHTML = `
          <div class="preset-name">${escapeHtml(p.name)}</div>
          <div class="preset-stats">체력 ${p.hp} · 영감 ${p.ink} · 기백 ${p.prowess} · 지략 ${p.wit}</div>
          <div class="preset-desc">${escapeHtml(p.desc)}</div>
        `;
        btn.addEventListener("click", () => {
          selectedPresetIdx = idx;
          renderIntro();
        });
        presetRow.appendChild(btn);
      });
    }

    renderLibraryShelf();
  }

  async function renderLibraryShelf() {
    const shelf = $("shelf-list");
    shelf.innerHTML = "";

    $("tab-local").classList.toggle("btn-primary", libraryTab === "local");
    $("tab-online").classList.toggle("btn-primary", libraryTab === "online");

    let items = [];
    if (libraryTab === "local") {
      items = ns.State.loadLibrary();
    } else {
      if (!onlineCache) {
        shelf.innerHTML = `<p class="stage-sub">온라인 도서관 목록을 불러오는 중입니다...</p>`;
        onlineCache = await ns.ShareAndDrive.fetchOnlineLibrary();
      }
      items = onlineCache;
    }

    if (!items || items.length === 0) {
      shelf.innerHTML = `<p class="stage-sub">아직 탈고한 소설이 없습니다. 왼쪽에서 첫 소설을 집필해 보세요.</p>`;
      return;
    }

    items.forEach((item) => {
      const row = document.createElement("div");
      row.className = "shelf-item";
      const score = item.evaluation ? item.evaluation.totalScore : 0;
      const grade = item.evaluation ? item.evaluation.grade : "-";
      const hasAi = Boolean(item.aiShortStory);
      row.innerHTML = `
        <div class="shelf-meta">
          <h4>${escapeHtml(item.title)}${hasAi ? ' <span class="mode-badge mode-arena2d" style="font-size:0.7rem;">📖 AI 단편</span>' : ""}</h4>
          <p>${escapeHtml(item.genreTitle)} · ${escapeHtml(item.penName)} · ${score}점 (${escapeHtml(grade)})</p>
        </div>
      `;
      const readBtn = document.createElement("button");
      readBtn.type = "button";
      readBtn.className = "btn btn-sm";
      readBtn.textContent = "열람";
      readBtn.addEventListener("click", () => openNovelReport(item, true));
      row.appendChild(readBtn);
      shelf.appendChild(row);
    });
  }

  function startNewRun() {
    const genre = getSelectedGenre();
    if (!genre) return;
    const preset = (genre.protagonistPresets && genre.protagonistPresets[selectedPresetIdx]) || {
      name: "탐구자",
      hp: 15,
      ink: 4,
      prowess: 2,
      wit: 2,
    };
    const heroName = $("input-hero-name").value;
    const penName = $("input-pen-name").value;
    runState = ns.State.createRunState(genre, preset, heroName, penName, selectedLengthMode, selectedStartAct, includeLegacyBait);
    intermissionState = null;
    composerState = null;
    currentNovel = null;
    ns.State.saveAutoRun(runState);
    setView("view-play");
    renderPlayView();
  }

  function renderManuscriptInto(sheetEl, stateOrNovel, highlightLast) {
    const isNovel = Boolean(stateOrNovel.evaluation);
    const title = isNovel
      ? stateOrNovel.title
      : ns.ProseStitcher.generateTitle(stateOrNovel, getSelectedGenre());

    let lastStage = "";
    const paragraphs = stateOrNovel.paragraphs || [];
    const bodyHtml = paragraphs
      .map((p, idx) => {
        let stageHtml = "";
        if (p.stageLabel && p.stageLabel !== lastStage) {
          stageHtml = `<div class="manuscript-chapter-mark">${escapeHtml(p.stageLabel)}</div>`;
          lastStage = p.stageLabel;
        }
        const isLatest = highlightLast && idx === paragraphs.length - 1;
        const badgeHtml = p.badge
          ? `<div><span class="foreshadow-inline ${p.isPayoff ? "payoff-inline" : ""}">${escapeHtml(p.badge)}</span></div>`
          : "";
        return `${stageHtml}<p class="manuscript-para ${isLatest ? "latest" : ""}">${escapeHtml(p.text)}${badgeHtml}</p>`;
      })
      .join("");

    sheetEl.innerHTML = `
      <div class="manuscript-header">
        <div class="manuscript-genre-tag">${escapeHtml(stateOrNovel.genreTitle)}</div>
        <h2 class="manuscript-title">${escapeHtml(title)}</h2>
        <div class="manuscript-byline">작가 ${escapeHtml(stateOrNovel.penName)} · 주인공 ${escapeHtml(stateOrNovel.heroName)}</div>
      </div>
      <div class="manuscript-body">${bodyHtml}</div>
    `;
    sheetEl.scrollTop = sheetEl.scrollHeight;
  }

  function renderPlayView() {
    clearActiveMode();
    if (!runState) return;

    renderManuscriptInto($("play-manuscript"), runState, true);

    const s = runState.stats;
    const hasCorruption = Boolean(ns.Meta && ns.Meta.hasPerk("concept_corruption"));
    $("play-status-strip").innerHTML = `
      <div class="stat-pill"><span class="stat-label">체력</span><span class="stat-value hp">${s.hp}/${s.maxHp}</span></div>
      <div class="stat-pill"><span class="stat-label">영감</span><span class="stat-value ink">${s.ink}/${s.maxInk}</span></div>
      <div class="stat-pill"><span class="stat-label">기백</span><span class="stat-value">${s.prowess}</span></div>
      <div class="stat-pill"><span class="stat-label">지략</span><span class="stat-value">${s.wit}</span></div>
      <div class="stat-pill"><span class="stat-label">긴장도</span><span class="stat-value tension">${s.tension}%</span></div>
      ${hasCorruption ? `<div class="stat-pill"><span class="stat-label">침식</span><span class="stat-value" style="color:#C084FC;">${runState.corruption || 0}%</span></div>` : ""}
    `;

    const tray = $("foreshadow-tray");
    const unpaidList = ns.State.getUnpaidForeshadows(runState);
    const plantedCnt = runState.foreshadowsPlanted.length;
    const paidCnt = runState.foreshadowsPaidOff.length;
    const quota = runState.manualPayoffQuota || 0;
    const remainingCh = Math.max(0, runState.maxChapters - runState.chapterIndex);

    if (plantedCnt === 0) {
      tray.innerHTML = `<span style="color:#9FB0C4;">떡밥 노트: 투척한 떡밥 없음 (3막 자유 회수 슬롯 ${quota}회)</span>`;
    } else {
      const chips = runState.foreshadowsPlanted
        .map((fp) => {
          const paid = runState.foreshadowsPaidOff.some((x) => x.id === fp.id);
          return `<span class="fp-chip ${paid ? "paid" : ""}">${escapeHtml(fp.label)}${paid ? " (회수완료)" : ""}</span>`;
        })
        .join("");
      const warn = unpaidList.length >= 3 || unpaidList.length > remainingCh + 1
        ? `<div style="width:100%;color:#F28B82;font-size:0.78rem;margin-top:4px;">⚠️ 미회수 떡밥 ${unpaidList.length}개 과적 주의! 일부만 엄선하지 않으면 100% 회수가 불가능해 감점됩니다.</div>`
        : "";
      tray.innerHTML = `<span style="color:#9FB0C4;margin-right:4px;">떡밥 노트 (${paidCnt}/${plantedCnt} 회수 · 3막 슬롯 ${quota}회):</span>${chips}${warn}`;
    }

    const relicTray = $("relic-tray");
    if (relicTray) {
      const owned = (runState.relics || [])
        .map((rid) => (ns.RELICS || []).find((r) => r.id === rid))
        .filter(Boolean);
      const hasAny = owned.length > 0 || Boolean(runState.companionName);
      if (!hasAny) {
        relicTray.classList.add("hidden");
      } else {
        relicTray.classList.remove("hidden");
        const compChip = runState.companionName
          ? `<span class="fp-chip" style="border-color:#A78BFA;color:#EDE9FE;">★ 동행: ${escapeHtml(runState.companionName)}</span>`
          : "";
        relicTray.innerHTML = `<span style="color:#9FB0C4;margin-right:4px;">특수 자산:</span>${compChip}` +
          owned.map((r) => `<span class="relic-chip" title="${escapeHtml(r.desc)}">✦ ${escapeHtml(r.name)}</span>`).join("");
      }
    }

    const dimBar = $("dimension-bar");
    if (dimBar) {
      const canShift = Boolean(ns.Meta && ns.Meta.hasPerk("perk_dimension")) && (runState.phase === "choose_card" || runState.phase === "intermission") && !composerState;
      if (!canShift) {
        dimBar.classList.add("hidden");
        dimBar.innerHTML = "";
      } else {
        dimBar.classList.remove("hidden");
        const others = genres.filter((g) => g.id !== runState.genreId);
        dimBar.innerHTML = `<div style="display:flex;align-items:center;flex-wrap:wrap;gap:8px;padding:8px 12px;border-radius:6px;background:rgba(167,139,250,0.12);border:1px solid #8B5CF6;font-size:0.82rem;">
          <span style="color:#DDD6FE;">🌀 평행세계의 책갈피(스토리라인 전환):</span>
          ${others.map((og) => `<button type="button" class="btn btn-sm" data-shift-genre="${escapeHtml(og.id)}">${escapeHtml(og.title)}로 전환</button>`).join("")}
        </div>`;
        dimBar.querySelectorAll("[data-shift-genre]").forEach((b) => {
          b.addEventListener("click", () => {
            const target = genres.find((g) => g.id === b.getAttribute("data-shift-genre"));
            if (target && ns.State.switchStorylineGenre(runState, target)) {
              showToast(`스토리라인을 『${target.title}』 차원으로 전환했습니다!`);
              renderPlayView();
            }
          });
        });
      }
    }

    const stage = $("play-stage-content");
    const genre = genres.find((g) => g.id === runState.genreId) || getSelectedGenre();

    if (runState.isDead || runState.chapterIndex >= runState.maxChapters) {
      finishRun(genre);
      return;
    }

    ns.State.saveAutoRun(runState);

    if (runState.phase === "intermission") {
      renderIntermission(stage);
      return;
    }

    const orderIdx = (runState.chapterOrder && runState.chapterOrder[runState.chapterIndex] !== undefined)
      ? runState.chapterOrder[runState.chapterIndex]
      : runState.chapterIndex;
    const chapter = genre.chapters[orderIdx] || genre.chapters[runState.chapterIndex];
    runState.currentChapterNo = chapter.chapterNo;

    if (runState.phase === "choose_card") {
      renderCardSelection(stage, chapter);
    } else if (runState.phase === "playing_mode" && runState.activeCard) {
      runSelectedMode(stage, chapter, runState.activeCard);
    }
  }

  function renderIntermission(stage) {
    if (!intermissionState) {
      if (ns.Meta && ns.Meta.hasPerk("perk_intermission_master")) {
        ns.State.applyStatDelta(runState, 2, 0);
      }
      if (ns.Meta && ns.Meta.hasPerk("perk_golden_rewrite")) {
        runState._freeActRewriteLeft = 1;
      }
      const pool = (ns.RELICS || []).filter((r) => !ns.State.hasRelic(runState, r.id));
      for (let i = pool.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        const tmp = pool[i];
        pool[i] = pool[j];
        pool[j] = tmp;
      }
      const relicCnt = (ns.Meta && ns.Meta.hasPerk("perk_intermission_master")) ? 4 : 3;
      intermissionState = { relicChoices: pool.slice(0, relicCnt), pickedRelic: pool.length === 0 ? { name: "완전한 장비" } : null };
    }

    stage.innerHTML = "";
    const heading = document.createElement("h3");
    heading.className = "stage-heading";
    heading.textContent = "심야의 막간 퇴고실 · 다음 막을 준비하세요";
    stage.appendChild(heading);

    if (!intermissionState.pickedRelic) {
      const sub = document.createElement("p");
      sub.className = "stage-sub";
      sub.textContent = "1단계: 다음 막에서 함께할 집필 유물 하나를 선택하세요.";
      stage.appendChild(sub);

      const list = document.createElement("div");
      list.className = "choice-list";
      intermissionState.relicChoices.forEach((rel) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "choice-btn payoff-choice";
        btn.innerHTML = `<strong>✦ ${escapeHtml(rel.name)}</strong><span class="choice-meta">${escapeHtml(rel.desc)}</span>`;
        btn.addEventListener("click", () => {
          ns.State.grantRelic(runState, rel.id);
          intermissionState.pickedRelic = rel;
          renderPlayView();
        });
        list.appendChild(btn);
      });
      stage.appendChild(list);
      return;
    }

    const sub = document.createElement("p");
    sub.className = "stage-sub";
    sub.textContent = `2단계: '${intermissionState.pickedRelic.name}' 획득 완료! 이제 막간 정비를 고르세요.`;
    stage.appendChild(sub);

    const genre = genres.find((g) => g.id === runState.genreId) || getSelectedGenre();
    const actions = (ns.ChoiceEngine && typeof ns.ChoiceEngine.buildIntermissionActions === "function")
      ? ns.ChoiceEngine.buildIntermissionActions(runState, genre)
      : [
          {
            title: "뜨거운 차 한 잔과 휴식 (체력 +5 회복)",
            meta: "지친 주인공의 상처를 추슬러 다음 막의 전투에 대비합니다.",
            apply: () => {
              ns.State.applyStatDelta(runState, 5, 0);
              return "어둠이 잠시 물러난 막간의 틈에서 {hero}은(는) 낡은 외투를 여미고 거친 숨을 고르며 상처를 동여맸다.";
            },
          },
        ];

    const list = document.createElement("div");
    list.className = "choice-list";
    actions.forEach((act) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "choice-btn" + (act.highlight ? " payoff-choice" : "");
      btn.innerHTML = `<strong>${escapeHtml(act.title)}</strong><span class="choice-meta">${escapeHtml(act.meta)}</span>`;
      btn.addEventListener("click", () => {
        const line = act.apply();
        ns.ProseStitcher.appendParagraph(runState, runState.chapterIndex, "막간 · 숨 고르기", line, intermissionState.pickedRelic.name, false);
        const genre = genres.find((g) => g.id === runState.genreId) || getSelectedGenre();
        const fromIdx = runState.chapterOrder[Math.max(0, runState.chapterIndex - 1)];
        const toIdx = runState.chapterOrder[runState.chapterIndex];
        if (toIdx !== undefined) {
          ns.ProseStitcher.appendCausalBridge(runState, genre, fromIdx, toIdx);
        }
        intermissionState = null;
        composerState = null;
        runState.phase = "choose_card";
        renderPlayView();
      });
      list.appendChild(btn);
    });
    stage.appendChild(list);
  }

  function pickRandomTwists(genre, count) {
    if (runState && ns.ChoiceEngine && typeof ns.ChoiceEngine.pickFreshTwists === "function") {
      return ns.ChoiceEngine.pickFreshTwists(runState, genre, count);
    }
    const pool = ((genre && genre.twistClauses) || []).slice();
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = pool[i];
      pool[i] = pool[j];
      pool[j] = tmp;
    }
    return pool.slice(0, count);
  }

  function renderCardSelection(stage, chapter) {
    stage.innerHTML = "";
    const genre = genres.find((g) => g.id === runState.genreId) || getSelectedGenre();

    if (composerState && composerState.card) {
      const card = composerState.card;
      const selectedTwist = composerState.twistOptions.find((t) => t.id === composerState.selectedTwistId) || composerState.twistOptions[0];

      const topRow = document.createElement("div");
      topRow.style.cssText = "display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:8px;flex-wrap:wrap;";
      topRow.innerHTML = `<h3 class="stage-heading" style="margin:0;">문장 조립 집필 · ${escapeHtml(card.title)}</h3>`;
      const backBtn = document.createElement("button");
      backBtn.type = "button";
      backBtn.className = "btn btn-sm";
      backBtn.textContent = "다른 사건 다시 고르기";
      backBtn.addEventListener("click", () => {
        composerState = null;
        renderCardSelection(stage, chapter);
      });
      topRow.appendChild(backBtn);
      stage.appendChild(topRow);

      const subRow = document.createElement("div");
      subRow.style.cssText = "display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:10px;";
      const sub = document.createElement("p");
      sub.className = "stage-sub";
      sub.style.margin = "0";
      sub.textContent = "사건의 뒷부분에 이어 붙일 전개 문장을 고르세요. 고른 문장의 내용이 곧바로 현실 규칙에 반영됩니다.";
      subRow.appendChild(sub);

      if (typeof composerState.rerollsLeft !== "number") {
        composerState.rerollsLeft = 2 + (ns.Meta && ns.Meta.hasPerk("perk_reroll_plus") ? 2 : 0);
      }
      const rerollBtn = document.createElement("button");
      rerollBtn.type = "button";
      rerollBtn.className = "btn btn-sm";
      rerollBtn.disabled = composerState.rerollsLeft <= 0;
      rerollBtn.textContent = `🎲 문장 다시 구상 (${composerState.rerollsLeft}회)`;
      rerollBtn.addEventListener("click", () => {
        if (composerState.rerollsLeft <= 0) return;
        composerState.rerollsLeft -= 1;
        const fresh = pickRandomTwists(genre, 3);
        if (fresh.length > 0) {
          composerState.twistOptions = fresh;
          composerState.selectedTwistId = fresh[0].id;
        }
        renderCardSelection(stage, chapter);
      });
      subRow.appendChild(rerollBtn);
      stage.appendChild(subRow);

      // 실시간 조립 원고 미리보기
      const previewBox = document.createElement("div");
      previewBox.className = "tactical-box";
      previewBox.style.cssText = "margin-bottom:14px;background:#FBF9F3;color:#182232;border-color:#D8CFBA;";
      const baseText = ns.ProseStitcher.applyTokens(card.draftProse, runState.heroName);
      const twistText = selectedTwist ? ns.ProseStitcher.applyTokens(selectedTwist.clauseText, runState.heroName) : "";
      previewBox.innerHTML = `
        <div style="font-size:0.78rem;color:#2B6E63;font-weight:700;margin-bottom:6px;">실시간 조립 원고 미리보기 (${MODE_LABEL[card.mode] || card.mode})</div>
        <div style="font-family:var(--font-serif);font-size:0.96rem;line-height:1.8;">
          ${escapeHtml(baseText)}
          ${twistText ? `<span style="background:rgba(198,156,71,0.22);padding:2px 4px;border-radius:4px;"> ${escapeHtml(twistText)}</span>` : ""}
        </div>
      `;
      stage.appendChild(previewBox);

      // 전개 수식 문장 선택 3택 1
      const twistList = document.createElement("div");
      twistList.className = "cards-stack";
      twistList.style.marginBottom = "14px";
      composerState.twistOptions.forEach((tw) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "choice-btn" + (tw.id === composerState.selectedTwistId ? " payoff-choice" : "");
        btn.innerHTML = `
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:4px;">
            <strong>✒ ${escapeHtml(tw.name)}</strong>
            <span class="mode-badge mode-arena2d">${escapeHtml(tw.effectTag)}</span>
          </div>
          <div style="font-size:0.84rem;color:#DCE5F0;margin-bottom:4px;">${escapeHtml(ns.ProseStitcher.applyTokens(tw.clauseText, runState.heroName))}</div>
          <span class="choice-meta" style="color:var(--gold-nib);">현실 반영: ${escapeHtml(tw.effectDesc)}</span>
        `;
        btn.addEventListener("click", () => {
          composerState.selectedTwistId = tw.id;
          renderCardSelection(stage, chapter);
        });
        twistList.appendChild(btn);
      });
      stage.appendChild(twistList);

      const unpaidList = ns.State.getUnpaidForeshadows(runState);
      const canPlantCardBait = card.foreshadowPlant && card.foreshadowPlant.id && !runState.foreshadowsPlanted.some((x) => x.id === card.foreshadowPlant.id);
      if (canPlantCardBait) {
        const plantBtn = document.createElement("button");
        plantBtn.type = "button";
        plantBtn.className = "choice-btn" + (composerState.plantCardBait ? " payoff-choice" : "");
        plantBtn.style.marginBottom = "10px";
        plantBtn.innerHTML = `
          <strong>${composerState.plantCardBait ? "☑" : "☐"} 이번 장에 새 떡밥 투척: '${escapeHtml(card.foreshadowPlant.label)}'</strong>
          <span class="choice-meta">미회수 떡밥이 2개 이상이면 꼭 회수할 떡밥만 엄선하세요! (현재 미회수 ${unpaidList.length}개)</span>
        `;
        plantBtn.addEventListener("click", () => {
          composerState.plantCardBait = !composerState.plantCardBait;
          renderCardSelection(stage, chapter);
        });
        stage.appendChild(plantBtn);
      }

      const isAct3 = runState.lengthMode === "short" ? runState.chapterIndex >= 4 : runState.chapterIndex >= 8;
      if (isAct3 && (runState.manualPayoffQuota || 0) > 0 && unpaidList.length > 0) {
        const targetBait = unpaidList.find((x) => x.id === composerState.payoffBaitId) || unpaidList[0];
        const slotActive = Boolean(composerState.payoffBaitId);
        const slotBox = document.createElement("div");
        slotBox.style.marginBottom = "10px";
        const payoffBtn = document.createElement("button");
        payoffBtn.type = "button";
        payoffBtn.className = "choice-btn" + (slotActive ? " payoff-choice" : "");
        payoffBtn.innerHTML = `
          <strong>${slotActive ? "☑" : "☐"} ★ 떡밥회수 집필 슬롯 (남은 기회 ${runState.manualPayoffQuota}회): '${escapeHtml(targetBait.label)}' 회수 시도</strong>
          <span class="choice-meta">체크 후 이어지는 미니게임을 클리어하면 해당 떡밥이 100% 회수됩니다! (실패 시 기회만 소모)</span>
        `;
        payoffBtn.addEventListener("click", () => {
          composerState.payoffBaitId = slotActive ? null : targetBait.id;
          renderCardSelection(stage, chapter);
        });
        slotBox.appendChild(payoffBtn);

        if (slotActive && unpaidList.length > 1) {
          const picker = document.createElement("div");
          picker.style.cssText = "display:flex;flex-wrap:wrap;gap:6px;margin-top:6px;";
          unpaidList.forEach((ub) => {
            const chip = document.createElement("button");
            chip.type = "button";
            chip.className = "btn btn-sm " + (ub.id === targetBait.id ? "btn-primary" : "");
            chip.textContent = ub.label;
            chip.addEventListener("click", () => {
              composerState.payoffBaitId = ub.id;
              renderCardSelection(stage, chapter);
            });
            picker.appendChild(chip);
          });
          slotBox.appendChild(picker);
        }
        stage.appendChild(slotBox);
      }

      if (ns.Meta && ns.Meta.hasPerk("concept_corruption")) {
        const corruptBtn = document.createElement("button");
        corruptBtn.type = "button";
        corruptBtn.className = "choice-btn" + (composerState.injectCorruption ? " payoff-choice" : "");
        corruptBtn.style.marginBottom = "12px";
        corruptBtn.innerHTML = `<strong>${composerState.injectCorruption ? "☑" : "☐"} 🩸 금기 잉크 주입 (침식 +25% · 미니게임 강력 버프)</strong><span class="choice-meta">미로 시야/퍼즐·자물쇠 시간/급소 구간 대폭 강화 · 침식 60%↑ 완주 시 히든 진엔딩</span>`;
        corruptBtn.addEventListener("click", () => {
          composerState.injectCorruption = !composerState.injectCorruption;
          renderCardSelection(stage, chapter);
        });
        stage.appendChild(corruptBtn);
      }

      const commitBtn = document.createElement("button");
      commitBtn.type = "button";
      commitBtn.className = "btn btn-primary";
      commitBtn.style.cssText = "width:100%;padding:12px;";
      commitBtn.textContent = "✒ 이 문장을 원고에 적고 현실로 구현하기";
      commitBtn.addEventListener("click", () => {
        const chosenTwist = selectedTwist || null;
        runState.activeCard = card;
        runState.phase = "playing_mode";
        runState.modeHistory.push(card.mode);
        runState.stats.tension = Math.min(100, runState.stats.tension + Number(card.tensionDelta || 10));
        runState.tensionHistory.push(runState.stats.tension);
        if (card.tensionDelta >= 12) runState.highRiskCount += 1;

        runState.storyMemory = runState.storyMemory || { usedFollowups: [], usedBattleLines: [], recentGames: [] };
        runState.storyMemory.lastCardTitle = card.title;
        runState.storyMemory.lastMode = card.mode;
        runState.storyMemory.activeTwist = chosenTwist;
        runState.corruptionActiveThisChapter = Boolean(composerState.injectCorruption);
        if (runState.corruptionActiveThisChapter) {
          runState.corruption = Math.min(100, (runState.corruption || 0) + 25);
        }

        if (chosenTwist) {
          let tHp = Number(chosenTwist.hpDelta || 0);
          let tInk = Number(chosenTwist.inkDelta || 0);
          if (chosenTwist.id === "clue_echo") {
            if (runState.foreshadowsPlanted.length > 0) {
              tHp += 2;
              runState.stats.tension = Math.min(100, runState.stats.tension + 6);
            } else {
              tInk += 1;
            }
          } else if (chosenTwist.id === "dire_ambush") {
            runState.stats.tension = Math.min(100, runState.stats.tension + 10);
            runState.highRiskCount += 1;
          }
          ns.State.applyStatDelta(runState, tHp, tInk);
          if (ns.ChoiceEngine && typeof ns.ChoiceEngine.applyTwistImmediateEffects === "function") {
            ns.ChoiceEngine.applyTwistImmediateEffects(runState, chosenTwist);
          }
        }

        let badge = chosenTwist ? `수식 효과: ${chosenTwist.name}` : null;
        if (composerState.plantCardBait && card.foreshadowPlant && card.foreshadowPlant.id) {
          const planted = ns.State.plantForeshadow(runState, card.foreshadowPlant, chapter.chapterNo);
          if (planted) {
            badge = `떡밥 투척: ${card.foreshadowPlant.label}` + (chosenTwist ? ` · ${chosenTwist.name}` : "");
          }
        }
        if (composerState.payoffBaitId) {
          runState._pendingManualPayoffId = composerState.payoffBaitId;
          runState.manualPayoffQuota = Math.max(0, (runState.manualPayoffQuota || 0) - 1);
        } else {
          runState._pendingManualPayoffId = null;
        }

        const fullProse = (chosenTwist ? `${card.draftProse} ${chosenTwist.clauseText}` : card.draftProse) +
          (composerState.complication ? ` ${composerState.complication.line}` : "") +
          (runState.corruptionActiveThisChapter ? " 붉고 검은 금기 잉크가 펜촉에서 뿜어져 나와 세계의 법칙마저 비틀었다." : "");
        if (composerState.complication) {
          const cp = composerState.complication;
          const safeHp = cp.hpDelta < 0 && runState.stats.hp <= 2 ? 0 : cp.hpDelta;
          ns.State.applyStatDelta(runState, safeHp, cp.inkDelta);
          runState.stats.tension = Math.min(100, runState.stats.tension + cp.tensionDelta);
          badge = (badge ? badge + " · " : "") + `돌발: ${cp.name}`;
        }
        ns.ProseStitcher.appendParagraph(
          runState,
          chapter.chapterNo,
          chapter.stageLabel,
          fullProse,
          badge,
          false
        );

        composerState = null;
        renderPlayView();
      });
      stage.appendChild(commitBtn);
      return;
    }

    const heading = document.createElement("h3");
    heading.className = "stage-heading";
    heading.textContent = `${chapter.stageLabel} (${runState.chapterIndex + 1} / ${runState.maxChapters}장)`;
    stage.appendChild(heading);

    const sub = document.createElement("p");
    sub.className = "stage-sub";
    sub.textContent = "1단계: 중심 사건 카드 한 장을 고르면, 이어서 문장을 조립할 수식어가 열립니다.";
    stage.appendChild(sub);

    // 매 장 약 38% 확률로 돌발 서사 변수 발생 (2장 이후)
    if (runState.chapterIndex >= 1 && !runState._rolledComplicationForChapter) {
      runState._rolledComplicationForChapter = true;
      if (Math.random() < 0.38) {
        runState._chapterComplication = RANDOM_COMPLICATIONS[Math.floor(Math.random() * RANDOM_COMPLICATIONS.length)];
      } else {
        runState._chapterComplication = null;
      }
    }
    if (runState._chapterComplication) {
      const cp = runState._chapterComplication;
      const cpBox = document.createElement("div");
      cpBox.style.cssText = "padding:9px 12px;border-radius:6px;background:rgba(198,156,71,0.12);border:1px dashed var(--gold-nib);margin-bottom:12px;font-size:0.84rem;";
      cpBox.innerHTML = `<strong style="color:var(--gold-nib);">⚡ 이번 장 돌발 변수 · ${escapeHtml(cp.name)}</strong> (${escapeHtml(cp.desc)})<div style="color:#D8E2EE;margin-top:2px;">${escapeHtml(cp.line)}</div>`;
      stage.appendChild(cpBox);
    }

    const stack = document.createElement("div");
    stack.className = "cards-stack";

    const cardsList = (ns.ChoiceEngine && typeof ns.ChoiceEngine.getChapterCards === "function")
      ? ns.ChoiceEngine.getChapterCards(runState, genre, chapter)
      : (chapter.cards || []);

    cardsList.forEach((card) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "draft-card" + (card._isWildcardEncounter ? " payoff-choice" : "");

      const modeBadgeClass = `mode-${card.mode}`;
      const tags = [`긴장도 +${card.tensionDelta}`];
      if (card._isWildcardEncounter) tags.unshift("✦ 기연 · 돌발 분기");
      if (card.foreshadowPlant && card.foreshadowPlant.label) {
        tags.push(`떡밥 선택: ${card.foreshadowPlant.label}`);
      }
      if (card.mode === "narrative" && card.narrativeConfig && card.narrativeConfig.choices) {
        const payoffReady = card.narrativeConfig.choices.some(
          (c) => c.requireForeshadowId && ns.State.hasForeshadow(runState, c.requireForeshadowId)
        );
        if (payoffReady) tags.push("★ 떡밥회수 분기 포함");
      }
      const gameHint = ns.MinigameRouter
        ? ns.MinigameRouter.formatCandidateHint(card.title + " " + card.summary, card.mode)
        : (MODE_LABEL[card.mode] || card.mode);
      tags.push(`🎲 예상 게임: ${gameHint}`);

      btn.innerHTML = `
        <div class="card-top-row">
          <span class="card-title">${escapeHtml(card.title)}</span>
          <span class="mode-badge ${modeBadgeClass}">${MODE_LABEL[card.mode] || card.mode}</span>
        </div>
        <p class="card-summary">${escapeHtml(card.summary)}</p>
        <div class="card-tags">${tags.map((t) => `<span>• ${escapeHtml(t)}</span>`).join("")}</div>
      `;

      btn.addEventListener("click", () => {
        const opts = pickRandomTwists(genre, 3);
        if (opts.length === 0) {
          // 폴백: 수식어가 없으면 바로 진행
          runState.activeCard = card;
          runState.phase = "playing_mode";
          runState.modeHistory.push(card.mode);
          ns.ProseStitcher.appendParagraph(runState, chapter.chapterNo, chapter.stageLabel, card.draftProse, null, false);
          renderPlayView();
          return;
        }
        const unpaidCnt = ns.State.getUnpaidForeshadows(runState).length;
        composerState = {
          card,
          twistOptions: opts,
          selectedTwistId: opts[0].id,
          rerollsLeft: 2 + (ns.Meta && ns.Meta.hasPerk("perk_reroll_plus") ? 2 : 0),
          plantCardBait: Boolean(card.foreshadowPlant && card.foreshadowPlant.id && unpaidCnt < 2),
          payoffBaitId: null,
          complication: runState._chapterComplication || null,
        };
        renderCardSelection(stage, chapter);
      });

      stack.appendChild(btn);
    });

    stage.appendChild(stack);
  }

  function runSelectedMode(stage, chapter, card) {
    function handleModeComplete(result) {
      clearActiveMode();
      const mem = runState.storyMemory || (runState.storyMemory = { usedFollowups: [], usedBattleLines: [] });
      const activeTwist = mem.activeTwist;
      let extraGrowth = "";

      if (activeTwist && activeTwist.id === "dire_ambush" && !runState.isDead && result.tone !== "wound") {
        if (card.mode === "narrative") {
          runState.stats.wit += 1;
          extraGrowth = " 극한의 배수진 끝에 얻은 날카로운 통찰이 시야를 한층 넓혀 주었다.";
          result.badge = (result.badge ? result.badge + " · " : "") + "지략 +1";
        } else {
          runState.stats.prowess += 1;
          extraGrowth = " 극한의 사투를 버텨 낸 감각이 손끝의 기세를 한층 더 단단하게 벼려 주었다.";
          result.badge = (result.badge ? result.badge + " · " : "") + "기백 +1";
        }
      }

      if (runState._pendingManualPayoffId) {
        const targetId = runState._pendingManualPayoffId;
        runState._pendingManualPayoffId = null;
        const succeeded = result.tone !== "wound";
        if (succeeded) {
          const paid = ns.State.payOffForeshadow(runState, targetId, chapter.chapterNo);
          if (paid) {
            ns.State.applyStatDelta(runState, ns.State.hasRelic(runState, "case_notebook") ? 2 : 0, ns.State.hasRelic(runState, "case_notebook") ? 2 : 1);
            let payoffProse = ` 바로 그 찰나, {hero}은(는) 품속 깊이 간직해 두었던 '${paid.label}'을(를) 마침내 꺼내 들었다. 오래전부터 이어져 온 비밀의 조각이 비로소 제자리를 찾으며 운명의 흐름을 단번에 뒤바꾸어 놓았다.`;
            if (runState.genreId === "murim") {
              payoffProse = ` 바로 그 찰나, {hero}은(는) 오래전부터 품속 깊이 간직해 온 '${paid.label}'을(를) 마침내 꺼내 들었다. 숨겨 두었던 비장의 한 수가 결정적인 허점을 파고들며 승부의 추를 단번에 기울였다.`;
            } else if (runState.genreId === "cyberpunk") {
              payoffProse = ` 바로 그 찰나, {hero}은(는) 아껴 두었던 '${paid.label}'을(를) 마침내 가동했다. 오래전 확보해 둔 결정적 열쇠가 적의 방어망을 정면으로 꿰뚫으며 판세를 단숨에 뒤집었다.`;
            }
            result.prose = (result.prose || "") + payoffProse;
            result.badge = (result.badge ? result.badge + " · " : "") + `★ 떡밥회수: ${paid.label}`;
            result.isPayoff = true;
            result.tone = "payoff";
          }
        } else {
          result.prose = (result.prose || "") + " 간직해 온 비장의 단서로 국면을 뒤집으려 했으나, 거센 압박에 밀려 끝내 틈을 만들지 못했다.";
          result.badge = (result.badge ? result.badge + " · " : "") + "떡밥회수 실패";
        }
      }

      if (!runState.isDead && result.tone !== "wound") {
        if (runState._bonusSecretOnWin) {
          runState.secretFragmentsFound = (runState.secretFragmentsFound || 0) + 1;
          result.badge = (result.badge ? result.badge + " · " : "") + "비밀 파편 +1";
        }
        if (runState._bonusInkOnWin) {
          ns.State.applyStatDelta(runState, 0, runState._bonusInkOnWin);
          result.badge = (result.badge ? result.badge + " · " : "") + `투혼 영감 +${runState._bonusInkOnWin}`;
        }
      }

      mem.lastOutcomeTone = result.tone || (result.isPayoff ? "payoff" : "normal");
      mem.activeTwist = null;
      runState._companionRescuedThisChapter = false;
      runState.corruptionActiveThisChapter = false;
      runState._rolledComplicationForChapter = false;
      runState._chapterComplication = null;
      runState._activeNarrativeChoices = null;
      runState._activeActionApproaches = null;
      runState._arenaApproachMod = null;
      runState._freeRewriteThisChapter = false;
      runState._halfDamageThisChapter = false;
      runState._bonusSecretOnWin = false;
      runState._bonusInkOnWin = 0;
      runState._chapterTimeBonusSec = 0;
      if (ns.Meta) ns.Meta.markChapterVisited(runState.genreId, chapter.chapterNo);

      let companionLine = "";
      if (runState.companionName && ns.Meta && !runState.isDead) {
        const comp = ns.Meta.getCompanion(runState.genreId);
        if (comp && comp.lines && comp.lines.length > 0) {
          companionLine = " " + comp.lines[runState.chapterIndex % comp.lines.length];
        }
      }

      ns.ProseStitcher.appendParagraph(
        runState,
        chapter.chapterNo,
        "",
        (result.prose || "") + extraGrowth + companionLine,
        result.badge,
        result.isPayoff
      );

      const prevOrderIdx = runState.chapterOrder[runState.chapterIndex];
      runState.chapterIndex += 1;
      runState.activeCard = null;
      composerState = null;

      if (ns.State.hasRelic(runState, "silver_bookmark") && !runState.isDead) {
        ns.State.applyStatDelta(runState, 1, 0);
      }

      if (!runState.isDead && Array.isArray(runState.intermissionAfter) && runState.intermissionAfter.includes(runState.chapterIndex)) {
        runState.phase = "intermission";
      } else {
        runState.phase = "choose_card";
        if (!runState.isDead && runState.chapterIndex < runState.maxChapters) {
          const genre = genres.find((g) => g.id === runState.genreId) || getSelectedGenre();
          const nextOrderIdx = runState.chapterOrder[runState.chapterIndex];
          ns.ProseStitcher.appendCausalBridge(runState, genre, prevOrderIdx, nextOrderIdx);
        }
      }

      renderPlayView();
    }

    if (card.mode === "narrative") {
      activeCleanup = ns.NarrativeMode.render(stage, runState, card, handleModeComplete);
      return;
    }

    const approaches = (ns.ChoiceEngine && typeof ns.ChoiceEngine.buildActionApproaches === "function")
      ? ns.ChoiceEngine.buildActionApproaches(runState, card)
      : null;

    if (!approaches || approaches.length === 0) {
      activeCleanup = ns.MinigameRouter.launchWithRoulette(stage, runState, card.title + " " + card.summary, card, (mgRes) => {
        if (mgRes.arenaResult) { handleModeComplete(mgRes.arenaResult); return; }
        handleModeComplete({ prose: "{hero}은(는) 위기를 돌파했다.", badge: mgRes.gameName, isPayoff: false, tone: "triumph" });
      });
      return;
    }

    stage.innerHTML = "";
    const heading = document.createElement("h3");
    heading.className = "stage-heading";
    heading.textContent = `${card.mode === "arena2d" ? "현장 돌파 · " : "위기 대응 · "}${card.title}`;
    stage.appendChild(heading);

    const activeTwistBanner = runState.storyMemory && runState.storyMemory.activeTwist;
    if (activeTwistBanner) {
      const twBanner = document.createElement("div");
      twBanner.style.cssText = "font-size:0.82rem;color:#FBE4AD;background:rgba(198,156,71,0.14);border:1px solid var(--gold-nib);padding:7px 10px;border-radius:6px;margin-bottom:10px;";
      twBanner.textContent = `조립 문장 효과 활성: ${activeTwistBanner.name} (${activeTwistBanner.effectDesc})`;
      stage.appendChild(twBanner);
    }

    const subPrompt = document.createElement("p");
    subPrompt.className = "stage-sub";
    const rawThreat = (card.tacticalConfig && card.tacticalConfig.threatDesc) || card.summary;
    subPrompt.textContent = ns.ProseStitcher.applyTokens(rawThreat, runState.heroName) + " — 어떤 방식으로 이 위기를 돌파하시겠습니까?";
    stage.appendChild(subPrompt);

    const appList = document.createElement("div");
    appList.className = "choice-list";

    approaches.forEach((app) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "choice-btn" + (app.payoffBaitId ? " payoff-choice" : "");

      const topRow = document.createElement("div");
      topRow.style.cssText = "display:flex;justify-content:space-between;align-items:flex-start;gap:8px;flex-wrap:wrap;margin-bottom:2px;";
      const titleEl = document.createElement("strong");
      titleEl.textContent = app.title;
      topRow.appendChild(titleEl);
      if (app.archetypeTag) {
        const tag = document.createElement("span");
        tag.className = "mode-badge " + (app.payoffBaitId ? "mode-arena2d" : "mode-tactical");
        tag.textContent = app.archetypeTag;
        topRow.appendChild(tag);
      }
      btn.appendChild(topRow);

      const metaParts = [app.meta];
      if (!app.directMode && ns.MinigameRouter) {
        metaParts.push(`🎲 예상 게임: ${ns.MinigameRouter.formatCandidateHint(card.title, card.mode, app.preferredGames)}`);
      }
      const metaEl = document.createElement("span");
      metaEl.className = "choice-meta";
      metaEl.textContent = metaParts.join(" · ");
      btn.appendChild(metaEl);

      btn.addEventListener("click", () => {
        if (app.directMode === "tactical2d6" && ns.TacticalMode) {
          activeCleanup = ns.TacticalMode.render(stage, runState, card, handleModeComplete);
          return;
        }
        if (app.directMode === "arena2d" && ns.Arena2dMode) {
          runState._arenaApproachMod = app.arenaMod || null;
          activeCleanup = ns.Arena2dMode.render(stage, runState, card, handleModeComplete);
          return;
        }

        activeCleanup = ns.MinigameRouter.launchWithRoulette(
          stage,
          runState,
          card.title + " " + app.title,
          card,
          (mgRes) => {
            if (mgRes.arenaResult) {
              if (app.leadProse && mgRes.arenaResult.prose) {
                mgRes.arenaResult.prose = app.leadProse + " " + mgRes.arenaResult.prose;
              }
              handleModeComplete(mgRes.arenaResult);
              return;
            }
            const tc = card.tacticalConfig || {};
            const ac = card.arenaConfig || {};
            let prose = app.leadProse ? app.leadProse + " " : "";
            let badge = mgRes.gameName;
            let tone = "triumph";
            let isPayoff = false;
            const succeeded = mgRes.tier !== "fail";

            runState.tacticalStats.attempts += 1;
            if (mgRes.tier === "great") {
              runState.tacticalStats.wins += 1;
              runState.tacticalStats.greats += 1;
              ns.State.applyStatDelta(runState, 0, 1);
              prose += tc.greatProse || ac.flawlessProse || "{hero}은(는) 눈부신 실력으로 위기를 단숨에 제압했다.";
              badge += " · 대성공 (영감 +1)";
              if (app.bonusStatOnGreat && app.bonusStatOnGreat.key) {
                runState.stats[app.bonusStatOnGreat.key] = (runState.stats[app.bonusStatOnGreat.key] || 0) + Number(app.bonusStatOnGreat.val || 1);
                badge += ` · ${app.bonusStatOnGreat.key === "wit" ? "지략" : "기백"} +1`;
              }
            } else if (mgRes.tier === "rewrite") {
              runState.tacticalStats.wins += 1;
              prose += tc.rewriteProse || ac.clearProse || "예리한 임기응변으로 현실의 궤적을 비틀며 위기를 역전시켰다.";
              badge += " · 잉크 역전";
              tone = "rewrite";
            } else if (mgRes.tier === "clear") {
              runState.tacticalStats.wins += 1;
              prose += (tc.successProse || ac.clearProse || "{hero}은(는) 치열한 승부 끝에 활로를 열어젖혔다.") + (mgRes.rescuedByCompanion && mgRes.note ? " " + mgRes.note : "");
              badge += " · 돌파";
            } else {
              const rawLoss = Math.max(0, (runState._halfDamageThisChapter ? 1 : 2) - Number(app.failDamageReduce || 0));
              if (rawLoss > 0) ns.State.applyStatDelta(runState, -rawLoss, 0);
              prose += tc.failProse || ac.hurtProse || "{hero}은(는) 상처를 안은 채 가까스로 다음 장으로 몸을 던졌다.";
              badge += rawLoss > 0 ? ` · 위기 돌파 (체력 -${rawLoss})` : " · 피해 방어";
              tone = "wound";
            }

            if (succeeded) {
              if (app.hpBonusOnWin) ns.State.applyStatDelta(runState, app.hpBonusOnWin, 0);
              if (app.inkBonusOnWin) ns.State.applyStatDelta(runState, 0, app.inkBonusOnWin);
              if (app.tensionBonusOnWin) {
                runState.stats.tension = Math.max(0, Math.min(100, (runState.stats.tension || 0) + app.tensionBonusOnWin));
              }
              if (app.payoffBaitId) {
                const paid = ns.State.payOffForeshadow(runState, app.payoffBaitId, chapter.chapterNo);
                if (paid) {
                  ns.State.applyStatDelta(runState, ns.State.hasRelic(runState, "case_notebook") ? 2 : 0, ns.State.hasRelic(runState, "case_notebook") ? 2 : 1);
                  isPayoff = true;
                  tone = "payoff";
                  badge = `★ 떡밥회수: ${paid.label} · ` + badge;
                  prose += ` 바로 그 결정적인 순간, '${paid.label}'에 숨겨 두었던 진가가 빛을 발하며 승부의 균형을 완전히 무너뜨렸다.`;
                }
              }
            } else if (app.payoffBaitId) {
              prose += " 비장의 단서로 판을 뒤집으려 했으나 거센 공세에 밀려 끝내 틈을 만들지 못했다.";
              badge = "떡밥회수 실패 · " + badge;
            }

            handleModeComplete({ prose, badge, isPayoff, tone });
          },
          app.preferredGames
        );
      });

      appList.appendChild(btn);
    });

    stage.appendChild(appList);
  }

  function finishRun(genre) {
    clearActiveMode();
    ns.State.clearAutoRun();
    ns.ProseStitcher.finalizeEpilogue(runState);
    const evaluation = ns.Evaluator.evaluateRun(runState);
    const title = ns.ProseStitcher.generateTitle(runState, genre);

    currentNovel = {
      id: runState.runId,
      title,
      penName: runState.penName,
      heroName: runState.heroName,
      genreTitle: runState.genreTitle,
      createdAt: runState.createdAt,
      paragraphs: runState.paragraphs,
      evaluation,
    };

    ns.State.saveToLibrary(currentNovel);
    if (ns.Meta) {
      const res = ns.Meta.recordRunComplete(evaluation.totalScore, {
        isDead: runState.isDead,
        lengthMode: runState.lengthMode,
        completedChapters: runState.chapterIndex,
      });
      refreshMetaBadge();
      showToast(`탈고 완료! 작가 명성 +${res.reward} P를 획득했습니다.`);
    }
    activeEdition = "raw";
    openNovelReport(currentNovel, false);
  }

  function refreshMetaBadge() {
    if (!ns.Meta) return;
    const meta = ns.Meta.loadMeta();
    const btn = $("btn-open-meta-modal");
    if (btn) btn.textContent = `✦ 특전 · 도감 (${meta.xp} P)`;
    const badge = $("meta-xp-badge");
    if (badge) badge.textContent = `보유 명성: ${meta.xp} P`;
  }

  function renderMetaModal() {
    if (!ns.Meta) return;
    const meta = ns.Meta.loadMeta();
    refreshMetaBadge();

    $("meta-tab-perks").classList.toggle("btn-primary", metaModalTab === "perks");
    $("meta-tab-atlas").classList.toggle("btn-primary", metaModalTab === "atlas");

    const body = $("meta-modal-body");
    if (metaModalTab === "perks") {
      const tiers = ns.Meta.TIER_INFO || {};
      const unlockedCnt = meta.unlockedPerks.length;
      const totalCnt = ns.Meta.PERKS.length;
      const filterChips = [
        { id: 0, label: `전체 (${totalCnt})` },
        { id: 1, label: "T1 입문" },
        { id: 2, label: "T2 숙련" },
        { id: 3, label: "T3 전문" },
        { id: 4, label: "T4 대가" },
        { id: 5, label: "T5 신화" },
      ];
      const filteredPerks = ns.Meta.PERKS.filter((p) => metaTierFilter === 0 || Number(p.tier || 1) === metaTierFilter);

      body.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:10px;">
          <div style="display:flex;gap:6px;flex-wrap:wrap;" id="meta-tier-chips">
            ${filterChips.map((fc) => `<button type="button" class="btn btn-sm ${metaTierFilter === fc.id ? "btn-primary" : ""}" data-tier-filter="${fc.id}">${escapeHtml(fc.label)}</button>`).join("")}
          </div>
          <span style="font-size:0.8rem;color:#9FB0C4;">해금: <strong>${unlockedCnt} / ${totalCnt}</strong></span>
        </div>
        <div class="cards-stack">${filteredPerks.map((p) => {
          const owned = meta.unlockedPerks.includes(p.id);
          const missing = ns.Meta.getMissingPrereqs ? ns.Meta.getMissingPrereqs(p, meta) : [];
          const tMeta = tiers[p.tier] || { label: `T${p.tier || 1}`, color: "#94A3B8" };
          const prereqHtml = !owned && missing.length > 0
            ? `<div style="font-size:0.76rem;color:#F28B82;margin-top:4px;">🔒 선행 특전 필요: ${missing.map((m) => escapeHtml(m.name)).join(", ")}</div>`
            : "";
          return `
            <div class="shelf-item" style="align-items:flex-start;">
              <div class="shelf-meta">
                <h4>
                  <span class="mode-badge" style="margin-right:6px;border-color:${tMeta.color};color:${tMeta.color};">${escapeHtml(tMeta.label)}</span>
                  <span class="mode-badge mode-narrative" style="margin-right:6px;">${escapeHtml(p.category)}</span>
                  ${escapeHtml(p.name)}
                </h4>
                <p>${escapeHtml(p.desc)}</p>
                ${prereqHtml}
              </div>
              <button type="button" class="btn btn-sm ${owned || missing.length > 0 ? "" : "btn-primary"}" ${(owned || missing.length > 0) ? "disabled" : `data-unlock-perk="${escapeHtml(p.id)}"`}>
                ${owned ? "해금 완료" : missing.length > 0 ? `🔒 ${p.cost} P` : `${p.cost} P 해금`}
              </button>
            </div>
          `;
        }).join("")}</div>
      `;

      body.querySelectorAll("[data-tier-filter]").forEach((chip) => {
        chip.addEventListener("click", () => {
          metaTierFilter = Number(chip.getAttribute("data-tier-filter") || 0);
          renderMetaModal();
        });
      });

      body.querySelectorAll("[data-unlock-perk]").forEach((b) => {
        b.addEventListener("click", () => {
          const res = ns.Meta.unlockPerk(b.getAttribute("data-unlock-perk"));
          if (res.ok) {
            showToast(`특전 '${res.perk.name}'을(를) 해금했습니다!`);
            renderMetaModal();
            if (!$("view-intro").classList.contains("hidden")) renderIntro();
          } else {
            showToast(res.reason || "명성이 부족합니다.");
          }
        });
      });
    } else {
      const allOpen = ns.Meta.hasPerk("perk_atlas");
      body.innerHTML = `
        <p class="stage-sub" style="margin-bottom:10px;">
          ${allOpen ? "★ 전지적 작가 도감 활성화: 3대 장르 36개 챕터 전체 내용이 전면 공개되었습니다." : "방문한 장만 표시됩니다. '전지적 작가 도감' 특전을 해금하면 36개 전체 스토리라인이 즉시 공개됩니다."}
        </p>
        ${genres.map((g) => `
          <div style="margin-bottom:16px;">
            <h4 style="font-family:var(--font-serif);margin:0 0 8px;color:var(--gold-nib);">${escapeHtml(g.title)}</h4>
            <div style="display:grid;gap:6px;">
              ${g.chapters.map((ch) => {
                const seen = allOpen || ns.Meta.isChapterVisited(g.id, ch.chapterNo);
                return `
                  <div style="padding:8px 10px;border-radius:6px;background:var(--desk-night);border:1px solid var(--desk-border);font-size:0.82rem;">
                    <strong>${escapeHtml(ch.stageLabel)}</strong>
                    ${seen
                      ? `<div style="color:#CBD5E1;margin-top:2px;">사건: ${ch.cards.map((c) => escapeHtml(c.title)).join(" / ")}</div>`
                      : `<div style="color:#64748B;margin-top:2px;">🔒 미탐험 장 (플레이하거나 도감 특전 해금 시 공개)</div>`
                    }
                  </div>
                `;
              }).join("")}
            </div>
          </div>
        `).join("")}
      `;
    }
  }

  function getExportTargetNovel() {
    if (!currentNovel) return null;
    if (activeEdition === "ai" && currentNovel.aiShortStory) {
      const ai = currentNovel.aiShortStory;
      return Object.assign({}, currentNovel, {
        title: ai.title || currentNovel.title,
        genreTitle: `${currentNovel.genreTitle} · AI 단편소설(${ai.styleLabel || "각색"})`,
        paragraphs: ai.paragraphs || currentNovel.paragraphs,
      });
    }
    return currentNovel;
  }

  function openNovelReport(novel, isReadOnly) {
    clearActiveMode();
    currentNovel = novel;
    reportReadOnly = Boolean(isReadOnly);
    if (activeEdition === "ai" && !novel.aiShortStory) activeEdition = "raw";
    setView("view-eval");

    const viewNovel = getExportTargetNovel() || novel;
    renderManuscriptInto($("eval-manuscript"), viewNovel, false);

    const hasAi = Boolean(novel.aiShortStory);
    const rawBtn = $("btn-edition-raw");
    const aiBtn = $("btn-edition-ai");
    const aiStatus = $("ai-edition-status");
    if (rawBtn && aiBtn) {
      rawBtn.classList.toggle("hidden", !hasAi);
      aiBtn.classList.toggle("hidden", !hasAi);
      rawBtn.classList.toggle("btn-primary", activeEdition === "raw");
      aiBtn.classList.toggle("btn-primary", activeEdition === "ai");
    }
    if (aiStatus) {
      aiStatus.textContent = hasAi
        ? (activeEdition === "ai" ? `AI 판본 열람 중 (${novel.aiShortStory.styleLabel})` : "원작 플레이 원고 열람 중 (AI 판본 보유)")
        : "플레이 원고 열람 중";
    }

    const ev = novel.evaluation;
    const nat = ns.Humanizer ? ns.Humanizer.auditNovelNaturalness(viewNovel.paragraphs, viewNovel.heroName) : null;
    $("eval-score-header").innerHTML = `
      <div>
        <div style="font-size:0.84rem;color:var(--gold-nib);font-weight:700;">탈고 · 문학 비평 성적표</div>
        <h3 style="font-family:var(--font-serif);font-size:1.45rem;margin:4px 0;">${escapeHtml(viewNovel.title)}</h3>
        <div style="font-size:0.88rem;color:var(--ink-light-muted);">총점 <strong>${ev.totalScore}점 / 100점</strong> · ${escapeHtml(ev.gradeTitle)}</div>
        ${nat ? `<div style="font-size:0.8rem;color:#86EFAC;margin-top:4px;">✨ 휴머나이저 문체 자연도: <strong>${nat.grade}등급</strong> (S1 ${nat.s1Count}건 · S2 ${nat.s2Count}건 · 쉼표율 ${nat.commaRate})</div>` : ""}
      </div>
      <div class="grade-seal">
        <strong>${escapeHtml(ev.grade)}</strong>
        <span>등급</span>
      </div>
    `;

    $("eval-title-row").classList.toggle("hidden", isReadOnly);
    if (!isReadOnly) {
      $("input-custom-title").value = novel.title;
    }

    $("eval-axes").innerHTML = (ev.axes || [])
      .map((a) => {
        const pct = Math.round((a.score / a.max) * 100);
        return `
          <div class="axis-row">
            <div class="axis-top">
              <strong>${escapeHtml(a.name)}</strong>
              <span>${a.score} / ${a.max}</span>
            </div>
            <div class="axis-bar"><div class="axis-fill" style="width:${pct}%"></div></div>
            ${a.desc ? `<div style="font-size:0.78rem;color:var(--ink-light-muted);margin-top:4px;">${escapeHtml(a.desc)}</div>` : ""}
          </div>
        `;
      })
      .join("");

    $("eval-critics").innerHTML = (ev.critics || [])
      .map(
        (c) => `
      <div class="critic-card">
        <div class="critic-name">${escapeHtml(c.name)}</div>
        <div>${escapeHtml(c.comment)}</div>
      </div>`
      )
      .join("");
  }

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function bindGlobalEvents() {
    $("btn-start-run").addEventListener("click", startNewRun);
    $("btn-len-full").addEventListener("click", () => {
      selectedLengthMode = "full";
      renderIntro();
    });
    $("btn-len-short").addEventListener("click", () => {
      selectedLengthMode = "short";
      renderIntro();
    });

    $("btn-home").addEventListener("click", () => {
      onlineCache = null;
      renderIntro();
    });

    $("tab-local").addEventListener("click", () => {
      libraryTab = "local";
      renderLibraryShelf();
    });
    $("tab-online").addEventListener("click", () => {
      libraryTab = "online";
      onlineCache = null;
      renderLibraryShelf();
    });

    $("btn-apply-title").addEventListener("click", () => {
      if (!currentNovel) return;
      const next = $("input-custom-title").value.trim();
      if (!next) return;
      currentNovel.title = next;
      ns.State.saveToLibrary(currentNovel);
      openNovelReport(currentNovel, false);
      showToast("소설 제목을 변경해 서재에 저장했습니다.");
    });

    $("btn-dl-txt").addEventListener("click", () => { const t = getExportTargetNovel(); if (t) ns.ShareAndDrive.downloadTxt(t); });
    $("btn-dl-md").addEventListener("click", () => { const t = getExportTargetNovel(); if (t) ns.ShareAndDrive.downloadMarkdown(t); });
    $("btn-dl-html").addEventListener("click", () => { const t = getExportTargetNovel(); if (t) ns.ShareAndDrive.downloadStandaloneHtml(t); });
    $("btn-print-pdf").addEventListener("click", () => window.print());

    $("btn-copy-link").addEventListener("click", async () => {
      const target = getExportTargetNovel();
      if (!target) return;
      try {
        await ns.ShareAndDrive.copyShareLink(target);
        showToast("현재 열람 중인 소설 전체가 담긴 공유 URL을 클립보드에 복사했습니다!");
      } catch (_) {
        showToast("클립보드 복사에 실패했습니다. 브라우저 권한을 확인해 주세요.");
      }
    });

    $("btn-publish-online").addEventListener("click", async () => {
      const target = getExportTargetNovel();
      if (!target) return;
      try {
        const res = await ns.ShareAndDrive.publishOnline(target);
        if (res && res.ok) {
          onlineCache = null;
          showToast("온라인 도서관 출간 및 구글 드라이브 백업이 완료되었습니다!");
        } else if (res && res.reason === "no_gas_url") {
          $("gas-modal").classList.remove("hidden");
          $("input-gas-url").value = ns.State.getGasUrl();
        } else {
          showToast("온라인 출간 응답이 완료되지 않았습니다.");
        }
      } catch (err) {
        showToast("출간 연결 오류: " + (err && err.message ? err.message : "네트워크 확인"));
      }
    });

    $("btn-open-gas-modal").addEventListener("click", () => {
      $("input-gas-url").value = ns.State.getGasUrl();
      $("gas-modal").classList.remove("hidden");
    });
    $("btn-close-gas-modal").addEventListener("click", () => {
      $("gas-modal").classList.add("hidden");
    });
    $("btn-save-gas-url").addEventListener("click", () => {
      ns.State.setGasUrl($("input-gas-url").value);
      $("gas-modal").classList.add("hidden");
      onlineCache = null;
      showToast("Google Apps Script 웹앱 주소를 저장했습니다.");
      if (libraryTab === "online") renderLibraryShelf();
    });

    $("btn-new-from-eval").addEventListener("click", renderIntro);

    document.querySelectorAll("[data-act]").forEach((btn) => {
      btn.addEventListener("click", () => {
        selectedStartAct = Number(btn.getAttribute("data-act") || 1);
        renderIntro();
      });
    });

    const openMetaBtn = $("btn-open-meta-modal");
    if (openMetaBtn) {
      openMetaBtn.addEventListener("click", () => {
        renderMetaModal();
        $("meta-modal").classList.remove("hidden");
      });
    }
    $("btn-close-meta-modal").addEventListener("click", () => {
      $("meta-modal").classList.add("hidden");
    });
    const toggleLegacyBtn = $("btn-toggle-legacy-bait");
    if (toggleLegacyBtn) {
      toggleLegacyBtn.addEventListener("click", () => {
        includeLegacyBait = !includeLegacyBait;
        renderIntro();
      });
    }
    $("meta-tab-perks").addEventListener("click", () => {
      metaModalTab = "perks";
      renderMetaModal();
    });
    $("meta-tab-atlas").addEventListener("click", () => {
      metaModalTab = "atlas";
      renderMetaModal();
    });

    // AI 단편소설 스튜디오 & 판본 전환 이벤트
    function syncAiProviderUi() {
      if (!ns.AiNovelist) return;
      const cfg = ns.AiNovelist.loadConfig();
      const prov = $("ai-provider-select").value;
      $("ai-key-box").classList.toggle("hidden", prov === "gas" || prov === "manual");
      $("ai-openai-url-box").classList.toggle("hidden", prov !== "openai");
      $("ai-model-group").classList.toggle("hidden", prov === "manual");
      if (!$("ai-model-input").value.trim()) {
        $("ai-model-input").value = prov === "openai" ? "gpt-4o-mini" : (cfg.model || "gemini-2.5-flash");
      }
    }

    function openAiModal() {
      if (!ns.AiNovelist || !currentNovel) return;
      const cfg = ns.AiNovelist.loadConfig();

      const stGrid = $("ai-style-grid");
      stGrid.innerHTML = ns.AiNovelist.STYLES.map((st) => `
        <button type="button" class="preset-btn ${cfg.styleId === st.id ? "selected" : ""}" data-ai-style="${escapeHtml(st.id)}">
          <div class="preset-name">${escapeHtml(st.name)}</div>
          <div class="preset-desc">${escapeHtml(st.desc)}</div>
        </button>
      `).join("");
      stGrid.querySelectorAll("[data-ai-style]").forEach((b) => {
        b.addEventListener("click", () => {
          ns.AiNovelist.saveConfig({ styleId: b.getAttribute("data-ai-style") });
          openAiModal();
        });
      });

      const lenGrid = $("ai-length-grid");
      lenGrid.innerHTML = ns.AiNovelist.LENGTHS.map((ln) => `
        <button type="button" class="preset-btn ${cfg.lengthId === ln.id ? "selected" : ""}" data-ai-length="${escapeHtml(ln.id)}">
          <div class="preset-name">${escapeHtml(ln.name)}</div>
        </button>
      `).join("");
      lenGrid.querySelectorAll("[data-ai-length]").forEach((b) => {
        b.addEventListener("click", () => {
          ns.AiNovelist.saveConfig({ lengthId: b.getAttribute("data-ai-length") });
          openAiModal();
        });
      });

      $("ai-provider-select").value = cfg.provider || "gemini";
      $("ai-model-input").value = cfg.model || "gemini-2.5-flash";
      $("ai-key-input").value = cfg.apiKey || "";
      $("ai-openai-url-input").value = cfg.openaiUrl || "https://api.openai.com/v1/chat/completions";
      $("ai-status-line").textContent = "";
      syncAiProviderUi();
      $("ai-modal").classList.remove("hidden");
    }

    const openAiBtn = $("btn-open-ai-modal");
    if (openAiBtn) openAiBtn.addEventListener("click", openAiModal);
    const closeAiBtn = $("btn-close-ai-modal");
    if (closeAiBtn) closeAiBtn.addEventListener("click", () => $("ai-modal").classList.add("hidden"));
    const provSel = $("ai-provider-select");
    if (provSel) {
      provSel.addEventListener("change", () => {
        ns.AiNovelist.saveConfig({ provider: provSel.value });
        if (provSel.value === "openai" && $("ai-model-input").value.startsWith("gemini")) {
          $("ai-model-input").value = "gpt-4o-mini";
        } else if ((provSel.value === "gemini" || provSel.value === "gas") && !$("ai-model-input").value.startsWith("gemini")) {
          $("ai-model-input").value = "gemini-2.5-flash";
        }
        syncAiProviderUi();
      });
    }
    const clearKeyBtn = $("btn-clear-ai-key");
    if (clearKeyBtn) {
      clearKeyBtn.addEventListener("click", () => {
        if (!ns.AiNovelist) return;
        ns.AiNovelist.clearApiKey();
        $("ai-key-input").value = "";
        showToast("저장된 API 키를 브라우저에서 삭제했습니다.");
      });
    }
    const runAiBtn = $("btn-run-ai-novelize");
    if (runAiBtn) {
      runAiBtn.addEventListener("click", async () => {
        if (!ns.AiNovelist || !currentNovel) return;
        const cfg = ns.AiNovelist.saveConfig({
          provider: $("ai-provider-select").value,
          model: $("ai-model-input").value.trim() || "gemini-2.5-flash",
          apiKey: $("ai-key-input").value,
          openaiUrl: $("ai-openai-url-input").value.trim(),
        });
        runAiBtn.disabled = true;
        $("ai-status-line").textContent = "⏳ AI가 플레이 기록을 한 편의 단편소설로 집필 중입니다... (15~40초 소요)";
        try {
          const edition = await ns.AiNovelist.generateViaApi(currentNovel, cfg);
          currentNovel.aiShortStory = edition;
          ns.State.saveToLibrary(currentNovel);
          activeEdition = "ai";
          $("ai-modal").classList.add("hidden");
          openNovelReport(currentNovel, reportReadOnly);
          showToast(`✨ '${edition.title}' AI 단편소설이 완성되어 서재에 저장되었습니다!`);
        } catch (err) {
          $("ai-status-line").textContent = "⚠️ " + (err && err.message ? err.message : "AI 생성 중 오류가 발생했습니다.");
        } finally {
          runAiBtn.disabled = false;
        }
      });
    }
    const copyPromptBtn = $("btn-copy-ai-prompt");
    if (copyPromptBtn) {
      copyPromptBtn.addEventListener("click", async () => {
        if (!ns.AiNovelist || !currentNovel) return;
        const cfg = ns.AiNovelist.loadConfig();
        const prompt = ns.AiNovelist.buildMasterPrompt(currentNovel, cfg.styleId, cfg.lengthId);
        try {
          if (navigator.clipboard && navigator.clipboard.writeText) {
            await navigator.clipboard.writeText(prompt);
          }
          $("ai-status-line").textContent = "📋 마스터 프롬프트를 클립보드에 복사했습니다! ChatGPT/Claude/Gemini에 붙여넣고 결과를 아래에 붙여 주세요.";
        } catch (_) {
          $("ai-paste-input").value = prompt;
          $("ai-status-line").textContent = "클립보드 권한 제한으로 아래 입력창에 프롬프트를 채웠습니다. 전체 선택해 복사해 주세요.";
        }
      });
    }
    const applyPasteBtn = $("btn-apply-ai-paste");
    if (applyPasteBtn) {
      applyPasteBtn.addEventListener("click", () => {
        if (!ns.AiNovelist || !currentNovel) return;
        const raw = $("ai-paste-input").value;
        const cfg = ns.AiNovelist.loadConfig();
        const st = ns.AiNovelist.STYLES.find((s) => s.id === cfg.styleId) || ns.AiNovelist.STYLES[0];
        try {
          const edition = ns.AiNovelist.parseMarkdownToEdition(raw, currentNovel, st.name, "외부 AI 붙여넣기");
          currentNovel.aiShortStory = edition;
          ns.State.saveToLibrary(currentNovel);
          activeEdition = "ai";
          $("ai-paste-input").value = "";
          $("ai-modal").classList.add("hidden");
          openNovelReport(currentNovel, reportReadOnly);
          showToast("📖 붙여넣은 단편소설을 판본으로 저장했습니다!");
        } catch (err) {
          $("ai-status-line").textContent = "⚠️ " + (err && err.message ? err.message : "입력 내용을 확인해 주세요.");
        }
      });
    }
    const edRawBtn = $("btn-edition-raw");
    const edAiBtn = $("btn-edition-ai");
    if (edRawBtn) {
      edRawBtn.addEventListener("click", () => {
        if (!currentNovel) return;
        activeEdition = "raw";
        openNovelReport(currentNovel, reportReadOnly);
      });
    }
    if (edAiBtn) {
      edAiBtn.addEventListener("click", () => {
        if (!currentNovel || !currentNovel.aiShortStory) return;
        activeEdition = "ai";
        openNovelReport(currentNovel, reportReadOnly);
      });
    }

    const installBtn = $("btn-install-pwa");
    if (installBtn) {
      window.addEventListener("beforeinstallprompt", (e) => {
        e.preventDefault();
        deferredInstallPrompt = e;
        installBtn.classList.add("btn-primary");
      });
      installBtn.addEventListener("click", async () => {
        if (deferredInstallPrompt) {
          deferredInstallPrompt.prompt();
          const choice = await deferredInstallPrompt.userChoice;
          deferredInstallPrompt = null;
          installBtn.classList.remove("btn-primary");
          if (choice && choice.outcome === "accepted") {
            showToast("홈 화면에 앱 설치를 시작했습니다.");
          }
          return;
        }
        showToast("모바일 브라우저 메뉴(공유 ↑ 또는 ⋮)에서 '홈 화면에 추가'를 누르면 전체화면 앱으로 실행됩니다.");
      });
    }
  }

  function registerPwaServiceWorker() {
    if (
      "serviceWorker" in navigator &&
      /^https?:$/.test(window.location.protocol) &&
      !ns.ShareAndDrive.isGasServerEnvironment()
    ) {
      navigator.serviceWorker.register("sw.js").catch(() => {});
    }
  }

  function init() {
    genres = ns.GENRES || [];
    if (genres.length > 0) {
      selectedGenreId = genres[0].id;
    }
    bindGlobalEvents();
    registerPwaServiceWorker();

    // 공유 URL(#story=...)로 접속한 경우 바로 독자 열람 화면으로 이동
    if (window.location.hash && window.location.hash.startsWith("#story=")) {
      const shared = ns.State.decodeNovelFromHash(window.location.hash);
      if (shared) {
        openNovelReport(shared, true);
        showToast("공유받은 소설 원고를 열었습니다.");
        return;
      }
    }

    renderIntro();
  }

  document.addEventListener("DOMContentLoaded", init);
})(window.Inkbound);
