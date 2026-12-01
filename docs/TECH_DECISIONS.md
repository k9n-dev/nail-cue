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
electron/   Hauptprozess: Tray, Fenster, Berechtigungen, Benachrichtigungen, Settings
            preload: schmale, typisierte IPC-Brücke (contextIsolation an, nodeIntegration aus)
detector/   verstecktes Fenster: Kamera -> MediaPipe -> Merkmale -> Zustandsautomat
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
- Erkennung läuft im Prototyp im selben Renderer wie die Debug-Ansicht, in einem Modul ohne Angular-Importe hinter `GestureDetector`. In Meilenstein 2 wandert es in ein verstecktes Fenster mit `backgroundThrottling: false`.
- Modelle werden einmalig per Skript geladen (SHA-256 in `assets/models/SHA256SUMS`), sind nicht im Git und werden mit der App gebündelt.
- TypeScript 6.0.3: Angular 22.3 und typescript-eslint 8.74 verlangen kleiner als 6.1.
- macOS-Paket ist ad-hoc signiert (`identity: "-"`). Ohne Signatur wäre die durch die Info.plist-Änderung ungültige Signatur ein Startrisiko auf Apple Silicon.
