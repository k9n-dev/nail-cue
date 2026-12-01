# Screenshots, Reports und Capture-Schutz

NailCue schließt standardmäßig alle eigenen Fenster aus Bildschirmaufnahmen des Betriebssystems aus: Einstellungen, Debug-Ansicht und Overlay. Technisch läuft das über `setContentProtection(true)` und die Einstellung `excludeWindowsFromCapture`.

Was davon betroffen ist:

- Betroffen sind Aufnahmen über das Betriebssystem: `screencapture`, Cmd+Shift+3/4/5, das Snipping Tool, Bildschirmfreigaben (Teams, Zoom) und Bildschirmaufnahmen. Die NailCue-Fenster erscheinen dort leer, schwarz oder gar nicht.
- Nicht betroffen ist `Page.captureScreenshot` über CDP/DevTools (z. B. `take_screenshot` der DevTools-MCPs). Das Bild kommt dort direkt aus dem Renderer. Geprüft am 01.12.2026 mit aktivem Schutz: Der CDP-Screenshot zeigte das Fenster normal.

Vor Screenshots für Reports, Reviews, Verifikation oder Bug-Reports:

- Wo möglich, CDP-Screenshots verwenden. Dafür muss der Schutz nicht abgeschaltet werden.
- Für Aufnahmen über das Betriebssystem, etwa von mehreren Fenstern, vom Tray, vom Overlay über anderen Apps oder für Bug-Reports des Nutzers, den Schutz vorher abschalten. Starte die App dazu mit eigenem `--user-data-dir` und setze dort `excludeWindowsFromCapture: false`, z. B. per `window.nailcue.settings.set({ excludeWindowsFromCapture: false })` aus dem Einstellungsfenster über CDP. Alternativ in den Einstellungen „NailCue-Fenster bei Bildschirmfreigabe ausblenden“ ausschalten. Bittest du den Nutzer um einen Screenshot, weise ihn darauf hin.
- Danach den Schutz wieder einschalten, oder das temporäre Benutzerverzeichnis löschen. Die Einstellungen des Nutzers niemals dauerhaft ändern.
- Fehlt ein NailCue-Fenster in einer OS-Aufnahme oder ist es schwarz, ist das kein UI-Fehler, solange der Schutz aktiv ist. Im Report vermerken, wenn eine Aufnahme nur mit abgeschaltetem Schutz entstanden ist.

Es gilt weiterhin die globale Screenshot-Regel: nur JPEG, Qualität höchstens 80, kein `fullPage`.
