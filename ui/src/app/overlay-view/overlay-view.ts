import { ChangeDetectionStrategy, Component, inject, OnDestroy, OnInit, signal } from '@angular/core';
import { getOverlayTemplate, type OverlayJiggle } from '@nailcue/core';
import { TEXTS, type Texts } from '../i18n';
import { SettingsService } from '../services/settings.service';

/** Content of the small reminder window. Text only; the window is non-focusable. */
@Component({
  selector: 'nc-overlay-view',
  templateUrl: './overlay-view.html',
  styleUrl: './overlay-view.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class OverlayView implements OnInit, OnDestroy {
  private readonly settings = inject(SettingsService);
  protected readonly text = signal('');
  protected readonly visible = signal(false);
  protected readonly lang = signal<'de' | 'en'>('en');

  /** Template colours; the classic pair until the first reminder arrives. */
  protected readonly bg = signal(getOverlayTemplate('classic').bg);
  protected readonly fg = signal(getOverlayTemplate('classic').fg);
  /** Shake currently playing; reset when the animation ends so the next reminder can replay it. */
  protected readonly shaking = signal<OverlayJiggle>('none');
  private unsubscribe: (() => void) | null = null;
  private timer: ReturnType<typeof setTimeout> | null = null;

  protected get t(): Texts {
    return TEXTS[this.lang()];
  }

  ngOnInit(): void {
    // The overlay window must stay see-through: the global body background is for normal windows.
    document.documentElement.style.background = 'transparent';
    document.body.style.background = 'transparent';
    this.lang.set(this.settings.language());
    this.unsubscribe =
      window.nailcue?.overlay.onShow((payload) => {
        this.text.set(payload.text);
        this.lang.set(payload.language);
        const template = getOverlayTemplate(payload.templateId);
        this.bg.set(template.bg);
        this.fg.set(template.fg);
        this.shaking.set('none');
        // Reduced motion: never shake, whatever main asked for.
        const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        if (payload.jiggle !== 'none' && !reduceMotion) {
          // Next frame, so a still-playing class from the previous reminder is removed first.
          requestAnimationFrame(() => this.shaking.set(payload.jiggle));
        }
        this.visible.set(true);
        if (this.timer) clearTimeout(this.timer);
        this.timer = setTimeout(() => this.visible.set(false), payload.durationMs);
      }) ?? null;
    window.nailcue?.overlay.ready();
  }

  ngOnDestroy(): void {
    this.unsubscribe?.();
    if (this.timer) clearTimeout(this.timer);
  }

  protected dismiss(): void {
    if (this.timer) clearTimeout(this.timer);
    this.visible.set(false);
    window.nailcue?.overlay.dismiss();
  }
}
