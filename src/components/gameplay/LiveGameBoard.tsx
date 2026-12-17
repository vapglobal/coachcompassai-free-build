import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight, ClipboardList, FlipHorizontal2, ListPlus, Menu, Presentation, Square, Minimize2, Undo2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import type { LiveGame } from '@/hooks/useLiveGame';
import type { GameDayView } from '@/lib/gameDayView';
import { ordinal, positionLabel, type PlayResult } from '@/lib/situational/liveGame';
import type { SurfaceId } from '@/lib/surfaces';
import type { Formation, Play } from '@/types/playbook';
import { cn } from '@/lib/utils';
import { HalfClock, PlayCountdown } from './LiveClock';
import { LivePlayBoard } from './LivePlayBoard';

const YARD_CHOICES = [1, 3, 5, 8, 10, 15, 20, 30];
/** Height of everything under the play board on a phone: countdown, End play, results, tools, the voice bar and the gaps. */
const BELOW_BOARD_PX = 294;
/**
 * The same in the coach view, without the voice bar: the End play bar (with the countdown in it, 56), one row
 * of actions (44), three gaps (24), the space under the page (12) and a little air (4). The voice bar is
 * measured, because it is taller while it records than while it waits.
 */
const BELOW_BOARD_COACH_BASE_PX = 140;
/** Height of the voice bar before it has been measured (the Record my voice button). */
const VOICE_BAR_PX = 48;

interface Props {
  live: LiveGame;
  /** The play that is up, with its routes. */
  play: Play | null;
  formations: readonly Formation[];
  surface?: SurfaceId;
  onPickPlays: () => void;
  /** Extra controls for the tools row (the voice recorder plugs in here). */
  extra?: React.ReactNode;
  /** Rule reminders, placed between the play name and the board. */
  reminders?: React.ReactNode;
  /** 'coach' (default): field first, few controls. 'stats': every result button out. */
  view?: GameDayView;
  onViewChange?: (v: GameDayView) => void;
  /** Open the whole whiteboard over this screen. Without it, the button is a link to the whiteboard page. */
  onOpenBoard?: () => void;
  /** Open the plays in order (drag to reorder, run one now). Without it, Plays opens the play picker. */
  onOpenRotation?: () => void;
}

/** Height for the play board so the whole live screen fits one phone screen with no scrolling. */
function useBoardHeight(anchor: React.RefObject<HTMLDivElement>, below: number, deps: unknown[]): number {
  const [h, setH] = useState(300);
  const probe = useRef<HTMLDivElement | null>(null);
  useLayoutEffect(() => {
    // The home-indicator strip at the bottom of an iPhone is not usable space: measure it once.
    if (!probe.current && typeof document !== 'undefined') {
      const p = document.createElement('div');
      p.style.cssText = 'position:fixed;left:0;bottom:0;width:0;height:env(safe-area-inset-bottom,0px);visibility:hidden;pointer-events:none';
      document.body.appendChild(p);
      probe.current = p;
    }
    const read = () => {
      const el = anchor.current;
      if (!el) return;
      const top = el.getBoundingClientRect().top + window.scrollY;
      // The visual viewport is what is really on screen on iPhone (the address bar and toolbar come and go).
      const screenH = window.visualViewport?.height ?? window.innerHeight;
      const safeBottom = probe.current?.offsetHeight ?? 0;
      const free = screenH - top - below - safeBottom;
      setH(Math.round(Math.max(150, Math.min(560, free))));
    };
    read();
    window.addEventListener('resize', read);
    window.addEventListener('orientationchange', read);
    window.visualViewport?.addEventListener('resize', read);
    // Anything above the board changing height (a banner, fonts arriving) moves it: measure again.
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(read) : null;
    ro?.observe(document.body);
    return () => {
      window.removeEventListener('resize', read);
      window.removeEventListener('orientationchange', read);
      window.visualViewport?.removeEventListener('resize', read);
      ro?.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  useEffect(() => () => { probe.current?.remove(); probe.current = null; }, []);
  return h;
}

function YardsButton({ label, kind, onResult, testId, variant }: {
  label: string; kind: 'gain' | 'loss'; onResult: (r: PlayResult) => void; testId: string; variant: 'default' | 'outline';
}) {
  const [open, setOpen] = useState(false);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button type="button" variant={variant} className="min-h-11 px-1 text-sm" data-testid={testId} aria-label={kind === 'gain' ? 'Gain: choose the yards' : 'Loss: choose the yards'}>
          {label}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[min(92vw,18rem)] p-2" align="start" data-testid={`${testId}-yards`}>
        <p className="mb-1.5 px-1 text-xs font-medium text-muted-foreground">{kind === 'gain' ? 'Yards gained' : 'Yards lost'}</p>
        <div className="grid grid-cols-4 gap-1.5">
          {YARD_CHOICES.map((y) => (
            <Button
              key={y}
              type="button"
              variant="outline"
              className="min-h-11 font-mono text-base"
              onClick={() => { setOpen(false); onResult({ kind, yards: y }); }}
              data-testid={`${testId}-${y}`}
            >
              {kind === 'gain' ? '+' : '-'}{y}
            </Button>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
}

/**
 * Live Game Day on one phone screen: the play that is up on the whiteboard, the countdown to the next play,
 * one big End play button, and one-tap results for coaches who track downs and score.
 */
export function LiveGameBoard({ live, play, formations, surface, onPickPlays, extra, reminders, view = 'coach', onViewChange, onOpenBoard, onOpenRotation }: Props) {
  const coach = view === 'coach';
  // The play can be flopped to the other side of the field for this snap. A new play comes up the way it was drawn.
  const [flippedFor, setFlippedFor] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  // Flip lives in the coach view only: leaving that view shows the play as drawn again.
  useEffect(() => { if (!coach) setFlippedFor(null); }, [coach]);
  const { game, session } = live;
  const anchor = useRef<HTMLDivElement>(null);
  const [reminderTick, setReminderTick] = useState(0);
  const head = useRef<HTMLDivElement>(null);
  // Rule reminders opening above the board change where it starts: measure again.
  useEffect(() => {
    const el = head.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => setReminderTick((n) => n + 1));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  // What sits under the tools (the voice recorder) is measured, so the field gives way when it grows.
  const extraBox = useRef<HTMLDivElement>(null);
  const [extraPx, setExtraPx] = useState(extra ? VOICE_BAR_PX : 0);
  useLayoutEffect(() => {
    const el = extraBox.current;
    if (!el) { setExtraPx(0); return; }
    const read = () => setExtraPx(Math.ceil(el.getBoundingClientRect().height));
    read();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => ro.disconnect();
  }, [!!extra]); // eslint-disable-line react-hooks/exhaustive-deps
  const boardHeight = useBoardHeight(anchor, coach ? BELOW_BOARD_COACH_BASE_PX + extraPx : BELOW_BOARD_PX, [reminderTick, coach, extraPx]);

  const pat = game.phase === 'pat';
  const ours = game.possession === 'offense' && game.phase === 'scrimmage';
  const theirBall = !ours && !pat;
  const playNo = session.history.length + 1;
  const hasRotation = live.rotation.length > 0;
  const title = pat
    ? 'Extra point try'
    : !ours ? 'They have the ball' : live.upNext?.name ?? 'No plays picked yet';
  // After End play on offense the rotation moves on; after their play or a try, the play that is up stays up.
  const nextName = ours && hasRotation ? live.after?.name : live.upNext?.name;
  const flipKey = play ? `${play.id}|${session.history.length}` : null;
  const flipped = !!flipKey && flippedFor === flipKey;
  const stopGame = () => { if (window.confirm('Stop the game? The clocks stop. The score and the plays you logged stay on this phone.')) live.stop(); };
  const whiteboardTo = live.upNext ? `/whiteboard?play=${encodeURIComponent(live.upNext.id)}&from=gameday` : '/whiteboard?from=gameday';

  return (
    <section className="min-w-0 space-y-2" aria-label="Live game" data-testid="live-board">
      <div ref={head} className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="truncate text-xs text-muted-foreground" data-testid="live-play-count">
              Play {playNo}{hasRotation && ours ? ` · ${(session.index % live.rotation.length) + 1} of ${live.rotation.length} in the rotation` : ''}
              {session.planName ? ` · ${session.planName}` : ''}
            </p>
            <h2 className="truncate text-xl font-bold leading-tight" data-testid="live-now-play">{title}</h2>
            {live.tracking && (
              <p className="truncate text-xs text-muted-foreground" data-testid="live-board-situation">
                {pat ? 'After the touchdown' : `${ordinal(game.down)} and ${game.distance} at ${positionLabel(game.fieldPosition, live.field.playingYards)}`}
              </p>
            )}
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <span className="rounded-lg border px-2 py-1.5 text-center font-mono text-base font-bold tabular-nums leading-none" aria-label={`Score ${game.ourScore} to ${game.opponentScore}`} data-testid="live-score">
              {game.ourScore}-{game.opponentScore}
            </span>
            <HalfClock half={game.half} endsAt={session.halfEndsAt} pausedSeconds={game.timeRemaining} onToggle={live.toggleHalfClock} />
            {onViewChange && (
              <Button
                type="button"
                variant={coach ? 'outline' : 'default'}
                className="h-11 w-11 shrink-0 p-0"
                onClick={() => onViewChange(coach ? 'stats' : 'coach')}
                aria-pressed={!coach}
                aria-label={coach ? 'Stat keeper view: score, downs and results' : 'Back to the coach view'}
                title={coach ? 'Stat keeper view' : 'Coach view'}
                data-testid="view-toggle"
                data-view={view}
              >
                {coach ? <ClipboardList className="h-5 w-5" aria-hidden /> : <Minimize2 className="h-5 w-5" aria-hidden />}
              </Button>
            )}
          </div>
        </div>
        {reminders}
      </div>

      <div ref={anchor}>
        <LivePlayBoard
          play={play}
          formations={formations}
          surface={surface}
          height={boardHeight}
          flipped={flipped}
          className={cn(!ours && !pat && 'opacity-60')}
          empty={
            hasRotation ? 'This play has no drawing yet. Open the whiteboard to draw it.' : (
              <span className="flex flex-col items-center gap-2">
                <span>No plays in the rotation yet.</span>
                <Button type="button" className="min-h-11 gap-1.5" onClick={onPickPlays} data-testid="board-pick-plays">
                  <ListPlus className="h-4 w-4" aria-hidden /> Pick plays
                </Button>
              </span>
            )
          }
        />
      </div>

      {!coach && (
        <PlayCountdown
          endsAt={session.playClockEndsAt}
          seconds={session.playClockSeconds}
          playIsOn={session.awaiting}
          firstPlay={session.history.length === 0}
        />
      )}

      {/* One big button for the most likely next thing: end our play, or take the ball back after their drive.
          In the coach view the countdown sits beside it, so the two take one row. */}
      <div className="flex items-stretch gap-2">
        {coach && (
          <PlayCountdown
            compact
            endsAt={session.playClockEndsAt}
            seconds={session.playClockSeconds}
            playIsOn={session.awaiting}
            firstPlay={session.history.length === 0}
          />
        )}
        <Button
          type="button"
          className="h-14 min-w-0 flex-1 justify-between gap-2 px-4 text-lg font-bold"
          onClick={theirBall ? live.ourBall : live.endPlay}
          data-testid={theirBall ? 'our-ball' : 'end-play'}
        >
          <span className="shrink-0">{theirBall ? 'Our ball' : 'End play'}</span>
          <span className="flex min-w-0 items-center gap-1 text-sm font-medium opacity-90">
            <span className="truncate" data-testid="end-play-next">{nextName ? `Next: ${nextName}` : 'Next play'}</span>
            <ChevronRight className="h-5 w-5 shrink-0" aria-hidden />
          </span>
        </Button>
      </div>

      {coach ? (
        <div className="grid grid-cols-4 gap-1.5" data-testid="coach-tools">
          <Button
            type="button"
            variant={flipped ? 'default' : 'outline'}
            className="min-h-11 gap-1 px-1 text-xs"
            onClick={() => setFlippedFor(flipped ? null : flipKey)}
            disabled={!flipKey}
            aria-pressed={flipped}
            aria-label={flipped ? 'Play is flipped to the other side. Tap to flip it back' : 'Flip the play to the other side of the field'}
            data-testid="flip-play"
          >
            <FlipHorizontal2 className="h-4 w-4" aria-hidden /> Flip
          </Button>
          <Button
            type="button"
            variant="outline"
            className="min-h-11 gap-1 px-1 text-xs"
            onClick={onOpenRotation && hasRotation ? onOpenRotation : onPickPlays}
            aria-label={hasRotation ? `Plays in order: ${live.rotation.length}. Reorder, or run one now` : 'Pick plays'}
            data-testid="live-pick-plays"
          >
            <ListPlus className="h-4 w-4" aria-hidden /> Plays{hasRotation ? ` (${live.rotation.length})` : ''}
          </Button>
          {onOpenBoard ? (
            <Button type="button" variant="outline" className="min-h-11 gap-1 px-1 text-xs" onClick={onOpenBoard} aria-label="Open the whiteboard over the game" data-testid="live-open-whiteboard">
              <Presentation className="h-4 w-4" aria-hidden /> Board
            </Button>
          ) : (
            <Button asChild variant="outline" className="min-h-11 gap-1 px-1 text-xs">
              <Link to={whiteboardTo} data-testid="live-open-whiteboard">
                <Presentation className="h-4 w-4" aria-hidden /> Board
              </Link>
            </Button>
          )}
          <Popover open={menuOpen} onOpenChange={setMenuOpen}>
            <PopoverTrigger asChild>
              <Button type="button" variant="outline" className="min-h-11 gap-1 px-1 text-xs" aria-label="More: undo, stat keeper view, stop game" data-testid="coach-more">
                <Menu className="h-4 w-4" aria-hidden /> More
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-[min(92vw,16rem)] space-y-1.5 p-2" align="end" data-testid="coach-more-menu">
              <Button type="button" variant="outline" className="min-h-11 w-full justify-start gap-2 text-sm" onClick={() => { setMenuOpen(false); live.undo(); }} disabled={!session.prev} data-testid="live-undo">
                <Undo2 className="h-4 w-4" aria-hidden /> Undo the last play
              </Button>
              {onViewChange && (
                <Button type="button" variant="outline" className="min-h-11 w-full justify-start gap-2 text-sm" onClick={() => { setMenuOpen(false); onViewChange('stats'); }} data-testid="more-stats-view">
                  <ClipboardList className="h-4 w-4" aria-hidden /> Score, downs and results
                </Button>
              )}
              <Button type="button" variant="outline" className="min-h-11 w-full justify-start gap-2 text-sm text-destructive hover:text-destructive" onClick={() => { setMenuOpen(false); stopGame(); }} data-testid="stop-game">
                <Square className="h-4 w-4" aria-hidden /> Stop game
              </Button>
            </PopoverContent>
          </Popover>
        </div>
      ) : pat ? (
        <div className="grid grid-cols-3 gap-1.5" role="group" aria-label="How did the try go" data-testid="quick-results">
          <Button type="button" className="min-h-11 px-1 text-sm" onClick={() => live.log({ kind: 'pat', points: 1 })} data-testid="quick-pat1">Good, 1</Button>
          <Button type="button" className="min-h-11 px-1 text-sm" onClick={() => live.log({ kind: 'pat', points: 2 })} data-testid="quick-pat2">Good, 2</Button>
          <Button type="button" variant="outline" className="min-h-11 px-1 text-sm" onClick={() => live.log({ kind: 'pat', points: 0 })} data-testid="quick-pat0">No good</Button>
        </div>
      ) : (
        <div className="grid grid-cols-6 gap-1.5" role="group" aria-label={theirBall ? 'Log their play' : 'End the play with a result'} data-testid="quick-results">
          <YardsButton label="Gain" kind="gain" onResult={live.log} testId="quick-gain" variant="default" />
          <YardsButton label="Loss" kind="loss" onResult={live.log} testId="quick-loss" variant="outline" />
          <Button type="button" variant="outline" className="min-h-11 px-1 text-sm" onClick={() => live.log({ kind: 'incomplete' })} aria-label="Incomplete pass" data-testid="quick-incomplete">Inc.</Button>
          <Button type="button" className="min-h-11 bg-green-600 px-1 text-sm text-white hover:bg-green-700" onClick={() => live.log({ kind: 'td' })} aria-label="Touchdown" data-testid="quick-td">TD</Button>
          <Button type="button" variant="destructive" className="min-h-11 px-1 text-sm" onClick={() => live.log({ kind: 'turnover' })} aria-label="Interception" data-testid="quick-turnover">INT</Button>
          <Button type="button" variant="outline" className="min-h-11 border-amber-500 px-1 text-sm" onClick={() => live.log({ kind: 'flag' })} aria-label="Flag on the play" data-testid="quick-flag">Flag</Button>
        </div>
      )}

      {!coach && <div className="grid grid-cols-4 gap-1.5" data-testid="live-tools">
        <Button type="button" variant="ghost" className="min-h-11 gap-1 px-1 text-xs" onClick={live.undo} disabled={!session.prev} data-testid="live-undo">
          <Undo2 className="h-4 w-4" aria-hidden /> Undo
        </Button>
        <Button type="button" variant="ghost" className="min-h-11 gap-1 px-1 text-xs" onClick={onPickPlays} data-testid="live-pick-plays">
          <ListPlus className="h-4 w-4" aria-hidden /> Plays{hasRotation ? ` (${live.rotation.length})` : ''}
        </Button>
        {onOpenBoard ? (
          <Button type="button" variant="ghost" className="min-h-11 gap-1 px-1 text-xs" onClick={onOpenBoard} aria-label="Open the whiteboard over the game" data-testid="live-open-whiteboard">
            <Presentation className="h-4 w-4" aria-hidden /> Whiteboard
          </Button>
        ) : (
          <Button asChild variant="ghost" className="min-h-11 gap-1 px-1 text-xs">
            <Link to={whiteboardTo} data-testid="live-open-whiteboard">
              <Presentation className="h-4 w-4" aria-hidden /> Whiteboard
            </Link>
          </Button>
        )}
        <Button
          type="button"
          variant="ghost"
          className="min-h-11 gap-1 px-1 text-xs text-destructive hover:text-destructive"
          onClick={stopGame}
          data-testid="stop-game"
        >
          <Square className="h-4 w-4" aria-hidden /> Stop game
        </Button>
      </div>}
      {extra ? <div ref={extraBox} data-testid="live-extra">{extra}</div> : null}
    </section>
  );
}
