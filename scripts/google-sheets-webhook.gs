/**
 * ArthSetu Advisors — Google Sheets Webhook for WhatsApp Leads & Handoffs
 *
 * Setup (2 minutes):
 * 1. Open your Google Sheet:
 *    https://docs.google.com/spreadsheets/d/1cyhCzMZzwd-XT8pMZkEEstwQdpRZVDw-z9mtPSpsNE4/edit
 * 2. Go to Extensions -> Apps Script.
 * 3. Delete any sample code and paste this entire file.
 * 4. (Recommended) Go to Project Settings -> Script Properties and add:
 *      Key:   WEBHOOK_SECRET
 *      Value: <same random string as GOOGLE_SHEETS_WEBHOOK_SECRET in your .env>
 * 5. Click Deploy -> New deployment -> Select type: Web app
 *      - Execute as: Me
 *      - Who has access: Anyone
 * 6. Copy the Web app URL into GOOGLE_SHEETS_WEBHOOK_URL in your .env file.
 */

function doPost(e) {
  try {
    var payload = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    var expectedSecret = PropertiesService.getScriptProperties().getProperty('WEBHOOK_SECRET');

    if (expectedSecret && payload.secret !== expectedSecret) {
      return jsonResponse({ ok: false, error: 'Unauthorized' });
    }

    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var type = String(payload.type || '').toLowerCase();
    var sheetName = type === 'handoff' ? 'Handoffs' : 'Leads';
    var sheet = ss.getSheetByName(sheetName);

    if (!sheet) {
      return jsonResponse({ ok: false, error: 'Missing tab: ' + sheetName });
    }

    if (!Array.isArray(payload.row) || payload.row.length === 0) {
      return jsonResponse({ ok: false, error: 'Missing row array' });
    }

    // Prefix phone numbers (column index 2) with apostrophe so Sheets keeps +91/leading digits as text.
    var row = payload.row.slice();
    if (row.length > 2 && row[2]) {
      var phoneStr = String(row[2]);
      row[2] = phoneStr.charAt(0) === "'" ? phoneStr : "'" + phoneStr;
    }

    sheet.appendRow(row);
    return jsonResponse({ ok: true, sheet: sheetName });
  } catch (err) {
    return jsonResponse({ ok: false, error: String(err) });
  }
}

function doGet() {
  return jsonResponse({ ok: true, service: 'ArthSetu Advisors WhatsApp Sheets Webhook' });
}

function jsonResponse(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(
    ContentService.MimeType.JSON,
  );
}
