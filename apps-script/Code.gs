/**
 * CnF 2027 Trip Planner — Google Apps Script Web App (Option A)
 * Handles shared group votes + comments in a "Feedback" tab,
 * and optionally exposes all spreadsheet tabs as live JSON.
 *
 * Setup:
 * 1. Open your Google Sheet -> Extensions -> Apps Script
 * 2. Paste this entire file into Code.gs and Save
 * 3. Deploy -> New deployment -> Web app
 *    - Execute as: Me
 *    - Who has access: Anyone
 * 4. Copy the Web App URL and paste it into src/config.ts (or in the app's Setup drawer).
 */

const FEEDBACK_SHEET_NAME = 'Feedback';
const FEEDBACK_HEADERS = ['id', 'destinationId', 'author', 'vote', 'comment', 'createdAt'];

function getOrCreateFeedbackSheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(FEEDBACK_SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(FEEDBACK_SHEET_NAME);
    sheet.appendRow(FEEDBACK_HEADERS);
    sheet.getRange(1, 1, 1, FEEDBACK_HEADERS.length).setFontWeight('bold');
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function jsonResponse_(payload) {
  return ContentService.createTextOutput(JSON.stringify(payload)).setMimeType(
    ContentService.MimeType.JSON
  );
}

function doGet(e) {
  const action = (e && e.parameter && e.parameter.action) || 'feedback';

  if (action === 'feedback') {
    const sheet = getOrCreateFeedbackSheet_();
    const values = sheet.getDataRange().getValues();
    const rows = [];
    for (let i = 1; i < values.length; i++) {
      const r = values[i];
      if (!r[0] && !r[1]) continue;
      rows.push({
        id: String(r[0] || ''),
        destinationId: String(r[1] || ''),
        author: String(r[2] || 'Anonymous'),
        vote: String(r[3] || 'comment'),
        comment: String(r[4] || ''),
        createdAt: String(r[5] || ''),
      });
    }
    return jsonResponse_({ ok: true, entries: rows.reverse() });
  }

  if (action === 'sheets') {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const out = {};
    ss.getSheets().forEach(function (sh) {
      if (sh.getName() === FEEDBACK_SHEET_NAME) return;
      out[sh.getName()] = sh.getDataRange().getDisplayValues();
    });
    return jsonResponse_({ ok: true, updatedAt: new Date().toISOString(), sheets: out });
  }

  return jsonResponse_({ ok: false, error: 'Unknown action' });
}

function doPost(e) {
  try {
    const body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    const destinationId = String(body.destinationId || '').trim().slice(0, 60);
    const author = String(body.author || '').trim().slice(0, 40);
    const vote = String(body.vote || 'comment').trim();
    const comment = String(body.comment || '').trim().slice(0, 500);

    if (!destinationId || !author) {
      return jsonResponse_({ ok: false, error: 'Missing destinationId or author' });
    }
    if (['top_pick', 'interested', 'pass', 'comment'].indexOf(vote) === -1) {
      return jsonResponse_({ ok: false, error: 'Invalid vote type' });
    }

    const sheet = getOrCreateFeedbackSheet_();
    const entry = {
      id: Utilities.getUuid(),
      destinationId: destinationId,
      author: author,
      vote: vote,
      comment: comment,
      createdAt: new Date().toISOString(),
    };

    const lock = LockService.getScriptLock();
    lock.waitLock(5000);
    try {
      sheet.appendRow([
        entry.id,
        entry.destinationId,
        entry.author,
        entry.vote,
        entry.comment,
        entry.createdAt,
      ]);
    } finally {
      lock.releaseLock();
    }

    return jsonResponse_({ ok: true, entry: entry });
  } catch (err) {
    return jsonResponse_({ ok: false, error: String(err) });
  }
}
