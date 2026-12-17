import { useEffect, useRef, useState } from 'react';
import { Gavel, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { Reminder } from '@/lib/situational/types';

const INFO_MS = 7000;
const MUST_MS = 12000;

interface ReminderStripProps {
  /** Reminders worth showing for this situation (already filtered for once-only rules). */
  reminders: Reminder[];
  /** Changes whenever the situation changes; a new key shows the reminders again. */
  situationKey: string;
  /** Called once per new situation with what was just shown. */
  onShown?: (shown: Reminder[]) => void;
  muted?: boolean;
  className?: string;
}

export function sourceText(r: Reminder): string {
  const bits = [r.source?.doc, r.source?.page ? `p. ${r.source.page}` : null].filter(Boolean);
  return bits.join(', ');
}

/**
 * Gentle league rule reminders for the situation on the field. They sit in the page (never over it),
 * fade out by themselves after a few seconds, and leave a small button to bring them back. Nothing
 * here takes focus or blocks a tap.
 */
export function ReminderStrip({ reminders, situationKey, onShown, muted = false, className }: ReminderStripProps) {
  const [shown, setShown] = useState<Reminder[]>([]);
  const [open, setOpen] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  const latest = useRef({ reminders, onShown });
  latest.current = { reminders, onShown };

  const arm = (list: Reminder[]) => {
    window.clearTimeout(timer.current);
    if (list.length === 0) return;
    const ms = list.some((r) => r.severity === 'must') ? MUST_MS : INFO_MS;
    timer.current = window.setTimeout(() => setOpen(false), ms);
  };

  // A new situation snapshots what applies to it. The reminders prop is read from a ref on purpose:
  // marking a once-only rule as shown must not make it vanish from the strip it is showing in.
  useEffect(() => {
    const list = latest.current.reminders;
    setShown(list);
    const show = list.length > 0 && !muted;
    setOpen(show);
    if (show) {
      arm(list);
      latest.current.onShown?.(list);
    } else {
      window.clearTimeout(timer.current);
    }
    return () => window.clearTimeout(timer.current);
  }, [situationKey, muted]);

  const dismiss = () => {
    window.clearTimeout(timer.current);
    setOpen(false);
  };
  const reopen = () => {
    setOpen(true);
    arm(shown);
  };

  if (muted || shown.length === 0) return <div className={className} data-testid="reminder-strip" data-state="idle" />;

  const musts = shown.filter((r) => r.severity === 'must').length;

  return (
    <div className={className} role="status" aria-live="polite" data-testid="reminder-strip" data-state={open ? 'open' : 'collapsed'}>
      {open ? (
        <ul className="flex flex-col gap-1.5">
          {shown.map((r) => (
            <li
              key={r.id}
              data-testid="situation-reminder"
              data-severity={r.severity}
              title={sourceText(r) || undefined}
              className={cn(
                'flex items-start gap-2 rounded-md border px-3 py-2 text-sm animate-in fade-in-0 slide-in-from-top-1 motion-reduce:animate-none',
                r.severity === 'must' ? 'border-amber-500/70 bg-amber-500/10' : 'border-border bg-muted/50',
              )}
            >
              <Gavel className={cn('mt-0.5 h-4 w-4 shrink-0', r.severity === 'must' ? 'text-amber-600' : 'text-muted-foreground')} aria-hidden />
              <p className="min-w-0 flex-1">
                <span className="font-semibold">
                  {r.severity === 'must' ? 'Must: ' : ''}{r.title}.
                </span>{' '}
                <span>{r.message}</span>
                {r.basis === 'reference' && <span className="ml-1 text-xs text-muted-foreground">(NFL FLAG reference)</span>}
              </p>
              <button
                type="button"
                onClick={dismiss}
                aria-label="Dismiss rule reminders"
                className="-my-2 -mr-2 inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-background/60"
              >
                <X className="h-4 w-4" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <button
          type="button"
          onClick={reopen}
          data-testid="reminder-reopen"
          className={cn(
            'inline-flex min-h-[44px] items-center gap-1.5 rounded-full border px-3 text-xs text-muted-foreground hover:bg-muted',
            musts > 0 && 'border-amber-500/60 text-foreground',
          )}
        >
          <Gavel className="h-3.5 w-3.5" aria-hidden />
          {shown.length === 1 ? '1 league rule for this play' : `${shown.length} league rules for this play`}
        </button>
      )}
    </div>
  );
}
