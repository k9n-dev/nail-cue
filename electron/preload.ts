import { contextBridge, ipcRenderer } from 'electron';
import { IPC, type NailCueApi } from './ipc-channels';

const api: NailCueApi = {
  requestCameraAccess: () => ipcRenderer.invoke(IPC.cameraRequestAccess),
  openCameraSettings: () => ipcRenderer.invoke(IPC.cameraOpenSystemSettings),
  getSettings: () => ipcRenderer.invoke(IPC.settingsGet),
  setSettings: (patch) => ipcRenderer.invoke(IPC.settingsSet, patch),
};

contextBridge.exposeInMainWorld('nailcue', api);
