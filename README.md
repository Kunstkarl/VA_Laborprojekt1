# Hörversuch: Dauerwahrnehmung kurzer Töne

Laborprojekt 1 – Virtual Acoustics
(Alexander Fedorov, Karl Marggraff, Niklas Widdermann)

**Forschungsfrage:** Wie verändert sich das Verhältnis zwischen physikalischer und wahrgenommener Dauer bei subjektiver Verdopplung in Abhängigkeit von der Dauer des Referenztons?

Die interaktive Website spielt abwechselnd einen Referenzton (t_ref ∈ {100 ms … 1000 ms}) und einen Vergleichston (t_v) ab. Die Versuchsperson stellt t_v per Slider (links: fester Kurzton, 100 ms; rechts: 5·t_ref) so ein, dass der Vergleichston doppelt so lang klingt. Die Reihenfolge der zehn Durchgänge ist pro Person randomisiert.

## Dateien

| Datei | Zweck |
|---|---|
| `index.html` | Website (Struktur) |
| `style.css` | Optik |
| `experiment.js` | Experiment-Logik (Web Audio API, Slider, Randomisierung, Datenversand) |
| `apps-script/CODE.gs` | Google Apps Script: nimmt Ergebnisse an, prüft den Zugangscode serverseitig, schreibt ins Google Sheet. **Steht bewusst in der `.gitignore` und wird nicht ins (öffentliche) GitHub-Repo committet**, weil die Datei den Zugangscode enthält. |
| `ANLEITUNG.md` | **Schritt-für-Schritt-Einrichtung** (Google Sheets → Deployment → GitHub Pages → Teilnehmerversand) |

## Schnellstart

Die komplette Einrichtung (ca. 15 Minuten) steht in der [ANLEITUNG.md](ANLEITUNG.md). Kurz:

1. Google Spreadsheet erstellen, Apps Script aus [`apps-script/CODE.gs`](apps-script/CODE.gs) deployen (Zugriff: „Jeder")
2. Web-App-URL oben in [`experiment.js`](experiment.js) bei `SCRIPT_URL` eintragen
3. Auf GitHub pushen und GitHub Pages aktivieren
4. Link + Zugangscode an die Versuchsteilnehmer verschicken
