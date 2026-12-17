// Quick-unlock timer rules. Pure functions only: no plugin, no storage, no clock of their own,
// so the rules can be unit tested exactly (src/test/biometricLock.test.ts).

/** How long the app may sit in the background before it asks for Face ID again. Minutes, or 'off'. */
export type LockAfter = 'off' | 0 | 1 | 5 | 15;

export const DEFAULT_LOCK_AFTER: LockAfter = 5;

export const LOCK_AFTER_OPTIONS: ReadonlyArray<{ value: LockAfter; label: string }> = [
  { value: 'off', label: 'Off' },
  { value: 0, label: 'Immediately' },
  { value: 1, label: '1 minute' },
  { value: 5, label: '5 minutes' },
  { value: 15, label: '15 minutes' },
];

/** Reads a saved setting; anything unknown falls back to the default (5 minutes). */
export function parseLockAfter(raw: unknown): LockAfter {
  if (raw === 'off') return 'off';
  const n = typeof raw === 'number' ? raw : typeof raw === 'string' && raw.trim() !== '' ? Number(raw) : NaN;
  return n === 0 || n === 1 || n === 5 || n === 15 ? n : DEFAULT_LOCK_AFTER;
}

export interface LockDecisionInput {
  /** Face ID is turned on for the coach who is signed in right now. */
  enabled: boolean;
  lockAfter: LockAfter;
  /** When the app last went to the background (epoch ms); null when that was never recorded. */
  backgroundedAt: number | null;
  now: number;
  /** True for the first check after the app process starts; false for a return from the background. */
  coldStart?: boolean;
}

/**
 * Should the lock screen come up?
 * - Off, or Face ID not turned on: never.
 * - Returning from the background: only when it was away at least the chosen time.
 * - Fresh launch: same rule, and a launch with no recorded background time locks (the safe side).
 * - A clock that moved backwards locks.
 */
export function shouldLock({ enabled, lockAfter, backgroundedAt, now, coldStart = false }: LockDecisionInput): boolean {
  if (!enabled || lockAfter === 'off') return false;
  if (backgroundedAt == null) return coldStart;
  const away = now - backgroundedAt;
  if (away < 0) return true;
  return away >= lockAfter * 60_000;
}
