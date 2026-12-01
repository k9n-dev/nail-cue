import { Injectable, signal } from '@angular/core';

const DEFAULT_THRESHOLD = 0.6;

@Injectable({ providedIn: 'root' })
export class SettingsService {
  readonly ready = signal(false);
  readonly consentGiven = signal(false);
  readonly threshold = signal(DEFAULT_THRESHOLD);

  async load(): Promise<void> {
    const s = await window.nailcue?.getSettings();
    if (s) {
      this.consentGiven.set(s.consentGiven);
      this.threshold.set(s.threshold);
    }
    this.ready.set(true);
  }

  async giveConsent(): Promise<void> {
    this.consentGiven.set(true);
    await window.nailcue?.setSettings({ consentGiven: true });
  }

  async setThreshold(value: number): Promise<void> {
    this.threshold.set(value);
    await window.nailcue?.setSettings({ threshold: value });
  }
}
