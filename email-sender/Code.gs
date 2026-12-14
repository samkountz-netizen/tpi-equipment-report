/**
 * Broken Equipment Report - email sender
 * Paste this whole file into a new Google Apps Script project (script.google.com),
 * edit the settings below, then Deploy > New deployment > Web app (see SETUP.md).
 */

// ---------------- SETTINGS ----------------
// Who gets every report. Add or remove addresses here; no app update needed.
const RECIPIENTS = [
  "maintenance@yourcompany.com",
  "manager@yourcompany.com",
];

// Must match APP_KEY in the app's config.js.
const APP_KEY = "tpi-sXU4xb0P4ri1msCzR-ZkYHEA";

// Also attach the voice recording to the email?
const ATTACH_AUDIO = true;

// Optional: paste a Google Sheet ID here to keep a running log of every report
// (the long id in the sheet's URL). Leave "" to skip.
const LOG_SHEET_ID = "";
// ------------------------------------------

function doPost(e) {
  try {
    const d = JSON.parse(e.postData.contents);
    if (d.key !== APP_KEY) return json({ ok: false, error: "Not authorised" });
    if (!d.itemId || !d.pdfBase64) return json({ ok: false, error: "Missing item ID or PDF" });

    const attachments = [
      Utilities.newBlob(Utilities.base64Decode(d.pdfBase64), "application/pdf", d.pdfName || "report.pdf"),
    ];
    if (ATTACH_AUDIO && d.audioBase64) {
      const ext = (d.audioType || "").indexOf("mp4") >= 0 ? "m4a" : "webm";
      attachments.push(Utilities.newBlob(Utilities.base64Decode(d.audioBase64), d.audioType || "audio/webm",
        "voice-note-" + safe(d.itemId) + "." + ext));
    }

    const html =
      "<h2 style='margin:0 0 8px'>Broken equipment reported: " + esc(d.itemId) + "</h2>" +
      "<p><b>Reported by:</b> " + esc(d.reporter) + "<br>" +
      "<b>When:</b> " + esc(d.when) + "<br>" +
      "<b>Location:</b> " + esc(d.location || "Not given") + "</p>" +
      "<p><b>Problem description:</b><br>" + esc(d.description).replace(/\n/g, "<br>") + "</p>" +
      "<p style='color:#666'>The full report with the photo is attached as a PDF.</p>";

    MailApp.sendEmail({
      to: RECIPIENTS.join(","),
      subject: "Broken equipment: " + d.itemId + " (reported by " + (d.reporter || "unknown") + ")",
      htmlBody: html,
      body: "Broken equipment " + d.itemId + " reported by " + d.reporter + ". " + d.description,
      attachments: attachments,
      name: "Equipment Reports",
    });

    if (LOG_SHEET_ID) {
      SpreadsheetApp.openById(LOG_SHEET_ID).getSheets()[0]
        .appendRow([new Date(), d.itemId, d.reporter, d.location, d.description]);
    }

    return json({ ok: true, sentTo: RECIPIENTS.length + " recipient" + (RECIPIENTS.length === 1 ? "" : "s") });
  } catch (err) {
    return json({ ok: false, error: String(err && err.message || err) });
  }
}

// Visiting the URL in a browser just confirms it's running.
function doGet() { return json({ ok: true, status: "Broken equipment email sender is running" }); }

// Run this once from the editor to grant permissions and send yourself a test email.
function testSend() {
  MailApp.sendEmail(RECIPIENTS.join(","), "Test: broken equipment reporter is set up",
    "If you got this, the email sender works. Remaining daily email quota: " + MailApp.getRemainingDailyQuota());
}

function json(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function esc(s) { return String(s || "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])); }
function safe(s) { return String(s || "").replace(/[^A-Za-z0-9_-]+/g, "_"); }
