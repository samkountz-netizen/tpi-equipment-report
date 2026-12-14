/**
 * TPI Equipment Log - email sender and Drive filing
 *
 * Broken Item Log: emails the report PDF and saves it in the "Broken Items" Drive folder.
 * Repair Log:      finds the item's PDF in "Broken Items", saves the version with the
 *                  repair added in the "Repairs" folder, removes the old one (to the
 *                  Drive trash), and emails the updated PDF.
 *
 * After pasting this file: run setup once (approve the Drive permission), then
 * Deploy > Manage deployments > pencil > Version: New version > Deploy.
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

// Also email recipients when a repair is logged?
const EMAIL_REPAIRS = true;

// Drive folder names (created in My Drive the first time if they don't exist).
const BROKEN_FOLDER = "Broken Items";
const REPAIRS_FOLDER = "Repairs";

// Optional: paste a Google Sheet ID here to keep a running log of every report
// (the long id in the sheet's URL). Leave "" to skip.
const LOG_SHEET_ID = "";
// ------------------------------------------

function doPost(e) {
  try {
    const d = JSON.parse(e.postData.contents);
    if (d.key !== APP_KEY) return json({ ok: false, error: "Not authorised" });
    if (d.action === "geocode") return json(geocode(d.lat, d.lng));
    if (d.action === "ocr") return json(ocr(d));
    if (!d.itemId) return json({ ok: false, error: "Missing item number" });
    const action = d.action || "broken";
    if (action === "lookup") return json(lookup(d.itemId));
    if (action === "repair") return json(logRepair(d));
    return json(logBroken(d));
  } catch (err) {
    return json({ ok: false, error: String(err && err.message || err) });
  }
}

// ---------- Broken Item Log ----------
function logBroken(d) {
  if (!d.pdfBase64) return { ok: false, error: "Missing PDF" };
  const pdf = Utilities.newBlob(Utilities.base64Decode(d.pdfBase64), "application/pdf", d.pdfName || ("Broken-" + safe(d.itemId) + ".pdf"));
  folder(BROKEN_FOLDER).createFile(pdf.copyBlob().setName(pdf.getName()));

  send({
    subject: "Broken equipment: " + d.itemId + " (reported by " + (d.reporter || "unknown") + ")",
    heading: "Broken equipment reported: " + d.itemId,
    byLabel: "Reported by", descLabel: "Problem description", d: d, pdf: pdf,
  });
  logRow("Broken", d);
  return { ok: true, sentTo: recipientsText() };
}

// ---------- Repair Log ----------
// Finds the newest open broken report for an item number and returns it to the app,
// which adds the repair pages and sends the combined PDF back.
function lookup(itemId) {
  const f = findReport(folder(BROKEN_FOLDER), itemId);
  if (!f) return { ok: true, found: false, repaired: !!findReport(folder(REPAIRS_FOLDER), itemId) };
  return {
    ok: true, found: true, fileId: f.getId(), name: f.getName(),
    reportedOn: Utilities.formatDate(f.getDateCreated(), Session.getScriptTimeZone(), "MMM d, yyyy"),
    pdfBase64: Utilities.base64Encode(f.getBlob().getBytes()),
  };
}

function logRepair(d) {
  if (!d.pdfBase64 || !d.originalFileId) return { ok: false, error: "Missing PDF or original report" };
  const broken = folder(BROKEN_FOLDER);
  const original = DriveApp.getFileById(d.originalFileId);
  // Only ever touch files that are in the Broken Items folder.
  let inBroken = false;
  const parents = original.getParents();
  while (parents.hasNext()) if (parents.next().getId() === broken.getId()) inBroken = true;
  if (!inBroken || original.isTrashed()) return { ok: false, error: "That broken item report is no longer in the Broken Items folder" };

  const pdf = Utilities.newBlob(Utilities.base64Decode(d.pdfBase64), "application/pdf", d.pdfName || original.getName());
  folder(REPAIRS_FOLDER).createFile(pdf.copyBlob().setName(pdf.getName()));
  original.setTrashed(true); // recoverable from Drive's trash for 30 days

  if (EMAIL_REPAIRS) {
    send({
      subject: "Repaired: " + d.itemId + " (by " + (d.reporter || "unknown") + ")",
      heading: "Equipment repaired: " + d.itemId,
      byLabel: "Repaired by", descLabel: "Repair description", d: d, pdf: pdf,
    });
  }
  logRow("Repair", d);
  return { ok: true, sentTo: EMAIL_REPAIRS ? recipientsText() : "" };
}

// ---------- GPS -> street address ----------
function geocode(lat, lng) {
  lat = Number(lat); lng = Number(lng);
  if (!isFinite(lat) || !isFinite(lng)) return { ok: false, error: "Bad coordinates" };
  const r = Maps.newGeocoder().reverseGeocode(lat, lng);
  // City and state only, e.g. "Blue Ball, PA"
  let city = "", state = "";
  ((r && r.results) || []).forEach(res => (res.address_components || []).forEach(c => {
    if (!city && (c.types.indexOf("locality") >= 0 || c.types.indexOf("postal_town") >= 0)) city = c.long_name;
    if (!city && c.types.indexOf("sublocality") >= 0) city = c.long_name;
    if (!state && c.types.indexOf("administrative_area_level_1") >= 0) state = c.short_name;
  }));
  return { ok: true, address: [city, state].filter(String).join(", ") };
}

// ---------- reading the item number from a photo (Google's OCR via Drive) ----------
// Needs the Drive API advanced service: in the editor, Services (+) > Drive API > Add.
function ocr(d) {
  if (!d.imageBase64) return { ok: false, error: "Missing image" };
  const blob = Utilities.newBlob(Utilities.base64Decode(d.imageBase64), "image/jpeg", "item-number-scan.jpg");
  let id;
  if (Drive.Files.insert) {            // Drive API v2
    id = Drive.Files.insert({ title: "item-number-scan" }, blob, { ocr: true, ocrLanguage: "en" }).id;
  } else {                             // Drive API v3
    id = Drive.Files.create({ name: "item-number-scan", mimeType: "application/vnd.google-apps.document" }, blob, { ocrLanguage: "en" }).id;
  }
  try {
    return { ok: true, text: DocumentApp.openById(id).getBody().getText() };
  } finally {
    DriveApp.getFileById(id).setTrashed(true);
  }
}

// ---------- helpers ----------
function send(o) {
  const d = o.d;
  const attachments = [o.pdf];
  if (ATTACH_AUDIO && d.audioBase64) {
    const ext = (d.audioType || "").indexOf("mp4") >= 0 ? "m4a" : "webm";
    attachments.push(Utilities.newBlob(Utilities.base64Decode(d.audioBase64), d.audioType || "audio/webm",
      "voice-note-" + safe(d.itemId) + "." + ext));
  }
  const html =
    "<h2 style='margin:0 0 8px'>" + esc(o.heading) + "</h2>" +
    "<p><b>" + o.byLabel + ":</b> " + esc(d.reporter) + "<br>" +
    "<b>When:</b> " + esc(d.when) + "<br>" +
    "<b>Location:</b> " + esc(d.location || "Not given") +
    (isFinite(Number(d.lat)) && d.lat !== undefined && d.lat !== null ?
      " (<a href='https://www.google.com/maps?q=" + Number(d.lat) + "," + Number(d.lng) + "'>map</a>)" : "") + "</p>" +
    "<p><b>" + o.descLabel + ":</b><br>" + esc(d.description).replace(/\n/g, "<br>") + "</p>" +
    "<p style='color:#666'>The full report with photos is attached as a PDF.</p>";
  MailApp.sendEmail({
    to: RECIPIENTS.join(","), subject: o.subject, htmlBody: html,
    body: o.heading + ". " + d.description, attachments: attachments, name: "Equipment Reports",
  });
}

// Newest PDF in the folder named "Broken-<item number>-....pdf"
function findReport(fld, itemId) {
  const prefix = "Broken-" + safe(itemId) + "-";
  const it = fld.getFiles();
  let best = null;
  while (it.hasNext()) {
    const f = it.next();
    const n = f.getName();
    if (n.indexOf(prefix) === 0 && /\.pdf$/i.test(n) && /^\d{4}-\d{2}-\d{2}/.test(n.slice(prefix.length))) {
      if (!best || f.getDateCreated() > best.getDateCreated()) best = f;
    }
  }
  return best;
}

function folder(name) {
  const props = PropertiesService.getScriptProperties();
  const key = "folder:" + name;
  const id = props.getProperty(key);
  if (id) {
    try { const f = DriveApp.getFolderById(id); if (!f.isTrashed()) return f; } catch (e) {}
  }
  const found = DriveApp.getRootFolder().getFoldersByName(name);
  const f = found.hasNext() ? found.next() : DriveApp.getRootFolder().createFolder(name);
  props.setProperty(key, f.getId());
  return f;
}

function logRow(type, d) {
  if (!LOG_SHEET_ID) return;
  SpreadsheetApp.openById(LOG_SHEET_ID).getSheets()[0]
    .appendRow([new Date(), type, d.itemId, d.reporter, d.location, d.lat || "", d.lng || "", d.description]);
}

function recipientsText() { return RECIPIENTS.length + " recipient" + (RECIPIENTS.length === 1 ? "" : "s"); }

// Visiting the URL in a browser just confirms it's running.
const SCRIPT_VERSION = "3 (OCR + city/state)";
function doGet() { return json({ ok: true, status: "Broken equipment email sender is running", version: SCRIPT_VERSION }); }

// Run this once from the editor after pasting: grants Drive + email permissions,
// creates the two folders, and sends a test email.
function setup() {
  folder(BROKEN_FOLDER);
  folder(REPAIRS_FOLDER);
  testSend();
}

function testSend() {
  MailApp.sendEmail(RECIPIENTS.join(","), "Test: broken equipment reporter is set up",
    "If you got this, the email sender works.");
}

function json(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function esc(s) { return String(s || "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])); }
function safe(s) { return String(s || "").replace(/[^A-Za-z0-9_-]+/g, "_"); }
