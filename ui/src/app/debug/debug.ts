import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  inject,
  OnDestroy,
  OnInit,
  viewChild,
} from '@angular/core';
import { THRESHOLD_RANGE } from '@nailcue/core';
import { TEXTS, type Texts } from '../i18n';
import { DetectionService } from '../services/detection.service';
import { EngineHostService } from '../services/engine-host.service';
import { MonitoringService } from '../services/monitoring.service';
import { SettingsService } from '../services/settings.service';

/**
 * Debug window. It is an engine host of its own: while open, main moves the camera here, so the
 * image and landmarks never leave this window. Start/Stop go through main like everywhere else.
 */
@Component({
  selector: 'nc-debug',
  templateUrl: './debug.html',
  styleUrl: './debug.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Debug implements OnInit, AfterViewInit, OnDestroy {
  protected readonly detection = inject(DetectionService);
  protected readonly settings = inject(SettingsService);
  protected readonly monitoring = inject(MonitoringService);
  private readonly engine = inject(EngineHostService);

  protected readonly range = THRESHOLD_RANGE;

  private readonly video = viewChild.required<ElementRef<HTMLVideoElement>>('video');
  private readonly overlay = viewChild.required<ElementRef<HTMLCanvasElement>>('overlay');

  protected get t(): Texts {
    return TEXTS[this.settings.language()];
  }

  ngOnInit(): void {
    this.detection.setThreshold(this.settings.threshold());
    void this.monitoring.load();
  }

  ngAfterViewInit(): void {
    this.engine.attach(this.video().nativeElement, this.overlay().nativeElement);
  }

  ngOnDestroy(): void {
    this.engine.detach();
  }

  protected start(): Promise<void> {
    return this.monitoring.start();
  }

  protected stop(): Promise<void> {
    return this.monitoring.stop();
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

  protected errorText(): string {
    const s = this.monitoring.status();
    if (s.errorSource === 'detector') return this.t.errorDetector;
    switch (s.errorKind) {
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

  protected format(value: number | null, digits = 3): string {
    return value === null ? this.t.none : value.toFixed(digits);
  }
}
