import { computed, effect, Injectable, signal } from '@angular/core';
import { DEFAULT_SETTINGS, type NailCueSettings } from '@nailcue/core';
import type { AppInfo } from '../../../../electron/ipc-channels';
import { detectLang, type Lang } from '../i18n';

/** Settings live in the main process (electron-store); this is the renderer-side mirror. */
@Injectable({ providedIn: 'root' })
export class SettingsService {
  readonly ready = signal(false);
  readonly settings = signal<NailCueSettings>(DEFAULT_SETTINGS);
  readonly info = signal<AppInfo | null>(null);

  readonly consentGiven = computed(() => this.settings().consentGiven);
  readonly threshold = computed(() => this.settings().threshold);
  /** Resolved by main from settings.language and the system locale; browser language as fallback. */
  readonly language = computed<Lang>(() => this.info()?.language ?? detectLang());

  private subscribed = false;

  constructor() {
    effect(() => {
      document.documentElement.lang = this.language();
    });
  }

  async load(): Promise<void> {
    const api = window.nailcue;
    if (api) {
      const [settings, info] = await Promise.all([api.settings.get(), api.app.info()]);
      this.settings.set(settings);
      this.info.set(info);
      if (!this.subscribed) {
        this.subscribed = true;
        api.settings.onChanged((s) => {
          this.settings.set(s);
          void api.app.info().then((i) => this.info.set(i));
        });
      }
    }
    this.ready.set(true);
  }

  async update(patch: Partial<NailCueSettings>): Promise<void> {
    this.settings.update((s) => ({ ...s, ...patch }));
    const saved = await window.nailcue?.settings.set(patch);
    if (saved) this.settings.set(saved);
  }

  giveConsent(): Promise<void> {
    return this.update({ consentGiven: true });
  }

  setThreshold(value: number): Promise<void> {
    return this.update({ threshold: value });
  }
}
