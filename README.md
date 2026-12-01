# NailCue

*Catch the habit. Break the cycle.*

NailCue ist ein sanfter Begleiter für mehr Bewusstheit beim Nägelkauen und Knibbeln. Die App nutzt mit deiner Zustimmung die Kamera, um zu erkennen, ob sich eine Hand dem Mund nähert. Sie ist ein Hilfsmittel zur Selbstwahrnehmung, kein Medizinprodukt.

**Stand: Meilenstein 2.** NailCue läuft als Tray-App im Hintergrund, erkennt per Kamera eine Hand nahe am Mund und zeigt dann eine dezente, schließbare Erinnerung. Einstellungen, Datenschutz-Seite und eine Debug-Ansicht mit Kamerabild und Landmarks sind vorhanden. Die Erkennung bleibt eine unkalibrierte Heuristik (siehe unten).

## Bedienung (Tray)

- Beim Start erscheint nur das Tray-Symbol. Die Kamera startet **nie automatisch**, auch nicht beim Autostart.
- Beim ersten Start öffnet sich das Einstellungsfenster mit der Einwilligung. Ohne Einwilligung öffnet „Start“ im Tray ebenfalls dieses Fenster.
- Tray-Menü: Statuszeile, Start (bzw. Fortsetzen), Pause, Stopp, Einstellungen, Debug-Ansicht, Beenden.
- Pause und Stopp beenden beide alle Kamera-Tracks. Der Unterschied ist nur die Beschriftung (Fortsetzen oder Start).
- Der Zustand ist am Symbol an der Form erkennbar (Scheibe = läuft, zwei Balken = pausiert, Ring = aus) und steht zusätzlich als Text im Tooltip und im Menü.
- Schließen eines Fensters beendet die App nicht. Beenden nur über das Tray-Menü.
- Linux: Das Tray braucht eine Desktop-Umgebung mit AppIndicator-Unterstützung.

## Einstellungen

- Empfindlichkeit (Schwelle, Standard 0,25), Verweildauer (Standard 1,5 s), Pause zwischen Erinnerungen (Cooldown in Sekunden, 5 bis 3600, Standard 10 s). Ältere Einstellungen in Minuten werden beim ersten Start umgerechnet; der alte Standard (10 Minuten, Text „Kurze Pause?“) wird dabei auf den neuen Standard gesetzt.
- Ruhezeiten (Standard 22:00 bis 07:00, auch über Mitternacht, standardmäßig aus). In Ruhezeiten wird nichts ausgewertet und kein Cooldown verbraucht.
- Erinnerungsstil und Wortlaut: Voreinstellungen (Standard: „Psst, deine Finger sind schon wieder am Mund 🙈 Alles gut, nur ein freundlicher Stups.“, außerdem „Kurze Pause?“ u. a.) oder eigener Text (max. 80 Zeichen), mit Vorschau und Testerinnerung.
- Sprache (System, Deutsch, Englisch) und Start bei Anmeldung (nur in der installierten App wirksam).

## Erinnerungsstile

- **Overlay (Standard):** kleines, rahmenloses Fenster, standardmäßig beim Mauszeiger (auf dem Bildschirm, auf dem der Zeiger gerade ist, an dessen Arbeitsbereich begrenzt; alternativ feste Ecke oben rechts), nimmt keinen Fokus, schließt sich nach 8 Sekunden oder per Button. Aussehen auf allen Systemen gleich, unabhängig von „Nicht stören“.
- **Benachrichtigung:** Systembenachrichtigung (lautlos) für alle, die den Betriebssystem-Kanal und dessen Unterstützung für Hilfstechnik bevorzugen. Lehnt das Betriebssystem sie ab, erscheint der Hinweis stattdessen als Overlay, und die Einstellungen zeigen einen Hinweis mit Knopf zu den Mitteilungseinstellungen. Auf macOS wird das bei ad-hoc signierten Builds und im Dev-Modus beobachtet (`UNErrorDomain`-Fehler 1, „requestAuthorization not allowed“). Vermutlich hilft eine Signatur mit einem Apple-Development- oder Developer-ID-Zertifikat; das ist noch nicht geprüft.

## Datenschutz

- Alles läuft lokal. Es gibt keinen Server und keine Cloud.
- Kamerabilder bleiben im Arbeitsspeicher. Sie werden nicht gespeichert und nicht gesendet. Sie werden auch nicht zwischen Fenstern weitergereicht: Die Erkennung läuft in genau einem Fenster, nur Zahlen und Statusmeldungen laufen über IPC. Der Code enthält weder `toDataURL`, `toBlob`, `MediaRecorder`, `ImageCapture` noch Dateischreibzugriffe auf Bilder.
- Zur Laufzeit ist kein Netzwerk nötig. Das wird technisch erzwungen: Die Content-Security-Policy erlaubt `connect-src 'self'`, und der Hauptprozess blockiert jede Anfrage außer an die gebündelte App. Die MediaPipe-Bibliothek versucht von sich aus, Telemetrie an einen Google-Host zu senden. Diese Anfrage wird durch die CSP blockiert (im Test beobachtet).
- Modelle (`hand_landmarker.task`, `face_landmarker.task`) und die WASM-Runtime sind lokal gebündelt. Die einzige Netzwerknutzung ist der einmalige Modell-Download durch `pnpm run models` auf dem Entwicklungsrechner. Er ist nicht Teil der App.
- Gespeichert werden deine Einstellungen (Einwilligung, Schwelle, Verweildauer, Cooldown, Ruhezeiten, Erinnerungsstil, Wortlaut, Sprache, Autostart) und ein Erinnerungszähler in einer eigenen lokalen Datei: eine Gesamtzahl und der Kalendertag der ersten gezählten Erinnerung. Kein Bildmaterial, kein Verlauf, keine Ereignisliste, keine Uhrzeiten einzelner Erinnerungen. Der Zähler wird nirgendwohin gesendet und lässt sich in den Einstellungen zurücksetzen.
- IPC ist schmal und typisiert. Der Hauptprozess prüft bei jedem Aufruf Hauptframe, `app://`-Herkunft und die Rolle des Fensters.

## Grenzen der Erkennung

Die Erkennung ist eine **unkalibrierte Heuristik** (Abstand Fingerspitze zu Mundmitte, normiert auf den Augenabstand, plus Trend und Verweildauer). Sie wurde nicht an beschrifteten Daten ausgewertet. Sie kann Knabbern kaum von Kinn-Aufstützen, Trinken, Essen oder Nase-Kratzen unterscheiden. NailCue behauptet keine zuverlässige Erkennung. Stufe 2 (gelerntes Modell) ist in `docs/TECH_DECISIONS.md` beschrieben.

## Voraussetzungen und Befehle

Node.js 22 oder neuer und pnpm (`corepack enable`). Die Version steht in `package.json` (`packageManager`).

```bash
pnpm install            # Abhängigkeiten, exakt gepinnt (pnpm-lock.yaml)
pnpm run models         # lädt die MediaPipe-Modelle einmalig nach assets/models (Entwicklerseite)
pnpm run dev            # UI-Watch-Build + Electron-Bundle + Electron
pnpm run build          # UI (Angular) und Electron (esbuild) nach dist/
pnpm start              # gebaute App starten
pnpm test               # Vitest (core/ und reine Teile des Detektors)
pnpm run typecheck
pnpm run lint
pnpm run package        # macOS-App-Ordner nach release/mac-arm64/NailCue.app
pnpm run package:dmg    # macOS-Installationsabbild (dmg) nach release/
pnpm run package:all    # mac (dir + dmg), Windows (nsis), Linux (AppImage); nsis und AppImage sind nicht gebaut und ungeprüft
```

Hinweis zu pnpm: `pnpm-workspace.yaml` setzt `nodeLinker: hoisted` (nötig für electron-builder) und erlaubt Build-Skripte nur für die nötigen Pakete (`allowBuilds`). Electron lädt sein Binary beim ersten Start nach. Falls `electron` meldet, dass das Binary fehlt: `node node_modules/electron/install.js`.

## Aufbau

```
core/      reine TypeScript-Logik ohne DOM: Zustandsautomat, Ruhezeiten, Einstellungen, Pipeline, Wortlaut, Kamerafehler (Vitest)
electron/  Hauptprozess, aufgeteilt in main, windows, tray, tray-icon, monitoring, reminders, settings-store,
           ipc, ipc-guard, permissions, origin/protocol, main-texts; Preload und IPC-Typen (ipc-channels)
ui/        Angular (standalone, Signals, ohne zone.js); Ansicht per ?view= gewählt und lazy geladen
  src/app/settings/ Einstellungen   src/app/privacy/ Datenschutz   src/app/debug/ Debug-Ansicht
  src/app/detector-host/ verstecktes Erkennungsfenster   src/app/overlay-view/ Erinnerungs-Overlay
  src/app/detector/  Detektor-Schnittstelle, MediaPipe-Wrapper, Heuristik, Kamera
scripts/   Modell-Download, WASM-Kopie, Electron-Bundle
assets/    Icons, Modelle (nicht im Git)
```

Entscheidungen dieses Meilensteins (Details in `docs/TECH_DECISIONS.md`):

- **Ein Erkennungsfenster zur Zeit.** Das versteckte Fenster (`backgroundThrottling: false`) besitzt die Kamera. Öffnet man die Debug-Ansicht, übernimmt sie die Erkennung mit eigener Instanz, das versteckte Fenster stoppt (und umgekehrt). So sieht die Debug-Ansicht Bild und Landmarks, ohne dass Frames zwischen Fenstern wandern.
- **Overlay als Standard**, Benachrichtigung als Option. Die Pipeline (Nähe-Score, Verweildauer, Cooldown, Ruhezeiten) liegt rein in `core/`.
- **`app://`-Protokoll statt `file://`.** Das Hauptfenster lädt `app://nailcue/index.html`. Der Handler liefert nur Dateien aus `dist/ui/browser`, mit Schutz gegen Pfad-Umgehung, und setzt den MIME-Typ `application/wasm`.
- **TypeScript 6.0.3.** Angular 22 und typescript-eslint 8.74 verlangen TypeScript kleiner als 6.1. TypeScript 7 passt derzeit nicht.
- **Nur eine Berechtigung.** Erlaubt ist nur `media` (Video) für die App-Herkunft. Alles andere wird abgelehnt. Navigation und `window.open` sind gesperrt.

## macOS

`NSCameraUsageDescription` steht in der Info.plist (siehe `electron-builder.yml`). Beim Start der Kamera fragt der Hauptprozess über `askForMediaAccess` nach. Die App ist eine reine Tray-App (`LSUIElement`, kein Dock-Symbol). Bei Ablehnung zeigt die UI einen Hinweis mit Button zu den Systemeinstellungen. Das Paket ist ad-hoc signiert, nicht notarisiert. Beim ersten Öffnen: Rechtsklick, dann „Öffnen“. Die `appId` `de.nailcue.app` ist ein Platzhalter.

## Bekannte Grenzen und Ungeprüftes

- Standardtext (änderbar, auch frei mit Emoji, höchstens 80 Zeichen, mit Vorschau): ein freundlicher, humorvoller Hinweis, dass die Finger am Mund sind. Bei der Migration älterer Einstellungen wird der alte Standardtext („Kurze Pause?“) auf den neuen Standard umgestellt; andere gespeicherte Texte und eigene Texte bleiben erhalten.
- Systembenachrichtigungen lassen sich nicht positionieren; dafür gibt es das Overlay. Ob und wo sie bei Bildschirmfreigabe erscheinen, regeln die Benachrichtigungs- und Fokus-Einstellungen des Betriebssystems (bzw. von Teams/Zoom).
- Bildschirmfreigabe wird nicht erkannt (dafür gibt es keine verlässliche plattformübergreifende Schnittstelle). Stattdessen sind alle NailCue-Fenster (Einstellungen, Debug-Ansicht mit Kamerabild, Overlay) standardmäßig per `setContentProtection(true)` von Aufnahmen, Screenshots und Freigaben ausgenommen, wie es z. B. Passwortmanager tun (macOS: Sharing-Typ „none“, Windows: `WDA_EXCLUDEFROMCAPTURE`), abschaltbar in den Einstellungen. Das ist Best Effort: neuere macOS-Versionen mit ScreenCaptureKit können das ignorieren. Bitte einmal in Teams/Zoom testen.
- Das Overlay nimmt keinen Fokus und lässt sich daher nicht per Tastatur schließen. Es schließt sich nach 8 Sekunden von selbst. Wer das nicht möchte, wählt den Stil „Benachrichtigung“.
- Die Kamera startet nie automatisch, auch nicht nach Autostart. Autostart wirkt nur in der installierten App.
- Nicht geprüft: echte Kamera und Kamera-LED nach Pause/Stopp, Tray-Darstellung, Aussehen von Overlay und Benachrichtigung, Autostart, Windows-/Linux-Pakete, Hilfstechnik, Erkennungsqualität im Alltag. Details in `.agents/tasks/milestone-2/verification.md`.

## Lizenzen

NailCue selbst steht unter der MIT-Lizenz (siehe `LICENSE`).

Abhängigkeiten: Angular, RxJS, tslib (MIT), Electron (MIT), electron-store (MIT), `@mediapipe/tasks-vision` und die MediaPipe-Modelle (Apache-2.0), electron-builder, esbuild, Vitest (MIT). Icons und Texte stammen aus dem NailCue-Press-Kit.

---

## English summary

NailCue is a gentle habit-awareness aid and not a medical device. Milestone 2 is a tray app (Electron + Angular, MediaPipe bundled locally) that, with your consent, detects a hand near the mouth and shows a discreet, dismissible reminder. Settings cover sensitivity (default 0.25), dwell time, cooldown, quiet hours, reminder style (overlay or system notification), overlay position (near the mouse cursor by default, or fixed corner), wording (friendly, humorous default with an emoji, fully editable) and language. All NailCue windows (settings, debug view with camera image, overlay) are excluded from screen capture and screenshots on a best-effort basis (setContentProtection, can be turned off, e.g. for your own bug-report screenshots; recent macOS ScreenCaptureKit capture may ignore it, so test in Teams/Zoom). Screen sharing itself is not detected. System notifications cannot be positioned and follow the OS settings. Detection is an uncalibrated heuristic, not reliable nail-biting detection.

Privacy: everything runs locally, frames stay in memory, are never saved or sent and are not even passed between windows, no network is needed at runtime (enforced by CSP and a request filter), and the camera never starts automatically. Only your settings and a local reminder counter (one total plus the day of the first counted reminder, resettable in the settings) are stored, no images, no event history and no times of individual reminders. The overlay cannot be dismissed by keyboard (it auto-hides); use the notification style if you prefer. Licensed under MIT.

Quick start: `corepack enable && pnpm install && pnpm run models && pnpm run dev`.
