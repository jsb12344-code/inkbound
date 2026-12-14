// 메인 애플리케이션 컨트롤러
window.Inkbound = window.Inkbound || {};

(function (ns) {
  const MODE_LABEL = {
    narrative: "서사 · 복선 분기",
    tactical: "전술 주사위 · 개입",
    arena2d: "2D 현실 강림",
  };

  let genres = [];
  let selectedGenreId = "";
  let selectedPresetIdx = 0;
  let runState = null;
  let currentNovel = null;
  let libraryTab = "local"; // local | online
  let onlineCache = null;
  let activeCleanup = null;
  let deferredInstallPrompt = null;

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
      row.innerHTML = `
        <div class="shelf-meta">
          <h4>${escapeHtml(item.title)}</h4>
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
    runState = ns.State.createRunState(genre, preset, heroName, penName);
    currentNovel = null;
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
    $("play-status-strip").innerHTML = `
      <div class="stat-pill"><span class="stat-label">체력</span><span class="stat-value hp">${s.hp}/${s.maxHp}</span></div>
      <div class="stat-pill"><span class="stat-label">영감</span><span class="stat-value ink">${s.ink}/${s.maxInk}</span></div>
      <div class="stat-pill"><span class="stat-label">기백</span><span class="stat-value">${s.prowess}</span></div>
      <div class="stat-pill"><span class="stat-label">지략</span><span class="stat-value">${s.wit}</span></div>
      <div class="stat-pill"><span class="stat-label">긴장도</span><span class="stat-value tension">${s.tension}%</span></div>
    `;

    const tray = $("foreshadow-tray");
    if (runState.foreshadowsPlanted.length === 0) {
      tray.innerHTML = `<span style="color:#9FB0C4;">보유 복선: 아직 심어둔 복선이 없습니다.</span>`;
    } else {
      const chips = runState.foreshadowsPlanted
        .map((fp) => {
          const paid = runState.foreshadowsPaidOff.some((x) => x.id === fp.id);
          return `<span class="fp-chip ${paid ? "paid" : ""}">${escapeHtml(fp.label)}${paid ? " (회수됨)" : ""}</span>`;
        })
        .join("");
      tray.innerHTML = `<span style="color:#9FB0C4;margin-right:4px;">복선 노트:</span>${chips}`;
    }

    const stage = $("play-stage-content");
    const genre = genres.find((g) => g.id === runState.genreId) || getSelectedGenre();

    if (runState.isDead || runState.chapterIndex >= genre.chapters.length) {
      finishRun(genre);
      return;
    }

    const chapter = genre.chapters[runState.chapterIndex];
    if (runState.phase === "choose_card") {
      renderCardSelection(stage, chapter);
    } else if (runState.phase === "playing_mode" && runState.activeCard) {
      runSelectedMode(stage, chapter, runState.activeCard);
    }
  }

  function renderCardSelection(stage, chapter) {
    stage.innerHTML = "";

    const heading = document.createElement("h3");
    heading.className = "stage-heading";
    heading.textContent = `${chapter.stageLabel} (${runState.chapterIndex + 1} / ${runState.maxChapters}장)`;
    stage.appendChild(heading);

    const sub = document.createElement("p");
    sub.className = "stage-sub";
    sub.textContent = "원고에 써 내려갈 사건 카드 한 장을 고르세요. 선택한 문장이 즉시 현실의 무대로 펼쳐집니다.";
    stage.appendChild(sub);

    const stack = document.createElement("div");
    stack.className = "cards-stack";

    chapter.cards.forEach((card) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "draft-card";

      const modeBadgeClass = `mode-${card.mode}`;
      const tags = [`긴장도 +${card.tensionDelta}`];
      if (card.foreshadowPlant && card.foreshadowPlant.label) {
        tags.push(`복선 암시: ${card.foreshadowPlant.label}`);
      }
      if (card.mode === "narrative" && card.narrativeConfig && card.narrativeConfig.choices) {
        const payoffReady = card.narrativeConfig.choices.some(
          (c) => c.requireForeshadowId && ns.State.hasForeshadow(runState, c.requireForeshadowId)
        );
        if (payoffReady) tags.push("★ 복선 회수 분기 포함");
      }

      btn.innerHTML = `
        <div class="card-top-row">
          <span class="card-title">${escapeHtml(card.title)}</span>
          <span class="mode-badge ${modeBadgeClass}">${MODE_LABEL[card.mode] || card.mode}</span>
        </div>
        <p class="card-summary">${escapeHtml(card.summary)}</p>
        <div class="card-tags">${tags.map((t) => `<span>• ${escapeHtml(t)}</span>`).join("")}</div>
      `;

      btn.addEventListener("click", () => {
        runState.activeCard = card;
        runState.phase = "playing_mode";
        runState.modeHistory.push(card.mode);
        runState.stats.tension = Math.min(100, runState.stats.tension + Number(card.tensionDelta || 10));
        runState.tensionHistory.push(runState.stats.tension);
        if (card.tensionDelta >= 18) runState.highRiskCount += 1;

        let badge = null;
        if (card.foreshadowPlant && card.foreshadowPlant.id) {
          const planted = ns.State.plantForeshadow(runState, card.foreshadowPlant, chapter.chapterNo);
          if (planted) badge = `복선 심기: ${card.foreshadowPlant.label}`;
        }

        ns.ProseStitcher.appendParagraph(
          runState,
          chapter.chapterNo,
          chapter.stageLabel,
          card.draftProse,
          badge,
          false
        );

        renderPlayView();
      });

      stack.appendChild(btn);
    });

    stage.appendChild(stack);
  }

  function runSelectedMode(stage, chapter, card) {
    function handleModeComplete(result) {
      clearActiveMode();
      ns.ProseStitcher.appendParagraph(
        runState,
        chapter.chapterNo,
        "",
        result.prose,
        result.badge,
        result.isPayoff
      );

      runState.chapterIndex += 1;
      runState.activeCard = null;
      runState.phase = "choose_card";

      if (!runState.isDead && runState.chapterIndex < runState.maxChapters) {
        ns.ProseStitcher.appendBridgeIfNeeded(runState, runState.chapterIndex + 1);
      }

      renderPlayView();
    }

    if (card.mode === "narrative") {
      ns.NarrativeMode.render(stage, runState, card, handleModeComplete);
    } else if (card.mode === "tactical") {
      ns.TacticalMode.render(stage, runState, card, handleModeComplete);
    } else {
      activeCleanup = ns.Arena2dMode.render(stage, runState, card, handleModeComplete);
    }
  }

  function finishRun(genre) {
    clearActiveMode();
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
    openNovelReport(currentNovel, false);
  }

  function openNovelReport(novel, isReadOnly) {
    clearActiveMode();
    currentNovel = novel;
    setView("view-eval");

    renderManuscriptInto($("eval-manuscript"), novel, false);

    const ev = novel.evaluation;
    $("eval-score-header").innerHTML = `
      <div>
        <div style="font-size:0.84rem;color:var(--gold-nib);font-weight:700;">탈고 · 문학 비평 성적표</div>
        <h3 style="font-family:var(--font-serif);font-size:1.45rem;margin:4px 0;">${escapeHtml(novel.title)}</h3>
        <div style="font-size:0.88rem;color:var(--ink-light-muted);">총점 <strong>${ev.totalScore}점 / 100점</strong> · ${escapeHtml(ev.gradeTitle)}</div>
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

    $("btn-dl-txt").addEventListener("click", () => currentNovel && ns.ShareAndDrive.downloadTxt(currentNovel));
    $("btn-dl-md").addEventListener("click", () => currentNovel && ns.ShareAndDrive.downloadMarkdown(currentNovel));
    $("btn-dl-html").addEventListener("click", () => currentNovel && ns.ShareAndDrive.downloadStandaloneHtml(currentNovel));
    $("btn-print-pdf").addEventListener("click", () => window.print());

    $("btn-copy-link").addEventListener("click", async () => {
      if (!currentNovel) return;
      try {
        await ns.ShareAndDrive.copyShareLink(currentNovel);
        showToast("소설 전체가 담긴 공유 URL을 클립보드에 복사했습니다!");
      } catch (_) {
        showToast("클립보드 복사에 실패했습니다. 브라우저 권한을 확인해 주세요.");
      }
    });

    $("btn-publish-online").addEventListener("click", async () => {
      if (!currentNovel) return;
      try {
        const res = await ns.ShareAndDrive.publishOnline(currentNovel);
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
