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
