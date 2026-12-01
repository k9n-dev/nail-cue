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
    'Du kannst die Kamera jederzeit mit „Stopp“ beenden. Die Kamera startet nur nach einem Klick von dir.',
    'Die Erkennung ist ein früher Prototyp. Sie kann sich irren und zum Beispiel Kinn-Aufstützen, Trinken oder Essen mit Knabbern verwechseln.',
  ],
  consentLimits: 'Dieser Prototyp zeigt nur die Kamera mit Hand- und Mund-Markierungen und den Abstand. Es gibt noch keine Erinnerungen.',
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
};

const en: Texts = {
  appName: 'NailCue',
  tagline: 'Catch the habit. Break the cycle.',
  experimental: 'Experimental heuristic, not reliable detection. NailCue is a self-awareness aid, not a medical device.',
  consentTitle: 'Before the camera starts',
  consentIntro:
    'NailCue can use the camera to notice when a hand moves towards your mouth, so it can later show a gentle nudge. We need your consent for that.',
  consentPoints: [
    'Camera frames stay in memory. They are not saved and not sent anywhere.',
    'Everything runs locally on this device. The app needs no internet connection at runtime.',
    'You can end the camera any time with “Stop”. The camera only starts after you click.',
    'Detection is an early prototype. It can be wrong, for example confusing resting your chin, drinking or eating with nail biting.',
  ],
  consentLimits: 'This prototype only shows the camera with hand and mouth markers and the distance. There are no reminders yet.',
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
};

export const TEXTS: Record<Lang, Texts> = { de, en };
