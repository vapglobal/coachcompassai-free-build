import { useEffect, useRef, useState } from 'react';
import { Pause, Play as PlayIcon, Timer } from 'lucide-react';
import { cn } from '@/lib/utils';
import { formatClock } from '@/lib/situational/engine';
import { secondsUntil } from '@/lib/situational/session';

/** The current time, refreshed while `active`. Clocks are deadlines, so a sleeping phone never drifts. */
export function useNow(active: boolean, everyMs = 250): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    setNow(Date.now());
    const id = window.setInterval(() => setNow(Date.now()), everyMs);
    return () => window.clearInterval(id);
  }, [active, everyMs]);
  return now;
}

function buzz(pattern: number[]): void {
  try {
    // Browsers refuse to vibrate before the first tap on the page (and log an error): skip it then.
    const tapped = (navigator as Navigator & { userActivation?: { hasBeenActive: boolean } }).userActivation?.hasBeenActive;
    if (tapped === false) return;
    navigator.vibrate?.(pattern);
  } catch { /* no vibration on this device */ }
}

interface PlayCountdownProps {
  /** When the countdown runs out (ms since 1970); null when none is running. */
  endsAt: number | null;
  /** Full length of the countdown, for the bar. */
  seconds: number;
  /** Break was tapped: the play is being run, nothing counts down. */
  playIsOn: boolean;
  /** No play has ended yet in this game. */
  firstPlay: boolean;
  /** Just the time in a square, to sit beside the End play button (the coach view). */
  compact?: boolean;
  className?: string;
}

/**
 * The countdown between plays. It starts by itself when a play ends, turns amber at 10 seconds and red
 * at 5, and buzzes the phone once when time is up.
 */
export function PlayCountdown({ endsAt, seconds, playIsOn, firstPlay, compact = false, className }: PlayCountdownProps) {
  // Once a countdown has run out there is nothing left to refresh: the clock rests until the next one starts.
  const [restingAt, setRestingAt] = useState<number | null>(null);
  const now = useNow(endsAt != null && restingAt !== endsAt);
  useEffect(() => {
    if (endsAt != null && restingAt !== endsAt && now >= endsAt) setRestingAt(endsAt);
  }, [now, endsAt, restingAt]);
  const left = secondsUntil(endsAt, now);
  const running = endsAt != null && left > 0;
  const done = endsAt != null && left <= 0;

  const buzzedFor = useRef<number | null>(null);
  useEffect(() => {
    if (done && endsAt != null && buzzedFor.current !== endsAt) {
      buzzedFor.current = endsAt;
      // Only buzz for a countdown that just ran out, not one found already expired when the screen opened.
      if (Date.now() - endsAt < 3000) buzz([250, 120, 250]);
    }
  }, [done, endsAt]);

  const pct = running ? Math.max(0, Math.min(100, ((endsAt! - now) / (seconds * 1000)) * 100)) : done ? 0 : 100;
  const tone = running ? (left <= 5 ? 'red' : left <= 10 ? 'amber' : 'ok') : done ? 'red' : 'idle';
  const label = playIsOn
    ? 'Play is on'
    : running
      ? 'Next play in'
      : done
        ? 'Time is up: run the play'
        : firstPlay ? 'Ready for the first play' : 'Ready';

  if (compact) {
    return (
      <div
        className={cn(
          'flex h-14 w-[4.75rem] shrink-0 flex-col items-center justify-center rounded-lg border-2 leading-none',
          tone === 'red' && 'border-destructive bg-destructive/10',
          tone === 'amber' && 'border-amber-500 bg-amber-500/10',
          (tone === 'ok' || tone === 'idle') && 'border-border bg-muted/40',
          className,
        )}
        role="timer"
        aria-label={`Countdown to the next play. ${label}`}
        data-testid="play-countdown"
        data-state={playIsOn ? 'play-on' : running ? 'running' : done ? 'done' : 'idle'}
      >
        <span
          className={cn(
            'font-mono text-2xl font-bold tabular-nums',
            tone === 'red' && 'text-destructive',
            tone === 'amber' && 'text-amber-600',
            done && 'motion-safe:animate-pulse',
          )}
          data-testid="play-countdown-value"
        >
          {running || done ? `0:${String(left).padStart(2, '0')}` : `0:${String(seconds).padStart(2, '0')}`}
        </span>
        <span className="mt-0.5 text-[10px] font-medium uppercase tracking-wide text-muted-foreground" data-testid="play-countdown-label">
          {playIsOn ? 'Play on' : running ? 'Next play' : done ? 'Time' : 'Ready'}
        </span>
      </div>
    );
  }

  return (
    <div
      className={cn(
        'relative overflow-hidden rounded-lg border-2 px-3 py-1.5',
        tone === 'red' && 'border-destructive bg-destructive/10',
        tone === 'amber' && 'border-amber-500 bg-amber-500/10',
        (tone === 'ok' || tone === 'idle') && 'border-border bg-muted/40',
        className,
      )}
      role="timer"
      aria-label="Countdown to the next play"
      data-testid="play-countdown"
      data-state={playIsOn ? 'play-on' : running ? 'running' : done ? 'done' : 'idle'}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="flex min-w-0 items-center gap-1.5 text-sm font-medium">
          <Timer className="h-4 w-4 shrink-0" aria-hidden />
          <span className="truncate" aria-live="polite" data-testid="play-countdown-label">{label}</span>
        </span>
        <span
          className={cn(
            'font-mono text-3xl font-bold tabular-nums leading-none',
            tone === 'red' && 'text-destructive',
            tone === 'amber' && 'text-amber-600',
            done && 'motion-safe:animate-pulse',
          )}
          data-testid="play-countdown-value"
        >
          {running || done ? `0:${String(left).padStart(2, '0')}` : `0:${String(seconds).padStart(2, '0')}`}
        </span>
      </div>
      <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-muted" aria-hidden>
        <div
          className={cn('h-full rounded-full', tone === 'red' ? 'bg-destructive' : tone === 'amber' ? 'bg-amber-500' : 'bg-primary')}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

interface HalfClockProps {
  half: number;
  /** When the half runs out while the clock runs; null while paused. */
  endsAt: number | null;
  /** Seconds left while paused. */
  pausedSeconds: number;
  onToggle: () => void;
  className?: string;
}

/** Time left in the half. One tap pauses it or starts it again. */
export function HalfClock({ half, endsAt, pausedSeconds, onToggle, className }: HalfClockProps) {
  const running = endsAt != null;
  const now = useNow(running, 500);
  const left = running ? secondsUntil(endsAt, now) : Math.max(0, pausedSeconds);
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={running}
      aria-label={running ? `Half ${half} clock, ${formatClock(left) || '0:00'} left. Tap to pause` : `Half ${half} clock paused at ${formatClock(left) || '0:00'}. Tap to start`}
      className={cn(
        'inline-flex min-h-11 shrink-0 items-center gap-1 rounded-lg border px-2 font-mono text-base font-semibold tabular-nums',
        running ? 'border-primary/60 bg-primary/10' : 'border-border bg-background text-muted-foreground',
        className,
      )}
      data-testid="half-clock"
      data-state={running ? 'running' : 'paused'}
    >
      {running ? <Pause className="h-3.5 w-3.5" aria-hidden /> : <PlayIcon className="h-3.5 w-3.5" aria-hidden />}
      <span className="text-[10px] font-sans font-medium uppercase tracking-wide">H{half}</span>
      <span data-testid="half-clock-value">{formatClock(left) || '0:00'}</span>
    </button>
  );
}
