# NailCue – Technische Entscheidungen

Stand: 30.11.2026. Ersetzt den bisherigen Swift/SwiftUI-Prototyp.

## Rahmenbedingungen

- Plattformen: macOS und Windows. Linux optional, die Architektur soll es nicht verhindern.
- Keine laufenden Kosten: kein Server, keine Cloud-API, kein bezahltes Modell. Alles läuft lokal.
- Nur Open-Source-Bausteine mit freien Lizenzen (MIT, Apache 2.0).
- Kamerabilder bleiben im Arbeitsspeicher. Sie werden weder gespeichert noch übertragen.
- Keine Aussage über zuverlässige Erkennung, solange sie nicht gemessen wurde.
- Verteilung: erst nur für den Eigengebrauch, später als Download, zuletzt eventuell über App-Stores.

## Stack

| Bereich | Entscheidung | Lizenz |
|---|---|---|
| Laufzeit | Electron (Node.js im Hauptprozess, Chromium im Renderer) | MIT |
| Sprache | TypeScript | Apache 2.0 |
| Paketmanager | pnpm | MIT |
| UI (Einstellungen, Onboarding) | Angular (standalone components, signals) | MIT |
| Hand-/Gesichtserkennung | `@mediapipe/tasks-vision`: HandLandmarker + FaceLandmarker | Apache 2.0 |
| Einstellungen | `electron-store` | MIT |
| Tests | Vitest für die reine Logik | MIT |
| Paketierung | electron-builder (dmg, nsis, optional AppImage) | MIT |

### Warum Electron statt Tauri

- Electron bringt überall dasselbe Chromium mit. Kamera (`getUserMedia`), WebGL und WASM verhalten sich damit auf allen Plattformen gleich. Das ist für MediaPipe entscheidend.
- Tauri nutzt die Webview des Systems: WKWebView, WebView2, WebKitGTK. Kamera und Leistung unterscheiden sich je nach System, Linux ist hier am unsichersten. Außerdem ist das Backend in Rust und nicht in Node.js.
- Nachteil von Electron: größerer Download und mehr RAM. Für ein Tray-Tool ist das vertretbar.

### Warum Angular passt

Der Renderer ist eine normale Web-App. Angular baut mit dem Angular CLI (esbuild) nach `dist/`, und Electron lädt das Ergebnis. Electron Forge hat keine gute Angular-Vorlage, deshalb übernimmt electron-builder die Paketierung. Die Erkennung selbst läuft ohne Angular, damit sie schlank bleibt.

## Architektur (Entwurf)

```
electron/   Hauptprozess (aufgeteilt in windows, tray, monitoring, reminders, settings-store, ipc, ipc-guard):
            Tray, Fenster, Berechtigungen, Benachrichtigungen, Settings
            preload: schmale, typisierte IPC-Brücke (contextIsolation an, nodeIntegration aus)
ui/src/app/detector-host/  verstecktes Fenster: Kamera -> MediaPipe -> Merkmale -> Pipeline
core/       reine TS-Logik ohne Electron/DOM: Zustandsautomat, Cooldown, Ruhezeiten,
            Heuristik. Getestet mit Vitest.
ui/         Angular-App: Onboarding/Einwilligung, Einstellungen, Status, Datenschutz
assets/     Icons, Texte DE/EN aus NailCue_Press_Kit
```

- Die MediaPipe-Modelle (`.task`) und WASM-Dateien werden mit der App ausgeliefert. Es gibt keinen Download von einem CDN zur Laufzeit.
- Das Erkennungsfenster setzt `backgroundThrottling: false`, sonst bremst Chromium die Analyse im Hintergrund aus.
- Die Kamera läuft mit etwa 320×240 bei 5–10 fps, um die CPU-Last zu begrenzen. Pause und Stop beenden den Stream vollständig, damit die Kamera-LED ausgeht.
- Der Detektor ist hinter einer Schnittstelle gekapselt, damit Stufe 2 die Heuristik ersetzen kann.

## Erkennung

### Stufe 1 – Heuristik (aktuelles Ziel)

Merkmale pro Frame:

- Kleinster Abstand der Fingerspitzen (Landmarks 4, 8, 12, 16, 20) zur Mundmitte, normiert auf die Gesichtsgröße (z. B. den Augenabstand).
- Annäherung: Der Abstand nimmt über die letzten Frames ab.
- Verweildauer: Die Hand bleibt nahe am Mund, Schwellwert einstellbar (z. B. 1,5 s).
- Verdeckung: Wenn FaceLandmarker den Mund verliert, weil die Hand davor ist, gilt die zuletzt bekannte Mundposition für kurze Zeit weiter.

Der zeitliche Zustandsautomat sorgt für Entprellung, einen Schwellwert und einen Cooldown. Ruhezeiten unterdrücken Erinnerungen zu eingestellten Zeiten. Konzept und Testfälle stammen aus dem Swift-Prototyp, inklusive Ruhezeiten über Mitternacht.

Grenzen: Die Heuristik kann Knabbern kaum von Kinn-Aufstützen, Trinken, Essen oder Nase-Kratzen unterscheiden. Die App kommuniziert das ehrlich.

### Stufe 2 – Gelerntes Modell (späterer Ausbau)

- Optional und nur mit ausdrücklicher Zustimmung sammelt die App lokal Sequenzen von Landmark-Koordinaten. Das sind nur Zahlen, keine Bilder.
- Die Beschriftung geschieht per Klick, z. B. bei einer Erinnerung: „war Knabbern“ oder „Fehlalarm“.
- Darauf wird ein kleiner Sequenz-Klassifikator trainiert, etwa ein GRU- oder 1D-CNN-Netz. Training lokal, mit TensorFlow.js oder PyTorch mit ONNX-Export.
- Inferenz im Renderer mit TensorFlow.js oder ONNX Runtime Web, ebenfalls lokal und kostenlos.
- Precision und Recall werden auf getrennten Testdaten gemessen, bevor die App etwas über die Erkennungsqualität aussagt.

## Kosten und Verteilung

Software, Modelle und Betrieb kosten nichts. Kosten entstehen nur bei der Signierung für die öffentliche Verteilung:

- macOS: Für Eigengebrauch reicht eine ad-hoc-signierte App. Eine notarisierte Download-Version oder der Mac App Store braucht das Apple Developer Program, aktuell 99 USD pro Jahr.
- Windows: Unsigniert funktioniert die App, SmartScreen warnt aber. Signieren kostet ebenfalls, etwa über ein Zertifikat oder Azure Trusted Signing. Für Open-Source-Projekte gibt es teils kostenlose Angebote, z. B. SignPath Foundation.
- Linux: AppImage oder Flatpak, keine Kosten.

## Übernahme aus dem Swift-Prototyp

- `NailCue_Press_Kit/` mit Icon, Markenfarben, Store-Texten und Screenshots als Vorlage.
- Texte DE/EN, Datenschutz-Aussagen und Wording-Presets.
- Konzept von Zustandsautomat, Ruhezeiten und Cooldown, inklusive Testfällen.

Der Swift-Code selbst wird nicht weiterverwendet.

## Erster Meilenstein: Prototyp

Ein Electron-Fenster zeigt das Kamerabild mit den eingezeichneten Hand- und Mund-Landmarks und dem normierten Abstand live. Damit lässt sich am echten Schreibtisch prüfen, wie gut die Heuristik trennt, bevor Tray, Einstellungen und Erinnerungen gebaut werden.
## Meilenstein-1-Entscheidungen
- Paketmanager: pnpm mit `nodeLinker: hoisted` (electron-builder) und `allowBuilds` nur für Electron, esbuild und die nötigen nativen Helfer. Versionen sind exakt gepinnt, `pnpm-lock.yaml` wird eingecheckt.
- Build: Angular CLI (`@angular/build:application`) baut die UI nach `dist/ui/browser`. Hauptprozess und Preload werden mit esbuild zu CommonJS gebündelt (`dist/electron/*.cjs`), weil `electron-store` 12 reines ESM ist und ein sandboxed Preload CJS braucht. Alle Laufzeit-Pakete sind daher `devDependencies`, das Paket enthält nur `dist/`.
- Laden der UI über ein eigenes `app://`-Protokoll statt `file://`, damit WASM und Modelle per `fetch` mit korrektem MIME-Typ geladen werden und die CSP wie im Release gilt.
- Netzwerk: CSP `connect-src 'self'` plus Request-Filter im Hauptprozess. MediaPipe versucht Telemetrie an einen Google-Host zu senden. Das wird blockiert.
- ~~Erkennung läuft im Prototyp im selben Renderer wie die Debug-Ansicht.~~ Überholt durch die Meilenstein-2-Entscheidung „Ein Engine-Host“ (siehe unten).
- Modelle werden einmalig per Skript geladen (SHA-256 in `assets/models/SHA256SUMS`), sind nicht im Git und werden mit der App gebündelt.
- TypeScript 6.0.3: Angular 22.3 und typescript-eslint 8.74 verlangen kleiner als 6.1.
- macOS-Paket ist ad-hoc signiert (`identity: "-"`). Ohne Signatur wäre die durch die Info.plist-Änderung ungültige Signatur ein Startrisiko auf Apple Silicon.

## Meilenstein-2-Entscheidungen
- Standard-Schwelle 0,25 (vom Nutzer getestet). Bestehende gespeicherte Werte bleiben gültig, nur neue Installationen starten mit 0,25. Bereich 0,1 bis 1,0.
- Lizenz: MIT (`LICENSE`, `package.json`).
- Erinnerung: Overlay (Standard, rahmenlos, `focusable: false`, 8 s, unabhängig von „Nicht stören“ und ohne OS-Berechtigung) und optional System-Benachrichtigung (`silent`). Das Overlay ist per Tastatur nicht schließbar; die Benachrichtigung ist die Alternative für Hilfstechnik.
- Ein Engine-Host zur Zeit: Das versteckte Erkennungsfenster oder die Debug-Ansicht besitzt die Kamera, der Hauptprozess schaltet um. Dieselbe Angular-`DetectionService`-Logik läuft in beiden. Zwischen Fenstern gehen nur Zahlen und Status über IPC, nie Frames.
- Overlay-Position und Freigabe (Follow-up): Position standardmäßig beim Mauszeiger (`screen.getCursorScreenPoint` + Display mit dem Zeiger, reine Logik in `core/overlay-position.ts`, auf `workArea` begrenzt, bei Platzmangel auf die andere Seite des Zeigers gespiegelt), Alternative feste Ecke. Berechnung bei jedem Hinweis, `showInactive()` ohne Fokus. Systembenachrichtigungen sind nicht positionierbar, daher bleibt das Overlay der Standard.
- Bildschirmfreigabe: Es gibt keine verlässliche plattformübergreifende Erkennung, daher bewusst keine. Stattdessen `BrowserWindow.setContentProtection(true)` für alle NailCue-Fenster, also Einstellungen, Debug-Ansicht (Kamerabild!) und Overlay (Einstellung `excludeWindowsFromCapture`, Standard an, abschaltbar, wirkt sofort; migriert aus `excludeOverlayFromCapture`). Gleicher Mechanismus wie bei Passwortmanagern (macOS `NSWindowSharingNone`, Windows `WDA_EXCLUDEFROMCAPTURE`). Nebeneffekt: auch eigene Screenshots zeigen die Fenster nicht, für Fehlerberichte abschalten. Bekannte Grenze: Auf neueren macOS-Versionen kann ScreenCaptureKit-basierte Aufnahme das ignorieren; Best Effort, vom Nutzer in Teams/Zoom zu prüfen. Systembenachrichtigungen unterliegen den OS-eigenen Einstellungen zur Bildschirmfreigabe.
- Standardtext: Preset `fingers` (humorvoll, freundlich, mit Emoji, ohne Beschämung oder medizinische Aussage) ist neuer Standard; gespeicherte Auswahl bleibt erhalten (Migration über `sanitizeSettings`, fehlende neue Felder bekommen Defaults). Ein leerer eigener Text fällt auf diesen Standard zurück. Die Bedeutung steckt im Text, das Emoji ist nur Beiwerk.
- IPC-Absenderprüfung: Der Hauptprozess führt eine Registry `webContents.id -> Rolle` (`settings | detector | debug | overlay`), vergeben beim Erzeugen des Fensters, nie vom Renderer. Ein reines Modul `isTrustedSender` verlangt Hauptframe, `originOf(url) === APP_ORIGIN` und erlaubte Rolle je Kanal. `URL.origin` wird für `app://` nie verwendet (liefert `null`), nur `originOf`.
- Tray-Symbole werden im Code erzeugt (`renderTrayBitmap`, BGRA), keine Binärdateien. Der Zustand zeigt sich an der Form (Scheibe, zwei Balken, Ring). macOS nutzt ein Template-Image.
- Dock/Taskleiste: `LSUIElement: true` und `app.dock?.hide()`; das Erkennungsfenster hat `skipTaskbar`. `window-all-closed` beendet die App nicht.
- Autostart (`setLoginItemSettings`) nur in der paketierten App, startet nie die Kamera. Die Einstellung wird auch sonst gespeichert, die UI sagt, ob sie wirksam wurde.
- Pipeline: Beobachtungs-Konfidenz = Nähe-Score `clamp(1 - Abstand / (2 * Schwelle))`; Zustandsautomat mit Schwelle 0,5 und Hysterese 0,1. Verweildauer ist die Bestätigungsdauer, Cooldown in Sekunden (5–3600, Standard 10 s; ältere Einstellungen in Minuten werden einmalig migriert). In Ruhezeiten wird der Automat zurückgesetzt und nicht gefüttert, es wird kein Cooldown verbraucht. Zeitbasis `performance.now()`.
- Kamerafehler: reine Funktion `classifyCameraError` ergibt `os-blocked`, `app-blocked`, `not-found`, `in-use` oder `other`. Der Hauptprozess prüft den OS-Zugriff vor dem Start, bei `denied|restricted` startet der Host nicht.
- Kamera: ideal 320×240, 8 fps (max. 10). Analyse höchstens 8 fps. Die Schleife nutzt `setTimeout`, weil das versteckte Fenster keine Video-Frame-Callbacks garantiert.
- Speicher: `electron-store` hält validierte Einstellungen, gelesen über `sanitizeSettings`, und den Erinnerungszähler in einer eigenen Datei (`reminder-counter.json`), gelesen über `sanitizeReminderCounter`. Kein Bildmaterial, kein Verlauf.
- Erinnerungszähler: Gespeichert werden nur eine Gesamtzahl und der lokale Kalendertag (`YYYY-MM-DD`) der ersten gezählten Erinnerung, keine Zeitstempel einzelner Ereignisse, nichts wird gesendet. Reine Logik in `core/reminder-counter.ts` (Zählen, Zurücksetzen, Bereinigen, Zählregel). Gezählt wird im Hauptprozess in `showReminder`, einmal pro tatsächlich ausgelöstem Hinweis aus der Erkennung (auch beim Overlay-Fallback der Benachrichtigung). Nicht gezählt werden „Hinweis testen“ und Hinweise in Ruhezeiten. Eigene Datei statt Einstellungen, damit Einstellungs-Patches den Zähler nie überschreiben können und das Zurücksetzen unabhängig ist. IPC: `counter:get`/`counter:reset` nur für das Einstellungsfenster, Änderungen kommen per Push (`counter:changed`) in Fenster und Tray-Menü; Erkennungs-, Debug- und Overlay-Fenster können den Zähler nicht schreiben. Der Text sagt ehrlich „so oft wurde erinnert“, nie „so oft wurde Knabbern verhindert“. Offen: Tages-/Wochenstatistik (bräuchte pro Tag eine Zahl, also eine kleine Historie).
