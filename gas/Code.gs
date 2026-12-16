// Google Apps Script 백엔드 — 구글 시트 공유 도서관 + 구글 드라이브 자동 저장
var DB_SHEET_NAME = "Inkbound_공유도서관_DB";
var DRIVE_FOLDER_NAME = "Inkbound_출간소설";

function doGet(e) {
  if (e && e.parameter && e.parameter.action === "list") {
    return jsonOutput({ ok: true, novels: listPublishedNovels() });
  }
  return HtmlService.createHtmlOutputFromFile("Index")
    .setTitle("집필자의 세계 — INKBOUND")
    .addMetaTag("viewport", "width=device-width, initial-scale=1, viewport-fit=cover")
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

function doPost(e) {
  try {
    var raw = e && e.postData && e.postData.contents ? e.postData.contents : "{}";
    var data = JSON.parse(raw);
    if (data.action === "publish" && data.novel) {
      return jsonOutput(saveNovelToSheetAndDrive(data.novel));
    }
    if (data.action === "ai_novelize" && data.prompt) {
      return jsonOutput(novelizeWithGemini(data.prompt, data.model));
    }
    return jsonOutput({ ok: false, error: "Unsupported action" });
  } catch (err) {
    return jsonOutput({ ok: false, error: String(err) });
  }
}

function jsonOutput(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function getOrCreateDbSheet_() {
  var props = PropertiesService.getScriptProperties();
  var sheetId = props.getProperty("SHEET_ID");
  var ss = null;
  if (sheetId) {
    try {
      ss = SpreadsheetApp.openById(sheetId);
    } catch (_) {
      ss = null;
    }
  }
  if (!ss) {
    ss = SpreadsheetApp.create(DB_SHEET_NAME);
    props.setProperty("SHEET_ID", ss.getId());
    var sheet = ss.getSheets()[0];
    sheet.appendRow([
      "id", "title", "penName", "heroName", "genreTitle", "score", "grade", "createdAt", "jsonPayload"
    ]);
  }
  return ss.getSheets()[0];
}

function getOrCreateNovelFolder_() {
  var it = DriveApp.getFoldersByName(DRIVE_FOLDER_NAME);
  if (it.hasNext()) return it.next();
  return DriveApp.createFolder(DRIVE_FOLDER_NAME);
}

function saveNovelToSheetAndDrive(novel) {
  var sheet = getOrCreateDbSheet_();
  var ev = novel.evaluation || {};
  sheet.appendRow([
    novel.id || "",
    novel.title || "무제",
    novel.penName || "익명",
    novel.heroName || "주인공",
    novel.genreTitle || "",
    ev.totalScore || 0,
    ev.grade || "-",
    novel.createdAt || new Date().toISOString(),
    JSON.stringify(novel)
  ]);

  var folder = getOrCreateNovelFolder_();
  var safeTitle = String(novel.title || "inkbound_novel").replace(/[\\/:*?"<>|]/g, "_").slice(0, 48);
  var lines = [
    "제목: " + (novel.title || ""),
    "장르: " + (novel.genreTitle || "") + " | 작가: " + (novel.penName || "") + " | 주인공: " + (novel.heroName || ""),
    "평가: " + (ev.totalScore || 0) + "점 (" + (ev.grade || "-") + " · " + (ev.gradeTitle || "") + ")",
    "============================================================",
    ""
  ];
  (novel.paragraphs || []).forEach(function (p) {
    if (p.stageLabel) lines.push("[ " + p.stageLabel + " ]");
    lines.push(p.text || "");
    lines.push("");
  });
  folder.createFile(safeTitle + ".txt", lines.join("\n"), MimeType.PLAIN_TEXT);

  return { ok: true, id: novel.id };
}

function listPublishedNovels() {
  var sheet = getOrCreateDbSheet_();
  var lastRow = sheet.getLastRow();
  if (lastRow <= 1) return [];
  var startRow = Math.max(2, lastRow - 29);
  var rows = sheet.getRange(startRow, 1, lastRow - startRow + 1, 9).getValues();
  var out = [];
  for (var i = rows.length - 1; i >= 0; i--) {
    try {
      var parsed = JSON.parse(rows[i][8]);
      if (parsed && parsed.title) out.push(parsed);
    } catch (_) {}
  }
  return out;
}

// === 선택 사항: GAS 서버 측 Gemini 단편소설 재집필 프록시 ===
// Apps Script 편집기 [프로젝트 설정] -> [스크립트 속성]에 GEMINI_API_KEY 를 등록하면 방문자가 키 입력 없이 사용 가능
function novelizeWithGemini(promptText, modelName) {
  try {
    var apiKey = PropertiesService.getScriptProperties().getProperty("GEMINI_API_KEY");
    if (!apiKey) {
      return { ok: false, error: "GAS 스크립트 속성에 GEMINI_API_KEY가 등록되어 있지 않습니다." };
    }
    var model = String(modelName || "gemini-2.5-flash").replace(/[^a-zA-Z0-9._-]/g, "");
    var url = "https://generativelanguage.googleapis.com/v1beta/models/" + model + ":generateContent?key=" + encodeURIComponent(apiKey);
    var payload = {
      contents: [{ role: "user", parts: [{ text: String(promptText || "") }] }],
      generationConfig: { temperature: 0.85, maxOutputTokens: 8192 }
    };
    var res = UrlFetchApp.fetch(url, {
      method: "post",
      contentType: "application/json",
      payload: JSON.stringify(payload),
      muteHttpExceptions: true
    });
    var code = res.getResponseCode();
    if (code < 200 || code >= 300) {
      return { ok: false, error: "Gemini API HTTP " + code + " 오류" };
    }
    var json = JSON.parse(res.getContentText());
    var parts = json.candidates && json.candidates[0] && json.candidates[0].content && json.candidates[0].content.parts;
    var text = parts ? parts.map(function (p) { return p.text || ""; }).join("\n") : "";
    if (!text) return { ok: false, error: "Gemini API가 빈 텍스트를 반환했습니다." };
    return { ok: true, text: text };
  } catch (err) {
    return { ok: false, error: String(err) };
  }
}
