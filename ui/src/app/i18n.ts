export type Lang = 'de' | 'en';

export function detectLang(): Lang {
  return (navigator.language || 'en').toLowerCase().startsWith('de') ? 'de' : 'en';
}

export interface Texts {
  appName: string;
  tagline: string;
  experimental: string;
  consentTitle: string;
  consentIntro: string;
  consentPoints: string[];
  consentLimits: string;
  consentAccept: string;
  consentDecline: string;
  declinedTitle: string;
  declinedBody: string;
  declinedReview: string;
  start: string;
  stop: string;
  starting: string;
  loadingModels: string;
  cameraOn: string;
  cameraOff: string;
  privacyReminder: string;
  permissionDeniedTitle: string;
  permissionDeniedBody: string;
  openSettings: string;
  errorTitle: string;
  errorCamera: string;
  errorDetector: string;
  metrics: string;
  distance: string;
  distanceHelp: string;
  trend: string;
  trendValues: Record<'approaching' | 'steady' | 'receding' | 'unknown', string>;
  dwell: string;
  fps: string;
  mouthHeld: string;
  mouthHeldYes: string;
  mouthHeldNo: string;
  confidence: string;
  delegate: string;
  handNear: string;
  handNearYes: string;
  handNearNo: string;
  threshold: string;
  thresholdHelp: string;
  videoLabel: string;
  overlayLabel: string;
  none: string;
  settingsTitle: string;
  pause: string;
  resume: string;
  openDebug: string;
  statusStopped: string;
  statusStarting: string;
  statusRunning: string;
  statusPaused: string;
  statusError: string;
  errorAppBlocked: string;
  errorNotFound: string;
  errorInUse: string;
  errorOther: string;
  overlayDismiss: string;
  navLabel: string;
  skipToContent: string;
  savedNote: string;
  valueAdjusted: string;
  navSettings: string;
  navPrivacy: string;
  sectionStatus: string;
  sectionDetection: string;
  cameraLabel: string;
  cameraHelp: string;
  cameraAuto: string;
  cameraFallbackName: string;
  cameraUnavailable: string;
  debugCameraHelp: string;
  sectionQuiet: string;
  sectionReminders: string;
  sectionGeneral: string;
  errorOsBlocked: string;
  sensitivityLabel: string;
  sensitivityHelp: string;
  dwellLabel: string;
  dwellHelp: string;
  cooldownLabel: string;
  cooldownHelp: string;
  quietEnable: string;
  quietHelp: string;
  quietStart: string;
  quietEnd: string;
  quietOvernight: string;
  styleLegend: string;
  styleOverlay: string;
  styleOverlayHelp: string;
  styleNotification: string;
  styleNotificationHelp: string;
  presetLegend: string;
  presetCustom: string;
  customLabel: string;
  customHelp: string;
  customCount: string;
  templatesLegend: string;
  templatesHelp: string;
  /** Accessible name of a template's text field; `{name}` is the template name. */
  templateTextLabel: string;
  jiggleLabel: string;
  jiggleHelp: string;
  positionLegend: string;
  positionCursor: string;
  positionCursorHelp: string;
  positionCorner: string;
  positionCornerHelp: string;
  captureLabel: string;
  captureHelp: string;
  notificationLimits: string;
  notificationBlocked: string;
  openNotificationSettings: string;
  previewLabel: string;
  testReminder: string;
  languageLabel: string;
  langSystem: string;
  langDe: string;
  langEn: string;
  launchLabel: string;
  launchHelp: string;
  launchUnsupported: string;
  updateLabel: string;
  updateHelp: string;
  updateCheckNow: string;
  updateOpenRelease: string;
  updateIdle: string;
  updateChecking: string;
  updateUpToDate: string;
  /** Contains {version}. */
  updateAvailableNotify: string;
  /** Contains {version}. */
  updateAvailableAuto: string;
  /** Contains {version}. */
  updateDownloaded: string;
  updateError: string;
  updateOff: string;
  updateHintMac: string;
  updateHintLinuxDeb: string;
  counterTitle: string;
  counterIntro: string;
  counterNote: string;
  counterReset: string;
  counterResetQuestion: string;
  counterResetConfirm: string;
  counterResetCancel: string;
  counterResetDone: string;
  navStatistics: string;
  statsTitle: string;
  statsPeriodLegend: string;
  statsPeriodLabel: string;
  statsPresetToday: string;
  statsPreset7d: string;
  statsPreset30d: string;
  statsPreset90d: string;
  statsPresetYear: string;
  statsPresetAll: string;
  statsPresetCustom: string;
  statsFrom: string;
  statsTo: string;
  statsResolutionLegend: string;
  statsResDay: string;
  statsResMonth: string;
  statsResYear: string;
  statsDayUnavailable: string;
  statsFiguresTitle: string;
  statsTotal: string;
  statsSum: string;
  statsAvgDay: string;
  statsAvgHour: string;
  statsPeak: string;
  statsNoPeak: string;
  statsRange: string;
  statsTrendDown: string;
  statsTrendUp: string;
  statsTrendUpNoPercent: string;
  statsTrendSimilar: string;
  statsTrendInsufficient: string;
  statsTrendCaveat: string;
  statsEmpty: string;
  statsNoteSince: string;
  statsNoteOlder: string;
  statsNoteZero: string;
  statsChartTitle: string;
  statsChartDesc: string;
  statsChartDescPeak: string;
  statsChartAvg: string;
  statsTableLabel: string;
  statsTableCaption: string;
  statsColPeriod: string;
  statsColCount: string;
  statsAnnounce: string;
  privacyTitle: string;
  privacySections: { heading: string; body: string }[];
}

const de: Texts = {
  appName: 'NailCue',
  tagline: 'Catch the habit. Break the cycle.',
  experimental: 'Experimentelle Heuristik, keine zuverlässige Erkennung. NailCue ist ein Hilfsmittel zur Selbstwahrnehmung, kein Medizinprodukt.',
  consentTitle: 'Bevor die Kamera startet',
  consentIntro:
    'NailCue kann über die Kamera erkennen, ob sich eine Hand deinem Mund nähert. So lässt sich später ein sanfter Hinweis zeigen. Dafür brauchen wir deine Zustimmung.',
  consentPoints: [
    'Kamerabilder bleiben im Arbeitsspeicher. Sie werden nicht gespeichert und nicht gesendet.',
    'Alles läuft lokal auf diesem Gerät. Die App braucht keine Internetverbindung. Nur eine abschaltbare Update-Prüfung fragt bei GitHub nach.',
    'NailCue läuft danach im Hintergrund, mit einem Symbol in der Menüleiste bzw. im Infobereich. Dort kannst du die Kamera jederzeit pausieren oder stoppen. Sie startet nur nach einem Klick von dir.',
    'Die Erkennung ist ein früher Prototyp. Sie kann sich irren und zum Beispiel Kinn-Aufstützen, Trinken oder Essen mit Knabbern verwechseln.',
  ],
  consentLimits: 'Bei einer erkannten Geste zeigt NailCue einen kurzen, ruhigen Hinweis. Wann und wie, legst du in den Einstellungen fest.',
  consentAccept: 'Zustimmen & Kamera starten',
  consentDecline: 'Abbrechen',
  declinedTitle: 'Die Kamera bleibt aus',
  declinedBody: 'Ohne deine Zustimmung nutzt NailCue die Kamera nicht. Du kannst es dir jederzeit anders überlegen.',
  declinedReview: 'Hinweise noch einmal lesen',
  start: 'Kamera starten',
  stop: 'Stopp',
  starting: 'Kamera startet …',
  loadingModels: 'Lade lokale Modelle …',
  cameraOn: 'Kamera an',
  cameraOff: 'Kamera aus',
  privacyReminder: 'Bilder bleiben im Arbeitsspeicher und werden nicht gespeichert oder gesendet.',
  permissionDeniedTitle: 'Kein Zugriff auf die Kamera',
  permissionDeniedBody: 'Das Betriebssystem blockiert die Kamera für NailCue. Erlaube den Zugriff in den Systemeinstellungen und starte die Kamera dann erneut.',
  openSettings: 'Systemeinstellungen öffnen',
  errorTitle: 'Etwas hat nicht geklappt',
  errorCamera: 'Die Kamera konnte nicht gestartet werden.',
  errorDetector: 'Die lokalen Modelle konnten nicht geladen werden.',
  metrics: 'Messwerte',
  distance: 'Abstand Fingerspitze–Mund',
  distanceHelp: 'in Augenabständen',
  trend: 'Trend',
  trendValues: {
    approaching: 'nähert sich',
    steady: 'gleichbleibend',
    receding: 'entfernt sich',
    unknown: 'unbekannt',
  },
  dwell: 'Verweildauer nah am Mund',
  fps: 'Bilder pro Sekunde (Analyse)',
  mouthHeld: 'Mundposition',
  mouthHeldYes: 'zuletzt bekannte Position (Gesicht verdeckt)',
  mouthHeldNo: 'live erkannt',
  confidence: 'Heuristik-Wert (unkalibriert)',
  delegate: 'Rechenweg',
  handNear: 'Hand am Mund',
  handNearYes: 'Ja, Hand am Mund',
  handNearNo: 'Nein',
  threshold: 'Schwelle „nah am Mund“',
  thresholdHelp: 'in Augenabständen. Kleiner heißt: Die Hand muss näher kommen.',
  videoLabel: 'Kamerabild, gespiegelt',
  overlayLabel: 'Markierungen für Hände und Mund',
  none: '–',
  settingsTitle: 'NailCue',
  pause: 'Pause',
  resume: 'Fortsetzen',
  openDebug: 'Debug-Ansicht öffnen',
  statusStopped: 'Kamera aus. NailCue ist gestoppt.',
  statusStarting: 'Kamera startet …',
  statusRunning: 'Kamera an. NailCue achtet im Hintergrund auf Gesten.',
  statusPaused: 'Pausiert. Die Kamera ist aus.',
  statusError: 'Die Kamera läuft nicht.',
  errorAppBlocked: 'Der Kamerazugriff wurde für NailCue nicht erlaubt. Prüfe die Systemeinstellungen und die Berechtigung der App.',
  errorNotFound: 'Es wurde keine passende Kamera gefunden. Schließe eine Kamera an und starte erneut.',
  errorInUse: 'Die Kamera wird gerade von einer anderen App genutzt. Beende die andere App und starte erneut.',
  errorOther: 'Die Kamera oder die Modelle konnten nicht gestartet werden.',
  overlayDismiss: 'Schließen',
  navLabel: 'Bereiche',
  skipToContent: 'Zum Inhalt springen',
  savedNote: 'Gespeichert',
  valueAdjusted: 'Erlaubt sind Werte von {min} bis {max}. NailCue hat den Wert korrigiert.',
  navSettings: 'Einstellungen',
  navPrivacy: 'Datenschutz',
  sectionStatus: 'Status und Steuerung',
  sectionDetection: 'Erkennung',
  cameraLabel: 'Kamera',
  cameraHelp:
    'Bei „Automatische Auswahl“ folgt NailCue der Standardkamera des Systems und wechselt automatisch, wenn sie sich ändert. Eine gewählte Kamera wird gemerkt. Ist sie nicht angeschlossen, nutzt NailCue die Standardkamera und verwendet sie wieder, sobald sie zurück ist.',
  cameraAuto: 'Automatische Auswahl (Systemstandard)',
  cameraFallbackName: 'Kamera {n}',
  cameraUnavailable: 'Gemerkte Kamera (nicht verfügbar)',
  debugCameraHelp: 'Gilt nur für dieses Fenster und wird nicht gespeichert. Die gespeicherte Kamera ändert sich in den Einstellungen.',
  sectionQuiet: 'Ruhezeiten',
  sectionReminders: 'Erinnerungen',
  sectionGeneral: 'Allgemein',
  errorOsBlocked: 'Das Betriebssystem blockiert die Kamera für NailCue. Öffne die Systemeinstellungen, erlaube den Zugriff und starte dann erneut.',
  sensitivityLabel: 'Empfindlichkeit',
  sensitivityHelp: 'Ab welchem Abstand zwischen Fingerspitze und Mund die Hand als „nah“ gilt, in Augenabständen. Höher heißt empfindlicher, die Hand zählt schon aus größerem Abstand. Standard: 0,2.',
  dwellLabel: 'Verweildauer in Sekunden',
  dwellHelp: 'So lange muss die Hand nah am Mund bleiben, bevor ein Hinweis erscheint.',
  cooldownLabel: 'Pause zwischen Hinweisen in Sekunden',
  cooldownHelp: 'Nach einem Hinweis zeigt NailCue für diese Zeit keinen weiteren.',
  quietEnable: 'Ruhezeiten verwenden',
  quietHelp: 'In dieser Zeit zeigt NailCue keine Hinweise.',
  quietStart: 'Beginn',
  quietEnd: 'Ende',
  quietOvernight: 'Die Ruhezeit reicht über Mitternacht bis zum nächsten Tag.',
  styleLegend: 'Art des Hinweises',
  styleOverlay: 'Dezentes Einblendfenster',
  styleOverlayHelp: 'Erscheint kurz und verschwindet nach 8 Sekunden. Es nimmt keinen Fokus und ist nicht per Tastatur erreichbar.',
  styleNotification: 'Systembenachrichtigung',
  styleNotificationHelp: 'Nutzt den Benachrichtigungskanal des Betriebssystems, auch für Hilfstechnologien.',
  presetLegend: 'Wortlaut des Hinweises',
  presetCustom: 'Eigener Text',
  customLabel: 'Eigener Text (höchstens 80 Zeichen)',
  customHelp: 'Frei wählbar, auch mit Emoji. Bleibt das Feld leer, wird der freundliche Standardhinweis verwendet.',
  customCount: 'Zeichen',
  templatesLegend: 'Farbvorlagen für das Einblendfenster',
  templatesHelp: 'Wähle eine oder mehrere Vorlagen. Bei jeder Erinnerung wird zufällig eine davon gezeigt, nie zweimal dieselbe hintereinander. Ohne Auswahl erscheint der klassische Look. Alle Farbpaare haben mindestens 7:1 Kontrast. Bei ausgewählten Vorlagen kannst du den Text direkt in der Vorschau ändern.',
  templateTextLabel: 'Text für Vorlage {name}',
  jiggleLabel: 'Kurzes Wackeln beim Erscheinen',
  jiggleHelp: 'Manchmal, mit zufälliger Stärke, wackelt das Fenster kurz. Entfällt, wenn das System reduzierte Bewegung verlangt.',
  positionLegend: 'Position des Einblendfensters',
  positionCursor: 'Beim Mauszeiger',
  positionCursorHelp: 'Erscheint auf dem Bildschirm, auf dem sich der Mauszeiger gerade befindet, ohne den Fokus zu nehmen.',
  positionCorner: 'Feste Ecke oben rechts',
  positionCornerHelp: 'Erscheint immer oben rechts auf dem Hauptbildschirm.',
  captureLabel: 'NailCue-Fenster bei Bildschirmfreigabe ausblenden',
  captureHelp: 'Bittet das Betriebssystem, alle NailCue-Fenster aus Bildschirmfreigaben (z. B. Teams, Zoom), Aufnahmen und Screenshots herauszuhalten: Einstellungen, Debug-Ansicht mit Kamerabild und Einblendfenster. Das ist derselbe Mechanismus, den z. B. Passwortmanager nutzen. Er greift nicht bei jeder Aufnahme-Methode, bitte einmal testen. Für eigene Screenshots, etwa für Fehlerberichte, kurz ausschalten. Systembenachrichtigungen folgen den Einstellungen deines Betriebssystems.',
  notificationLimits: 'Systembenachrichtigungen erscheinen dort, wo das Betriebssystem sie anzeigt.',
  notificationBlocked: 'Das Betriebssystem lässt keine Systembenachrichtigungen von NailCue zu. Hinweise erscheinen deshalb als Einblendfenster. Erlaube Mitteilungen für NailCue in den Systemeinstellungen, dann klappt es beim nächsten Hinweis.',
  openNotificationSettings: 'Mitteilungseinstellungen öffnen',
  previewLabel: 'Vorschau',
  testReminder: 'Hinweis testen',
  languageLabel: 'Sprache',
  langSystem: 'Systemsprache',
  langDe: 'Deutsch',
  langEn: 'English',
  launchLabel: 'Beim Anmelden starten',
  launchHelp: 'NailCue startet dann nur im Hintergrund. Die Kamera bleibt aus, bis du auf Start klickst.',
  launchUnsupported: 'Nur in der installierten App verfügbar, nicht im Entwicklungsmodus.',
  updateLabel: 'Auf Updates prüfen',
  updateHelp: 'NailCue fragt dann beim Start und danach einmal täglich bei GitHub nach einer neueren Version. Es werden keine Daten von dir gesendet, über die Anfrage selbst hinaus.',
  updateCheckNow: 'Jetzt prüfen',
  updateOpenRelease: 'Release-Seite öffnen',
  updateIdle: 'Noch nicht geprüft.',
  updateChecking: 'Suche nach Updates …',
  updateUpToDate: 'NailCue ist aktuell.',
  updateAvailableNotify: 'Version {version} ist verfügbar.',
  updateAvailableAuto: 'Version {version} ist verfügbar und wird heruntergeladen.',
  updateDownloaded: 'Version {version} ist heruntergeladen und wird beim Beenden von NailCue installiert.',
  updateError: 'Die Update-Prüfung ist fehlgeschlagen. Das kann an der Internetverbindung liegen.',
  updateOff: 'Die Update-Prüfung ist aus.',
  updateHintMac: 'Mit Homebrew aktualisierst du so: brew upgrade --cask nailcue',
  updateHintLinuxDeb: 'Lade die neue .deb-Datei von der Release-Seite und installiere sie mit deinem Paketmanager.',
  counterTitle: 'Erinnerungszähler',
  counterIntro: 'So oft hat NailCue dich bisher erinnert:',
  counterNote: 'Gezählt werden nur echte Hinweise. „Hinweis testen“ und Ruhezeiten zählen nicht. Die Zahl sagt nichts darüber, ob du geknabbert hättest, und die Erkennung kann sich irren.',
  counterReset: 'Zähler zurücksetzen',
  counterResetQuestion: 'Zähler und Verlauf wirklich löschen und auf 0 setzen? Das lässt sich nicht rückgängig machen.',
  counterResetConfirm: 'Ja, zurücksetzen',
  counterResetCancel: 'Abbrechen',
  counterResetDone: 'Zähler zurückgesetzt',
  navStatistics: 'Statistiken',
  statsTitle: 'Statistiken',
  statsPeriodLegend: 'Zeitraum',
  statsPeriodLabel: 'Zeitraum wählen',
  statsPresetToday: 'Heute',
  statsPreset7d: 'Letzte 7 Tage',
  statsPreset30d: 'Letzte 30 Tage',
  statsPreset90d: 'Letzte 90 Tage',
  statsPresetYear: 'Dieses Jahr',
  statsPresetAll: 'Seit Beginn des Verlaufs',
  statsPresetCustom: 'Eigener Zeitraum',
  statsFrom: 'Von',
  statsTo: 'Bis',
  statsResolutionLegend: 'Auflösung des Diagramms',
  statsResDay: 'Pro Tag',
  statsResMonth: 'Pro Monat',
  statsResYear: 'Pro Jahr',
  statsDayUnavailable: 'Pro Tag ist nur bis 366 Tage möglich. Für diesen Zeitraum zeigt NailCue Monate.',
  statsFiguresTitle: 'Kennzahlen',
  statsTotal: 'Gesamt (Erinnerungszähler)',
  statsSum: 'Erinnerungen im Zeitraum',
  statsAvgDay: 'Durchschnitt pro Tag',
  statsAvgHour: 'Durchschnitt pro Stunde',
  statsPeak: 'Höchster Tag',
  statsNoPeak: 'keiner',
  statsRange: 'Ausgewertet: {from} bis {to} ({days} Tage)',
  statsTrendDown: 'Trend: In der zweiten Hälfte des Zeitraums gab es im Schnitt {percent} % weniger Erinnerungen pro Tag als in der ersten ({second} statt {first}).',
  statsTrendUp: 'Trend: In der zweiten Hälfte des Zeitraums gab es im Schnitt {percent} % mehr Erinnerungen pro Tag als in der ersten ({second} statt {first}).',
  statsTrendUpNoPercent: 'Trend: In der ersten Hälfte des Zeitraums gab es keine Erinnerungen, in der zweiten im Schnitt {second} pro Tag.',
  statsTrendSimilar: 'Trend: Die Zahl der Erinnerungen pro Tag ist in beiden Hälften des Zeitraums ähnlich ({first} und {second}).',
  statsTrendInsufficient: 'Trend: Für einen Trend braucht es mindestens 14 Tage im Zeitraum.',
  statsTrendCaveat: 'Die Zahl der Erinnerungen misst nicht, ob du das Knabbern verhindert hast. Sie zeigt nur, wie oft die Erkennung angeschlagen hat.',
  statsEmpty: 'Noch kein Verlauf. Er beginnt mit der nächsten Erinnerung.',
  statsNoteSince: 'Der Verlauf beginnt am {date}.',
  statsNoteOlder: 'Davor gab es {count} Erinnerungen, die nur im Gesamtzähler stehen.',
  statsNoteZero: 'Tage, an denen die Erkennung nicht lief, zählen als 0.',
  statsChartTitle: 'Verlauf der Erinnerungen',
  statsChartDesc: 'Säulendiagramm, Auflösung {resolution}, {from} bis {to}: {sum} Erinnerungen insgesamt.',
  statsChartDescPeak: 'Höchster Wert: {peak} am {day}.',
  statsChartAvg: 'Gestrichelte Linie: gleitender Durchschnitt über 7 Tage.',
  statsTableLabel: 'Tabelle mit den Werten des Diagramms',
  statsTableCaption: 'Erinnerungen im gewählten Zeitraum',
  statsColPeriod: 'Zeitraum',
  statsColCount: 'Anzahl',
  statsAnnounce: '{period}: {sum} Erinnerungen',
  privacyTitle: 'Datenschutz und Grenzen',
  privacySections: [
    { heading: 'Kamerabilder', body: 'Die Bilder werden nur im Arbeitsspeicher des Erkennungsfensters verarbeitet. Sie werden nicht gespeichert und nicht gesendet, auch nicht zwischen den Fenstern der App. Zwischen den Fenstern werden nur Zahlen, Status und Text ausgetauscht.' },
    { heading: 'Alles lokal', body: 'Die Erkennungsmodelle und die Rechenbausteine sind in der App enthalten. Die Erkennung braucht kein Netzwerk. Die Fenster der App können keine Verbindung aufbauen, eine Inhaltsrichtlinie und ein Anfragefilter blockieren das. Die einzige Ausnahme ist die Update-Prüfung.' },
    { heading: 'Update-Prüfung', body: 'Wenn du sie nicht ausschaltest, fragt der Hauptprozess der App beim Start und danach einmal täglich bei GitHub nach der neuesten Version. Kontaktiert werden nur GitHub-Server, ohne Anmeldung und ohne Cookies. NailCue speichert dazu nichts und sendet nichts über dich, außer was eine HTTPS-Anfrage technisch enthält (zum Beispiel deine IP-Adresse). Ausschalten kannst du sie in den Einstellungen unter „Auf Updates prüfen“. Kamerabilder sind nie beteiligt.' },
    { heading: 'Kamera nur mit dir', body: 'Die Kamera startet erst, nachdem du zugestimmt und auf Start geklickt hast. Pause und Stopp beenden die Kamera. Das Kamerasymbol zeigt dir, wann sie läuft.' },
    { heading: 'Was gespeichert wird', body: 'Gespeichert werden deine Einstellungen, der Erinnerungszähler (eine Gesamtzahl und der Tag der ersten gezählten Erinnerung) und für die Statistiken, wie viele Erinnerungen pro Stunde und Tag gezeigt wurden, jeweils in lokalen Dateien auf diesem Gerät. Einzelne Ereignisse, Minuten oder Sekunden und Bilder werden nicht gespeichert. Die Zählwerte werden drei Jahre aufbewahrt, ältere fallen weg. Zurücksetzen in den Einstellungen löscht Zähler und Verlauf. Nichts davon wird irgendwohin gesendet.' },
    { heading: 'Grenzen', body: 'Die Erkennung ist eine unkalibrierte Heuristik. Sie kann sich irren, Hinweise können fälschlich oder gar nicht erscheinen. NailCue ist ein Hilfsmittel zur Selbstwahrnehmung und kein Medizinprodukt.' },
  ],
};

const en: Texts = {
  appName: 'NailCue',
  tagline: 'Catch the habit. Break the cycle.',
  experimental: 'Experimental heuristic, not reliable detection. NailCue is a self-awareness aid, not a medical device.',
  consentTitle: 'Before the camera starts',
  consentIntro:
    'NailCue can use the camera to notice when a hand moves towards your mouth, so it can show a gentle nudge. We need your consent for that.',
  consentPoints: [
    'Camera frames stay in memory. They are not saved and not sent anywhere.',
    'Everything runs locally on this device. The app needs no internet connection. Only an update check, which you can turn off, asks GitHub.',
    'NailCue then runs in the background with an icon in the menu bar or system tray. There you can pause or stop the camera any time. It only starts after you click.',
    'Detection is an early prototype. It can be wrong, for example confusing resting your chin, drinking or eating with nail biting.',
  ],
  consentLimits: 'When a gesture is detected, NailCue shows a short, calm reminder. You decide when and how in the settings.',
  consentAccept: 'Agree & start camera',
  consentDecline: 'Cancel',
  declinedTitle: 'The camera stays off',
  declinedBody: 'Without your consent NailCue does not use the camera. You can change your mind any time.',
  declinedReview: 'Read the notes again',
  start: 'Start camera',
  stop: 'Stop',
  starting: 'Starting camera …',
  loadingModels: 'Loading local models …',
  cameraOn: 'Camera on',
  cameraOff: 'Camera off',
  privacyReminder: 'Frames stay in memory and are never saved or sent.',
  permissionDeniedTitle: 'No access to the camera',
  permissionDeniedBody: 'The operating system blocks the camera for NailCue. Allow access in the system settings, then start the camera again.',
  openSettings: 'Open system settings',
  errorTitle: 'Something went wrong',
  errorCamera: 'The camera could not be started.',
  errorDetector: 'The local models could not be loaded.',
  metrics: 'Measurements',
  distance: 'Fingertip to mouth distance',
  distanceHelp: 'in eye distances',
  trend: 'Trend',
  trendValues: {
    approaching: 'approaching',
    steady: 'steady',
    receding: 'receding',
    unknown: 'unknown',
  },
  dwell: 'Time near the mouth',
  fps: 'Frames per second (analysis)',
  mouthHeld: 'Mouth position',
  mouthHeldYes: 'last known position (face occluded)',
  mouthHeldNo: 'detected live',
  confidence: 'Heuristic score (uncalibrated)',
  delegate: 'Compute path',
  handNear: 'Hand near mouth',
  handNearYes: 'Yes, hand near mouth',
  handNearNo: 'No',
  threshold: '“Near mouth” threshold',
  thresholdHelp: 'in eye distances. Smaller means the hand has to get closer.',
  videoLabel: 'Camera image, mirrored',
  overlayLabel: 'Markers for hands and mouth',
  none: '–',
  settingsTitle: 'NailCue',
  pause: 'Pause',
  resume: 'Resume',
  openDebug: 'Open debug view',
  statusStopped: 'Camera off. NailCue is stopped.',
  statusStarting: 'Camera starting …',
  statusRunning: 'Camera on. NailCue watches for gestures in the background.',
  statusPaused: 'Paused. The camera is off.',
  statusError: 'The camera is not running.',
  errorAppBlocked: 'Camera access was not allowed for NailCue. Check the system settings and the app permission.',
  errorNotFound: 'No suitable camera was found. Connect a camera and start again.',
  errorInUse: 'The camera is in use by another app. Close the other app and start again.',
  errorOther: 'The camera or the models could not be started.',
  overlayDismiss: 'Dismiss',
  navLabel: 'Sections',
  skipToContent: 'Skip to content',
  savedNote: 'Saved',
  valueAdjusted: 'Allowed values are {min} to {max}. NailCue corrected the value.',
  navSettings: 'Settings',
  navPrivacy: 'Privacy',
  sectionStatus: 'Status and controls',
  sectionDetection: 'Detection',
  cameraLabel: 'Camera',
  cameraHelp:
    'With "Automatic selection" NailCue follows the system default camera and switches automatically when it changes. A camera you pick is remembered. If it is not connected, NailCue uses the default camera and picks it again once it is back.',
  cameraAuto: 'Automatic selection (system default)',
  cameraFallbackName: 'Camera {n}',
  cameraUnavailable: 'Remembered camera (not available)',
  debugCameraHelp: 'Applies to this window only and is not saved. Change the saved camera in the settings.',
  sectionQuiet: 'Quiet hours',
  sectionReminders: 'Reminders',
  sectionGeneral: 'General',
  errorOsBlocked: 'The operating system blocks the camera for NailCue. Open the system settings, allow access, then start again.',
  sensitivityLabel: 'Sensitivity',
  sensitivityHelp: 'How far from the mouth a fingertip still counts as “near”, in eye distances. Higher is more sensitive, the hand counts from further away. Default: 0.2.',
  dwellLabel: 'Dwell time in seconds',
  dwellHelp: 'How long the hand has to stay near the mouth before a reminder appears.',
  cooldownLabel: 'Pause between reminders in seconds',
  cooldownHelp: 'After a reminder, NailCue shows no further one for this long.',
  quietEnable: 'Use quiet hours',
  quietHelp: 'NailCue shows no reminders during this time.',
  quietStart: 'Start',
  quietEnd: 'End',
  quietOvernight: 'The quiet period runs past midnight into the next day.',
  styleLegend: 'Reminder style',
  styleOverlay: 'Subtle overlay',
  styleOverlayHelp: 'Appears briefly and disappears after 8 seconds. It does not take focus and cannot be reached by keyboard.',
  styleNotification: 'System notification',
  styleNotificationHelp: 'Uses the notification channel of the operating system, including for assistive technology.',
  presetLegend: 'Reminder wording',
  presetCustom: 'Custom text',
  customLabel: 'Custom text (at most 80 characters)',
  customHelp: 'Free text, emoji welcome. If left empty, the friendly default hint is used.',
  customCount: 'characters',
  templatesLegend: 'Overlay colour templates',
  templatesHelp: 'Pick one or more templates. Each reminder shows one of them at random, never the same twice in a row. With nothing selected the classic look is used. Every colour pair has at least 7:1 contrast. For selected templates you can edit the text right in the preview.',
  templateTextLabel: 'Text for template {name}',
  jiggleLabel: 'Short shake when it appears',
  jiggleHelp: 'Sometimes, with random strength, the overlay shakes briefly. Skipped when the system asks for reduced motion.',
  positionLegend: 'Overlay position',
  positionCursor: 'Near the mouse cursor',
  positionCursorHelp: 'Appears on the display where the mouse cursor currently is, without taking focus.',
  positionCorner: 'Fixed top-right corner',
  positionCornerHelp: 'Always appears top right on the main display.',
  captureLabel: 'Hide NailCue windows during screen sharing',
  captureHelp: 'Asks the operating system to keep all NailCue windows out of screen shares (for example Teams, Zoom), recordings and screenshots: settings, the debug view with the camera image and the overlay. Password managers use the same mechanism. It does not work with every capture method, so please test it once. Turn it off briefly for your own screenshots, for example for bug reports. System notifications follow your operating system settings.',
  notificationLimits: 'System notifications appear wherever the operating system shows them.',
  notificationBlocked: 'The operating system does not allow system notifications from NailCue, so reminders appear as overlay instead. Allow notifications for NailCue in the system settings and the next reminder will use them.',
  openNotificationSettings: 'Open notification settings',
  previewLabel: 'Preview',
  testReminder: 'Test reminder',
  languageLabel: 'Language',
  langSystem: 'System language',
  langDe: 'Deutsch',
  langEn: 'English',
  launchLabel: 'Launch at login',
  launchHelp: 'NailCue then starts in the background only. The camera stays off until you click Start.',
  launchUnsupported: 'Only available in the installed app, not in development mode.',
  updateLabel: 'Check for updates',
  updateHelp: 'NailCue then asks GitHub at startup and once a day whether a newer version exists. Nothing about you is sent beyond what the request itself involves.',
  updateCheckNow: 'Check now',
  updateOpenRelease: 'Open release page',
  updateIdle: 'Not checked yet.',
  updateChecking: 'Checking for updates …',
  updateUpToDate: 'NailCue is up to date.',
  updateAvailableNotify: 'Version {version} is available.',
  updateAvailableAuto: 'Version {version} is available and is being downloaded.',
  updateDownloaded: 'Version {version} is downloaded and will be installed when you quit NailCue.',
  updateError: 'The update check failed. This can be caused by the internet connection.',
  updateOff: 'The update check is off.',
  updateHintMac: 'With Homebrew, update with: brew upgrade --cask nailcue',
  updateHintLinuxDeb: 'Download the new .deb file from the release page and install it with your package manager.',
  counterTitle: 'Reminder counter',
  counterIntro: 'Reminders so far:',
  counterNote: 'Only real reminders are counted. “Test reminder” and quiet hours do not count. The number does not tell whether you would have bitten, and detection can be wrong.',
  counterReset: 'Reset counter',
  counterResetQuestion: 'Really delete the counter and the history and set the counter to 0? This cannot be undone.',
  counterResetConfirm: 'Yes, reset',
  counterResetCancel: 'Cancel',
  counterResetDone: 'Counter reset',
  navStatistics: 'Statistics',
  statsTitle: 'Statistics',
  statsPeriodLegend: 'Period',
  statsPeriodLabel: 'Choose period',
  statsPresetToday: 'Today',
  statsPreset7d: 'Last 7 days',
  statsPreset30d: 'Last 30 days',
  statsPreset90d: 'Last 90 days',
  statsPresetYear: 'This year',
  statsPresetAll: 'Since the history began',
  statsPresetCustom: 'Custom period',
  statsFrom: 'From',
  statsTo: 'To',
  statsResolutionLegend: 'Chart resolution',
  statsResDay: 'Per day',
  statsResMonth: 'Per month',
  statsResYear: 'Per year',
  statsDayUnavailable: 'Per day is only available up to 366 days. For this period NailCue shows months.',
  statsFiguresTitle: 'Key figures',
  statsTotal: 'Total (reminder counter)',
  statsSum: 'Reminders in the period',
  statsAvgDay: 'Average per day',
  statsAvgHour: 'Average per hour',
  statsPeak: 'Highest day',
  statsNoPeak: 'none',
  statsRange: 'Evaluated: {from} to {to} ({days} days)',
  statsTrendDown: 'Trend: In the second half of the period there were on average {percent}% fewer reminders per day than in the first ({second} instead of {first}).',
  statsTrendUp: 'Trend: In the second half of the period there were on average {percent}% more reminders per day than in the first ({second} instead of {first}).',
  statsTrendUpNoPercent: 'Trend: There were no reminders in the first half of the period, and on average {second} per day in the second.',
  statsTrendSimilar: 'Trend: The number of reminders per day is similar in both halves of the period ({first} and {second}).',
  statsTrendInsufficient: 'Trend: A trend needs at least 14 days in the period.',
  statsTrendCaveat: 'The number of reminders does not measure whether you stopped biting. It only shows how often detection triggered.',
  statsEmpty: 'No history yet. It starts with the next reminder.',
  statsNoteSince: 'The history begins on {date}.',
  statsNoteOlder: 'Before that there were {count} reminders, which are only in the total counter.',
  statsNoteZero: 'Days on which detection did not run count as 0.',
  statsChartTitle: 'Reminders over time',
  statsChartDesc: 'Bar chart, resolution {resolution}, {from} to {to}: {sum} reminders in total.',
  statsChartDescPeak: 'Highest value: {peak} on {day}.',
  statsChartAvg: 'Dashed line: moving average over 7 days.',
  statsTableLabel: 'Table with the values of the chart',
  statsTableCaption: 'Reminders in the chosen period',
  statsColPeriod: 'Period',
  statsColCount: 'Count',
  statsAnnounce: '{period}: {sum} reminders',
  privacyTitle: 'Privacy and limits',
  privacySections: [
    { heading: 'Camera frames', body: 'Frames are processed in memory in the detection window only. They are never saved and never sent, not even between the windows of the app. Windows only exchange numbers, status and text.' },
    { heading: 'Everything local', body: 'The detection models and the compute components are bundled with the app. Detection needs no network. The app windows cannot open any connection, a content security policy and a request filter block that. The only exception is the update check.' },
    { heading: 'Update check', body: 'Unless you turn it off, the main process of the app asks GitHub for the latest version at startup and then once a day. Only GitHub servers are contacted, without login and without cookies. NailCue stores nothing about it and sends nothing about you beyond what an HTTPS request technically contains (for example your IP address). You can turn it off in the settings under "Check for updates". Camera frames are never involved.' },
    { heading: 'Camera only with you', body: 'The camera starts only after you agreed and clicked Start. Pause and Stop end the camera. The camera indicator shows when it is running.' },
    { heading: 'What is stored', body: 'Stored are your settings, the reminder counter (one total and the day of the first counted reminder) and, for the statistics, how many reminders were shown per hour and day, each in a local file on this device. Single events, minutes or seconds and images are not stored. The counts are kept for three years, older ones are dropped. Resetting in the settings deletes the counter and the history. None of it is ever sent anywhere.' },
    { heading: 'Limits', body: 'Detection is an uncalibrated heuristic. It can be wrong, and reminders can appear by mistake or not at all. NailCue is a self-awareness aid, not a medical device.' },
  ],
};

export const TEXTS: Record<Lang, Texts> = { de, en };
