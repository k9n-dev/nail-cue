# NailCue

*Catch the habit. Break the cycle.*

NailCue ist ein sanfter Begleiter für mehr Bewusstheit beim Nägelkauen und Knibbeln. Die App nutzt mit deiner Zustimmung die Kamera, um zu erkennen, ob sich eine Hand dem Mund nähert. Sie ist ein Hilfsmittel zur Selbstwahrnehmung, kein Medizinprodukt.

**Stand: Meilenstein 1 (Prototyp).** Ein Electron-Fenster zeigt das Kamerabild mit eingezeichneten Hand- und Mund-Markierungen und dem normierten Abstand live. Es gibt noch keine Erinnerungen, kein Tray und keine Einstellungsseite. Zustandsautomat und Ruhezeiten sind in `core/` fertig und getestet, aber noch nicht an die Oberfläche angeschlossen.

## Datenschutz

- Alles läuft lokal. Es gibt keinen Server und keine Cloud.
- Kamerabilder bleiben im Arbeitsspeicher. Sie werden nicht gespeichert und nicht gesendet. Der Code enthält weder `toDataURL`, `toBlob`, `MediaRecorder`, `ImageCapture` noch Dateischreibzugriffe auf Bilder.
- Zur Laufzeit ist kein Netzwerk nötig. Das wird technisch erzwungen: Die Content-Security-Policy erlaubt `connect-src 'self'`, und der Hauptprozess blockiert jede Anfrage außer an die gebündelte App. Die MediaPipe-Bibliothek versucht von sich aus, Telemetrie an einen Google-Host zu senden. Diese Anfrage wird durch die CSP blockiert (im Test beobachtet).
- Modelle (`hand_landmarker.task`, `face_landmarker.task`) und die WASM-Runtime sind lokal gebündelt. Die einzige Netzwerknutzung ist der einmalige Modell-Download durch `pnpm run models` auf dem Entwicklungsrechner. Er ist nicht Teil der App.
- Die Kamera startet nur nach einem Klick, nachdem du zugestimmt hast. „Stopp“ beendet alle Kamera-Tracks. Die Kamera-Anzeige in der App zeigt jederzeit, ob die Kamera an ist.
- Gespeichert werden nur zwei Einstellungen lokal: ob du zugestimmt hast und die Schwelle.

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
core/      reine TypeScript-Logik ohne DOM: Zustandsautomat, Ruhezeiten, Merkmale (Vitest)
electron/  Hauptprozess, Preload, Berechtigungen, app://-Protokoll, IPC-Typen
ui/        Angular (standalone, Signals, ohne zone.js)
  src/app/detector/  Detektor-Schnittstelle, MediaPipe-Wrapper, Heuristik, Kamera
scripts/   Modell-Download, WASM-Kopie, Electron-Bundle
assets/    Icons, Modelle (nicht im Git)
```

Entscheidungen dieses Meilensteins (Details in `docs/TECH_DECISIONS.md`):

- **Erkennung im selben Renderer wie die Debug-Ansicht.** Die Ansicht braucht Bild und Landmarks ohnehin. Der Detektor liegt in `ui/src/app/detector/` ohne Angular-Importe und hinter der Schnittstelle `GestureDetector`. Das Auslagern in ein verstecktes Fenster mit `backgroundThrottling: false` (Meilenstein 2, Tray-Betrieb) verschiebt nur dieses Modul. Das Hauptfenster setzt `backgroundThrottling: false` schon jetzt.
- **`app://`-Protokoll statt `file://`.** Das Hauptfenster lädt `app://nailcue/index.html`. Der Handler liefert nur Dateien aus `dist/ui/browser`, mit Schutz gegen Pfad-Umgehung, und setzt den MIME-Typ `application/wasm`.
- **TypeScript 6.0.3.** Angular 22 und typescript-eslint 8.74 verlangen TypeScript kleiner als 6.1. TypeScript 7 passt derzeit nicht.
- **Nur eine Berechtigung.** Erlaubt ist nur `media` (Video) für die App-Herkunft. Alles andere wird abgelehnt. Navigation und `window.open` sind gesperrt.

## macOS

`NSCameraUsageDescription` steht in der Info.plist (siehe `electron-builder.yml`). Beim Start fragt die App über `askForMediaAccess` nach. Bei Ablehnung zeigt die UI einen Hinweis mit Button zu den Systemeinstellungen. Das Paket ist ad-hoc signiert, nicht notarisiert. Beim ersten Öffnen: Rechtsklick, dann „Öffnen“. Die `appId` `de.nailcue.app` ist ein Platzhalter.

## Bekannte Grenzen und Ungeprüftes

Siehe `.agents/tasks/milestone-1/verification.md`. Kurz: Echtbild-Qualität, Frame-Rate, Berechtigungsdialog, Windows-/Linux-Pakete und das Verhalten der Kamera-LED nach „Stopp“ sind nicht geprüft.

## Lizenzen

Abhängigkeiten: Angular, RxJS, tslib (MIT), Electron (MIT), electron-store (MIT), `@mediapipe/tasks-vision` und die MediaPipe-Modelle (Apache-2.0), electron-builder, esbuild, Vitest (MIT). Icons und Texte stammen aus dem NailCue-Press-Kit.

---

## English summary

NailCue is a gentle habit-awareness aid. Milestone 1 is an Electron + Angular prototype that shows the camera with hand and mouth landmarks (MediaPipe, bundled locally) and the normalised fingertip-to-mouth distance. It is an uncalibrated heuristic, not reliable nail-biting detection, and not a medical device.

Privacy: everything runs locally, frames stay in memory and are never saved or sent, no network is needed at runtime (enforced by CSP and a request filter), and the camera only starts after explicit consent and a click. The only network use is the one-time model download by `pnpm run models` on the developer machine.

Quick start: `corepack enable && pnpm install && pnpm run models && pnpm run dev`.
