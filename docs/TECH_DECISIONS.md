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
- Netzwerk: CSP `connect-src 'self'` plus Request-Filter im Hauptprozess. MediaPipe versucht Telemetrie an einen Google-Host zu senden. Das wird blockiert. Die einzige Ausnahme ist die Update-Prüfung (Abschnitt „Update-Prüfung“): Anfragen des Hauptprozesses (ohne webContents) dürfen GitHub-Release-Hosts per https erreichen, Fenster nie (`electron/request-policy.ts`).
- ~~Erkennung läuft im Prototyp im selben Renderer wie die Debug-Ansicht.~~ Überholt durch die Meilenstein-2-Entscheidung „Ein Engine-Host“ (siehe unten).
- Modelle werden einmalig per Skript geladen (SHA-256 in `assets/models/SHA256SUMS`), sind nicht im Git und werden mit der App gebündelt.
- TypeScript 6.0.3: Angular 22.3 und typescript-eslint 8.74 verlangen kleiner als 6.1.
- macOS-Paket ist ad-hoc signiert (`identity: "-"`). Ohne Signatur wäre die durch die Info.plist-Änderung ungültige Signatur ein Startrisiko auf Apple Silicon.

## Meilenstein-2-Entscheidungen
- Standard-Schwelle 0,2 (vorher 0,25, vom Nutzer nachkalibriert). Bestehende gespeicherte Werte bleiben gültig, nur neue Installationen starten mit 0,2. Bereich 0,1 bis 1,0.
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
- Speicher: `electron-store` hält validierte Einstellungen, gelesen über `sanitizeSettings`, und den Erinnerungszähler in einer eigenen Datei (`reminder-counter.json`), gelesen über `sanitizeReminderCounter`. Kein Bildmaterial. Zur Zählerdatei gehört zusätzlich ein stündlicher Verlauf (siehe Statistik).
- Erinnerungszähler: Gespeichert werden nur eine Gesamtzahl und der lokale Kalendertag (`YYYY-MM-DD`) der ersten gezählten Erinnerung, keine Zeitstempel einzelner Ereignisse, nichts wird gesendet. Reine Logik in `core/reminder-counter.ts` (Zählen, Zurücksetzen, Bereinigen, Zählregel). Gezählt wird im Hauptprozess in `showReminder`, einmal pro tatsächlich ausgelöstem Hinweis aus der Erkennung (auch beim Overlay-Fallback der Benachrichtigung). Nicht gezählt werden „Hinweis testen“ und Hinweise in Ruhezeiten. Eigene Datei statt Einstellungen, damit Einstellungs-Patches den Zähler nie überschreiben können und das Zurücksetzen unabhängig ist. IPC: `counter:get`/`counter:reset` nur für das Einstellungsfenster, Änderungen kommen per Push (`counter:changed`) in Fenster und Tray-Menü; Erkennungs-, Debug- und Overlay-Fenster können den Zähler nicht schreiben. Der Text sagt ehrlich „so oft wurde erinnert“, nie „so oft wurde Knabbern verhindert“.
- Statistik: Seite „Statistiken“ in den Einstellungen, Tray-Eintrag „Statistiken …“ öffnet sie direkt (`openSettingsWindow(page)`, URL-Parameter `page` oder Push `window:navigate`). Daten: dieselbe Datei `reminder-counter.json`, erweitert um `days: { "YYYY-MM-DD": [24 Stundenzähler] }` (lokaler Tag, nur Tage mit mindestens einer Erinnerung). Gespeichert werden nur Zählwerte pro Stunde, keine Einzelzeitstempel, keine Minuten oder Sekunden, nichts wird gesendet. Aufbewahrung 1096 Tage (`HISTORY_RETENTION_DAYS`), rollierend bereinigt; Zurücksetzen löscht Zähler und Verlauf. Migration: alte Dateien `{ total, since }` ohne `days` werden einmalig zurückgesetzt (`isLegacyReminderData`), weil ihre Erinnerungen weder Tag noch Stunde haben und Gesamtzähler und Verlauf sonst nie übereinstimmen würden. Danach ist der Gesamtzähler immer mindestens die Summe des Verlaufs (nur die Aufbewahrungsfrist kann ihn darüber heben). Die Datei hat bewusst keine electron-store-`defaults`, sonst würde ein leeres `days` eingemischt und die Erkennung der alten Datei verhindert. `counter:get`/`counter:changed` liefern weiter nur `{ total, since }`, der Verlauf kommt über `stats:get` (nur Einstellungsfenster, kein Schreibkanal). Reine Logik und Tests in `core/reminder-stats.ts`. Diagramm: eigenes SVG ohne Bibliothek (kleiner Bedarf, keine zusätzliche Angriffsfläche, volle Kontrolle über Tokens, Forced Colors und Textalternative), Balken plus gleitender 7-Tage-Durchschnitt, `role="img"` mit Name und Beschreibung, daneben immer die vollständige Datentabelle. Standard: letzte 30 Tage, Auflösung Tag (Tag nur bis 366 Tage, sonst Monat). Trend: zweite gegen erste Zeitraumhälfte ab 14 Tagen, ±10 % gelten als ähnlich. Der Wert misst Erinnerungen, nicht verhindertes Knabbern.
## Kameraauswahl
- Einstellung `cameraDeviceId` (leer = „Automatische Auswahl“, Systemstandard; Standardwert). Gespeichert wird die opake `deviceId` aus `enumerateDevices`, über `sanitizeCameraDeviceId` validiert (String, höchstens 512 Zeichen, keine Steuerzeichen, sonst automatisch). Die ID ist pro Ursprung stabil; Einstellungs- und Erkennungsfenster teilen `app://`, daher passt dieselbe ID in beiden.
- Fehlt die gemerkte Kamera, nutzt die Erkennung die Standardkamera, ohne die Einstellung zu löschen. Sobald die Kamera zurück ist, wird sie wieder verwendet. Die Einstellungsliste zeigt sie dann als „Gemerkte Kamera (nicht verfügbar)“, damit die Auswahl sichtbar bleibt. Reine Logik in `core/src/camera-selection.ts` (`resolveCameraTarget`).
- Wechsel der Standardkamera: Ein laufender Host lauscht auf `devicechange` und prüft nur, wenn sich die Kameraliste (Reihenfolge eingeschlossen, `cameraListSignature`) ändert. In „Automatisch“ wird der Standard nicht aus der Listenreihenfolge geraten (die ist je Betriebssystem unterschiedlich), sondern mit `getUserMedia` ohne `deviceId` geöffnet und die `deviceId` des Tracks verglichen. Gleich = Probe schließen, anders = umschalten. Der neue Stream wird vor dem alten geöffnet, ein fehlgeschlagener Wechsel behält die laufende Kamera. Ist die aktive Kamera weg und keine andere öffnet, meldet der Host den Kamerafehler `not-found`.
- Debug-Fenster: Dort lässt sich die aktive Kamera direkt wechseln. Die Wahl ist ein reiner Sitzungs-Override im `EngineHostService` (`setCameraOverride`), gilt nur für dieses Fenster, wird nie in die Einstellungen geschrieben und beim Schließen verworfen. Solange sie gesetzt ist, überstimmt sie spätere `settings`-Befehle von main; ohne Override gilt die gespeicherte Einstellung.
- Bekannte Grenze: Ändert sich nur der Systemstandard, ohne dass Chromium `devicechange` auslöst oder die Liste umsortiert, wird das erst beim nächsten Start oder Einstellungswechsel bemerkt.
## Kamera nach Ruhezustand (Issue #18)
- Ursache: Beim Zuklappen beendet macOS den Kamera-Track, `devicechange` löst im versteckten Erkennungsfenster ein `getUserMedia` aus, während der Mac schläft. Dieser Aufruf wird nie erfüllt oder abgelehnt, und Chromium bedient `getUserMedia` pro Frame nacheinander. Jeder spätere Aufruf im selben Renderer hängt deshalb ebenfalls, auch nach Stopp und Start. Das Debug-Fenster (eigener Renderer) funktioniert weiter. Nur ein neuer Renderer hilft.
- Halten bei Ruhezustand und Sperre (`electron/recovery.ts`, `PowerHold`): `suspend` und `lock-screen` stoppen die Hosts (Zustand „pausiert“), sodass im Ruhezustand kein `getUserMedia` mehr läuft. Neu gestartet wird nur, wenn die Überwachung vorher aktiv war, und erst wenn `resume` und `unlock-screen` beide durch sind (macOS meldet `suspend`, dann `lock-screen`, und `resume` vor `unlock-screen`). Start, Pause oder Stopp durch den Nutzer verwerfen einen geplanten Neustart. Der Neustart läuft über den normalen Startweg mit Einwilligungs- und OS-Prüfung.
- Wartezeit nach `resume`/`unlock`: 2 s (`RESUME_DELAY_MS`). Nach dem Aufwachen braucht macOS einen Moment, bis die Kamera wieder aufgezählt wird. Ein zu früher Start liefe in genau den Zustand, der den Fehler ausgelöst hat. 2 s ist kaum spürbar, weil der Nutzer nach dem Aufklappen ohnehin erst entsperrt.
- Start-Watchdog in main (`StartWatchdog`): Meldet ein Host nach dem Startbefehl nicht binnen 30 s `running` oder `error`, wird das versteckte Fenster neu erzeugt (`recreateDetectorWindow`) und der Start einmal wiederholt, danach meldet main einen Kamerafehler (`other`). 30 s decken Modell-Laden plus die Timeouts im Renderer (8 s + 5 s) mit Reserve auch auf langsamen Rechnern ab, ohne dass der Nutzer ewig auf einen Fehler wartet. Das alte Fenster wird sofort aus der Rollen-Registry entfernt, damit seine späten Meldungen und sein Schließen ignoriert werden. Nach dem Aufgeben bekommt der nächste manuelle Start ebenfalls einen frischen Renderer. Ist das Debug-Fenster der Host, wird nicht neu erzeugt, sondern der Fehler gemeldet.
- Timeouts im Renderer (`withTimeout` in `camera-session.ts`): `getUserMedia` 8 s, `video.play()` 5 s. Normal dauern beide unter einer Sekunde (gemessen ca. 40 ms). Ein Timeout wird zum `TimeoutError`. Ein Stream, der erst nach dem Timeout eintrifft, wird sofort geschlossen. Meldet der Host einen `TimeoutError` der Kamera, gilt der Renderer als blockiert: main ersetzt das Fenster und nutzt dafür denselben Wiederholungs-Versuch wie der Watchdog.
- `ended` des aktiven Tracks: `CameraSession` meldet das Ende, `DetectionService` prüft die Kamera nach 500 ms erneut (`reconcileCamera`, auch wenn die Geräteliste gleich blieb, weil der beendete Track seine `deviceId` behält). Die Verzögerung gibt einem schon unterwegs befindlichen `stop` aus main Vorrang vor einem neuen `getUserMedia`. Lässt sich keine Kamera öffnen, meldet der Host einen Kamerafehler statt „Kamera an“.
- Reconcile-Zustand: `stop()` setzt `reconciling` und `reconcileAgain` zurück, damit spätere `devicechange`-Ereignisse nicht verschluckt werden. `CameraSession` zählt Generationen: Ein Start oder Reconcile, der nach `stop()` fertig wird, schließt seinen Stream selbst.
- Nicht Teil dieser Entscheidung: dauerhaftes Logging in Datei.
## Veröffentlichung (GitHub)
- Zielrepo: `https://github.com/k9n-dev/nail-cue` (Org `k9n-dev`, vom Nutzer bestätigt, öffentlich). Website: `https://nailcue.k9n.dev` (GitHub Pages mit eigener Domain). Einzige Quelle ist `repository` in `package.json`; electron-builder leitet daraus das Publish-Ziel ab.
- Verteilung: GitHub Releases (manueller Download), Homebrew-Cask und Scoop über eigene Tap/Bucket-Repos, winget nur manuell ausgelöst. Keine Stores.
- macOS: getrennte Artefakte für `arm64` und `x64` (dmg + zip), kein Universal-Build. Es gibt keine nativen Module, ein Universal-Build würde nur den Download verdoppeln. Signatur bleibt ad-hoc (`identity: "-"`), keine Notarisierung (kein Apple-Developer-Konto für 99 EUR). Die README erklärt die Gatekeeper-Schritte.
- Windows: NSIS für x64 und arm64 (arm64 ungeprüft), unsigniert, SmartScreen-Hinweis in der README. Linux: AppImage und deb, nur x64.
- Artefaktnamen: `NailCue-${version}-${os}-${arch}.${ext}` für alle Ziele.
- Release-Auslösung: Changesets (`@changesets/cli`, exakt gepinnt). PRs bringen eine Changeset-Datei (`pnpm changeset`); `changesets.yml` hält auf `main` einen PR „chore: version packages“ aktuell (hebt `package.json` an, schreibt `CHANGELOG.md`). Das Mergen dieses PRs ist die Release-Entscheidung: der Workflow setzt den Tag `v<version>` (`changeset git-tag`) und ruft `release.yml` direkt als wiederverwendbaren Workflow (`workflow_call`) auf. Grund: Tags, Releases und PRs mit dem Standard-`GITHUB_TOKEN` starten keine anderen Workflows; ein Tag-Trigger würde also nie feuern. `release.yml` startet zusätzlich bei Tag-Push `v*` und per `workflow_dispatch` (manuell, erstes Release 0.1.0) und prüft in jedem Fall Tag == `v` + Version in `package.json` und Commit auf `main`.
- Changesets-Details: `privatePackages: { version: true, tag: true }`, weil das Paket `private` ist; der Standard-Changelog-Generator (`@changesets/changelog-github` brächte nur PR-Links, einen Token beim Versionieren und eine Abhängigkeit mehr); die Action legt keine eigenen GitHub Releases an (`create-github-releases: false`), das Release mit den Installern erzeugt `release.yml` und nimmt den CHANGELOG-Eintrag der Version als Notizen (sonst generierte Notizen). Die Version des Wurzelpakets steht nicht in `pnpm-lock.yaml`, `--frozen-lockfile` bleibt nach dem Versionssprung gültig. Tag und Release laufen erst, wenn die Repository-Variable `RELEASE_AUTOMATION` auf `true` steht (nach dem ersten, manuellen Release).
- Optionaler Secret `CHANGESETS_TOKEN` (fein granulares PAT): Mit `GITHUB_TOKEN` startet auf dem Version-PR kein CI; mit dem PAT schon, und der Tag-Push startet `release.yml` selbst (der direkte Aufruf entfällt dann, um ein doppeltes Release zu vermeiden). Ohne PAT: PR schließen und wieder öffnen oder als Admin mergen.
- Schutzregeln als Ruleset-JSON in `.github/rulesets/` (Branch `main`: PR-Pflicht ohne Pflicht-Review, CI-Checks Pflicht, lineare Historie, kein Force-Push/Löschen, Admin-Bypass nur per PR; Tags `v*`: nicht verschiebbar oder löschbar). Die Tag-Erstellung ist bewusst nicht beschränkt, weil `GITHUB_TOKEN` nicht auf die Bypass-Liste kann; `release.yml` lehnt unpassende Tags ab.
- `appId` `de.nailcue.app` ist vom Nutzer bestätigt. Eine spätere Änderung ändert Autostart-Eintrag, Windows-Startmenü-Identität und Einstellungsordner; `app.setAppUserModelId` in `electron/main.ts` muss denselben Wert tragen.
- Lizenz der Press-Kit-Dateien: vorläufig MIT wie der Code (siehe `NOTICE`), vom Nutzer zu bestätigen.

## Update-Prüfung
- Modus je Plattform (`decideUpdateMode` in `core/src/update-check.ts`): Windows (NSIS) und Linux-AppImage (`APPIMAGE` gesetzt) = `auto` mit `electron-updater` (Download im Hintergrund, Installation beim Beenden, ohne Dialog). macOS und Linux-deb = `notify`: ein GET auf `https://api.github.com/repos/<owner>/<repo>/releases/latest` mit Node-`fetch` aus dem Hauptprozess, ohne Anmeldung, Timeout 15 s, Version wird mit `app.getVersion()` verglichen, Ergebnis nur als Status in den Einstellungen. Nicht verpackte Läufe und abgeschaltete Einstellung = `off`, ohne jeden Netzwerkzugriff.
- macOS bleibt bei `notify`, weil Auto-Update dort eine signierte App braucht. Quellen (geprüft am 01.12.2026): Electron-Doku zu `autoUpdater` („Your application must be signed for automatic updates on macOS. This is a requirement of Squirrel.Mac.“, https://www.electronjs.org/docs/latest/api/auto-updater) und electron-builder-Doku zu Auto Update (https://www.electron.build/v26/docs/features/auto-update/, „macOS application must be signed in order for auto updating to work“). Eine ad-hoc-Signatur reicht nicht: Squirrel.Mac prüft das Update gegen die Designated Requirement der installierten App, und die ist bei ad-hoc an den cdhash genau dieses Builds gebunden (Fallbeispiel: https://github.com/musistudio/claude-code-router/issues/1667, nur als Hinweis, nicht selbst geprüft). Das gilt wieder neu, falls später mit Developer ID signiert wird.
- Die Antwort der GitHub-API ist nicht vertrauenswürdig und wird mit `parseLatestRelease` geprüft (gültiger Versions-Tag, `html_url` nur unter `<repo>/releases/`, keine Drafts oder Prereleases). Die Release-Seite öffnet der Hauptprozess selbst aus seinem Status, der Renderer übergibt nie eine URL.
- Netzwerk-Erlaubnisliste: `isRequestAllowed(url, fromRenderer)` in `electron/request-policy.ts`. Fenster (Anfragen mit `webContentsId`) dürfen nur `app|devtools|data|blob|chrome-extension`. Anfragen des Hauptprozesses dürfen zusätzlich per https `api.github.com`, `github.com`, `objects.githubusercontent.com` und `release-assets.githubusercontent.com` erreichen. Die CSP bleibt unverändert (`connect-src 'self'`).
- Einstellung `checkForUpdates` (Standard an), IPC `update:status`, `update:check`, `update:openRelease` nur für die Rolle `settings`, Ereignis `update:statusChanged`. Erste Prüfung nach ca. 30 s, danach alle 24 h; Ausschalten stoppt die Timer sofort.
- Das Repo (`__NAILCUE_REPO_URL__`) wird beim Bauen aus `repository` in `package.json` per esbuild `define` eingesetzt.
