import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ClipboardList, ListPlus, Play as PlayIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { useGamePlanPlays, type GamePlan } from '@/hooks/useGamePlans';
import type { StartOptions } from '@/hooks/useLiveGame';

export interface StartPlayRef { id: string; name: string; play_type?: string }

interface Props {
  plans: GamePlan[];
  /** Every play in the playbook. */
  plays: StartPlayRef[];
  /** Plays already picked for the rotation on this device. */
  pickedCount: number;
  /** The picked plays are the rotation of the game that just ended. */
  pickedFromLastGame?: boolean;
  /** Game plan to preselect (from "Launch Game Day" on a game plan). */
  initialPlanId?: string | null;
  /** The coach tapped Start Game on a reminder: start as soon as the plays are known, without a second tap. */
  startNow?: boolean;
  /** False while the list of game plans is still loading (a reminder start waits for it). */
  plansReady?: boolean;
  /** The team's next game on the calendar, with what is true about its reminders. */
  nextGame?: { line: string; note: string } | null;
  /** The last game on this device, when one was stopped: shown as a short line above the button. */
  lastGame?: { ourScore: number; opponentScore: number; plays: number } | null;
  /** `fromReminder` is true only when the reminder's Start Game button started it (startNow), never for a tap here. */
  onStart: (o: StartOptions, fromReminder?: boolean) => void;
  onPickPlays: () => void;
}

const today = () => new Date().toISOString().split('T')[0];

/** The plan a coach most likely wants: the one asked for, today's, the active one, then the newest. */
export function defaultPlanId(plans: GamePlan[], initialPlanId?: string | null): string | null {
  if (initialPlanId && plans.some((p) => p.id === initialPlanId)) return initialPlanId;
  const day = today();
  return (plans.find((p) => p.game_date === day) ?? plans.find((p) => p.status === 'active') ?? plans[0])?.id ?? null;
}

/** What the card selects by itself: the plan asked for, else the plays already picked, else the best plan, else all. */
export function bestSource(plans: GamePlan[], initialPlanId: string | null | undefined, pickedCount: number): string {
  const plan = defaultPlanId(plans, initialPlanId);
  if (initialPlanId && plan === initialPlanId) return `plan:${plan}`;
  if (pickedCount > 0) return 'picked';
  return plan ? `plan:${plan}` : 'all';
}

/**
 * What a coach sees first on Game Day before kickoff: which plays to run and one big Start Game button.
 * Everything else (lineups, depth chart) is one tab away and nothing here needs scrolling on a phone.
 */
export function StartGameCard({ plans, plays, pickedCount, pickedFromLastGame = false, initialPlanId, startNow = false, plansReady = true, nextGame, lastGame, onStart, onPickPlays }: Props) {
  const offense = useMemo(() => plays.filter((p) => !p.play_type || p.play_type === 'offense'), [plays]);
  const [source, setSource] = useState<string>(() => bestSource(plans, initialPlanId, pickedCount));

  // Plans arrive after the first paint: move to the best plan unless the coach already chose something.
  const [touched, setTouched] = useState(false);
  useEffect(() => {
    if (touched) return;
    setSource(bestSource(plans, initialPlanId, pickedCount));
  }, [plans, initialPlanId, pickedCount, touched]);

  const planId = source.startsWith('plan:') ? source.slice(5) : undefined;
  const plan = planId ? plans.find((p) => p.id === planId) ?? null : null;
  const { data: planPlays = [], isLoading: planLoading } = useGamePlanPlays(planId);
  const planIds = useMemo(() => {
    const known = new Set(plays.map((p) => p.id));
    return planPlays.map((p) => p.play_id).filter((id): id is string => !!id && known.has(id));
  }, [planPlays, plays]);

  const waiting = !!planId && planLoading;
  const emptyPlan = !!planId && !planLoading && planIds.length === 0;

  const start = (fromReminder = false) => {
    if (source === 'picked') { onStart({}, fromReminder); return; }
    if (planId && planIds.length > 0) { onStart({ planIds, plan: { id: planId, name: plan?.name ?? null } }, fromReminder); return; }
    onStart({ planIds: offense.map((p) => p.id), plan: null }, fromReminder);
  };

  // From a reminder's Start Game button: one tap on the push is the tap. Waits for the plan to load, runs once.
  // It starts with the same plays the card would show by default (today's plan, the picked plays, or all).
  const started = useRef(false);
  const wanted = bestSource(plans, initialPlanId, pickedCount);
  useEffect(() => {
    if (!startNow || started.current || !plansReady || waiting || source !== wanted) return;
    started.current = true;
    start(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [startNow, plansReady, waiting, source, wanted]);

  const count = source === 'picked' ? pickedCount : planId && planIds.length > 0 ? planIds.length : offense.length;

  return (
    <Card data-testid="start-game-card">
      <CardContent className="space-y-3 pt-4">
        <div>
          <h2 className="text-lg font-bold leading-tight">Ready for kickoff?</h2>
          <p className="text-sm text-muted-foreground">
            Start Game puts your first play on the board and starts the clock. After each play, tap End play for the next one.
          </p>
        </div>

        {nextGame && (
          <div className="rounded-md border px-3 py-2" data-testid="next-game">
            <p className="text-sm font-semibold"><span className="text-muted-foreground font-normal">Next game: </span>{nextGame.line}</p>
            <p className="text-xs text-muted-foreground" data-testid="next-game-reminders">{nextGame.note}</p>
          </div>
        )}

        {lastGame && (
          <p className="rounded-md bg-muted/60 px-3 py-2 text-sm" data-testid="last-game">
            Last game on this phone: {lastGame.ourScore} to {lastGame.opponentScore}, {lastGame.plays} {lastGame.plays === 1 ? 'play' : 'plays'} logged.
          </p>
        )}

        <label className="block">
          <span className="mb-1 block text-xs font-medium text-muted-foreground">Plays for this game</span>
          <select
            value={source}
            onChange={(e) => { setTouched(true); setSource(e.target.value); }}
            className="h-12 w-full rounded-md border border-input bg-background px-3 text-base"
            aria-label="Plays for this game"
            data-testid="start-source"
          >
            {plans.map((p) => <option key={p.id} value={`plan:${p.id}`}>Game plan: {p.name}</option>)}
            {pickedCount > 0 && (
              <option value="picked">
                {pickedFromLastGame ? `Same plays as the last game (${pickedCount})` : `The ${pickedCount} ${pickedCount === 1 ? 'play' : 'plays'} I picked`}
              </option>
            )}
            <option value="all">All my offense plays ({offense.length})</option>
          </select>
        </label>

        {emptyPlan && (
          <p className="text-sm text-amber-700 dark:text-amber-400" data-testid="start-empty-plan">
            This game plan has no plays yet, so the game starts with all your offense plays.
          </p>
        )}
        {plays.length === 0 && (
          <p className="text-sm text-muted-foreground" data-testid="start-no-plays">
            No plays saved yet. You can still start: the clock and the score work, and you can draw plays on the whiteboard.
          </p>
        )}

        <Button
          type="button"
          className="h-16 w-full gap-2 text-xl font-bold"
          onClick={() => start()}
          disabled={waiting}
          data-testid="start-game"
        >
          <PlayIcon className="h-6 w-6" aria-hidden />
          {waiting ? 'Loading the plan' : 'Start Game'}
        </Button>
        <p className="text-center text-xs text-muted-foreground" data-testid="start-count">
          {count} {count === 1 ? 'play' : 'plays'} in the rotation{planId && planIds.length > 0 && plan ? `, from ${plan.name}` : ''}
        </p>

        <div className="grid grid-cols-2 gap-2">
          <Button type="button" variant="outline" className="min-h-11 gap-1.5 text-sm" onClick={onPickPlays} data-testid="start-pick-plays">
            <ListPlus className="h-4 w-4" aria-hidden /> Pick plays
          </Button>
          <Button asChild variant="outline" className="min-h-11 gap-1.5 text-sm">
            <Link to="/gameplan" data-testid="start-build-plan"><ClipboardList className="h-4 w-4" aria-hidden /> Game plans</Link>
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
