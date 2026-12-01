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
  counterTitle: string;
  counterIntro: string;
  counterNote: string;
  counterReset: string;
  counterResetQuestion: string;
  counterResetConfirm: string;
  counterResetCancel: string;
  counterResetDone: string;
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
    'Alles läuft lokal auf diesem Gerät. Die App braucht zur Laufzeit keine Internetverbindung.',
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
  sectionQuiet: 'Ruhezeiten',
  sectionReminders: 'Erinnerungen',
  sectionGeneral: 'Allgemein',
  errorOsBlocked: 'Das Betriebssystem blockiert die Kamera für NailCue. Öffne die Systemeinstellungen, erlaube den Zugriff und starte dann erneut.',
  sensitivityLabel: 'Empfindlichkeit',
  sensitivityHelp: 'Ab welchem Abstand zwischen Fingerspitze und Mund die Hand als „nah“ gilt, in Augenabständen. Höher heißt empfindlicher, die Hand zählt schon aus größerem Abstand. Standard: 0,25.',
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
  counterTitle: 'Erinnerungszähler',
  counterIntro: 'So oft hat NailCue dich bisher erinnert:',
  counterNote: 'Gezählt werden nur echte Hinweise. „Hinweis testen“ und Ruhezeiten zählen nicht. Die Zahl sagt nichts darüber, ob du geknabbert hättest, und die Erkennung kann sich irren.',
  counterReset: 'Zähler zurücksetzen',
  counterResetQuestion: 'Zähler wirklich auf 0 setzen? Das lässt sich nicht rückgängig machen.',
  counterResetConfirm: 'Ja, zurücksetzen',
  counterResetCancel: 'Abbrechen',
  counterResetDone: 'Zähler zurückgesetzt',
  privacyTitle: 'Datenschutz und Grenzen',
  privacySections: [
    { heading: 'Kamerabilder', body: 'Die Bilder werden nur im Arbeitsspeicher des Erkennungsfensters verarbeitet. Sie werden nicht gespeichert und nicht gesendet, auch nicht zwischen den Fenstern der App. Zwischen den Fenstern werden nur Zahlen, Status und Text ausgetauscht.' },
    { heading: 'Alles lokal', body: 'Die Erkennungsmodelle und die Rechenbausteine sind in der App enthalten. Zur Laufzeit gibt es keine Netzwerkverbindung. Eine Inhaltsrichtlinie und ein Anfragefilter blockieren sie zusätzlich.' },
    { heading: 'Kamera nur mit dir', body: 'Die Kamera startet erst, nachdem du zugestimmt und auf Start geklickt hast. Pause und Stopp beenden die Kamera. Das Kamerasymbol zeigt dir, wann sie läuft.' },
    { heading: 'Was gespeichert wird', body: 'Gespeichert werden deine Einstellungen und der Erinnerungszähler (eine Gesamtzahl und der Tag der ersten gezählten Erinnerung), jeweils in lokalen Dateien auf diesem Gerät. Es gibt keinen Verlauf von Ereignissen und keine Uhrzeiten einzelner Erinnerungen. Du kannst den Zähler in den Einstellungen zurücksetzen. Er wird nirgendwohin gesendet.' },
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
    'Everything runs locally on this device. The app needs no internet connection at runtime.',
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
  sectionQuiet: 'Quiet hours',
  sectionReminders: 'Reminders',
  sectionGeneral: 'General',
  errorOsBlocked: 'The operating system blocks the camera for NailCue. Open the system settings, allow access, then start again.',
  sensitivityLabel: 'Sensitivity',
  sensitivityHelp: 'How far from the mouth a fingertip still counts as “near”, in eye distances. Higher is more sensitive, the hand counts from further away. Default: 0.25.',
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
  counterTitle: 'Reminder counter',
  counterIntro: 'Reminders so far:',
  counterNote: 'Only real reminders are counted. “Test reminder” and quiet hours do not count. The number does not tell whether you would have bitten, and detection can be wrong.',
  counterReset: 'Reset counter',
  counterResetQuestion: 'Really set the counter to 0? This cannot be undone.',
  counterResetConfirm: 'Yes, reset',
  counterResetCancel: 'Cancel',
  counterResetDone: 'Counter reset',
  privacyTitle: 'Privacy and limits',
  privacySections: [
    { heading: 'Camera frames', body: 'Frames are processed in memory in the detection window only. They are never saved and never sent, not even between the windows of the app. Windows only exchange numbers, status and text.' },
    { heading: 'Everything local', body: 'The detection models and the compute components are bundled with the app. There is no network connection at runtime. A content security policy and a request filter block it as well.' },
    { heading: 'Camera only with you', body: 'The camera starts only after you agreed and clicked Start. Pause and Stop end the camera. The camera indicator shows when it is running.' },
    { heading: 'What is stored', body: 'Your settings and the reminder counter (one total and the day of the first counted reminder) are stored, each in a local file on this device. There is no event history and no times of individual reminders. You can reset the counter in the settings. It is never sent anywhere.' },
    { heading: 'Limits', body: 'Detection is an uncalibrated heuristic. It can be wrong, and reminders can appear by mistake or not at all. NailCue is a self-awareness aid, not a medical device.' },
  ],
};

export const TEXTS: Record<Lang, Texts> = { de, en };
