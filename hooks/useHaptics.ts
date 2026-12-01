import { useState, useCallback } from 'react';
import { hapticService } from '../services/hapticService';

export interface UseHapticsReturn {
  isSupported: boolean;
  enabled: boolean;
  setEnabled: (enabled: boolean) => void;
  vibrateTap: () => boolean;
  vibrateSelection: () => boolean;
  vibrateSuccess: () => boolean;
  vibrateSosTick: (progressPct: number) => boolean;
  vibrateSosAlert: () => boolean;
  vibrateWarning: () => boolean;
  vibrateError: () => boolean;
  vibratePattern: (pattern: number | number[], priority?: number) => boolean;
  cancelVibration: () => void;
}

/**
 * React hook providing tactile vibration feedback via `navigator.vibrate`
 * for button presses, SOS emergency alerts, and booking success notifications.
 */
export function useHaptics(): UseHapticsReturn {
  const [enabled, setEnabledState] = useState<boolean>(() => hapticService.getEnabled());
  const isSupported = hapticService.isSupported();

  const setEnabled = useCallback((next: boolean) => {
    hapticService.setEnabled(next);
    setEnabledState(next);
    if (next) {
      hapticService.selection();
    }
  }, []);

  const vibrateTap = useCallback(() => hapticService.tap(), []);
  const vibrateSelection = useCallback(() => hapticService.selection(), []);
  const vibrateSuccess = useCallback(() => hapticService.bookingSuccess(), []);
  const vibrateSosTick = useCallback((progressPct: number) => hapticService.sosTick(progressPct), []);
  const vibrateSosAlert = useCallback(() => hapticService.sosAlert(), []);
  const vibrateWarning = useCallback(() => hapticService.warning(), []);
  const vibrateError = useCallback(() => hapticService.error(), []);
  const vibratePattern = useCallback(
    (pattern: number | number[], priority = 1) => hapticService.trigger(pattern, priority),
    []
  );
  const cancelVibration = useCallback(() => hapticService.cancel(), []);

  return {
    isSupported,
    enabled,
    setEnabled,
    vibrateTap,
    vibrateSelection,
    vibrateSuccess,
    vibrateSosTick,
    vibrateSosAlert,
    vibrateWarning,
    vibrateError,
    vibratePattern,
    cancelVibration
  };
}

export default useHaptics;
