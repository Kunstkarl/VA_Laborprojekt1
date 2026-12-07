/**
 * ============================================================
 * Hörversuch: Dauerwahrnehmung kurzer Töne
 * Datenempfangs-Endpunkt (Google Apps Script Web-App)
 * ------------------------------------------------------------
 * Dieses Script empfängt die Ergebnisse der Versuchswebsite und
 * hängt sie als Zeilen an ein Google-Sheet an.
 *
 * Der zentrale Zugangscode wird hier SERVERSEITIG geprüft,
 * damit keine Daten ohne gültigen Code eingespeichert werden
 * können (auch nicht von Leuten, die den Website-Quellcode lesen).
 *
 * Einrichtung: siehe ANLEITUNG.md im Repository.
 * ============================================================
 */

// ======================= KONFIGURATION =======================

// Zentraler Zugangscode, den ihr an die Versuchsteilnehmer vergebt.
// Nach Belieben ändern – Achtung: nur Buchstaben, Zahlen, Bindestriche.
const ACCESS_CODE = 'VA-LABOR-2026';

// ID des Google-Spreadsheets, in dem die Daten landen sollen.
// Aus der Sheet-URL kopieren:
// https://docs.google.com/spreadsheets/d/<DIESE-ID>/edit
const SHEET_ID = 'HIER-DIE-SPREADSHEET-ID-EINFUEGEN';

// Tabellenblatt-Name innerhalb des Spreadsheets (wird bei Bedarf angelegt).
const SHEET_NAME = 'Daten';

// =============================================================

/**
 * GET-Endpunkt: Wird von der Website zur Prüfung des Zugangscodes
 * aufgerufen (?action=check&code=...).
 */
function doGet(e) {
  const action = String(e.parameter.action || '');
  const code = String(e.parameter.code || '');

  if (action === 'check') {
    // Groß-/Kleinschreibung ignorieren (client sendet bereits normalisiert)
    return json_({ ok: code.toUpperCase() === ACCESS_CODE.toUpperCase() });
  }
  return json_({ ok: true, message: 'Endpunkt aktiv. Bitte per Website verwenden.' });
}

/**
 * POST-Endpunkt: Empfängt die Versuchsdaten als JSON und schreibt
 * eine Zeile pro Durchgang in das Spreadsheet.
 */
function doPost(e) {
  try {
    const body = JSON.parse(e.postData.contents);
    const code = String(body.code || '');
    if (code.toUpperCase() !== ACCESS_CODE.toUpperCase()) {
      return json_({ ok: false, error: 'Ungültiger Zugangscode.' });
    }
    if (!Array.isArray(body.runs) || body.runs.length === 0) {
      return json_({ ok: false, error: 'Keine Messdaten übermittelt.' });
    }

    const sheet = getSheet_();
    const rows = body.runs.map(function (r) {
      return [
        new Date(),                     // Zeitstempel des Empfangs
        String(body.participant_id || ''),
        Number(r.run),
        Number(r.tref_ms),
        Number(r.factor),
        Number(r.tv_ms),
        Number(r.adjustments),
        Number(r.time_ms),
        String(body.started_at || ''),
        String(body.finished_at || ''),
        Number(body.total_s),
        String(body.user_agent || ''),
      ];
    });

    sheet.getRange(sheet.getLastRow() + 1, 1, rows.length, rows[0].length)
      .setValues(rows);

    return json_({ ok: true, saved: rows.length });
  } catch (err) {
    return json_({ ok: false, error: String(err) });
  }
}

/* ---------------------- Hilfsfunktionen ---------------------- */

function json_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function getSheet_() {
  const ss = SpreadsheetApp.openById(SHEET_ID);
  let sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(SHEET_NAME);
  }
  if (sheet.getLastRow() === 0) {
    sheet.appendRow([
      'Empfangszeit', 'Teilnehmer-ID', 'Durchgang', 't_ref (ms)',
      'Faktor (t_v / t_ref)', 't_v (ms)', 'Slider-Anpassungen',
      'Dauer Durchgang (ms)', 'Versuchsstart', 'Versuchsende',
      'Gesamtdauer (s)', 'User-Agent',
    ]);
    sheet.setFrozenRows(1);
  }
  return sheet;
}

/**
 * Optional: Testfunktion im Script-Editor ausführen, um die
 * Verbindung zum Spreadsheet zu prüfen (ohne eine Zeile zu schreiben).
 */
function testSetup() {
  const sheet = getSheet_();
  Logger.log('Spreadsheet gefunden: %s – Blatt: %s', sheet.getParent().getName(), sheet.getName());
}
