/**
 * Pure recovery helpers for monitoring (no electron import): a start watchdog and the
 * suspend/lock hold. monitoring.ts wires them to the real windows and power events.
 */

/**
 * A host must report 'running' or 'error' within this time after it was told to start. Covers
 * model load plus the renderer-side timeouts for getUserMedia (8 s) and video.play (5 s).
 */
export const START_WATCHDOG_MS = 30_000;
/** After resume/unlock, wait this long so macOS can bring the camera devices back. */
export const RESUME_DELAY_MS = 2_000;

export interface StartWatchdogHandlers {
  /** The first timeout(s): recreate the host and start again. Called at most `maxRetries` times. */
  onRetry: () => void;
  /** Retries are used up: report an error. */
  onGiveUp: () => void;
}

/** Fires when a start is not answered in time; allows `maxRetries` retries per start. */
export class StartWatchdog {
  private timer: ReturnType<typeof setTimeout> | null = null;
  private retries = 0;

  constructor(
    private readonly handlers: StartWatchdogHandlers,
    private readonly timeoutMs: number = START_WATCHDOG_MS,
    private readonly maxRetries = 1,
  ) {}

  /** (Re)starts the countdown. */
  arm(): void {
    this.disarm();
    this.timer = setTimeout(() => this.expire(), this.timeoutMs);
  }

  disarm(): void {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
  }

  /** A new start by the user or after resume gets a fresh retry budget. */
  reset(): void {
    this.disarm();
    this.retries = 0;
  }

  /** Consumes one retry if any is left (also used for a renderer-reported TimeoutError). */
  tryRetry(): boolean {
    if (this.retries >= this.maxRetries) return false;
    this.retries++;
    return true;
  }

  private expire(): void {
    this.timer = null;
    if (this.tryRetry()) this.handlers.onRetry();
    else this.handlers.onGiveUp();
  }
}

export interface PowerHoldHandlers {
  isActive: () => boolean;
  /** Stops monitoring (hosts and camera) without a user decision. */
  stop: () => void;
  /** Starts monitoring again, only called if it was active before the hold. */
  restart: () => void;
}

/**
 * Holds monitoring while the system is suspended or the screen is locked. The camera is only
 * restarted when monitoring was active before the hold, and only once both suspend and lock are
 * over (macOS reports `suspend` then `lock-screen`, and `resume` before `unlock-screen`).
 */
export class PowerHold {
  private suspended = false;
  private locked = false;
  private restartWanted = false;
  private timer: ReturnType<typeof setTimeout> | null = null;

  constructor(
    private readonly handlers: PowerHoldHandlers,
    private readonly delayMs: number = RESUME_DELAY_MS,
  ) {}

  suspend(): void {
    this.engage();
    this.suspended = true;
  }

  lock(): void {
    this.engage();
    this.locked = true;
  }

  resume(): void {
    if (!this.suspended) return;
    this.suspended = false;
    this.maybeRestart();
  }

  unlock(): void {
    if (!this.locked) return;
    this.locked = false;
    this.maybeRestart();
  }

  /** The user decided (start, pause, stop): forget a pending automatic restart. */
  cancel(): void {
    this.restartWanted = false;
    this.clearTimer();
  }

  private engage(): void {
    this.clearTimer();
    // Already held, or a restart is pending from an earlier hold (already stopped).
    if (this.suspended || this.locked || this.restartWanted) return;
    this.restartWanted = this.handlers.isActive();
    if (this.restartWanted) this.handlers.stop();
  }

  private maybeRestart(): void {
    if (this.suspended || this.locked || !this.restartWanted) return;
    this.clearTimer();
    this.timer = setTimeout(() => {
      this.timer = null;
      if (!this.restartWanted) return;
      this.restartWanted = false;
      this.handlers.restart();
    }, this.delayMs);
  }

  private clearTimer(): void {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
  }
}
