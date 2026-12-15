import { ChangeDetectionStrategy, Component, computed, DestroyRef, inject, OnInit, signal } from '@angular/core';
import {
  buildCameraOptions,
  COOLDOWN_SECONDS_RANGE,
  counterDisplay,
  counterSummary,
  CUSTOM_WORDING_MAX_LENGTH,
  DWELL_SECONDS_RANGE,
  EMPTY_COUNTER,
  OVERLAY_TEMPLATES,
  PRESET_TEXTS,
  reminderText,
  THRESHOLD_RANGE,
  type LanguageSetting,
  type NailCueSettings,
  type OverlayPosition,
  type OverlayTemplate,
  overlayText,
  sanitizeCustomWording,
  type ReminderCounter,
  type ReminderPreset,
  type ReminderStyle,
} from '@nailcue/core';
import type { NotificationStatus, SettingsPage, UpdateStatus } from '../../../../electron/ipc-channels';
import { Consent } from '../consent/consent';
import { TEXTS, type Texts } from '../i18n';
import { Privacy } from '../privacy/privacy';
import { Statistics } from '../statistics/statistics';
import { CameraDevicesService } from '../services/camera-devices.service';
import { MonitoringService } from '../services/monitoring.service';
import { SettingsService } from '../services/settings.service';
import { minutesToTime, timeToMinutes } from './time-of-day';

type Page = SettingsPage;
/** Pages the main process may open directly. Mirrors SETTINGS_PAGES in electron/ipc-channels.ts (type-only import here). */
const PAGES: readonly Page[] = ['settings', 'statistics', 'privacy'];

function isPage(value: unknown): value is Page {
  return typeof value === 'string' && (PAGES as readonly string[]).includes(value);
}
type NumberKey = 'dwellSeconds' | 'cooldownSeconds';
/** How long the "saved" note stays, in ms. Long enough to read, short enough not to linger. */
const SAVE_NOTE_MS = 4000;
type StatusShape = Record<'stopped' | 'starting' | 'running' | 'paused' | 'error', string>;

/** Settings window: consent step first, then status/controls, all settings and the privacy page. */
@Component({
  selector: 'nc-settings',
  imports: [Consent, Privacy, Statistics],
  templateUrl: './settings.html',
  styleUrl: './settings.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Settings implements OnInit {
  protected readonly settings = inject(SettingsService);
  protected readonly monitoring = inject(MonitoringService);

  private readonly destroyRef = inject(DestroyRef);
  private readonly cameraDevices = inject(CameraDevicesService);
  protected readonly cameraOptions = computed(() =>
    buildCameraOptions(
      this.cameraDevices.devices(),
      this.settings.settings().cameraDeviceId,
      (n) => this.t.cameraFallbackName.replace('{n}', String(n)),
      this.t.cameraUnavailable,
    ),
  );
  private saveTimer: ReturnType<typeof setTimeout> | null = null;

  protected readonly page = signal<Page>(this.initialPage());
  /** Text of the polite status region. Empty means nothing to announce. */
  protected readonly saveStatus = signal('');
  /** Inline notes for number fields whose entry was outside the allowed range. */
  protected readonly fieldNotes = signal<Record<NumberKey, string | null>>({ dwellSeconds: null, cooldownSeconds: null });
  /** Whether the OS let the last system notification through (reported by main). */
  protected readonly notificationStatus = signal<NotificationStatus>('unknown');
  /** Only relevant while the user chose system notifications. */
  protected readonly notificationsBlocked = computed(
    () => this.notificationStatus() === 'blocked' && this.settings.settings().reminderStyle === 'notification',
  );
  /** Update check state reported by main. */
  protected readonly updateStatus = signal<UpdateStatus>({ mode: 'off', state: 'idle' });
  protected readonly updateText = computed(() => this.describeUpdate(this.updateStatus()));
  /** Where to update when the app cannot do it itself (macOS, Linux deb). */
  protected readonly updateHint = computed(() => {
    const { mode, state } = this.updateStatus();
    if (mode !== 'notify' || state !== 'available') return '';
    return this.settings.info()?.platform === 'darwin' ? this.t.updateHintMac : this.t.updateHintLinuxDeb;
  });
  /** Mirror of the counter kept in main. Shown as plain text, deliberately not a live region. */
  protected readonly counter = signal<ReminderCounter>(EMPTY_COUNTER);
  protected readonly counterBig = computed(() => counterDisplay(this.counter(), this.settings.language()));
  protected readonly confirmingReset = signal(false);
  protected readonly counterText = computed(() => counterSummary(this.counter(), this.settings.language()));
  protected readonly thresholdRange = THRESHOLD_RANGE;
  protected readonly dwellRange = DWELL_SECONDS_RANGE;
  protected readonly cooldownRange = COOLDOWN_SECONDS_RANGE;
  protected readonly customMax = CUSTOM_WORDING_MAX_LENGTH;
  protected readonly templates: readonly OverlayTemplate[] = OVERLAY_TEMPLATES;
  protected readonly presets: readonly Exclude<ReminderPreset, 'custom'>[] = ['fingers', 'pause', 'hands', 'breath'];
  /** Shape (not colour) that repeats the monitoring state. Decorative, the text carries the meaning. */
  protected readonly shapes: StatusShape = { stopped: '○', starting: '◐', running: '●', paused: '❚❚', error: '▲' };

  /** Live values while a field is being edited, before it is committed on change. */
  private readonly thresholdDraft = signal<number | null>(null);
  private readonly customDraft = signal<string | null>(null);

  protected readonly thresholdShown = computed(() => this.thresholdDraft() ?? this.settings.settings().threshold);
  protected readonly customShown = computed(() => this.customDraft() ?? this.settings.settings().customWording);
  protected readonly preview = computed(() => {
    const s = this.settings.settings();
    return reminderText({ reminderPreset: s.reminderPreset, customWording: this.customShown() }, this.settings.language());
  });
  /** Locale-aware readout ("0,25" in German, "0.25" in English), matching the number inputs. */
  protected readonly thresholdText = computed(() =>
    new Intl.NumberFormat(this.settings.language(), { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(
      this.thresholdShown(),
    ),
  );
  protected readonly customLength = computed(() => Array.from(this.customShown()).length);
  protected readonly overnight = computed(() => {
    const q = this.settings.settings().quietHours;
    return q.startMinute > q.endMinute;
  });

  protected get t(): Texts {
    return TEXTS[this.settings.language()];
  }

  ngOnInit(): void {
    this.cameraDevices.watch(this.destroyRef);
    void this.monitoring.load();
    void this.loadNotificationStatus();
    void this.loadUpdateStatus();
    void this.loadCounter();
    // The tray can ask an open window to switch page. Focus moves to the content so it is not lost.
    const unsubscribeNavigation = window.nailcue?.navigation.onShow((page) => {
      if (!isPage(page)) return;
      this.page.set(page);
      setTimeout(() => document.getElementById('content')?.focus());
    });
    this.destroyRef.onDestroy(() => {
      unsubscribeNavigation?.();
      if (this.saveTimer) clearTimeout(this.saveTimer);
    });
  }

  /** Skip link: moves focus to the main region without touching the URL (the app runs under a custom protocol). */
  protected focusContent(event: Event, content: HTMLElement): void {
    event.preventDefault();
    content.focus();
  }

  /** Persists a patch and then shows one short, polite confirmation. */
  private async save(patch: Partial<NailCueSettings>): Promise<void> {
    await this.settings.update(patch);
    this.saveStatus.set(this.t.savedNote);
    if (this.saveTimer) clearTimeout(this.saveTimer);
    this.saveTimer = setTimeout(() => this.saveStatus.set(''), SAVE_NOTE_MS);
  }

  protected clearNote(key: NumberKey): void {
    if (this.fieldNotes()[key]) this.fieldNotes.update((n) => ({ ...n, [key]: null }));
  }

  protected async onAccepted(): Promise<void> {
    await this.settings.giveConsent();
    await this.monitoring.start();
  }

  protected presetText(preset: Exclude<ReminderPreset, 'custom'>): string {
    return PRESET_TEXTS[this.settings.language()][preset];
  }

  protected timeValue(minutes: number): string {
    return minutesToTime(minutes);
  }

  protected statusText(): string {
    const t = this.t;
    switch (this.monitoring.status().state) {
      case 'stopped':
        return t.statusStopped;
      case 'starting':
        return t.statusStarting;
      case 'running':
        return t.statusRunning;
      case 'paused':
        return t.statusPaused;
      case 'error':
        return t.statusError;
    }
  }

  protected errorText(): string | null {
    const s = this.monitoring.status();
    if (s.state !== 'error') return null;
    if (s.errorSource === 'detector') return this.t.errorDetector;
    switch (s.errorKind) {
      case 'os-blocked':
        return this.t.errorOsBlocked;
      case 'app-blocked':
        return this.t.errorAppBlocked;
      case 'not-found':
        return this.t.errorNotFound;
      case 'in-use':
        return this.t.errorInUse;
      default:
        return this.t.errorOther;
    }
  }

  protected show(page: Page): void {
    this.page.set(page);
  }

  protected onThresholdInput(event: Event): void {
    this.thresholdDraft.set(Number((event.target as HTMLInputElement).value));
  }

  protected async onThresholdChange(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    this.thresholdDraft.set(null);
    await this.save({ threshold: Number(input.value) });
    input.value = String(this.settings.settings().threshold);
  }

  /** Commits a number field; the stored (sanitised) value is written back into the input. */
  protected async onNumberChange(key: NumberKey, event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const value = input.valueAsNumber;
    const range = key === 'dwellSeconds' ? this.dwellRange : this.cooldownRange;
    const outOfRange = !Number.isFinite(value) || value < range.min || value > range.max;
    this.fieldNotes.update((n) => ({
      ...n,
      [key]: outOfRange ? this.t.valueAdjusted.replace('{min}', String(range.min)).replace('{max}', String(range.max)) : null,
    }));
    if (Number.isFinite(value)) await this.save({ [key]: value });
    input.value = String(this.settings.settings()[key]);
  }

  protected setQuietEnabled(event: Event): Promise<void> {
    const isEnabled = (event.target as HTMLInputElement).checked;
    return this.save({ quietHours: { ...this.settings.settings().quietHours, isEnabled } });
  }

  protected async onQuietTime(key: 'startMinute' | 'endMinute', event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const minutes = timeToMinutes(input.value);
    if (minutes !== null) {
      await this.save({ quietHours: { ...this.settings.settings().quietHours, [key]: minutes } });
    }
    input.value = minutesToTime(this.settings.settings().quietHours[key]);
  }

  protected setStyle(reminderStyle: ReminderStyle): Promise<void> {
    return this.save({ reminderStyle });
  }

  protected setPosition(overlayPosition: OverlayPosition): Promise<void> {
    return this.save({ overlayPosition });
  }
  protected isTemplateSelected(id: string): boolean {
    return this.settings.settings().overlayTemplates.includes(id);
  }
  protected toggleTemplate(id: string): Promise<void> {
    const selected = this.settings.settings().overlayTemplates;
    const overlayTemplates = selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id];
    return this.save({ overlayTemplates });
  }
  protected setJiggle(event: Event): Promise<void> {
    return this.save({ overlayJiggle: (event.target as HTMLInputElement).checked });
  }
  /** Text shown in a template's preview. Classic, and any template while custom wording is set, shows the current wording. */
  protected templateName(template: OverlayTemplate): string {
    return template.name[this.settings.language()];
  }
  /** Text shown in a template's preview: its own typed text, else the same fallback chain as the overlay. */
  protected templatePreviewText(template: OverlayTemplate): string {
    return overlayText(template, this.settings.settings().overlayTemplateTexts, this.preview(), this.hasCustomWording(), this.settings.language());
  }
  /** Text the template shows without an own entry; typing exactly this resets the entry. */
  private templateDefaultText(template: OverlayTemplate): string {
    return overlayText(template, {}, this.preview(), this.hasCustomWording(), this.settings.language());
  }
  private hasCustomWording(): boolean {
    return this.settings.settings().reminderPreset === 'custom' && this.customShown().trim() !== '';
  }
  protected templateTextLabel(template: OverlayTemplate): string {
    return this.t.templateTextLabel.replace('{name}', this.templateName(template));
  }
  /** Commits the text typed into a selected template's preview; empty or the default text removes the entry. */
  protected async onTemplateTextChange(template: OverlayTemplate, event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const typed = sanitizeCustomWording(input.value);
    const texts = { ...this.settings.settings().overlayTemplateTexts };
    if (typed === '' || typed === this.templateDefaultText(template)) delete texts[template.id];
    else texts[template.id] = typed;
    await this.save({ overlayTemplateTexts: texts });
    input.value = this.templatePreviewText(template);
  }
  protected setCaptureExclusion(event: Event): Promise<void> {
    return this.save({ excludeWindowsFromCapture: (event.target as HTMLInputElement).checked });
  }
  protected setPreset(reminderPreset: ReminderPreset): Promise<void> {
    return this.save({ reminderPreset });
  }

  protected onCustomInput(event: Event): void {
    this.customDraft.set((event.target as HTMLInputElement).value);
  }

  protected async onCustomChange(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    // Typing a text selects it, so the field is usable without a second click on the radio button.
    const typed = input.value.trim() !== '';
    await this.save(typed ? { customWording: input.value, reminderPreset: 'custom' } : { customWording: input.value });
    this.customDraft.set(null);
    input.value = this.settings.settings().customWording;
  }

  protected setLanguage(event: Event): Promise<void> {
    return this.save({ language: (event.target as HTMLSelectElement).value as LanguageSetting });
  }

  protected setCamera(event: Event): Promise<void> {
    return this.save({ cameraDeviceId: (event.target as HTMLSelectElement).value });
  }

  protected setLaunch(event: Event): Promise<void> {
    return this.save({ launchAtLogin: (event.target as HTMLInputElement).checked });
  }

  protected setCheckForUpdates(event: Event): Promise<void> {
    return this.save({ checkForUpdates: (event.target as HTMLInputElement).checked });
  }

  protected checkUpdatesNow(): void {
    void window.nailcue?.update.check();
  }

  protected openRelease(): void {
    void window.nailcue?.update.openRelease();
  }

  private describeUpdate(s: UpdateStatus): string {
    const t = this.t;
    const version = s.version ?? '';
    switch (s.state) {
      case 'checking':
        return t.updateChecking;
      case 'up-to-date':
        return t.updateUpToDate;
      case 'available':
        return (s.mode === 'auto' ? t.updateAvailableAuto : t.updateAvailableNotify).replace('{version}', version);
      case 'downloaded':
        return t.updateDownloaded.replace('{version}', version);
      case 'error':
        return t.updateError;
      case 'idle':
        return s.mode === 'off' ? t.updateOff : t.updateIdle;
    }
  }

  private async loadUpdateStatus(): Promise<void> {
    const api = window.nailcue?.update;
    if (!api) return;
    const unsubscribe = api.onStatus((s) => this.updateStatus.set(s));
    this.destroyRef.onDestroy(unsubscribe);
    this.updateStatus.set(await api.status());
  }

  protected current(): NailCueSettings {
    return this.settings.settings();
  }

  protected testReminder(): void {
    void window.nailcue?.testReminder();
  }

  private async loadNotificationStatus(): Promise<void> {
    const api = window.nailcue?.notifications;
    if (!api) return;
    const unsubscribe = api.onStatus((s) => this.notificationStatus.set(s));
    this.destroyRef.onDestroy(unsubscribe);
    this.notificationStatus.set(await api.status());
  }

  private async loadCounter(): Promise<void> {
    const api = window.nailcue?.counter;
    if (!api) return;
    this.destroyRef.onDestroy(api.onChanged((c) => this.counter.set(c)));
    this.counter.set(await api.get());
  }
  protected askReset(): void {
    this.confirmingReset.set(true);
    // The question replaces the button, so focus moves to the safe choice (Cancel).
    setTimeout(() => document.getElementById('counter-reset-cancel')?.focus());
  }
  protected cancelReset(): void {
    this.confirmingReset.set(false);
    setTimeout(() => document.getElementById('counter-reset')?.focus());
  }
  protected async confirmReset(): Promise<void> {
    const api = window.nailcue?.counter;
    if (api) this.counter.set(await api.reset());
    this.confirmingReset.set(false);
    this.announce(this.t.counterResetDone);
    setTimeout(() => document.getElementById('counter-reset')?.focus());
  }
  /** Page from `?page=` (set by main when the tray opens a specific page), validated against the whitelist. */
  private initialPage(): Page {
    const requested = new URLSearchParams(location.search).get('page');
    return isPage(requested) ? requested : 'settings';
  }
  /** One short, polite message in the shared status region. */
  protected announce(message: string): void {
    this.saveStatus.set(message);
    if (this.saveTimer) clearTimeout(this.saveTimer);
    this.saveTimer = setTimeout(() => this.saveStatus.set(''), SAVE_NOTE_MS);
  }
  protected openNotificationSettings(): void {
    void window.nailcue?.notifications.openSystemSettings();
  }

  protected openSystemSettings(): void {
    void window.nailcue?.openCameraSettings();
  }

  protected openDebug(): void {
    void window.nailcue?.openDebug();
  }
}
