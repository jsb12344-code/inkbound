// 다운로드(.txt/.md/.html/PDF) + URL 공유 + Google Apps Script 온라인 도서관/드라이브 연동
window.Inkbound = window.Inkbound || {};

(function (ns) {
  const SAMPLE_SHOWCASE = [
    {
      id: "sample_gothic_s",
      title: "은회중시계가 멈춘 밤의 서고",
      penName: "편집자 K",
      heroName: "윤서하",
      genreTitle: "잿빛 서고의 연대기",
      createdAt: "2026-12-10T14:00:00.000Z",
      paragraphs: [
        { stageLabel: "서문", text: "비명 대신 낡은 양피지 냄새가 진동하는 잿빛 서고의 문턱에서, 윤서하는 멈춰 선 은회중시계를 쥐고 첫 발을 내디뎠다.", badge: null, isPayoff: false },
        { stageLabel: "제1장 · 발단", text: "서고 바닥에 떨어진 푸른 봉인 잉크의 흔적은 단순한 낙서가 아니라, 저택 주인이 남긴 경고였다.", badge: "복선 심기: 푸른 봉인 잉크", isPayoff: false },
        { stageLabel: "제5장 · 결말", text: "윤서하가 초반에 챙겨 둔 푸른 봉인 잉크로 마지막 진법의 빈틈을 메우자, 그림자 사냥개들이 한 줌의 재로 무너져 내렸다.", badge: "복선 회수: 푸른 봉인 잉크", isPayoff: true },
      ],
      evaluation: {
        totalScore: 93,
        grade: "S",
        gradeTitle: "불멸의 걸작",
        axes: [
          { name: "기승전결 구조미", score: 24, max: 25 },
          { name: "복선 회수율", score: 25, max: 25 },
          { name: "개연성", score: 18, max: 20 },
          { name: "극적 긴장감", score: 13, max: 15 },
          { name: "주인공 활약도", score: 13, max: 15 },
        ],
        critics: [
          { name: "문예 비평가 한서연", comment: "복선 회수와 정서적 긴장감이 완벽한 균형을 이룬 모범적인 집필입니다." },
        ],
      },
    },
  ];

  function triggerDownload(filename, content, mimeType) {
    const blob = new Blob([content], { type: mimeType + ";charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function safeFilename(title) {
    return (title || "inkbound_novel").replace(/[\\/:*?"<>|]/g, "_").slice(0, 48);
  }

  function downloadTxt(novel) {
    triggerDownload(safeFilename(novel.title) + ".txt", ns.ProseStitcher.toPlainText(novel), "text/plain");
  }

  function downloadMarkdown(novel) {
    triggerDownload(safeFilename(novel.title) + ".md", ns.ProseStitcher.toMarkdown(novel), "text/markdown");
  }

  function downloadStandaloneHtml(novel) {
    const bodyHtml = novel.paragraphs
      .map((p) => {
        const stage = p.stageLabel ? `<h3 style="color:#8C3131;font-size:14px;margin-top:26px;">${escapeHtml(p.stageLabel)}</h3>` : "";
        return `${stage}<p style="text-indent:0.8em;margin:0 0 14px;">${escapeHtml(p.text)}</p>`;
      })
      .join("\n");

    const html = `<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="UTF-8">
<title>${escapeHtml(novel.title)}</title>
<style>
  body { background:#FBF9F3; color:#182232; font-family:"Noto Serif KR", Georgia, serif; line-height:1.9; max-width:720px; margin:48px auto; padding:0 24px; }
  h1 { font-size:28px; border-bottom:2px solid #DDD4BE; padding-bottom:12px; }
  .meta { color:#556375; font-size:14px; margin-bottom:28px; font-family:sans-serif; }
  .critique { margin-top:40px; padding:20px; background:#F2EDE0; border-radius:8px; font-family:sans-serif; font-size:14px; }
</style>
</head>
<body>
  <h1>${escapeHtml(novel.title)}</h1>
  <div class="meta">${escapeHtml(novel.genreTitle)} · 작가 ${escapeHtml(novel.penName)} · 주인공 ${escapeHtml(novel.heroName)} · 평점 ${novel.evaluation.totalScore}점 (${escapeHtml(novel.evaluation.grade)}등급)</div>
  ${bodyHtml}
  <div class="critique">
    <strong>문학 비평 성적표: ${novel.evaluation.totalScore}점 (${escapeHtml(novel.evaluation.gradeTitle)})</strong>
    <ul>${(novel.evaluation.axes || []).map((a) => `<li>${escapeHtml(a.name)}: ${a.score} / ${a.max}</li>`).join("")}</ul>
  </div>
</body>
</html>`;
    triggerDownload(safeFilename(novel.title) + ".html", html, "text/html");
  }

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  async function copyShareLink(novel) {
    const hash = ns.State.encodeNovelToHash(novel);
    const base = window.location.href.split("#")[0];
    const url = `${base}#story=${hash}`;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(url);
    }
    return url;
  }

  function isGasServerEnvironment() {
    return typeof google !== "undefined" && google.script && google.script.run;
  }

  async function publishOnline(novel) {
    // 1) GAS 내부 HTMLService 환경이면 google.script.run 직접 호출
    if (isGasServerEnvironment()) {
      return new Promise((resolve, reject) => {
        google.script.run
          .withSuccessHandler((res) => resolve(res))
          .withFailureHandler((err) => reject(err))
          .saveNovelToSheetAndDrive(novel);
      });
    }
    // 2) 외부 웹앱에서 사용자가 GAS 웹앱 URL을 연결한 경우
    const gasUrl = ns.State.getGasUrl();
    if (!gasUrl) {
      return { ok: false, reason: "no_gas_url" };
    }
    const res = await fetch(gasUrl, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({ action: "publish", novel }),
    });
    return await res.json();
  }

  async function fetchOnlineLibrary() {
    if (isGasServerEnvironment()) {
      return new Promise((resolve) => {
        google.script.run
          .withSuccessHandler((list) => resolve(Array.isArray(list) ? list : SAMPLE_SHOWCASE))
          .withFailureHandler(() => resolve(SAMPLE_SHOWCASE))
          .listPublishedNovels();
      });
    }
    const gasUrl = ns.State.getGasUrl();
    if (!gasUrl) return SAMPLE_SHOWCASE;
    try {
      const res = await fetch(gasUrl + "?action=list");
      const data = await res.json();
      return Array.isArray(data.novels) && data.novels.length > 0 ? data.novels : SAMPLE_SHOWCASE;
    } catch (_) {
      return SAMPLE_SHOWCASE;
    }
  }

  ns.ShareAndDrive = {
    SAMPLE_SHOWCASE,
    downloadTxt,
    downloadMarkdown,
    downloadStandaloneHtml,
    copyShareLink,
    publishOnline,
    fetchOnlineLibrary,
    isGasServerEnvironment,
  };
})(window.Inkbound);
