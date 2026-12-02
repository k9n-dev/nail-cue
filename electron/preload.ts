import { contextBridge, ipcRenderer } from 'electron';
import { IPC, IPC_EVENTS, type NailCueApi, type Unsubscribe } from './ipc-channels';

/** Subscribes to a push channel; the Electron event object is never handed to the page. */
function listen<T>(channel: string, cb: (payload: T) => void): Unsubscribe {
  const handler = (_event: unknown, payload: T): void => cb(payload);
  ipcRenderer.on(channel, handler);
  return () => {
    ipcRenderer.removeListener(channel, handler);
  };
}

const api: NailCueApi = {
  settings: {
    get: () => ipcRenderer.invoke(IPC.settingsGet),
    set: (patch) => ipcRenderer.invoke(IPC.settingsSet, patch),
    onChanged: (cb) => listen(IPC_EVENTS.settingsChanged, cb),
  },
  monitoring: {
    get: () => ipcRenderer.invoke(IPC.monitoringGet),
    command: (command) => ipcRenderer.invoke(IPC.monitoringCommand, command),
    onStatus: (cb) => listen(IPC_EVENTS.monitoringStatus, cb),
  },
  app: {
    info: () => ipcRenderer.invoke(IPC.appInfo),
  },
  notifications: {
    status: () => ipcRenderer.invoke(IPC.notificationStatusGet),
    onStatus: (cb) => listen(IPC_EVENTS.notificationStatus, cb),
    openSystemSettings: () => ipcRenderer.invoke(IPC.notificationOpenSystemSettings),
  },
  update: {
    status: () => ipcRenderer.invoke(IPC.updateStatusGet),
    check: () => ipcRenderer.invoke(IPC.updateCheck),
    openRelease: () => ipcRenderer.invoke(IPC.updateOpenRelease),
    onStatus: (cb) => listen(IPC_EVENTS.updateStatus, cb),
  },
  counter: {
    get: () => ipcRenderer.invoke(IPC.counterGet),
    reset: () => ipcRenderer.invoke(IPC.counterReset),
    onChanged: (cb) => listen(IPC_EVENTS.counterChanged, cb),
  },
  stats: {
    get: () => ipcRenderer.invoke(IPC.statsGet),
  },
  navigation: {
    onShow: (cb) => listen(IPC_EVENTS.navigate, cb),
  },
  openCameraSettings: () => ipcRenderer.invoke(IPC.cameraOpenSystemSettings),
  openDebug: () => ipcRenderer.invoke(IPC.windowOpenDebug),
  openSettings: () => ipcRenderer.invoke(IPC.windowOpenSettings),
  testReminder: () => ipcRenderer.invoke(IPC.reminderTest),
  engine: {
    onCommand: (cb) => listen(IPC_EVENTS.engineCommand, cb),
    sendStatus: (status) => ipcRenderer.send(IPC.engineStatus, status),
    sendReminder: () => ipcRenderer.send(IPC.engineReminderDue),
  },
  overlay: {
    onShow: (cb) => listen(IPC_EVENTS.overlayShow, cb),
    ready: () => ipcRenderer.send(IPC.overlayReady),
    dismiss: () => ipcRenderer.send(IPC.overlayDismiss),
  },
};

contextBridge.exposeInMainWorld('nailcue', api);
