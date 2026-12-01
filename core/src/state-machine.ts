/**
 * Debounced temporal state machine: idle -> candidate -> confirmed -> cooldown -> idle.
 *
 * Ported from the Swift prototype. Timestamps are plain numbers in seconds, so the
 * machine never touches Date or clocks. A single high frame never triggers a reminder:
 * confidence must stay high for `confirmationDuration`. After confirmation exactly one
 * event is emitted, then observations are ignored until the cooldown has elapsed.
 */

export interface GestureObservation {
  /** 0..1, uncalibrated heuristic score. */
  confidence: number;
  /** Seconds, monotonic. */
  timestamp: number;
}

export interface StateMachineConfig {
  /** Confidence needed to enter `candidate`. */
  threshold: number;
  /** While candidate, confidence may dip this far below `threshold`. */
  hysteresis: number;
  /** Seconds confidence must stay high before a reminder is confirmed. */
  confirmationDuration: number;
  /** Seconds of quiet after a confirmed reminder. */
  cooldown: number;
}

export const DEFAULT_STATE_MACHINE_CONFIG: StateMachineConfig = {
  threshold: 0.7,
  hysteresis: 0.1,
  confirmationDuration: 1.5,
  cooldown: 600,
};

export type MachineState =
  | { kind: 'idle' }
  | { kind: 'candidate'; since: number }
  | { kind: 'confirmed'; at: number }
  | { kind: 'cooldown'; until: number };

export type MachineEvent = 'reminderDue';

export class DetectionStateMachine {
  state: MachineState = { kind: 'idle' };
  config: StateMachineConfig;

  constructor(config: Partial<StateMachineConfig> = {}) {
    this.config = { ...DEFAULT_STATE_MACHINE_CONFIG, ...config };
  }

  /** Feeds one observation. Returns 'reminderDue' exactly once per confirmation. */
  process(observation: GestureObservation): MachineEvent | null {
    const now = observation.timestamp;
    const c = this.config;

    // `confirmed` is a one-step state: the next observation moves it into cooldown.
    if (this.state.kind === 'confirmed') {
      this.state = { kind: 'cooldown', until: this.state.at + c.cooldown };
    }

    const state: MachineState = this.state;
    switch (state.kind) {
      case 'idle':
        if (observation.confidence >= c.threshold) {
          this.state = { kind: 'candidate', since: now };
          return this.confirmIfLongEnough(now, now);
        }
        break;
      case 'candidate':
        if (observation.confidence >= c.threshold - c.hysteresis) {
          return this.confirmIfLongEnough(state.since, now);
        }
        this.state = { kind: 'idle' };
        break;
      case 'cooldown':
        if (now >= state.until) {
          this.state = { kind: 'idle' };
          return this.process(observation);
        }
        break;
    }
    return null;
  }

  /** Call when monitoring is paused or stopped. */
  reset(): void {
    this.state = { kind: 'idle' };
  }

  private confirmIfLongEnough(since: number, now: number): MachineEvent | null {
    if (now - since < this.config.confirmationDuration) return null;
    this.state = { kind: 'confirmed', at: now };
    return 'reminderDue';
  }
}
