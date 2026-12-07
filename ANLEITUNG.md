# Anleitung: Hörversuch online stellen

Diese Anleitung führt in vier Abschnitten von den fertig geschriebenen Dateien bis zum verschickbaren Teilnehmer-Link.

**Überblick über die Architektur**

```
Versuchsteilnehmer (Browser)
 │
 │  öffnet Link
 ▼
 GitHub Pages  ── liefert ──►  statische Website (index.html, style.css, experiment.js)
                                 │  Ton & Slider laufen komplett im Browser
                                 │
                                 │  sendet Ergebnisse per HTTPS
                                 ▼
 Google Apps Script (Web-App) ── prüft Zugangscode ──► schreibt Zeilen
                                 ins
                                 ▼
 Google Spreadsheet (eure Auswertungs-Tabelle)
```

---

## 1. Google Spreadsheet und Apps Script einrichten (ca. 10 Minuten)

1. Öffnet [sheets.google.com](https://sheets.google.com) und erstellt ein **leeres Spreadsheet**, z. B. mit dem Namen `Hörversuch Daten`.
2. Kopiert aus der URL die **Spreadsheet-ID**:
   ```
   https://docs.google.com/spreadsheets/d/1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms/edit
                                          ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^  <-- dieser Teil
   ```
3. Im Spreadsheet: Menü **Erweiterungen → Apps Script**. Der Script-Editor öffnet sich in einem neuen Tab.
4. Löscht den Inhalt der Datei `Code.gs` im Editor und fügt den kompletten Inhalt aus [`apps-script/CODE.gs`](apps-script/CODE.gs) ein.
5. Passt oben im Script zwei Zeilen an:
   - `ACCESS_CODE` – euer zentraler Zugangscode, z. B. `'VA-LABOR-2026'` (kann geändert werden)
   - `SHEET_ID` – die in Schritt 2 kopierte Spreadsheet-ID, in Anführungszeichen
6. Speichern (Diskettensymbol oder **Cmd+S**).
7. Optional: führt im Editor die Funktion `testSetup` aus (Auswahlleiste oben → `testSetup` → **Ausführen**) und prüft die Ausführung. Beim ersten Mal müsst ihr Google-Berechtigungen erteilen (Dialog: auf „Erlauben" klicken; die Warnung „Nicht verifizierte App" ist normal → „Erweitert → Zu … gehen").

## 2. Web-App deployen

1. Im Script-Editor: oben rechts **„Bereitstellen" → „Neue Bereitstellung"**.
2. Bei „Typ auswählen" klickt auf das Zahnrad → **„Web-App"**.
3. Wichtig – genau diese Einstellungen:
   - **Ausführen als: `Ich`** (euer Google-Konto)
   - **Zugriff haben: `Jeder`** ← sonst können die Teilnehmer nicht senden!
4. **Bereitstellen** klicken, Berechtigungen erteilen, und die **Web-App-URL** kopieren. Sie sieht so aus:
   ```
   https://script.google.com/macros/s/AKfycb…/exec
   ```

**Test:** Ruft die URL im Browser mit `?action=check&code=EUER-CODE` am Ende auf. Als Antwort muss `{"ok":true}` erscheinen (bei falschem Code `{"ok":false}`).

## 3. Website konfigurieren und auf GitHub Pages veröffentlichen

1. Öffnet [`experiment.js`](experiment.js) und tragt ganz oben bei `SCRIPT_URL` die Web-App-URL aus Abschnitt 2 ein (in Anführungszeichen).
2. Erstellt auf [github.com/new](https://github.com/new) ein **neues, öffentliches Repository**, z. B. `va-laborprojekt1` (ohne README – die Dateien liegen ja schon lokal).
3. In diesem Ordner im Terminal – **wichtig: nur die Website-Dateien adden**, nicht `git add .` (siehe Kasten unten):
   ```bash
   git add .gitignore index.html style.css experiment.js ANLEITUNG.md README.md
   git commit -m "Hörversuch-Website: erster Stand"
   git remote add origin https://github.com/USERNAME/va-laborprojekt1.git
   git branch -M main
   git push -u origin main
   ```

   > **Warum kein `git add .`?** Der Ordner enthält zwei Dateien, die **nicht** veröffentlicht werden dürfen:
   > - `apps-script/CODE.gs` – enthält euren Zugangscode. Die Datei wird über die `.gitignore` vom Commit ausgeschlossen; ihr pflegt sie nur lokal und fügt sie im Google-Script-Editor ein. Falls der Zugangscode jemals in einem (öffentlichen) Repo landet: bei der Einrichtung einfach einen neuen Code wählen.
   > - `Virtual_Acoustics__Laborkonzept_1.pdf` – enthält Namen und Matrikelnummern und wird ebenfalls per `.gitignore` ausgeschlossen.
4. Im Repository auf GitHub: **Settings → Pages** → unter „Build and deployment":
   - Source: **Deploy from a branch**
   - Branch: **main**, Ordner: **/ (root)** → Save
5. Nach 1–2 Minuten ist die Website erreichbar unter:
   ```
   https://USERNAME.github.io/va-laborprojekt1/
   ```

## 4. Testdurchlauf (vor dem Verschicken!)

Öffnet den GitHub-Pages-Link selbst und spielt den Versuch **einmal komplett durch**:

- Zugangscode eingeben → muss freischalten
- Alle 10 Durchgänge mit „Weiter" abschließen
- Danach muss im Google Spreadsheet unter dem Blatt „Daten" **eine Zeile pro Durchgang** erschienen sein

Die Testzeilen könnt ihr anschließend im Spreadsheet löschen.

## 5. Link an die Versuchsteilnehmer verschicken

Schickt pro Teilnehmer z. B. folgende Nachricht:

> Hallo! Für unser Laborprojekt suchen wir Teilnehmer für einen kurzen Hörversuch (ca. 5–10 Minuten). Du brauchst nur Kopfhörer, einen Laptop oder ein Smartphone und einen ruhigen Moment.
>
> **Link:** https://USERNAME.github.io/va-laborprojekt1/
> **Zugangscode:** VA-LABOR-2026
>
> Vielen Dank fürs Mitmachen!

## 6. Ergebnisse auswerten

Das Spreadsheet enthält eine Zeile pro Durchgang mit diesen wichtigsten Spalten:

| Spalte | Bedeutung |
|---|---|
| `t_ref (ms)` | Dauer des Referenztons (100–1000 ms) |
| `Faktor (t_v / t_ref)` | eingestelltes Verhältnis – eure Messgröße |
| `t_v (ms)` | eingestellte Vergleichsdauer in Millisekunden |
| `Slider-Anpassungen` | Qualitätsindikator (0 Anpassungen = nicht aktiv eingestellt) |
| `Dauer Durchgang (ms)` | Zeit pro Durchgang (Qualitätsindikator) |

Für die Forschungsfrage: pro `t_ref` den Mittelwert des **Faktors** über alle Teilnehmer bilden (Ausreißer-Check anhand der Anpassungen/Dauer) und Faktor gegen `t_ref` auftragen. Laut Buch liegt der Wert bei kurzen Tönen bei ≈ 2,6; eure Erwartung ist die Annäherung an 2,0 mit wachsender Referenzdauer.

---

## Hinweise und Grenzen

- **Mehrfachteilnahme:** Der zentrale Code verhindert nicht, dass dieselbe Person mehrfach teilnimmt. Falls das relevant ist: Teilnehmer persönlich auffordern, nur einmal teilzunehmen, und beim Auswerten auf doppelte `Teilnehmer-ID` achten. Auch der „Erneut senden"-Button im Fehlerfall kann bei verlorener Server-Antwort doppelte Zeilen erzeugen – prüft daher pro `Teilnehmer-ID`, ob mehr als ein 10-Zeilen-Block mit identischem `Versuchsstart` existiert, und entfernt Duplikate.
- **Gerätekalibrierung:** Die Töne werden auf jedem Gerät mit derselben digitalen Amplitude erzeugt; die tatsächliche Lautstärke hängt vom Endgerät ab. Für den Versuch ist das unkritisch (es geht um Dauerwahrnehmung, nicht Lautstärke), aber im Bericht erwähnen.
- **Datenschutz:** Die Daten laufen über Google (Apps Script + Spreadsheet). Es werden keine personenbezogenen Daten außer einem zufälligen Code und dem Browser-User-Agent gespeichert – je nach Kursvorgaben ggf. mit dem Dozenten kurz klären.
- **Offline-Fallback:** Sollte das Senden fehlschlagen (z. B. Netzwerkfehler), bietet die Website den Teilnehmern einen JSON-Download an, den sie euch per Mail schicken können.
