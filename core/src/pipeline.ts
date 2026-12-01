import { DetectionStateMachine, type MachineEvent } from './state-machine';
import { decideReminder } from './reminder-policy';
import { isQuiet } from './quiet-hours';
import type { NailCueSettings } from './settings';

/** Observation confidence at which the hand is exactly at the sensitivity threshold. */
const PIPELINE_CONFIDENCE_THRESHOLD = 0.5;
const PIPELINE_HYSTERESIS = 0.1;

/**
 * Closeness score 0..1: 1 at distance 0, 0.5 at distance == threshold, 0 from 2 * threshold.
 * 0 when no distance is known. Uncalibrated heuristic.
 */
export function closenessScore(distance: number | null, threshold: number): number {
  if (distance === null || !Number.isFinite(distance) || !(threshold > 0)) return 0;
  return Math.min(1, Math.max(0, 1 - distance / (2 * threshold)));
}

export interface PipelineFrame {
  /** Normalised fingertip-to-mouth distance in eye distances, null if unknown. */
  distance: number | null;
  /** Seconds, monotonic. */
  timestampSeconds: number;
}

export type PipelineSettings = Pick<NailCueSettings, 'threshold' | 'dwellSeconds' | 'cooldownSeconds' | 'quietHours'>;

/**
 * Settings + distances -> "reminderDue". Pure; the wall clock is injected so tests need no timers.
 * During quiet hours the machine is reset and not fed, so no cooldown is consumed.
 */
export class ReminderPipeline {
  private readonly machine = new DetectionStateMachine();
  private settings: PipelineSettings;

  constructor(
    settings: PipelineSettings,
    private readonly now: () => Date = () => new Date(),
  ) {
    this.settings = settings;
    this.configure();
  }

  updateSettings(settings: PipelineSettings): void {
    this.settings = settings;
    this.configure();
    this.machine.reset();
  }

  reset(): void {
    this.machine.reset();
  }

  process(frame: PipelineFrame): MachineEvent | null {
    if (decideReminder(this.settings.quietHours, this.now()) === 'suppressedByQuietHours') {
      this.machine.reset();
      return null;
    }
    return this.machine.process({
      confidence: closenessScore(frame.distance, this.settings.threshold),
      timestamp: frame.timestampSeconds,
    });
  }

  /** True while quiet hours currently suppress reminders. */
  get isQuietNow(): boolean {
    return isQuiet(this.settings.quietHours, this.now());
  }

  private configure(): void {
    this.machine.config = {
      threshold: PIPELINE_CONFIDENCE_THRESHOLD,
      hysteresis: PIPELINE_HYSTERESIS,
      confirmationDuration: this.settings.dwellSeconds,
      cooldown: this.settings.cooldownSeconds,
    };
  }
}
