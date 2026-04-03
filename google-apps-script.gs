/**
 * ═══════════════════════════════════════════════════════════════
 *  PLATFORM 9¾ TSS — Google Apps Script Backend
 *  The Samaagm Summit · Registration Handler
 * ═══════════════════════════════════════════════════════════════
 *
 *  SETUP INSTRUCTIONS:
 *  ───────────────────
 *  1. Open your Google Sheet (or create a new one).
 *  2. Go to Extensions → Apps Script.
 *  3. Delete any existing code and paste this entire file.
 *  4. Click Save, then click Deploy → New Deployment.
 *  5. Choose type: Web App.
 *     - Execute as: Me
 *     - Who has access: Anyone
 *  6. Click Deploy and copy the Web App URL.
 *  7. Paste that URL as the SCRIPT_URL in Register.tsx.
 *
 *  SHEET LAYOUT:
 *  ─────────────
 *  Section 1 — Registration Data (dark red header)
 *    Timestamp · First Name · Last Name · Full Name · Phone · Email ·
 *    School/College · Grade/Year · MUN Experience · MUNs Attended ·
 *    Note · Payment Screenshot
 *
 *  Section 2 — Workflow (navy header, visually separate)
 *    Referral · Status
 */

/* ── Configuration ── */
var CONFIG = {
  SHEET_NAME: "Registrations",
  DRIVE_FOLDER: "Platform934_Payments",
  SEND_CONFIRMATION_EMAIL: true,
  EVENT_NAME: "Platform 9¾ TSS",
  EVENT_DATE: "12 April 2026",
  EVENT_TIME: "4:00 PM – 8:00 PM IST",
  EVENT_VENUE: "Underdoggs, High Street Apollo, Indore",
  CONTACT_EMAIL: "thesamaagmsummit@gmail.com",
};

/* ── Section 1: Registration data columns ── */
var COLUMNS_DATA = [
  "Timestamp",
  "First Name",
  "Last Name",
  "Full Name",
  "Phone",
  "Email",
  "School / College",
  "Grade / Year",
  "MUN Experience",
  "MUNs Attended",
  "Potterhead?",
  "Note",
  "Payment Screenshot",
];

/* ── Section 2: Workflow / ops columns ── */
var COLUMNS_WORKFLOW = [
  "Referral",
  "Status",
  "Approve ✅",
];

var COLUMNS = COLUMNS_DATA.concat(COLUMNS_WORKFLOW);

/* ═══════════════════════════════════════════════════════════════
   doPost — called when the website submits the registration form
   ═══════════════════════════════════════════════════════════════ */
function doPost(e) {
  try {
    var raw = e.postData ? e.postData.contents : "";
    if (!raw) {
      return jsonResponse({ success: false, error: "Empty request body." });
    }

    var data = JSON.parse(raw);

    /* 0. Duplicate check — reject if email already registered */
    var dupCheck = checkDuplicate(data.email);
    if (dupCheck.isDuplicate) {
      return jsonResponse({
        success: false,
        duplicate: true,
        message: dupCheck.message,
      });
    }

    /* 1. Save screenshot to Google Drive */
    var screenshotUrl = "";
    if (data.screenshotBase64 && data.screenshotBase64.length > 0) {
      screenshotUrl = saveScreenshotToDrive(
        data.screenshotBase64,
        data.screenshotMimeType || "image/jpeg",
        data.screenshotFileName || ("payment_" + Date.now())
      );
    }

    /* 2. Write row to Google Sheet */
    writeToSheet(data, screenshotUrl);

    /* 3. Send confirmation email to registrant */
    if (CONFIG.SEND_CONFIRMATION_EMAIL && data.email) {
      sendConfirmationEmail(data);
    }

    return jsonResponse({ success: true, message: "Registration recorded." });

  } catch (err) {
    Logger.log("doPost error: " + err.toString());
    return jsonResponse({ success: false, error: err.toString() });
  }
}

/* ═══════════════════════════════════════════════════════════════
   doGet — simple health check / test endpoint
   ═══════════════════════════════════════════════════════════════ */
function doGet() {
  return jsonResponse({
    status: "ok",
    event: CONFIG.EVENT_NAME,
    date: CONFIG.EVENT_DATE,
    message: "Platform 9¾ TSS registration endpoint is live.",
  });
}

/* ═══════════════════════════════════════════════════════════════
   checkDuplicate — checks if email already exists
   Phone numbers are not deduplicated — only email matters.
   ═══════════════════════════════════════════════════════════════ */
function checkDuplicate(email) {
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName(CONFIG.SHEET_NAME);
    if (!sheet || sheet.getLastRow() <= 1) {
      return { isDuplicate: false };
    }

    var data = sheet.getDataRange().getValues();
    var emailCol = 5;  /* 0-indexed: Email is column F (index 5) */

    var normalizedEmail = (email || "").toLowerCase().trim();

    for (var i = 1; i < data.length; i++) {
      var rowEmail = (data[i][emailCol] || "").toString().toLowerCase().trim();
      if (normalizedEmail && rowEmail === normalizedEmail) {
        return {
          isDuplicate: true,
          message: "This email address is already registered. Each person can only register once.",
        };
      }
    }

    return { isDuplicate: false };
  } catch (err) {
    Logger.log("checkDuplicate error: " + err.toString());
    return { isDuplicate: false };
  }
}

/* ═══════════════════════════════════════════════════════════════
   saveScreenshotToDrive
   ═══════════════════════════════════════════════════════════════ */
function saveScreenshotToDrive(base64String, mimeType, fileName) {
  try {
    var folder = getOrCreateFolder(CONFIG.DRIVE_FOLDER);
    var extension = mimeType === "application/pdf" ? ".pdf" : ".jpg";
    var fullName = fileName + extension;

    var decoded = Utilities.base64Decode(base64String);
    var blob = Utilities.newBlob(decoded, mimeType, fullName);
    var file = folder.createFile(blob);

    file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
    return file.getUrl();
  } catch (err) {
    Logger.log("saveScreenshotToDrive error: " + err.toString());
    return "Upload failed: " + err.toString();
  }
}

/* ═══════════════════════════════════════════════════════════════
   getOrCreateFolder
   ═══════════════════════════════════════════════════════════════ */
function getOrCreateFolder(folderName) {
  var folders = DriveApp.getFoldersByName(folderName);
  if (folders.hasNext()) return folders.next();
  var newFolder = DriveApp.createFolder(folderName);
  Logger.log("Created Drive folder: " + folderName);
  return newFolder;
}

/* ═══════════════════════════════════════════════════════════════
   writeToSheet
   ═══════════════════════════════════════════════════════════════ */
function writeToSheet(data, screenshotUrl) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(CONFIG.SHEET_NAME);

  if (!sheet) {
    sheet = ss.insertSheet(CONFIG.SHEET_NAME);
    formatSheetHeader(sheet);
  } else if (sheet.getLastRow() === 0) {
    formatSheetHeader(sheet);
  }

  var fullName = (data.firstName || "") + " " + (data.lastName || "");
  var timestamp = data.timestamp ? new Date(data.timestamp) : new Date();

  /* Normalize email to lowercase before storing */
  var emailNormalized = (data.email || "").toLowerCase().trim();

  var row = [
    timestamp,
    data.firstName || "",
    data.lastName || "",
    fullName.trim(),
    data.phone || "",
    emailNormalized,
    data.school || "",
    data.grade || "",
    formatMunExp(data.munExp),
    data.munCount || "—",
    data.potterhead || "—",
    data.note || "—",
    screenshotUrl ? '=HYPERLINK("' + screenshotUrl + '","📷 View")' : "Not provided",
    data.referral || "—",
    "Pending Review",
    false,   /* Approve checkbox — unchecked by default */
  ];

  sheet.appendRow(row);

  /* Style the new data row */
  var newRowIndex = sheet.getLastRow();
  var totalCols   = COLUMNS.length;

  /* Zebra stripe */
  var rowBg = (newRowIndex % 2 === 0) ? "#1a1a2e" : "#16213e";
  sheet.getRange(newRowIndex, 1, 1, totalCols).setBackground(rowBg);

  /* Status cell — amber pending style */
  var statusCol = COLUMNS.indexOf("Status") + 1;
  var statusCell = sheet.getRange(newRowIndex, statusCol);
  statusCell.setFontColor("#f0c060");
  statusCell.setFontWeight("bold");

  /* Approve checkbox column */
  var approveCol = COLUMNS.indexOf("Approve ✅") + 1;
  var approveCell = sheet.getRange(newRowIndex, approveCol);
  approveCell.insertCheckboxes();
  approveCell.setBackground("#1a3a1a");
  approveCell.setHorizontalAlignment("center");
  approveCell.setNote("Check to approve this registration and send the confirmation ticket.");

  sheet.autoResizeColumns(1, totalCols);
}

/* ═══════════════════════════════════════════════════════════════
   formatSheetHeader
   ═══════════════════════════════════════════════════════════════ */
function formatSheetHeader(sheet) {
  sheet.appendRow(COLUMNS);

  var numData     = COLUMNS_DATA.length;
  var numWorkflow = COLUMNS_WORKFLOW.length;

  var sec1 = sheet.getRange(1, 1, 1, numData);
  sec1.setFontWeight("bold");
  sec1.setFontColor("#ffffff");
  sec1.setBackground("#7a0000");
  sec1.setFontFamily("Arial");
  sec1.setFontSize(10);
  sec1.setHorizontalAlignment("center");
  sec1.setVerticalAlignment("middle");
  sec1.setBorder(null, null, true, null, null, null, "#ffffff", SpreadsheetApp.BorderStyle.SOLID_MEDIUM);

  var sec2 = sheet.getRange(1, numData + 1, 1, numWorkflow);
  sec2.setFontWeight("bold");
  sec2.setFontColor("#ffffff");
  sec2.setBackground("#1a3a5c");
  sec2.setFontFamily("Arial");
  sec2.setFontSize(10);
  sec2.setHorizontalAlignment("center");
  sec2.setVerticalAlignment("middle");

  /* Style the Approve column header distinctly */
  var approveColIndex = numData + numWorkflow;
  var approveHeader = sheet.getRange(1, approveColIndex, 1, 1);
  approveHeader.setBackground("#1a4a1a");
  approveHeader.setFontColor("#90ee90");

  sheet.getRange(1, numData + 1, sheet.getMaxRows(), 1)
    .setBorder(null, true, null, null, null, null, "#1a3a5c", SpreadsheetApp.BorderStyle.SOLID_THICK);

  if (sheet.getLastRow() > 1) {
    sheet.getRange(2, numData + 1, sheet.getLastRow() - 1, numWorkflow)
      .setBackground("#f0f4f8");
  }

  sheet.setRowHeight(1, 40);
  sheet.setFrozenRows(1);

  sheet.getRange(1, 1).setNote("SECTION 1 — Registration Data");
  sheet.getRange(1, numData + 1).setNote("SECTION 2 — Workflow / Ops");

  Logger.log("Sheet header formatted with 2-section design.");
}

/* ═══════════════════════════════════════════════════════════════
   sendConfirmationEmail — premium HP-themed design
   ═══════════════════════════════════════════════════════════════ */
function sendConfirmationEmail(data) {
  try {
    var name = data.firstName || "Wizard";
    var fullName = ((data.firstName || "") + " " + (data.lastName || "")).trim();
    var subject = "Registration received — Platform 9¾ TSS";

    var htmlBody = [
      '<!DOCTYPE html>',
      '<html lang="en">',
      '<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">',
      '<title>Platform 9¾ TSS — Registration Received</title></head>',
      '<body style="margin:0;padding:0;background:#0d0d0d;font-family:Georgia,\'Times New Roman\',serif;">',

      '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#0d0d0d;padding:40px 16px;">',
      '<tr><td align="center">',
      '<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;">',

      /* ─── TOP LABEL ─── */
      '<tr><td style="padding:0 0 14px;text-align:center;">',
      '<p style="margin:0;font-family:\'Courier New\',monospace;font-size:9px;letter-spacing:5px;color:rgba(255,255,255,0.22);text-transform:uppercase;">The Samaagm Summit &middot; Platform 9&frac34; TSS</p>',
      '</td></tr>',

      /* ─── MAIN CARD ─── */
      '<tr><td style="background:#111111;border-radius:14px;overflow:hidden;border:1px solid #2a2a2a;">',

      /* HEADER */
      '<table role="presentation" width="100%" cellpadding="0" cellspacing="0">',
      '<tr><td style="background:linear-gradient(160deg,#6b0000 0%,#cc0000 55%,#7a0000 100%);padding:40px 44px 36px;text-align:center;">',
      '<p style="margin:0 0 4px;font-family:\'Courier New\',monospace;font-size:9px;letter-spacing:6px;color:rgba(255,255,255,0.5);text-transform:uppercase;">presents</p>',
      '<h1 style="margin:0 0 8px;font-family:Georgia,serif;font-size:48px;font-weight:bold;color:#ffffff;letter-spacing:3px;line-height:1;">Platform&nbsp;9&frac34;</h1>',
      '<div style="width:56px;height:2px;background:#d4a843;margin:0 auto 14px;"></div>',
      '<p style="margin:0;font-family:\'Courier New\',monospace;font-size:10px;letter-spacing:5px;color:rgba(255,255,255,0.55);text-transform:uppercase;">12&nbsp;April&nbsp;2026&nbsp;&nbsp;&middot;&nbsp;&nbsp;Indore</p>',
      '</td></tr>',
      '</table>',

      /* GOLD BAR */
      '<div style="height:3px;background:linear-gradient(90deg,#b8922a,#d4a843,#f0c060,#d4a843,#b8922a);"></div>',

      /* BODY */
      '<table role="presentation" width="100%" cellpadding="0" cellspacing="0">',
      '<tr><td style="padding:36px 44px 16px;">',

      /* GREETING */
      '<p style="margin:0 0 6px;font-family:\'Courier New\',monospace;font-size:9px;letter-spacing:5px;color:#d4a843;text-transform:uppercase;">Registration received</p>',
      '<p style="margin:0 0 22px;font-size:28px;font-weight:bold;color:#ffffff;line-height:1.2;">Hey, ' + name + '.</p>',
      '<p style="margin:0 0 28px;font-size:15px;color:rgba(255,255,255,0.65);line-height:1.85;">',
      'We\'ve got your registration for <span style="color:#e05555;font-weight:bold;">Platform 9¾ TSS</span>. ',
      'Your payment screenshot is with us and <strong style="color:#ffffff;">currently under review</strong>. ',
      'Once confirmed, your official ticket will be sent to this inbox.',
      '</p>',

      /* STATUS BADGE */
      '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:28px;">',
      '<tr><td style="background:#1e1200;border:1px solid #5a3a00;border-left:4px solid #d4a843;border-radius:8px;padding:16px 20px;">',
      '<table role="presentation" cellpadding="0" cellspacing="0">',
      '<tr><td style="vertical-align:middle;padding-right:12px;">',
      '<div style="width:10px;height:10px;background:#f0c060;border-radius:50%;box-shadow:0 0 6px #d4a843;"></div>',
      '</td><td>',
      '<p style="margin:0 0 2px;font-family:\'Courier New\',monospace;font-size:9px;letter-spacing:4px;color:#d4a843;text-transform:uppercase;font-weight:bold;">Status: Payment under review</p>',
      '<p style="margin:0;font-size:13px;color:rgba(255,255,255,0.50);line-height:1.5;">We\'ll send your ticket once payment is verified — usually within 24 hours.</p>',
      '</td></tr>',
      '</table>',
      '</td></tr>',
      '</table>',

      /* TICKET STUB */
      '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:28px;border:1px solid #2e2e2e;border-radius:10px;overflow:hidden;">',

      /* stub header */
      '<tr><td style="background:#181818;padding:14px 22px 12px;border-bottom:1px solid #2a2a2a;">',
      '<p style="margin:0;font-family:\'Courier New\',monospace;font-size:9px;letter-spacing:4px;color:#d4a843;text-transform:uppercase;font-weight:bold;">Registration details</p>',
      '</td></tr>',

      /* stub body */
      '<tr><td style="padding:18px 22px 20px;background:#141414;">',
      '<table role="presentation" cellpadding="0" cellspacing="6" width="100%">',
      '<tr>',
      '<td style="width:80px;font-family:\'Courier New\',monospace;font-size:10px;color:rgba(255,255,255,0.35);text-transform:uppercase;letter-spacing:2px;padding:4px 0;vertical-align:top;">Name</td>',
      '<td style="font-size:15px;color:#ffffff;font-weight:bold;padding:4px 0;">' + fullName + '</td>',
      '</tr><tr>',
      '<td style="font-family:\'Courier New\',monospace;font-size:10px;color:rgba(255,255,255,0.35);text-transform:uppercase;letter-spacing:2px;padding:4px 0;vertical-align:top;">Date</td>',
      '<td style="font-size:15px;color:#ffffff;font-weight:bold;padding:4px 0;">' + CONFIG.EVENT_DATE + '</td>',
      '</tr><tr>',
      '<td style="font-family:\'Courier New\',monospace;font-size:10px;color:rgba(255,255,255,0.35);text-transform:uppercase;letter-spacing:2px;padding:4px 0;vertical-align:top;">Time</td>',
      '<td style="font-size:15px;color:#ffffff;font-weight:bold;padding:4px 0;">' + CONFIG.EVENT_TIME + '</td>',
      '</tr><tr>',
      '<td style="font-family:\'Courier New\',monospace;font-size:10px;color:rgba(255,255,255,0.35);text-transform:uppercase;letter-spacing:2px;padding:4px 0;vertical-align:top;">Venue</td>',
      '<td style="font-size:15px;color:#ffffff;font-weight:bold;padding:4px 0;">' + CONFIG.EVENT_VENUE + '</td>',
      '</tr>',
      '</table>',
      '</td></tr>',

      /* dashed separator */
      '<tr><td style="padding:0;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td style="border-top:1px dashed #3a3a3a;height:1px;font-size:0;line-height:0;">&nbsp;</td></tr></table></td></tr>',

      /* stub footer */
      '<tr><td style="background:#0e0e0e;padding:12px 22px;">',
      '<table role="presentation" width="100%" cellpadding="0" cellspacing="0">',
      '<tr>',
      '<td>',
      '<p style="margin:0;font-family:\'Courier New\',monospace;font-size:9px;letter-spacing:3px;color:rgba(255,255,255,0.22);text-transform:uppercase;">The Samaagm Summit &middot; Platform 9&frac34; TSS</p>',
      '</td>',
      '<td style="text-align:right;">',
      '<table role="presentation" cellpadding="0" cellspacing="0" style="display:inline-table;">',
      '<tr>',
      '<td style="width:8px;height:8px;background:#f0c060;border-radius:50%;vertical-align:middle;"></td>',
      '<td style="padding-left:6px;font-family:\'Courier New\',monospace;font-size:9px;letter-spacing:3px;color:#d4a843;text-transform:uppercase;vertical-align:middle;">Pending Review</td>',
      '</tr>',
      '</table>',
      '</td>',
      '</tr>',
      '</table>',
      '</td></tr>',
      '</table>',

      /* WHAT'S NEXT */
      '<p style="margin:0 0 14px;font-family:\'Courier New\',monospace;font-size:9px;letter-spacing:4px;color:rgba(255,255,255,0.30);text-transform:uppercase;">What happens next</p>',
      '<table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="margin-bottom:28px;">',

      '<tr>',
      '<td style="width:30px;vertical-align:top;padding-top:2px;">',
      '<span style="display:inline-block;width:22px;height:22px;background:#cc0000;color:#fff;border-radius:50%;text-align:center;line-height:22px;font-size:11px;font-weight:bold;font-family:\'Courier New\',monospace;">1</span>',
      '</td><td style="padding:2px 0 16px 12px;font-size:14px;color:rgba(255,255,255,0.62);line-height:1.7;">',
      'Our team reviews your <strong style="color:#fff;">payment screenshot</strong>.',
      '</td></tr>',

      '<tr>',
      '<td style="width:30px;vertical-align:top;padding-top:2px;">',
      '<span style="display:inline-block;width:22px;height:22px;background:#cc0000;color:#fff;border-radius:50%;text-align:center;line-height:22px;font-size:11px;font-weight:bold;font-family:\'Courier New\',monospace;">2</span>',
      '</td><td style="padding:2px 0 16px 12px;font-size:14px;color:rgba(255,255,255,0.62);line-height:1.7;">',
      'Your <strong style="color:#fff;">official ticket</strong> arrives here — usually within <strong style="color:#fff;">24 hours</strong>.',
      '</td></tr>',

      '<tr>',
      '<td style="width:30px;vertical-align:top;padding-top:2px;">',
      '<span style="display:inline-block;width:22px;height:22px;background:#cc0000;color:#fff;border-radius:50%;text-align:center;line-height:22px;font-size:11px;font-weight:bold;font-family:\'Courier New\',monospace;">3</span>',
      '</td><td style="padding:2px 0 4px 12px;font-size:14px;color:rgba(255,255,255,0.62);line-height:1.7;">',
      'Show your ticket at the door on <strong style="color:#fff;">12 April</strong>.',
      '</td></tr>',

      '</table>',

      /* TIP */
      '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#181818;border:1px solid #252525;border-radius:8px;margin-bottom:26px;">',
      '<tr><td style="padding:14px 18px;font-size:13px;color:rgba(255,255,255,0.45);line-height:1.7;">',
      '&#128161; <strong style="color:rgba(255,255,255,0.65);">Tip:</strong> Didn\'t get your ticket within 24 hours? Check your <strong style="color:rgba(255,255,255,0.65);">spam or promotions folder</strong>.',
      '</td></tr>',
      '</table>',

      /* CONTACT */
      '<p style="margin:0;font-size:14px;color:rgba(255,255,255,0.45);line-height:1.8;">',
      'Questions? DM us on Instagram: <a href="https://www.instagram.com/thesamaagmsummit.tss" style="color:#cc0000;text-decoration:none;font-weight:bold;">@thesamaagmsummit.tss</a> or reply to this email.',
      '</p>',

      '</td></tr>',

      /* QUOTE */
      '<tr><td style="background:#0a0a0a;border-top:1px solid #1c1c1c;padding:28px 44px;text-align:center;">',
      '<p style="margin:0;font-style:italic;color:rgba(255,255,255,0.32);font-size:14px;line-height:1.9;">&ldquo;It does not do to dwell on dreams and forget to live.&rdquo;</p>',
      '<p style="margin:10px 0 0;font-family:\'Courier New\',monospace;font-size:9px;letter-spacing:4px;color:#b8922a;text-transform:uppercase;">&mdash; Albus Dumbledore</p>',
      '</td></tr>',

      /* FOOTER */
      '<tr><td style="background:#080808;padding:22px 44px 20px;text-align:center;border-top:1px solid #181818;">',
      '<p style="margin:0 0 14px;font-family:\'Courier New\',monospace;font-size:8px;letter-spacing:3px;color:rgba(255,255,255,0.15);text-transform:uppercase;">&lowast; Mischief Managed &middot; Platform 9&frac34; TSS &middot; The Samaagm Summit &lowast;</p>',
      '<table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 auto 14px;">',
      '<tr>',
      '<td style="padding:0 16px;text-align:center;">',
      '<p style="margin:0 0 3px;font-family:\'Courier New\',monospace;font-size:8px;color:rgba(255,255,255,0.2);text-transform:uppercase;letter-spacing:2px;">Somya Khandare &mdash; CEO</p>',
      '<a href="tel:+918962092386" style="font-family:\'Courier New\',monospace;font-size:10px;color:rgba(255,255,255,0.30);text-decoration:none;">+91 89620 92386</a>',
      '</td>',
      '<td style="padding:0 16px;text-align:center;border-left:1px solid #252525;">',
      '<p style="margin:0 0 3px;font-family:\'Courier New\',monospace;font-size:8px;color:rgba(255,255,255,0.2);text-transform:uppercase;letter-spacing:2px;">Arjav Badjatya &mdash; CMO</p>',
      '<a href="tel:+919406861126" style="font-family:\'Courier New\',monospace;font-size:10px;color:rgba(255,255,255,0.30);text-decoration:none;">+91 94068 61126</a>',
      '</td>',
      '</tr>',
      '</table>',
      '<p style="margin:0;font-family:\'Courier New\',monospace;font-size:9px;color:rgba(255,255,255,0.18);letter-spacing:1px;">',
      '<a href="https://www.instagram.com/thesamaagmsummit.tss" style="color:rgba(255,255,255,0.28);text-decoration:none;">@thesamaagmsummit.tss</a>',
      ' &nbsp;&middot;&nbsp; ',
      '<a href="mailto:thesamaagmsummit@gmail.com" style="color:rgba(255,255,255,0.28);text-decoration:none;">thesamaagmsummit@gmail.com</a>',
      '</p>',
      '</td></tr>',

      '</table>',  /* end main card */

      '</table>',  /* end centering table */
      '</td></tr>',
      '</table>',  /* end outer table */
      '</body></html>',
    ].join("\n");

    GmailApp.sendEmail(data.email, subject, "", {
      htmlBody: htmlBody,
      name: "Platform 9¾ TSS · The Samaagm Summit",
      replyTo: CONFIG.CONTACT_EMAIL,
    });

    Logger.log("Confirmation email sent to: " + data.email);
  } catch (err) {
    Logger.log("sendConfirmationEmail error: " + err.toString());
  }
}

/* ═══════════════════════════════════════════════════════════════
   onEdit — fires when any cell is edited in the spreadsheet.
   Watches the "Approve ✅" checkbox column. When checked on a
   Pending Review row, it approves the registration.

   NOTE: This must be an installable trigger to send emails.
   Go to Extensions → Apps Script → Triggers → Add Trigger:
     Function: onEdit  |  Event: From spreadsheet → On edit
   ═══════════════════════════════════════════════════════════════ */
function onEdit(e) {
  try {
    var sheet = e.range.getSheet();
    if (sheet.getName() !== CONFIG.SHEET_NAME) return;

    var approveCol = COLUMNS.indexOf("Approve ✅") + 1;
    var statusCol  = COLUMNS.indexOf("Status") + 1;
    var editedCol  = e.range.getColumn();
    var editedRow  = e.range.getRow();

    /* Only act when the Approve checkbox is checked (true) */
    if (editedCol !== approveCol) return;
    if (editedRow <= 1) return;               /* skip header */
    if (e.value !== "TRUE") return;           /* only on check, not uncheck */

    var statusCell = sheet.getRange(editedRow, statusCol);
    if (statusCell.getValue() === "Approved") {
      /* Already approved — reset checkbox silently */
      e.range.setValue(false);
      return;
    }

    /* Mark approved */
    approveRegistration(sheet, editedRow, statusCol, approveCol);

  } catch (err) {
    Logger.log("onEdit error: " + err.toString());
  }
}

/* ═══════════════════════════════════════════════════════════════
   approveRegistration — updates the sheet row and sends the
   official ticket email to the registrant.
   ═══════════════════════════════════════════════════════════════ */
function approveRegistration(sheet, rowIndex, statusCol, approveCol) {
  var firstNameCol = COLUMNS.indexOf("First Name") + 1;
  var lastNameCol  = COLUMNS.indexOf("Last Name")  + 1;
  var emailCol     = COLUMNS.indexOf("Email")      + 1;

  var firstName = sheet.getRange(rowIndex, firstNameCol).getValue();
  var lastName  = sheet.getRange(rowIndex, lastNameCol).getValue();
  var email     = sheet.getRange(rowIndex, emailCol).getValue();

  if (!email) {
    Logger.log("approveRegistration: no email found at row " + rowIndex);
    return;
  }

  /* 1. Update Status cell → green "Approved" */
  var statusCell = sheet.getRange(rowIndex, statusCol);
  statusCell.setValue("Approved");
  statusCell.setFontColor("#00cc44");
  statusCell.setFontWeight("bold");
  statusCell.setBackground("#0d2b0d");

  /* 2. Tint the entire row green */
  var totalCols = COLUMNS.length;
  sheet.getRange(rowIndex, 1, 1, totalCols - 1).setBackground("#0a1f0a");

  /* 3. Replace the checkbox with a "Done" label */
  var approveCell = sheet.getRange(rowIndex, approveCol);
  approveCell.clearContent();
  approveCell.removeCheckboxes();
  approveCell.setValue("✅ Done");
  approveCell.setFontColor("#00cc44");
  approveCell.setFontSize(10);
  approveCell.setHorizontalAlignment("center");
  approveCell.setBackground("#0a1f0a");

  /* 4. Send the official approved ticket email */
  sendApprovedTicketEmail({ firstName: firstName, lastName: lastName, email: email });

  Logger.log("Approved registration for: " + email + " (row " + rowIndex + ")");
}

/* ═══════════════════════════════════════════════════════════════
   sendApprovedTicketEmail — the official "You're in!" ticket,
   styled in the same HP-theme as the first confirmation email.
   ═══════════════════════════════════════════════════════════════ */
function sendApprovedTicketEmail(data) {
  try {
    var name     = data.firstName || "Wizard";
    var fullName = ((data.firstName || "") + " " + (data.lastName || "")).trim();
    var subject  = "Your ticket is confirmed — Platform 9\u00be TSS";

    var htmlBody = [
      '<!DOCTYPE html>',
      '<html lang="en">',
      '<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">',
      '<title>Platform 9\u00be TSS \u2014 You\'re In!</title></head>',
      '<body style="margin:0;padding:0;background:#0d0d0d;font-family:Georgia,\'Times New Roman\',serif;">',

      '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#0d0d0d;padding:40px 16px;">',
      '<tr><td align="center">',
      '<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;">',

      /* TOP LABEL */
      '<tr><td style="padding:0 0 14px;text-align:center;">',
      '<p style="margin:0;font-family:\'Courier New\',monospace;font-size:9px;letter-spacing:5px;color:rgba(255,255,255,0.22);text-transform:uppercase;">The Samaagm Summit &middot; Platform 9&frac34; TSS</p>',
      '</td></tr>',

      /* MAIN CARD */
      '<tr><td style="background:#111111;border-radius:14px;overflow:hidden;border:1px solid #2a2a2a;">',

      /* HEADER — green accent */
      '<table role="presentation" width="100%" cellpadding="0" cellspacing="0">',
      '<tr><td style="background:linear-gradient(160deg,#003300 0%,#005522 55%,#003300 100%);padding:40px 44px 36px;text-align:center;">',
      '<p style="margin:0 0 4px;font-family:\'Courier New\',monospace;font-size:9px;letter-spacing:6px;color:rgba(255,255,255,0.5);text-transform:uppercase;">presents</p>',
      '<h1 style="margin:0 0 8px;font-family:Georgia,serif;font-size:48px;font-weight:bold;color:#ffffff;letter-spacing:3px;line-height:1;">Platform&nbsp;9&frac34;</h1>',
      '<div style="width:56px;height:2px;background:#00cc66;margin:0 auto 14px;"></div>',
      '<p style="margin:0;font-family:\'Courier New\',monospace;font-size:10px;letter-spacing:5px;color:rgba(255,255,255,0.55);text-transform:uppercase;">12&nbsp;April&nbsp;2026&nbsp;&nbsp;&middot;&nbsp;&nbsp;Indore</p>',
      '</td></tr>',
      '</table>',

      /* GREEN SHIMMER BAR */
      '<div style="height:3px;background:linear-gradient(90deg,#007733,#00cc66,#00ff88,#00cc66,#007733);"></div>',

      /* BODY */
      '<table role="presentation" width="100%" cellpadding="0" cellspacing="0">',
      '<tr><td style="padding:36px 44px 16px;">',

      /* GREETING */
      '<p style="margin:0 0 6px;font-family:\'Courier New\',monospace;font-size:9px;letter-spacing:5px;color:#00cc66;text-transform:uppercase;">\u2713 Registration approved</p>',
      '<p style="margin:0 0 22px;font-size:28px;font-weight:bold;color:#ffffff;line-height:1.2;">You\'re in, ' + name + '!</p>',
      '<p style="margin:0 0 28px;font-size:15px;color:rgba(255,255,255,0.65);line-height:1.85;">',
      'Your payment has been verified and your registration for <span style="color:#00cc66;font-weight:bold;">Platform 9\u00be TSS</span> is now <strong style="color:#ffffff;">officially confirmed</strong>. ',
      'Show this email at the door on <strong style="color:#ffffff;">12 April</strong>.',
      '</p>',

      /* STATUS BADGE — green */
      '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:28px;">',
      '<tr><td style="background:#0a1f0a;border:1px solid #005522;border-left:4px solid #00cc66;border-radius:8px;padding:16px 20px;">',
      '<table role="presentation" cellpadding="0" cellspacing="0">',
      '<tr>',
      '<td style="vertical-align:middle;padding-right:12px;">',
      '<div style="width:10px;height:10px;background:#00cc66;border-radius:50%;box-shadow:0 0 8px #00cc66;"></div>',
      '</td><td>',
      '<p style="margin:0 0 2px;font-family:\'Courier New\',monospace;font-size:9px;letter-spacing:4px;color:#00cc66;text-transform:uppercase;font-weight:bold;">Status: Confirmed &amp; Approved</p>',
      '<p style="margin:0;font-size:13px;color:rgba(255,255,255,0.50);line-height:1.5;">Your seat is reserved. We can\'t wait to see you!</p>',
      '</td></tr>',
      '</table>',
      '</td></tr>',
      '</table>',

      /* OFFICIAL TICKET STUB */
      '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:28px;border:1px solid #005522;border-radius:10px;overflow:hidden;">',
      '<tr><td style="background:#0d1f0d;padding:14px 22px 12px;border-bottom:1px solid #1a3a1a;">',
      '<p style="margin:0;font-family:\'Courier New\',monospace;font-size:9px;letter-spacing:4px;color:#00cc66;text-transform:uppercase;font-weight:bold;">Official Ticket</p>',
      '</td></tr>',
      '<tr><td style="padding:18px 22px 20px;background:#0a1a0a;">',
      '<table role="presentation" cellpadding="0" cellspacing="6" width="100%">',
      '<tr>',
      '<td style="width:80px;font-family:\'Courier New\',monospace;font-size:10px;color:rgba(255,255,255,0.35);text-transform:uppercase;letter-spacing:2px;padding:4px 0;vertical-align:top;">Name</td>',
      '<td style="font-size:15px;color:#ffffff;font-weight:bold;padding:4px 0;">' + fullName + '</td>',
      '</tr><tr>',
      '<td style="font-family:\'Courier New\',monospace;font-size:10px;color:rgba(255,255,255,0.35);text-transform:uppercase;letter-spacing:2px;padding:4px 0;vertical-align:top;">Date</td>',
      '<td style="font-size:15px;color:#ffffff;font-weight:bold;padding:4px 0;">' + CONFIG.EVENT_DATE + '</td>',
      '</tr><tr>',
      '<td style="font-family:\'Courier New\',monospace;font-size:10px;color:rgba(255,255,255,0.35);text-transform:uppercase;letter-spacing:2px;padding:4px 0;vertical-align:top;">Time</td>',
      '<td style="font-size:15px;color:#ffffff;font-weight:bold;padding:4px 0;">' + CONFIG.EVENT_TIME + '</td>',
      '</tr><tr>',
      '<td style="font-family:\'Courier New\',monospace;font-size:10px;color:rgba(255,255,255,0.35);text-transform:uppercase;letter-spacing:2px;padding:4px 0;vertical-align:top;">Venue</td>',
      '<td style="font-size:15px;color:#ffffff;font-weight:bold;padding:4px 0;">' + CONFIG.EVENT_VENUE + '</td>',
      '</tr>',
      '</table>',
      '</td></tr>',
      '<tr><td style="padding:0;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td style="border-top:1px dashed #1a4a1a;height:1px;font-size:0;line-height:0;">&nbsp;</td></tr></table></td></tr>',
      '<tr><td style="background:#060f06;padding:12px 22px;">',
      '<table role="presentation" width="100%" cellpadding="0" cellspacing="0">',
      '<tr>',
      '<td><p style="margin:0;font-family:\'Courier New\',monospace;font-size:9px;letter-spacing:3px;color:rgba(255,255,255,0.22);text-transform:uppercase;">The Samaagm Summit &middot; Platform 9&frac34; TSS</p></td>',
      '<td style="text-align:right;">',
      '<table role="presentation" cellpadding="0" cellspacing="0" style="display:inline-table;"><tr>',
      '<td style="width:8px;height:8px;background:#00cc66;border-radius:50%;vertical-align:middle;box-shadow:0 0 6px #00cc66;"></td>',
      '<td style="padding-left:6px;font-family:\'Courier New\',monospace;font-size:9px;letter-spacing:3px;color:#00cc66;text-transform:uppercase;vertical-align:middle;">Confirmed \u2713</td>',
      '</tr></table>',
      '</td>',
      '</tr>',
      '</table>',
      '</td></tr>',
      '</table>',

      /* WHAT TO BRING */
      '<p style="margin:0 0 14px;font-family:\'Courier New\',monospace;font-size:9px;letter-spacing:4px;color:rgba(255,255,255,0.30);text-transform:uppercase;">What to bring</p>',
      '<table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="margin-bottom:28px;">',
      '<tr><td style="width:30px;vertical-align:top;padding-top:2px;"><span style="display:inline-block;width:22px;height:22px;background:#006622;color:#fff;border-radius:50%;text-align:center;line-height:22px;font-size:11px;font-weight:bold;font-family:\'Courier New\',monospace;">1</span></td>',
      '<td style="padding:2px 0 16px 12px;font-size:14px;color:rgba(255,255,255,0.62);line-height:1.7;">This <strong style="color:#fff;">email</strong> — show it at the door.</td></tr>',
      '<tr><td style="width:30px;vertical-align:top;padding-top:2px;"><span style="display:inline-block;width:22px;height:22px;background:#006622;color:#fff;border-radius:50%;text-align:center;line-height:22px;font-size:11px;font-weight:bold;font-family:\'Courier New\',monospace;">2</span></td>',
      '<td style="padding:2px 0 16px 12px;font-size:14px;color:rgba(255,255,255,0.62);line-height:1.7;">A valid <strong style="color:#fff;">photo ID</strong> for verification.</td></tr>',
      '<tr><td style="width:30px;vertical-align:top;padding-top:2px;"><span style="display:inline-block;width:22px;height:22px;background:#006622;color:#fff;border-radius:50%;text-align:center;line-height:22px;font-size:11px;font-weight:bold;font-family:\'Courier New\',monospace;">3</span></td>',
      '<td style="padding:2px 0 4px 12px;font-size:14px;color:rgba(255,255,255,0.62);line-height:1.7;">Your excitement \u2014 <strong style="color:#fff;">12 April is almost here!</strong></td></tr>',
      '</table>',

      /* CONTACT */
      '<p style="margin:0;font-size:14px;color:rgba(255,255,255,0.45);line-height:1.8;">Questions? DM us on Instagram: <a href="https://www.instagram.com/thesamaagmsummit.tss" style="color:#00cc66;text-decoration:none;font-weight:bold;">@thesamaagmsummit.tss</a> or reply to this email.</p>',

      '</td></tr>',

      /* DUMBLEDORE QUOTE */
      '<tr><td style="background:#0a0a0a;border-top:1px solid #1c1c1c;padding:28px 44px;text-align:center;">',
      '<p style="margin:0;font-style:italic;color:rgba(255,255,255,0.32);font-size:14px;line-height:1.9;">&ldquo;Happiness can be found even in the darkest of times, if one only remembers to turn on the light.&rdquo;</p>',
      '<p style="margin:10px 0 0;font-family:\'Courier New\',monospace;font-size:9px;letter-spacing:4px;color:#00cc66;text-transform:uppercase;">&mdash; Albus Dumbledore</p>',
      '</td></tr>',

      /* FOOTER */
      '<tr><td style="background:#080808;padding:22px 44px 20px;text-align:center;border-top:1px solid #181818;">',
      '<p style="margin:0 0 14px;font-family:\'Courier New\',monospace;font-size:8px;letter-spacing:3px;color:rgba(255,255,255,0.15);text-transform:uppercase;">&lowast; Mischief Managed &middot; Platform 9&frac34; TSS &middot; The Samaagm Summit &lowast;</p>',
      '<table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 auto 14px;"><tr>',
      '<td style="padding:0 16px;text-align:center;"><p style="margin:0 0 3px;font-family:\'Courier New\',monospace;font-size:8px;color:rgba(255,255,255,0.2);text-transform:uppercase;letter-spacing:2px;">Somya Khandare &mdash; CEO</p><a href="tel:+918962092386" style="font-family:\'Courier New\',monospace;font-size:10px;color:rgba(255,255,255,0.30);text-decoration:none;">+91 89620 92386</a></td>',
      '<td style="padding:0 16px;text-align:center;border-left:1px solid #252525;"><p style="margin:0 0 3px;font-family:\'Courier New\',monospace;font-size:8px;color:rgba(255,255,255,0.2);text-transform:uppercase;letter-spacing:2px;">Arjav Badjatya &mdash; CMO</p><a href="tel:+919406861126" style="font-family:\'Courier New\',monospace;font-size:10px;color:rgba(255,255,255,0.30);text-decoration:none;">+91 94068 61126</a></td>',
      '</tr></table>',
      '<p style="margin:0;font-family:\'Courier New\',monospace;font-size:9px;color:rgba(255,255,255,0.18);letter-spacing:1px;">',
      '<a href="https://www.instagram.com/thesamaagmsummit.tss" style="color:rgba(255,255,255,0.28);text-decoration:none;">@thesamaagmsummit.tss</a>',
      ' &nbsp;&middot;&nbsp; ',
      '<a href="mailto:thesamaagmsummit@gmail.com" style="color:rgba(255,255,255,0.28);text-decoration:none;">thesamaagmsummit@gmail.com</a>',
      '</p>',
      '</td></tr>',

      '</table>',  /* end main card */
      '</table>',  /* end centering table */
      '</td></tr>',
      '</table>',  /* end outer table */
      '</body></html>',
    ].join("\n");

    GmailApp.sendEmail(data.email, subject, "", {
      htmlBody: htmlBody,
      name: "Platform 9\u00be TSS \u00b7 The Samaagm Summit",
      replyTo: CONFIG.CONTACT_EMAIL,
    });

    Logger.log("Approved ticket email sent to: " + data.email);
  } catch (err) {
    Logger.log("sendApprovedTicketEmail error: " + err.toString());
  }
}

/* ═══════════════════════════════════════════════════════════════
   Helpers
   ═══════════════════════════════════════════════════════════════ */
function formatMunExp(val) {
  var map = { yes: "Yes — attended MUNs", heard: "Heard of it" };
  return map[val] || val || "—";
}

function jsonResponse(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}