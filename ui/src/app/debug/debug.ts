import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  inject,
  input,
  OnDestroy,
  OnInit,
  viewChild,
} from '@angular/core';
import { detectLang, TEXTS } from '../i18n';
import { DetectionService } from '../services/detection.service';
import { SettingsService } from '../services/settings.service';

@Component({
  selector: 'nc-debug',
  templateUrl: './debug.html',
  styleUrl: './debug.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(window:beforeunload)': 'detection.stop()' },
})
export class Debug implements OnInit, AfterViewInit, OnDestroy {
  protected readonly t = TEXTS[detectLang()];
  protected readonly detection = inject(DetectionService);
  protected readonly settings = inject(SettingsService);

  /** True right after the user accepted the consent dialog: start the camera once. */
  readonly autostart = input(false);

  private readonly video = viewChild.required<ElementRef<HTMLVideoElement>>('video');
  private readonly overlay = viewChild.required<ElementRef<HTMLCanvasElement>>('overlay');

  ngOnInit(): void {
    document.documentElement.lang = detectLang();
    this.detection.setThreshold(this.settings.threshold());
  }

  ngAfterViewInit(): void {
    if (this.autostart()) void this.start();
  }

  ngOnDestroy(): void {
    this.detection.stop();
  }

  protected start(): Promise<void> {
    return this.detection.start(this.video().nativeElement, this.overlay().nativeElement);
  }

  protected stop(): void {
    this.detection.stop();
  }

  protected openSettings(): void {
    void window.nailcue?.openCameraSettings();
  }

  protected onThreshold(event: Event): void {
    const value = Number((event.target as HTMLInputElement).value);
    if (!Number.isFinite(value)) return;
    this.detection.setThreshold(value);
    void this.settings.setThreshold(value);
  }

  protected get busy(): boolean {
    return ['requesting', 'loading', 'starting', 'running'].includes(this.detection.phase());
  }

  protected format(value: number | null, digits = 3): string {
    return value === null ? this.t.none : value.toFixed(digits);
  }
}
