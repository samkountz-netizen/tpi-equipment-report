/**
 * TPI Broken Equipment Report - runs entirely inside Google Apps Script.
 * Employees open the web app link, sign in with their TPI Google account,
 * and each report is emailed as a PDF to the recipients below.
 *
 * Project files: Code.gs (this file) and Index.html. See SETUP-TPI.md.
 */

// ---------------- SETTINGS ----------------
// Who gets every report. Edit, save, then redeploy as a New version.
const RECIPIENTS = [
  "maintenance@tpiengineering.com",
];

// Shown on the PDF header.
const COMPANY_NAME = "TPI";

// Also attach the voice recording to the email (when the phone could record one)?
const ATTACH_AUDIO = true;

// Optional: a Google Sheet ID for a running log of every report. Leave "" to skip.
const LOG_SHEET_ID = "";
// ------------------------------------------

function doGet() {
  const t = HtmlService.createTemplateFromFile("Index");
  t.company = COMPANY_NAME;
  t.userEmail = Session.getActiveUser().getEmail() || "";
  return t.evaluate()
    .setTitle("Report Broken Equipment")
    .addMetaTag("viewport", "width=device-width, initial-scale=1, viewport-fit=cover")
    .setFaviconUrl("https://samkountz-netizen.github.io/tpi-equipment-report/icon-192.png");
}

// Called from the page with google.script.run.sendReport(payload)
function sendReport(d) {
  try {
    if (!d || !d.itemId || !d.pdfBase64) return { ok: false, error: "Missing item ID or PDF" };
    const signedIn = Session.getActiveUser().getEmail() || "";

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
      "<p><b>Reported by:</b> " + esc(d.reporter) + (signedIn ? " (" + esc(signedIn) + ")" : "") + "<br>" +
      "<b>When:</b> " + esc(d.when) + "<br>" +
      "<b>Location:</b> " + esc(d.location || "Not given") + "</p>" +
      "<p><b>Problem description:</b><br>" + esc(d.description).replace(/\n/g, "<br>") + "</p>" +
      "<p style='color:#666'>The full report with the photo is attached as a PDF.</p>";

    const msg = {
      to: RECIPIENTS.join(","),
      subject: "Broken equipment: " + d.itemId + " (reported by " + (d.reporter || "unknown") + ")",
      htmlBody: html,
      body: "Broken equipment " + d.itemId + " reported by " + d.reporter + ". " + d.description,
      attachments: attachments,
      name: "Equipment Reports",
    };
    if (signedIn) msg.replyTo = signedIn;
    MailApp.sendEmail(msg);

    if (LOG_SHEET_ID) {
      SpreadsheetApp.openById(LOG_SHEET_ID).getSheets()[0]
        .appendRow([new Date(), d.itemId, d.reporter, signedIn, d.location, d.description]);
    }
    return { ok: true, sentTo: RECIPIENTS.length + " recipient" + (RECIPIENTS.length === 1 ? "" : "s") };
  } catch (err) {
    return { ok: false, error: String((err && err.message) || err) };
  }
}

// Run once from the editor to grant permissions and send a test email.
function testSend() {
  MailApp.sendEmail(RECIPIENTS.join(","), "Test: TPI broken equipment reporter is set up",
    "If you got this, the email sender works. Remaining daily email quota: " + MailApp.getRemainingDailyQuota());
}

function esc(s) { return String(s || "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])); }
function safe(s) { return String(s || "").replace(/[^A-Za-z0-9_-]+/g, "_"); }
