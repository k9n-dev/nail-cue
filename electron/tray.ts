import { Menu, nativeImage, Tray, type MenuItemConstructorOptions } from 'electron';
import { counterSummary, type Language, type ReminderCounter } from '@nailcue/core';
import type { MonitoringState, MonitoringStatus } from './ipc-channels';
import { mainTexts } from './main-texts';
import { canPause, canStart, canStop } from './monitoring-state';
import { renderTrayBitmap, type TrayIconState } from './tray-icon';

export interface TrayActions {
  start(): void;
  pause(): void;
  stop(): void;
  openSettings(): void;
  openDebug(): void;
  quit(): void;
}

const ICON_SIZE = 16;

let tray: Tray | null = null;

function iconState(state: MonitoringState): TrayIconState {
  if (state === 'running' || state === 'starting') return 'on';
  return state === 'paused' ? 'paused' : 'off';
}

/** 16 px image with a 32 px representation for high-DPI trays. Template on macOS. */
function trayImage(state: TrayIconState): Electron.NativeImage {
  const style = process.platform === 'darwin' ? 'template' : 'color';
  const image = nativeImage.createFromBitmap(renderTrayBitmap(state, ICON_SIZE, style), {
    width: ICON_SIZE,
    height: ICON_SIZE,
    scaleFactor: 1,
  });
  image.addRepresentation({
    scaleFactor: 2,
    width: ICON_SIZE * 2,
    height: ICON_SIZE * 2,
    buffer: renderTrayBitmap(state, ICON_SIZE * 2, style),
  });
  if (process.platform === 'darwin') image.setTemplateImage(true);
  return image;
}

function buildMenu(status: MonitoringStatus, lang: Language, counter: ReminderCounter, actions: TrayActions): Menu {
  const t = mainTexts(lang);
  const items: MenuItemConstructorOptions[] = [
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
    { label: t.debug, click: actions.openDebug },
    { type: 'separator' },
    { label: t.quit, click: actions.quit },
  ];
  return Menu.buildFromTemplate(items);
}

export function createTray(
  status: MonitoringStatus,
  lang: Language,
  counter: ReminderCounter,
  actions: TrayActions,
): Tray {
  tray = new Tray(trayImage(iconState(status.state)));
  tray.on('click', () => {
    // Windows/Linux: left click opens the settings; macOS shows the menu on click.
    if (process.platform !== 'darwin') actions.openSettings();
  });
  updateTray(status, lang, counter, actions);
  console.log('[main] tray created');
  return tray;
}

export function updateTray(
  status: MonitoringStatus,
  lang: Language,
  counter: ReminderCounter,
  actions: TrayActions,
): void {
  if (!tray) return;
  tray.setImage(trayImage(iconState(status.state)));
  tray.setToolTip(mainTexts(lang).tooltip[status.state]);
  tray.setContextMenu(buildMenu(status, lang, counter, actions));
}

export function destroyTray(): void {
  tray?.destroy();
  tray = null;
}

