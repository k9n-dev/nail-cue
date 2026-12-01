import type { NailCueApi } from '../../../electron/ipc-channels';

declare global {
  interface Window {
    /** Exposed by the Electron preload script. Undefined when opened in a plain browser. */
    nailcue?: NailCueApi;
  }
}

export {};
