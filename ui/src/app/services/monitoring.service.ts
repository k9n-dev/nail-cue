import { computed, Injectable, signal } from '@angular/core';
import type { MonitoringCommand, MonitoringStatus } from '../../../../electron/ipc-channels';

const STOPPED: MonitoringStatus = { state: 'stopped', errorKind: null, errorSource: null, cameraActive: false };

/** Renderer-side view of the monitoring state owned by the main process. */
@Injectable({ providedIn: 'root' })
export class MonitoringService {
  readonly status = signal<MonitoringStatus>(STOPPED);
  /** True while a session is starting or running, i.e. Pause/Stop make sense. */
  readonly active = computed(() => this.status().state === 'starting' || this.status().state === 'running');

  private subscribed = false;

  async load(): Promise<void> {
    const api = window.nailcue;
    if (!api) return;
    this.status.set(await api.monitoring.get());
    if (!this.subscribed) {
      this.subscribed = true;
      api.monitoring.onStatus((s) => this.status.set(s));
    }
  }

  start(): Promise<void> {
    return this.run('start');
  }

  resume(): Promise<void> {
    return this.run('resume');
  }

  pause(): Promise<void> {
    return this.run('pause');
  }

  stop(): Promise<void> {
    return this.run('stop');
  }

  private async run(command: MonitoringCommand): Promise<void> {
    const status = await window.nailcue?.monitoring.command(command);
    if (status) this.status.set(status);
  }
}
