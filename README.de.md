# NailCue

*Catch the habit. Break the cycle.*

[English](README.md) | **Deutsch** · Website: [nailcue.k9n.dev](https://nailcue.k9n.dev)

NailCue ist ein sanfter Begleiter für mehr Bewusstheit beim Nägelkauen und Knibbeln. Die App nutzt mit deiner Zustimmung die Kamera, um lokal zu erkennen, ob sich eine Hand dem Mund nähert, und zeigt dann eine dezente, schließbare Erinnerung. Sie ist ein Hilfsmittel zur Selbstwahrnehmung, kein Medizinprodukt.

NailCue läuft als Tray-App im Hintergrund. Einstellungen, Datenschutz-Seite und eine Debug-Ansicht mit Kamerabild und Landmarks sind vorhanden. Die Erkennung bleibt eine unkalibrierte Heuristik (siehe unten).

## Installation

Fertige Pakete gibt es auf der [Releases-Seite](https://github.com/k9n-dev/nail-cue/releases/latest). Die Pakete sind nicht von Apple oder Microsoft signiert (ein Entwicklerzertifikat kostet Geld, NailCue ist ein freies Projekt). Beim ersten Start warnt das Betriebssystem deshalb. Die Schritte unten sind dafür gedacht.

### macOS (Apple Silicon und Intel, macOS 13 oder neuer)

Homebrew:

```bash
brew install --cask k9n-dev/tap/nailcue
```

Der Cask entfernt nach der Installation die Quarantäne-Markierung von NailCue, die Gatekeeper-Schritte entfallen also. Der Preis: Die Gatekeeper-Prüfung wird für diese eine App übersprungen, du vertraust also Tap und Release. Wer das nicht möchte, entfernt den `postflight_steps`-Block aus dem Cask (oder installiert manuell) und folgt den Schritten unten.

Oder manuell: `NailCue-<Version>-mac-arm64.dmg` (Apple Silicon) bzw. `NailCue-<Version>-mac-x64.dmg` (Intel) laden, öffnen und NailCue in „Programme“ ziehen.

Die App ist ad-hoc signiert, aber nicht notarisiert. macOS kann beim ersten Öffnen melden, die App sei „beschädigt“ oder „der Entwickler kann nicht überprüft werden“. Die App ist dann nicht kaputt, Gatekeeper blockiert nur unnotarisierte Apps aus dem Internet.

1. NailCue einmal öffnen und die Meldung schließen.
2. „Systemeinstellungen“ > „Datenschutz & Sicherheit“ öffnen, nach unten scrollen und bei NailCue auf „Trotzdem öffnen“ klicken.
3. Alternativ im Terminal die Quarantäne-Markierung entfernen:

   ```bash
   xattr -dr com.apple.quarantine /Applications/NailCue.app
   ```

   Das hebt für genau diese App die Gatekeeper-Prüfung auf. Mach das nur für Software, der du vertraust, und prüfe vorher die SHA-256-Summe aus `SHA256SUMS` der Release-Seite.

### Windows (10/11, x64 und arm64)

Scoop:

```powershell
scoop bucket add k9n-dev https://github.com/k9n-dev/scoop-bucket
scoop install nailcue
```

winget (sobald das Paket in winget-pkgs veröffentlicht ist): `winget install NailCue.NailCue`

Oder manuell: `NailCue-<Version>-win-x64.exe` (bzw. `-win-arm64.exe`) laden und starten. SmartScreen zeigt „Der Computer wurde durch Windows geschützt“. Dann auf „Weitere Informationen“ und „Trotzdem ausführen“ klicken.

### Linux (x64)

- AppImage: `NailCue-<Version>-linux-x86_64.AppImage` laden, ausführbar machen (`chmod +x NailCue-*.AppImage`) und starten.
- Debian/Ubuntu: `sudo apt install ./NailCue-<Version>-linux-amd64.deb`
- Das Tray braucht eine Desktop-Umgebung mit AppIndicator-Unterstützung (bei GNOME z. B. die Erweiterung „AppIndicator and KStatusNotifierItem Support“).

### Updates

NailCue prüft beim Start (nach etwa 30 Sekunden) und danach einmal täglich, ob es eine neue Version gibt. Das lässt sich in den Einstellungen abschalten („Auf Updates prüfen“). Entwicklungsläufe ohne installierte App prüfen nie.

- **Windows (Installer) und Linux (AppImage):** Updates werden im Hintergrund geladen und beim Beenden von NailCue installiert.
- **macOS und Linux (.deb):** NailCue weist nur in den Einstellungen auf eine neuere Version hin und bietet einen Button zur Release-Seite. Auf macOS ist die App nur ad-hoc signiert, und automatische Updates (Squirrel.Mac) setzen eine ordentlich signierte App voraus. Die App kann sich daher nicht selbst ersetzen. Aktualisiere mit Homebrew (`brew upgrade --cask nailcue`) oder lade das neue Release herunter.
- Scoop-Nutzer können auch `scoop update nailcue` ausführen.

## Bedienung (Tray)

- Beim Start erscheint nur das Tray-Symbol. Die Kamera startet **nie automatisch**, auch nicht beim Autostart.
- Beim ersten Start öffnet sich das Einstellungsfenster mit der Einwilligung. Ohne Einwilligung öffnet „Start“ im Tray ebenfalls dieses Fenster.
- Tray-Menü: Statuszeile, Start (bzw. Fortsetzen), Pause, Stopp, Einstellungen, Debug-Ansicht, Beenden.
- Pause und Stopp beenden beide alle Kamera-Tracks. Der Unterschied ist nur die Beschriftung (Fortsetzen oder Start).
- Der Zustand ist am Symbol an der Form erkennbar (Scheibe = läuft, zwei Balken = pausiert, Ring = aus) und steht zusätzlich als Text im Tooltip und im Menü.
- Schließen eines Fensters beendet die App nicht. Beenden nur über das Tray-Menü.

## Einstellungen

- Empfindlichkeit (Schwelle, Standard 0,2), Verweildauer (Standard 1,5 s), Pause zwischen Erinnerungen (Cooldown in Sekunden, 5 bis 3600, Standard 10 s). Ältere Einstellungen in Minuten werden beim ersten Start umgerechnet.
- Ruhezeiten (Standard 22:00 bis 07:00, auch über Mitternacht, standardmäßig aus). In Ruhezeiten wird nichts ausgewertet und kein Cooldown verbraucht.
- Erinnerungsstil und Wortlaut: Voreinstellungen (Standard: „Psst, deine Finger sind schon wieder am Mund 🙈 Alles gut, nur ein freundlicher Stups.“, außerdem „Kurze Pause?“ u. a.) oder eigener Text (max. 80 Zeichen), mit Vorschau und Testerinnerung.
- Erinnerungszähler: wie oft NailCue dich bisher erinnert hat, sichtbar unten in der Sidebar der Einstellungen, auf der Einstellungsseite und im Tray-Menü, zurücksetzbar in den Einstellungen. Er zählt Erinnerungen, er misst nicht, ob Knabbern verhindert wurde.
- Seite „Statistiken“ (Sidebar und Tray-Menü „Statistiken …“): Erinnerungen pro Tag, Monat oder Jahr für einen wählbaren Zeitraum, Durchschnitt pro Tag und pro Stunde und ein Diagramm des Verlaufs mit Trend, damit du siehst, ob sich die Gewohnheit bessert. Zum Diagramm gibt es eine Tabelle mit denselben Werten.
- Sprache (System, Deutsch, Englisch) und Start bei Anmeldung (nur in der installierten App wirksam).

## Erinnerungsstile

- **Overlay (Standard):** kleines, rahmenloses Fenster, standardmäßig beim Mauszeiger (auf dem Bildschirm, auf dem der Zeiger gerade ist, an dessen Arbeitsbereich begrenzt; alternativ feste Ecke oben rechts), nimmt keinen Fokus, schließt sich nach 8 Sekunden oder per Button. Aussehen auf allen Systemen gleich, unabhängig von „Nicht stören“.
  - **Vorlagen:** rund 20 eingebaute Vorlagen (Vordergrundfarbe, Hintergrundfarbe und ein kurzer Text, Deutsch und Englisch). Die Einstellungen zeigen jede mit Live-Vorschau, mehrere lassen sich ankreuzen. Jede Erinnerung wählt zufällig eine der angekreuzten Vorlagen, nie zweimal dieselbe hintereinander (bei nur einer Vorlage wiederholt sie sich). Der klassische Look ist Standard und Ersatz, wenn nichts angekreuzt ist, ein Update ändert also nichts. Ein eigener Wortlaut ersetzt immer den Vorlagentext, dann wechseln nur die Farben. Eigene Vorlagen gibt es nicht.
  - **Eigener Text je Vorlage:** Bei einer angekreuzten Vorlage ist die Vorschau ein Textfeld, in das du direkt deinen eigenen Text eintippen kannst (bis 80 Zeichen). Er hat Vorrang vor dem Vorlagentext und dem allgemeinen eigenen Wortlaut. Leeres Feld oder erneut der Standardtext stellt den Standard wieder her.
  - **Barrierefreiheit:** Jedes Farbpaar hat mindestens 7:1 Kontrast (WCAG AAA, per Unit-Test geprüft; die Schaltfläche nutzt dieselbe Vordergrundfarbe). Im Modus erzwungener Farben bzw. hoher Kontrast nutzt das Fenster die Systemfarben. Keine Töne, keine anderen Kanäle.
  - **Wackeln (optional, standardmäßig aus):** kurzes zufälliges Wackeln beim Erscheinen: mal gar nicht, mal leicht, mal stark. Es entfällt, wenn das System reduzierte Bewegung verlangt.
- **Benachrichtigung:** Systembenachrichtigung (lautlos) für alle, die den Betriebssystem-Kanal und dessen Unterstützung für Hilfstechnik bevorzugen. Lehnt das Betriebssystem sie ab, erscheint der Hinweis stattdessen als Overlay, und die Einstellungen zeigen einen Hinweis mit Knopf zu den Mitteilungseinstellungen. Auf macOS wird das bei ad-hoc signierten Builds und im Dev-Modus beobachtet (`UNErrorDomain`-Fehler 1, „requestAuthorization not allowed“). Vermutlich hilft eine Signatur mit einem Apple-Zertifikat; das ist nicht geprüft.

## Datenschutz

- Alles läuft lokal. Es gibt keinen Server und keine Cloud.
- Kamerabilder bleiben im Arbeitsspeicher. Sie werden nicht gespeichert und nicht gesendet. Sie werden auch nicht zwischen Fenstern weitergereicht: Die Erkennung läuft in genau einem Fenster, nur Zahlen und Statusmeldungen laufen über IPC. Der Code enthält weder `toDataURL`, `toBlob`, `MediaRecorder`, `ImageCapture` noch Dateischreibzugriffe auf Bilder.
- Für die Erkennung ist kein Netzwerk nötig. Das wird technisch erzwungen: Die Content-Security-Policy erlaubt `connect-src 'self'`, und der Hauptprozess blockiert jede Anfrage der Fenster außer an die gebündelte App. Die MediaPipe-Bibliothek versucht von sich aus, Telemetrie an einen Google-Host zu senden. Diese Anfrage wird blockiert (im Test beobachtet).
- Modelle (`hand_landmarker.task`, `face_landmarker.task`) und die WASM-Runtime sind lokal gebündelt. Der einmalige Modell-Download (`pnpm run models`) passiert nur beim Bauen auf dem Entwicklungsrechner.
- Gespeichert werden deine Einstellungen (Einwilligung, Schwelle, Verweildauer, Cooldown, Ruhezeiten, Erinnerungsstil, Wortlaut, Sprache, Autostart), ein lokaler Erinnerungszähler (eine Gesamtzahl und der Tag der ersten gezählten Erinnerung) und für die Statistiken, wie viele Erinnerungen pro Stunde und Tag gezeigt wurden. Alles bleibt in lokalen Dateien auf diesem Gerät und wird nirgendwohin gesendet. Kein Bildmaterial, keine Einzelereignisse, keine Minuten oder Sekunden. Die Zählwerte werden 3 Jahre aufbewahrt; Zurücksetzen in den Einstellungen löscht Zähler und Verlauf.
- IPC ist schmal und typisiert. Der Hauptprozess prüft bei jedem Aufruf Hauptframe, `app://`-Herkunft und die Rolle des Fensters.
- **Update-Prüfung:** Wenn du sie nicht abschaltest, kontaktiert der Hauptprozess beim Start und einmal täglich ausschließlich GitHub (`api.github.com`, für automatische Updates zusätzlich `github.com` und die Release-Asset-Hosts von GitHub). Keine Anmeldung, keine Cookies, nichts wird gespeichert, und es wird nichts über dich gesendet, außer was eine HTTPS-Anfrage technisch enthält (zum Beispiel deine IP-Adresse). Die Fenster der App erreichen weiterhin keinen Host: Der Anfragefilter erlaubt diese Hosts nur für Anfragen des Hauptprozesses. Kamerabilder sind nie beteiligt.

## Grenzen der Erkennung

Die Erkennung ist eine **unkalibrierte Heuristik** (Abstand Fingerspitze zu Mundmitte, normiert auf den Augenabstand, plus Trend und Verweildauer). Sie wurde nicht an beschrifteten Daten ausgewertet. Sie kann Knabbern kaum von Kinn-Aufstützen, Trinken, Essen oder Nase-Kratzen unterscheiden. NailCue behauptet keine zuverlässige Erkennung. Stufe 2 (gelerntes Modell) ist in `docs/TECH_DECISIONS.md` beschrieben.

## Aus dem Quelltext bauen

Node.js 22 oder neuer und pnpm (`corepack enable`). Die Version steht in `package.json` (`packageManager`).

```bash
pnpm install            # Abhängigkeiten, exakt gepinnt (pnpm-lock.yaml)
pnpm run models         # lädt die MediaPipe-Modelle einmalig nach assets/models (prüft SHA-256)
pnpm run dev            # UI-Watch-Build + Electron-Bundle + Electron
pnpm run build          # UI (Angular) und Electron (esbuild) nach dist/
pnpm start              # gebaute App starten
pnpm test               # Vitest
pnpm run typecheck
pnpm run lint
pnpm run package        # macOS-App-Ordner nach release/mac-arm64/NailCue.app
pnpm run package:dmg    # macOS-Installationsabbild (dmg) nach release/
pnpm run package:all    # mac, Windows (nsis) und Linux (AppImage, deb)
```

Hinweis zu pnpm: `pnpm-workspace.yaml` setzt `nodeLinker: hoisted` (nötig für electron-builder) und erlaubt Build-Skripte nur für die nötigen Pakete (`allowBuilds`). Electron lädt sein Binary beim ersten Start nach. Falls `electron` meldet, dass das Binary fehlt: `node node_modules/electron/install.js`.

## Aufbau

```
core/      reine TypeScript-Logik ohne DOM: Zustandsautomat, Ruhezeiten, Einstellungen, Pipeline, Wortlaut, Kamerafehler (Vitest)
electron/  Hauptprozess (main, windows, tray, monitoring, reminders, settings-store, ipc, ipc-guard, permissions, protocol), Preload und IPC-Typen
ui/        Angular (standalone, Signals, ohne zone.js); Ansicht per ?view= gewählt und lazy geladen
scripts/   Modell-Download, WASM-Kopie, Electron-Bundle
assets/    Icons, Modelle (nicht im Git)
```

Wichtige Entscheidungen (Details in `docs/TECH_DECISIONS.md`):

- **Ein Erkennungsfenster zur Zeit.** Das versteckte Fenster besitzt die Kamera. Öffnet man die Debug-Ansicht, übernimmt sie die Erkennung, das versteckte Fenster stoppt (und umgekehrt). Frames wandern nie zwischen Fenstern.
- **Overlay als Standard**, Benachrichtigung als Option. Die Pipeline (Nähe-Score, Verweildauer, Cooldown, Ruhezeiten) liegt rein in `core/`.
- **`app://`-Protokoll statt `file://`.** Der Handler liefert nur Dateien aus `dist/ui/browser`, mit Schutz gegen Pfad-Umgehung, und setzt den MIME-Typ `application/wasm`.
- **TypeScript 6.0.3.** Angular 22 und typescript-eslint 8.74 verlangen TypeScript kleiner als 6.1.
- **Nur eine Berechtigung.** Erlaubt ist nur `media` (Video) für die App-Herkunft. Navigation und `window.open` sind gesperrt.

## Bekannte Grenzen und Ungeprüftes

- Systembenachrichtigungen lassen sich nicht positionieren; dafür gibt es das Overlay. Ob und wo sie bei Bildschirmfreigabe erscheinen, regeln die Einstellungen des Betriebssystems (bzw. von Teams/Zoom).
- Bildschirmfreigabe wird nicht erkannt (dafür gibt es keine verlässliche plattformübergreifende Schnittstelle). Stattdessen sind alle NailCue-Fenster (Einstellungen, Debug-Ansicht mit Kamerabild, Overlay) standardmäßig per `setContentProtection(true)` von Aufnahmen, Screenshots und Freigaben ausgenommen, wie es z. B. Passwortmanager tun, abschaltbar in den Einstellungen. Das ist Best Effort: neuere macOS-Versionen mit ScreenCaptureKit können das ignorieren. Bitte einmal in Teams/Zoom testen.
- Das Overlay nimmt keinen Fokus und lässt sich daher nicht per Tastatur schließen. Es schließt sich nach 8 Sekunden von selbst. Wer das nicht möchte, wählt den Stil „Benachrichtigung“.
- Nicht geprüft: echte Kamera und Kamera-LED nach Pause/Stopp, Darstellung von Tray, Overlay und Benachrichtigung, Autostart, Windows-/Linux-Pakete (nur auf macOS entwickelt), Hilfstechnik, Erkennungsqualität im Alltag.

## Lizenzen

NailCue steht unter der MIT-Lizenz (siehe `LICENSE`). Hinweise zu Drittkomponenten (MediaPipe und Modelle: Apache-2.0; Electron, Angular u. a.: MIT) stehen in `NOTICE`. Icons und Texte stammen aus dem NailCue-Press-Kit.
