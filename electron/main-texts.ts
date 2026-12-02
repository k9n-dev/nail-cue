import type { Language } from '@nailcue/core';
import type { MonitoringState } from './ipc-channels';

/** Strings shown by the main process itself (tray, native notifications). */
export interface MainTexts {
  statusLabel: Record<MonitoringState, string>;
  tooltip: Record<MonitoringState, string>;
  start: string;
  resume: string;
  pause: string;
  stop: string;
  settings: string;
  statistics: string;
  debug: string;
  quit: string;
  notificationTitle: string;
}

const de: MainTexts = {
  statusLabel: {
    stopped: 'Kamera aus',
    starting: 'Kamera startet …',
    running: 'Kamera an',
    paused: 'Pausiert, Kamera aus',
    error: 'Kamera nicht verfügbar',
  },
  tooltip: {
    stopped: 'NailCue: Kamera aus',
    starting: 'NailCue: Kamera startet',
    running: 'NailCue: Kamera an',
    paused: 'NailCue: pausiert, Kamera aus',
    error: 'NailCue: Kamera nicht verfügbar',
  },
  start: 'Starten',
  resume: 'Fortsetzen',
  pause: 'Pausieren',
  stop: 'Stoppen',
  settings: 'Einstellungen …',
  statistics: 'Statistiken …',
  debug: 'Debug-Ansicht …',
  quit: 'NailCue beenden',
  notificationTitle: 'NailCue',
};

const en: MainTexts = {
  statusLabel: {
    stopped: 'Camera off',
    starting: 'Camera starting …',
    running: 'Camera on',
    paused: 'Paused, camera off',
    error: 'Camera unavailable',
  },
  tooltip: {
    stopped: 'NailCue: camera off',
    starting: 'NailCue: camera starting',
    running: 'NailCue: camera on',
    paused: 'NailCue: paused, camera off',
    error: 'NailCue: camera unavailable',
  },
  start: 'Start',
  resume: 'Resume',
  pause: 'Pause',
  stop: 'Stop',
  settings: 'Settings …',
  statistics: 'Statistics …',
  debug: 'Debug view …',
  quit: 'Quit NailCue',
  notificationTitle: 'NailCue',
};

export function mainTexts(lang: Language): MainTexts {
  return lang === 'de' ? de : en;
}
