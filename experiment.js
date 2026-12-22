/* ============================================================
   Hörversuch: Dauerwahrnehmung kurzer Töne
   ------------------------------------------------------------
   Laborprojekt Virtual Acoustics
   ------------------------------------------------------------
   FORSCHUNGSFRAGE
   Wie verändert sich das Verhältnis zwischen physikalischer
   und wahrgenommener Dauer bei subjektiver Verdopplung in
   Abhängigkeit von der Dauer des Referenztons?

   DESIGN (lt. Laborkonzept, PDF)
   - 440-Hz-Sinus, Referenzdauern t_ref ∈ {100,...,1000} ms
   - Reihenfolge der 10 Durchgänge pro Versuchsperson randomisiert
   - Slider bestimmt t_v; links = fester Kurzton (kürzester
     Referenzton, 100 ms), rechts = 5·t_ref
   - Versuchsperson stellt t_v auf "klingt doppelt so lang" ein
   ============================================================ */

'use strict';

/* ===================== KONFIGURATION ===================== */

// TODO: Nach dem Deployment des Google-Apps-Scripts (siehe ANLEITUNG.md)
// hier die Web-App-URL eintragen, z.B.
// 'https://script.google.com/macros/s/AKfycb.../exec'
const SCRIPT_URL = 'https://script.google.com/macros/s/AKfycbw6EOVTe2dbNktX6nRESp21JqQkzHf6vG0n6vJj_DcuME9BlKY1Jd8MLSqDer1yvEKb/exec';

const FREQUENCY_HZ    = 440;                       // Sinuston-Frequenz
const T_REF_VALUES_MS = [100, 200, 300, 400, 500, 600, 700, 800, 900, 1000];
const MIN_TONE_MS     = Math.min(...T_REF_VALUES_MS); // Slider links: fester Kurzton (100 ms)
const MAX_FACTOR      = 5.0;                       // Slider rechts: t_v = 5·t_ref
const GAP_MS          = 500;                       // Pause zwischen den Tönen
const RAMP_MS         = 10;                        // Ein-/Ausblendung gegen Klicks
const TONE_VOLUME     = 0.5;                       // Amplitude (0..1)

/* ===================== GLOBALER ZUSTAND ===================== */

let audioCtx = null;
let participant = null;   // { id, code, startedAt }
let runs = [];            // Reihenfolge der Referenzdauern (randomisiert)
let runIndex = -1;
let results = [];         // pro Durchgang: { run, tref_ms, factor, tv_ms, adjustments, time_ms }
let playing = false;
let playTimer = null;
let toneClearTimer = null;
let runStartTime = 0;
let adjustmentsThisRun = 0;
let lastConfirmAt = -Infinity;
let currentTvMs = 100;   // Dauer des Vergleichstons (Slider-Mapping)
let finished = false;

const $ = (id) => document.getElementById(id);

/* ===================== AUDIO ===================== */

function ensureAudioContext() {
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume();
  }
  return audioCtx;
}

/**
 * Spielt einen 440-Hz-Sinus definierter Dauer mit weichen Rampen
 * (verhindert Klickartefakte an Ein-/Ausschaltflanken).
 */
function playTone(durationMs) {
  const ctx = ensureAudioContext();
  const now = ctx.currentTime + 0.03;
  const durSec = durationMs / 1000;
  const rampSec = Math.min(RAMP_MS / 1000, durSec / 4);

  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.value = FREQUENCY_HZ;

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(TONE_VOLUME, now + rampSec);
  gain.gain.setValueAtTime(TONE_VOLUME, now + durSec - rampSec);
  gain.gain.linearRampToValueAtTime(0.0001, now + durSec);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + durSec + 0.05);
}

/**
 * Spielt fortlaufend abwechselnd Referenz- und Vergleichston.
 * Der Vergleichston verwendet immer die *aktuelle* Slider-Position.
 */
function startPlaybackLoop() {
  const tref = runs[runIndex];
  playing = true;
  const btn = $('btn-play');
  btn.textContent = 'Wiedergabe stoppen';
  btn.classList.add('playing');

  const step = (isReference) => {
    if (!playing) return;
    const duration = isReference ? tref : currentTvMs;
    playTone(duration);
    setToneIndicator(isReference ? 'reference' : 'comparison');
    // Ton endet (inkl. 30 ms Vorlauf in playTone) → Anzeige zurücksetzen
    clearTimeout(toneClearTimer);
    toneClearTimer = setTimeout(() => {
      if (playing) setToneIndicator(null);
    }, duration + 30);
    playTimer = setTimeout(() => step(!isReference), duration + GAP_MS);
  };
  step(true); // Referenzton zuerst
}

function stopPlaybackLoop() {
  playing = false;
  clearTimeout(playTimer);
  clearTimeout(toneClearTimer);
  setToneIndicator(null);
  const btn = $('btn-play');
  btn.textContent = 'Töne abspielen';
  btn.classList.remove('playing');
}

/* ===================== HILFSFUNKTIONEN ===================== */

function shuffle(array) {
  const a = array.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function makeParticipantId() {
  const rand = Array.from(crypto.getRandomValues(new Uint8Array(4)))
    .map((b) => b.toString(16).padStart(2, '0')).join('');
  return 'P-' + Date.now().toString(36) + '-' + rand;
}

function showScreen(id) {
  document.querySelectorAll('.screen').forEach((s) => s.classList.remove('active'));
  $(id).classList.add('active');
  window.scrollTo(0, 0);
}

/**
 * Hebt visuell hervor, welcher Ton gerade erklingt.
 * which: 'reference' | 'comparison' | null (kein Ton aktiv).
 */
function setToneIndicator(which) {
  $('ind-reference').classList.toggle('active', which === 'reference');
  $('ind-comparison').classList.toggle('active', which === 'comparison');
}

/**
 * Sliderposition (0..1) → Dauer des Vergleichstons in ms.
 * Links: fester Kurzton (kürzester Referenzton) – unabhängig vom
 * aktuellen Durchgang; rechts: 5·t_ref. Linear in der Dauer, damit
 * sich der Regler in jeder Position gleich anfühlt.
 */
function sliderToDurationMs(value01, trefMs) {
  const maxMs = MAX_FACTOR * trefMs;
  return Math.round(MIN_TONE_MS + (maxMs - MIN_TONE_MS) * value01);
}

/* ===================== ABLAUFSTEUERUNG ===================== */

function beginExperiment() {
  participant = {
    id: makeParticipantId(),
    // Codes werden einheitlich in Großbuchstaben übertragen
    code: $('input-code').value.trim().toUpperCase(),
    startedAt: new Date().toISOString(),
  };
  runs = shuffle(T_REF_VALUES_MS);
  runIndex = -1;
  results = [];
  $('run-total').textContent = runs.length;
  showScreen('screen-experiment');
  nextRun();
}

function nextRun() {
  if (playing) stopPlaybackLoop();
  runIndex++;
  if (runIndex >= runs.length) {
    finishExperiment();
    return;
  }

  // Slider mit zufälliger Startposition (keine systematische Verzerrung
  // und keine Extremposition, die "übernommen" werden könnte)
  const startValue = 0.2 + Math.random() * 0.6;
  const slider = $('slider');
  slider.value = startValue;
  currentTvMs = sliderToDurationMs(startValue, runs[runIndex]);
  adjustmentsThisRun = 0;
  runStartTime = performance.now();

  $('run-current').textContent = runIndex + 1;
  $('progress-fill').style.width = (runIndex / runs.length * 100) + '%';

  // Tonwiedergabe braucht eine Nutzergeste – deshalb nicht automatisch
  // starten, sondern den Play-Button anbieten.
  const btn = $('btn-play');
  btn.textContent = 'Töne abspielen';
  btn.classList.remove('playing');
}

function confirmRun() {
  // Schutz gegen Doppelklicks: Ein legitimer Durchgang dauert (Töne +
  // Pausen) mindestens ~1 s; der 300-ms-Debounce lässt bewusst Luft
  // und blockiert nur versehentliche Doppel-/Dauerklicks.
  if (runIndex < 0 || runIndex >= runs.length) return;
  const now = performance.now();
  if (now - lastConfirmAt < 300) return;
  lastConfirmAt = now;
  const tref = runs[runIndex];
  const tvMs = Math.round(currentTvMs);
  // Faktor auf 3 Nachkommastellen gerundet. Die Server-Validierung
  // prüft t_v === Math.round(t_ref · Faktor); bei t_ref ≤ 1000 ms
  // bleibt diese Konsistenz durch das Runden exakt erhalten.
  const factor = Math.round((tvMs / tref) * 1000) / 1000;
  results.push({
    run: runIndex + 1,
    tref_ms: tref,
    factor: factor,
    tv_ms: tvMs,
    adjustments: adjustmentsThisRun,
    time_ms: Math.round(performance.now() - runStartTime),
  });
  nextRun();
}

async function finishExperiment() {
  // Schutz gegen Doppelklicks: nur einmal ausführen
  if (finished) return;
  finished = true;
  stopPlaybackLoop();
  $('progress-fill').style.width = '100%';
  showScreen('screen-done');
  await sendResults();
}

/* ===================== DATENÜBERTRAGUNG ===================== */

async function checkAccessCode(code) {
  if (!SCRIPT_URL) {
    throw new Error('Die Website ist noch nicht vollständig eingerichtet (keine Script-URL konfiguriert).');
  }
  const url = SCRIPT_URL + (SCRIPT_URL.includes('?') ? '&' : '?')
    + 'action=check&code=' + encodeURIComponent(code);
  const resp = await fetch(url, { method: 'GET' });
  if (!resp.ok) throw new Error('Server antwortete nicht (HTTP ' + resp.status + ').');
  const data = await resp.json();
  return !!data.ok;
}

async function sendResults() {
  const status = $('send-status');
  const fallback = $('fallback-box');
  status.className = 'status';
  status.textContent = 'Sende Ergebnisse …';

  const payload = {
    code: participant.code,
    participant_id: participant.id,
    started_at: participant.startedAt,
    finished_at: new Date().toISOString(),
    total_s: Math.round((Date.now() - Date.parse(participant.startedAt)) / 1000),
    user_agent: navigator.userAgent,
    runs: results,
  };

  try {
    if (!SCRIPT_URL) throw new Error('Keine Script-URL konfiguriert.');
    // Content-Type 'text/plain' => "simple request", kein CORS-Preflight
    const resp = await fetch(SCRIPT_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload),
    });
    if (!resp.ok) throw new Error('HTTP ' + resp.status);
    const data = await resp.json();
    if (!data.ok) throw new Error(data.error || 'Server hat die Daten abgelehnt.');
    status.classList.add('ok');
    status.textContent = 'Alle ' + results.length + ' Messungen wurden erfolgreich gespeichert.';
    fallback.classList.add('hidden');
    return true;
  } catch (err) {
    status.classList.add('err');
    status.textContent = 'Automatisches Senden fehlgeschlagen: ' + err.message;
    fallback.classList.remove('hidden');
    return false;
  }
}

function downloadResults() {
  const payload = {
    // Dieselben Felder wie beim automatischen Versand, damit die Datei
    // sich später identisch importieren lässt
    code: participant.code,
    participant_id: participant.id,
    started_at: participant.startedAt,
    finished_at: new Date().toISOString(),
    total_s: Math.round((Date.now() - Date.parse(participant.startedAt)) / 1000),
    user_agent: navigator.userAgent,
    runs: results,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'hoerversuch-' + participant.id + '.json';
  a.click();
  URL.revokeObjectURL(a.href);
}

/* ===================== UI-VERDRAHTUNG ===================== */

function init() {
  const codeInput = $('input-code');
  const chk = $('chk-headphones');
  const startBtn = $('btn-start');
  const status = $('code-status');

  const updateStartBtn = () => {
    startBtn.disabled = !(chk.checked && codeInput.value.trim().length > 0);
  };
  chk.addEventListener('change', updateStartBtn);
  codeInput.addEventListener('input', () => {
    status.textContent = '';
    updateStartBtn();
  });

  $('btn-testtone').addEventListener('click', () => {
    ensureAudioContext();
    playTone(500);
  });

  startBtn.addEventListener('click', async () => {
    const code = codeInput.value.trim();
    startBtn.disabled = true;
    status.className = 'status';
    status.textContent = 'Prüfe Zugangscode …';
    try {
      const ok = await checkAccessCode(code);
      if (ok) {
        status.classList.add('ok');
        status.textContent = 'Zugang freigegeben.';
        ensureAudioContext(); // innerhalb der Nutzergeste aktivieren
        beginExperiment();
      } else {
        status.classList.add('err');
        status.textContent = 'Zugangscode ungültig. Bitte überprüfe die Eingabe.';
        startBtn.disabled = false;
      }
    } catch (err) {
      status.classList.add('err');
      status.textContent = 'Fehler bei der Code-Prüfung: ' + err.message;
      startBtn.disabled = false;
    }
  });

  $('btn-play').addEventListener('click', () => {
    ensureAudioContext();
    if (playing) {
      stopPlaybackLoop();
    } else {
      startPlaybackLoop();
    }
  });

  $('slider').addEventListener('input', () => {
    if (runIndex < 0 || runIndex >= runs.length) return;
    currentTvMs = sliderToDurationMs(parseFloat($('slider').value), runs[runIndex]);
  });
  // 'change' feuert erst beim Loslassen/Tastatur-Eingabe:
  // gute Näherung für die Anzahl gezielter Anpassungen
  $('slider').addEventListener('change', () => {
    adjustmentsThisRun++;
  });

  $('btn-next').addEventListener('click', () => {
    confirmRun();
  });

  $('btn-retry').addEventListener('click', sendResults);
  $('btn-download').addEventListener('click', downloadResults);

  // Vor versehentlichem Schließen warnen, solange der Versuch läuft
  window.addEventListener('beforeunload', (e) => {
    if (runIndex >= 0 && runIndex < runs.length) {
      e.preventDefault();
      e.returnValue = '';
    }
  });
}

document.addEventListener('DOMContentLoaded', init);
