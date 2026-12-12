/**
 * CnF 2027 Trip Planner — Google Apps Script Web App (Option A + Optional TypeSafe System One)
 * Handles shared group Likes, Votes, and Reviews in the "Feedback" tab,
 * exposes all spreadsheet tabs as live JSON, and optionally analyzes comments
 * server-side with TypeSafe's Jev System One model (https://api.typesafe.ai/v1/systemone).
 *
 * Setup:
 * 1. Open your Google Sheet -> Extensions -> Apps Script
 * 2. Paste this file into Code.gs and Save
 * 3. (Optional AI Review Tagger) In Apps Script Project Settings -> Script Properties,
 *    add TYPESAFE_API_KEY = your TypeSafe console key (never exposed to browsers)
 * 4. Deploy -> Manage deployments -> Edit (or New deployment) -> Web app -> Anyone
 */

const FEEDBACK_SHEET_NAME = 'Feedback';
const FEEDBACK_HEADERS = [
  'id',
  'destinationId',
  'author',
  'vote',
  'comment',
  'createdAt',
  'tags',
  'aiMeta',
];

const VALID_VOTES = ['must_go', 'like', 'concern', 'pass', 'top_pick', 'interested', 'comment'];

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

function analyzeReviewWithTypeSafe_(destinationId, author, vote, comment) {
  if (!comment) return null;
  const apiKey = PropertiesService.getScriptProperties().getProperty('TYPESAFE_API_KEY');
  if (!apiKey) return null;

  try {
    const payload = {
      model: 'jev-latest',
      state: {
        destination: destinationId,
        author: author,
        selectedReaction: vote,
        reviewText: comment,
        groupConstraints: '9 college friends from Hyderabad, ₹6k–₹8k budget cap, ≤18h transit',
      },
      questions: {
        sentiment: {
          type: 'choice',
          instructions: 'What is the reviewer’s overall stance toward picking this destination?',
          criteria: {
            enthusiastic: 'Clearly wants to go or endorses it strongly',
            conditional: 'Interested if a logistics or cost condition is met',
            concerned: 'Raises a notable blocker on budget, travel hours, or stay',
            veto: 'Rejects or recommends dropping this destination',
          },
        },
        primaryTopic: {
          type: 'choice',
          instructions: 'Which factor does this review mainly focus on?',
          criteria: {
            budget: 'Pricing, ₹8,000 cap, or value for money',
            transit: 'Travel time, trains, buses, or comfort rules',
            activities: 'Attractions, adventure, beaches, wildlife, or vibe',
            stay_logistics: 'Hotels, villas, host stay, or group safety',
            overall_vibe: 'General excitement or preference without a single factor',
          },
        },
        hasBlocker: {
          type: 'noul',
          instructions:
            'Does the review point out a concrete unresolved concern or logistical blocker?',
        },
        enthusiasmScore: {
          type: 'score',
          instructions: 'Rate how strongly this reviewer backs choosing this destination.',
          criteria: [
            'Wants to skip or rejects',
            'Skeptical with major doubts',
            'Neutral or undecided',
            'Positive and open',
            'Strong top choice',
          ],
        },
      },
    };

    const res = UrlFetchApp.fetch('https://api.typesafe.ai/v1/systemone', {
      method: 'post',
      contentType: 'application/json',
      headers: { Authorization: 'Bearer ' + apiKey },
      payload: JSON.stringify(payload),
      muteHttpExceptions: true,
    });

    if (res.getResponseCode() !== 200) return null;
    const data = JSON.parse(res.getContentText());
    const a = data.answers || {};
    return {
      engine: 'typesafe-jev',
      sentiment: a.sentiment ? a.sentiment.choice : 'conditional',
      primaryTopic: a.primaryTopic ? a.primaryTopic.choice : 'overall_vibe',
      hasBlocker: a.hasBlocker ? a.hasBlocker.noul >= 0.55 : false,
      enthusiasmScore: a.enthusiasmScore ? Number(a.enthusiasmScore.score) : 3,
      confidence: a.sentiment ? Number(a.sentiment.confidence || 0) : undefined,
    };
  } catch (e) {
    return null;
  }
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
      let tags = [];
      let aiMeta = undefined;
      try {
        if (r[6]) tags = JSON.parse(String(r[6]));
      } catch (err) {}
      try {
        if (r[7]) aiMeta = JSON.parse(String(r[7]));
      } catch (err) {}
      rows.push({
        id: String(r[0] || ''),
        destinationId: String(r[1] || ''),
        author: String(r[2] || 'Anonymous'),
        vote: String(r[3] || 'like'),
        comment: String(r[4] || ''),
        createdAt: String(r[5] || ''),
        tags: tags,
        aiMeta: aiMeta,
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
    const vote = String(body.vote || 'like').trim();
    const comment = String(body.comment || '').trim().slice(0, 500);
    const tags = Array.isArray(body.tags) ? body.tags.slice(0, 6).map(String) : [];

    if (!destinationId || !author) {
      return jsonResponse_({ ok: false, error: 'Missing destinationId or author' });
    }
    if (VALID_VOTES.indexOf(vote) === -1) {
      return jsonResponse_({ ok: false, error: 'Invalid vote type' });
    }

    const aiMeta = analyzeReviewWithTypeSafe_(destinationId, author, vote, comment);
    const sheet = getOrCreateFeedbackSheet_();
    const entry = {
      id: Utilities.getUuid(),
      destinationId: destinationId,
      author: author,
      vote: vote,
      comment: comment,
      createdAt: new Date().toISOString(),
      tags: tags,
      aiMeta: aiMeta || undefined,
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
        tags.length ? JSON.stringify(tags) : '',
        aiMeta ? JSON.stringify(aiMeta) : '',
      ]);
    } finally {
      lock.releaseLock();
    }

    return jsonResponse_({ ok: true, entry: entry });
  } catch (err) {
    return jsonResponse_({ ok: false, error: String(err) });
  }
}
