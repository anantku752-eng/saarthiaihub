// Tactile Haptic Feedback Service powered by the Web Vibration API (`navigator.vibrate`).
// Provides distinct pulse patterns for button presses, SOS alerts, and booking/order confirmations
// while respecting `prefers-reduced-motion`, user preferences, and burst collision guards.

export type HapticPatternName =
  | 'tap'
  | 'selection'
  | 'bookingSuccess'
  | 'sosTick'
  | 'sosAlert'
  | 'warning'
  | 'error';

const HAPTIC_PREF_KEY = 'saarthi_haptics_enabled';

class HapticService {
  private lastBurstAt = 0;
  private lastBurstPriority = 0;
  private lastTapAt = 0;

  public isSupported(): boolean {
    return typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';
  }

  public isReducedMotion(): boolean {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return false;
    }
    try {
      return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    } catch {
      return false;
    }
  }

  public getEnabled(): boolean {
    if (typeof window === 'undefined') return true;
    try {
      const stored = window.localStorage.getItem(HAPTIC_PREF_KEY);
      if (stored === 'false') return false;
      return true;
    } catch {
      return true;
    }
  }

  public setEnabled(enabled: boolean): void {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(HAPTIC_PREF_KEY, enabled ? 'true' : 'false');
      if (!enabled && this.isSupported()) {
        navigator.vibrate(0);
      }
    } catch {
      // Ignore storage quota / privacy errors
    }
  }

  /**
   * Executes a tactile vibration pattern if supported, enabled, and not suppressed by a higher-priority active burst.
   */
  public trigger(pattern: number | number[], priority = 1): boolean {
    if (!this.isSupported() || !this.getEnabled()) return false;
    // Allow high-priority emergency SOS feedback even under reduced motion, suppress gentle UI taps
    if (priority < 3 && this.isReducedMotion()) return false;

    const now = Date.now();
    // Do not let a low-priority generic button tap cancel an active success/SOS burst within 450ms
    if (priority <= 1 && this.lastBurstPriority >= 2 && now - this.lastBurstAt < 450) {
      return false;
    }
    if (priority <= 1 && now - this.lastTapAt < 48) {
      return false;
    }

    try {
      const ok = navigator.vibrate(pattern);
      if (priority <= 1) {
        this.lastTapAt = now;
      } else {
        this.lastBurstAt = now;
        this.lastBurstPriority = priority;
      }
      return ok;
    } catch {
      return false;
    }
  }

  public tap(): boolean {
    return this.trigger(12, 1);
  }

  public selection(): boolean {
    return this.trigger([8], 1);
  }

  public bookingSuccess(): boolean {
    return this.trigger([24, 48, 42], 2);
  }

  public sosTick(progressPct: number): boolean {
    const duration = progressPct >= 75 ? 44 : progressPct >= 40 ? 28 : 16;
    return this.trigger(duration, 2);
  }

  public sosAlert(): boolean {
    return this.trigger([130, 55, 130, 55, 260], 3);
  }

  public warning(): boolean {
    return this.trigger([35, 45, 35], 2);
  }

  public error(): boolean {
    return this.trigger([60, 40, 80], 2);
  }

  public cancel(): void {
    if (!this.isSupported()) return;
    try {
      navigator.vibrate(0);
    } catch {
      // ignore
    }
  }
}

export const hapticService = new HapticService();
