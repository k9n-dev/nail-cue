import type { MenuItemConstructorOptions } from 'electron';
import { counterSummary, type Language, type ReminderCounter } from '@nailcue/core';
import type { MonitoringStatus } from './ipc-channels';
import { mainTexts } from './main-texts';
import { canPause, canStart, canStop } from './monitoring-state';

export interface TrayActions {
  start(): void;
  pause(): void;
  stop(): void;
  openSettings(): void;
  openStatistics(): void;
  openDebug(): void;
  quit(): void;
}

/**
 * Tray menu as a plain template (no Electron runtime needed, so it is unit-testable).
 * The two disabled info lines come first: camera status, then the reminder counter.
 */
export function buildMenuTemplate(
  status: MonitoringStatus,
  lang: Language,
  counter: ReminderCounter,
  actions: TrayActions,
): MenuItemConstructorOptions[] {
  const t = mainTexts(lang);
  return [
    { label: t.statusLabel[status.state], enabled: false },
    { label: counterSummary(counter, lang), enabled: false },
    { type: 'separator' },
    {
      label: status.state === 'paused' ? t.resume : t.start,
      enabled: canStart(status.state),
      click: actions.start,
    },
    { label: t.pause, enabled: canPause(status.state), click: actions.pause },
    { label: t.stop, enabled: canStop(status.state), click: actions.stop },
    { type: 'separator' },
    { label: t.settings, click: actions.openSettings },
    { label: t.statistics, click: actions.openStatistics },
    { label: t.debug, click: actions.openDebug },
    { type: 'separator' },
    { label: t.quit, click: actions.quit },
  ];
}
