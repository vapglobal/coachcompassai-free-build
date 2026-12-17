import { useEffect, useMemo, useRef, useState } from 'react';
import { FootballField } from '@/components/whiteboard/FootballField';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { boardBand, boardForPlay, flipBoard } from '@/lib/playBoard';
import { animationDurationMs } from '@/lib/routeAnimation';
import type { SurfaceId } from '@/lib/surfaces';
import type { Formation, Play } from '@/types/playbook';
import { cn } from '@/lib/utils';

interface Props {
  play: Play | null;
  formations: readonly Formation[];
  surface?: SurfaceId;
  /** Height in px the board may use. */
  height: number;
  /** Shown when the rotation has no play to draw. */
  empty?: React.ReactNode;
  /** Show the play run to the other side of the field (mirrored left to right). */
  flipped?: boolean;
  className?: string;
}

const HOLD_MS = 1400;
/** The play runs this many times when it comes up, then rests on the full drawing (a tap runs it again). Saves the battery. */
const RUNS = 3;

/**
 * The whiteboard on live Game Day: the play that is up, drawn on the field and run on a loop so the
 * huddle can watch it. Read-only on purpose: nothing here can be dragged by a wet thumb mid-game.
 * It shows the band of the field the play uses, so the players are big enough to read on a phone.
 */
export function LivePlayBoard({ play, formations, surface, height, empty, flipped = false, className }: Props) {
  const board = useMemo(() => {
    const b = boardForPlay(play, formations as Formation[]);
    return flipped ? flipBoard(b) : b;
  }, [play, formations, flipped]);
  const reduced = useReducedMotion();
  const wrap = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(358);

  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const read = () => { const w = el.clientWidth; if (w > 0) setWidth(w); };
    read();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Show as much field as the space allows, never less than the play needs.
  const band = useMemo(() => boardBand(board, Math.max(56, Math.min(140, (100 * height) / Math.max(1, width)))), [board, height, width]);

  const [progress, setProgress] = useState(1);
  const [replay, setReplay] = useState(0);
  const [resting, setResting] = useState(false);
  const hasRoutes = board.routes.some((r) => r.route.length >= 2);
  useEffect(() => {
    if (reduced || !hasRoutes) { setProgress(1); setResting(false); return; }
    const duration = animationDurationMs(board.routes, 1);
    let raf = 0;
    let hold = 0;
    let runs = 0;
    let start = 0;
    let stopped = false;
    const frame = (t: number) => {
      if (stopped) return;
      const p = Math.max(0, Math.min(1, (t - start) / duration));
      setProgress(p);
      if (p < 1) { raf = requestAnimationFrame(frame); return; }
      runs += 1;
      if (runs >= RUNS) { setResting(true); return; }
      hold = window.setTimeout(run, HOLD_MS);
    };
    const run = () => {
      if (stopped || document.visibilityState === 'hidden') return;
      start = performance.now();
      setProgress(0);
      raf = requestAnimationFrame(frame);
    };
    // Nothing is drawn while the screen is off or the app is in the background.
    const onVisibility = () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(hold);
      if (document.visibilityState === 'hidden') { setProgress(1); return; }
      if (runs < RUNS) run();
    };
    document.addEventListener('visibilitychange', onVisibility);
    setResting(false);
    run();
    return () => {
      stopped = true;
      cancelAnimationFrame(raf);
      window.clearTimeout(hold);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [board, reduced, hasRoutes, replay]);

  const nothing = board.positions.length === 0 && board.routes.length === 0;
  const canReplay = hasRoutes && !reduced && !nothing;

  return (
    <div
      ref={wrap}
      className={cn('w-full [&>div]:!aspect-auto [&>div]:!h-full [&>div]:!w-full [&>div]:!border-2 [&>div]:!shadow-none', className)}
      style={{ height }}
      data-testid="live-play-board"
      data-play-id={play?.id ?? ''}
      data-band={band.viewBox}
      data-flipped={flipped ? 'true' : 'false'}
      data-resting={resting ? 'true' : 'false'}
      onClick={canReplay ? () => setReplay((n) => n + 1) : undefined}
      role={canReplay ? 'button' : undefined}
      tabIndex={canReplay ? 0 : undefined}
      onKeyDown={canReplay ? (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setReplay((n) => n + 1); } } : undefined}
      aria-label={canReplay ? `${play?.name ?? 'Play'} on the board. Tap to run it again` : undefined}
    >
      {nothing ? (
        <div className="flex items-center justify-center rounded-lg border-2 border-dashed bg-muted/30 p-4 text-center text-sm text-muted-foreground">
          {empty ?? 'This play has no drawing yet.'}
        </div>
      ) : (
        <FootballField
          positions={board.positions}
          routes={board.routes}
          readonly
          animationProgress={progress}
          surface={surface}
          viewBox={band.viewBox}
          markerScale={0.78}
        />
      )}
    </div>
  );
}
