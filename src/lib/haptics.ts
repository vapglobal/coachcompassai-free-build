// Haptic feedback utilities for mobile/touch interactions

export type HapticType = 'light' | 'medium' | 'heavy' | 'selection' | 'success' | 'warning' | 'error';

const HAPTIC_PATTERNS: Record<HapticType, number | number[]> = {
  light: 10,
  medium: 25,
  heavy: 50,
  selection: 15,
  success: [10, 50, 30],
  warning: [30, 30, 30],
  error: [50, 30, 50, 30, 50],
};

/**
 * Trigger haptic feedback on supported devices
 */
export function triggerHaptic(type: HapticType = 'light'): void {
  if ('vibrate' in navigator) {
    const pattern = HAPTIC_PATTERNS[type];
    navigator.vibrate(pattern);
  }
}

/**
 * Check if haptic feedback is available
 */
export function hasHapticSupport(): boolean {
  return 'vibrate' in navigator;
}

/**
 * Cancel any ongoing haptic feedback
 */
export function cancelHaptic(): void {
  if ('vibrate' in navigator) {
    navigator.vibrate(0);
  }
}
