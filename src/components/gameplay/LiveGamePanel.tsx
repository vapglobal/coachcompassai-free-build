import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { BellOff, Bell, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { useFormations, usePlays } from '@/hooks/usePlaybook';
import { useGamePlanPlays, useGamePlans } from '@/hooks/useGamePlans';
import { useLiveGame } from '@/hooks/useLiveGame';
import { useSurface } from '@/hooks/useSurface';
import { useCurrentTeam } from '@/hooks/useTeams';
import { useWhiteboardSettings } from '@/hooks/useWhiteboardSettings';
import { useGameReminders } from '@/hooks/useGameReminders';
import { GAME_INTENT_CANCELLED, GAME_INTENT_MAX_AGE_MS, gameIntentAllowed, intentQuestion, sessionMatch, takeGameIntent, type GameIntent } from '@/lib/gameIntent';
import { useGameWatch } from '@/lib/watch/gameWatch';
import { readGameDayView, saveGameDayView, type GameDayView } from '@/lib/gameDayView';
import { cn } from '@/lib/utils';
import { positionLabel, ordinal } from '@/lib/situational/liveGame';
import { PLAY_CLOCK_CHOICES, sessionMark as markOf } from '@/lib/situational/session';
import type { Formation, Play } from '@/types/playbook';
import { HuddleVoiceBar, HuddleVoiceClips } from './HuddleVoice';
import { LiveGameBoard } from './LiveGameBoard';
import { PlayPicker } from './PlayPicker';
import { PlayRotationCard } from './PlayRotationCard';
import { ReminderStrip } from './ReminderStrip';
import { RotationSheet } from './RotationSheet';
import { SituationControls } from './SituationControls';
import { StartGameCard } from './StartGameCard';
import { WhiteboardSheet } from './WhiteboardSheet';

/** The reminder strip re-arms when this changes: every new play, change of possession or down. */
export function situationKey(g: { down: number; possession: string; phase: string; half: number; playInDrive: number }, ids: string[]): string {
  return [ids.join(','), g.down, g.possession, g.phase, g.half, g.playInDrive].join('|');
}

interface Props {
  /** Game plan to run (from a game plan's "Launch Game Day" or "Run live"). */
  planId?: string | null;
  /** Start the game with that plan as soon as it has loaded ("Launch Game Day"). */
  autoStart?: boolean;
  /** Called once the plan was started or applied, so the page can drop it from the address. */
  onPlanApplied?: () => void;
}

/**
 * Game Day > Live. Before kickoff: which plays to run and one Start Game button. During the game: the play
 * that is up on the whiteboard, the countdown to the next play and End play, on one phone screen; the score,
 * downs, rotation, history and league rules are right below. After Stop Game: the result, and Start Game again.
 */
export function LiveGamePanel({ planId, autoStart = false, onPlanApplied }: Props) {
  const { data: allPlays = [] } = usePlays();
  const { data: formations = [] } = useFormations();
  const { currentTeam } = useCurrentTeam();
  const plays = useMemo(() => allPlays.map((p) => ({ id: p.id, name: p.name, category: p.category, play_type: p.play_type })), [allPlays]);
  const live = useLiveGame(plays);
  useGameWatch(live); // Apple Watch: mirror the game and take taps from the wrist (iOS app only)
  const [pickerOpen, setPickerOpen] = useState(false);
  // Coach view (field first, few controls) or stat keeper view (everything out). Remembered on this device.
  const [view, setView] = useState<GameDayView>(() => readGameDayView());
  const changeView = (v: GameDayView) => { saveGameDayView(v); setView(v); };
  // The whole whiteboard, opened over the live game (the game keeps running underneath).
  const [boardOpen, setBoardOpen] = useState(false);
  const closeBoard = useCallback(() => setBoardOpen(false), []);
  // The plays in order, to drag into a new order or to run one now.
  const [rotationOpen, setRotationOpen] = useState(false);
  /** The stopped game after which the coach picked plays for the next one (so the card says so). */
  const [pickedAfter, setPickedAfter] = useState<string | null>(null);
  const { surface } = useSurface(currentTeam?.sport, currentTeam?.id ?? 'default');
  const { settings } = useWhiteboardSettings();
  const { data: plans = [], isLoading: plansLoading } = useGamePlans(live.teamId === 'no-team' ? undefined : live.teamId);

  // A button tapped on a game reminder (Start Game, Stop Game, Pause or Resume Recording), read once when Game
  // Day opens. It starts or stops a game with no further question, so it is carried out only when every check
  // in src/lib/gameIntent.ts passes, and it is decided once: at the first moment this screen holds the team's
  // own saved game (`live.hydrated`, a state, not a timer).
  //  - Stop Game and the recording buttons are decided right then, for the game that is on screen right then.
  //    A game started from the same reminder's Start Game: they act. A game started from another game's
  //    reminder, or no game: dropped. A game started by hand: the coach is asked first, as on the screen.
  //    Nothing is kept for later, and what acts names the game it means, so no later game can be touched.
  //  - Start Game may wait for the game plans to load (never past three minutes after the tap). It is dropped
  //    the moment the game on this device is not the one it found: the coach started, stopped or reset a game.
  const [intent, setIntent] = useState<GameIntent | null>(() => takeGameIntent());
  // A tap goes stale three minutes after it was made, whatever is still loading.
  useEffect(() => {
    if (!intent) return;
    const id = window.setTimeout(() => setIntent(null), Math.max(0, intent.at + GAME_INTENT_MAX_AGE_MS - Date.now()));
    return () => window.clearTimeout(id);
  }, [intent]);
  const { hydrated, stopGameById } = live;
  /** Which game this device holds: changes on every Start Game, Stop Game and New game. */
  const sessionMark = markOf(live.session);
  /** The game a waiting Start Game found when it was first looked at. */
  const startFound = useRef<string | null>(null);
  const intentNow = !!intent && hydrated && gameIntentAllowed(intent, { teamId: live.teamId, nowMs: Date.now() });
  const startOk = intentNow && intent.action === 'start_game' && live.stage !== 'live'
    && (startFound.current === null || startFound.current === sessionMark);
  // A recording button that passed its checks: the voice bar carries it out, on this one game, at its next look.
  const [voiceGo, setVoiceGo] = useState<{ action: 'pause_recording' | 'resume_recording'; gameId: string; intent: GameIntent } | null>(null);
  const decided = useRef(false);
  // Any later notification action (another button, a background reply, read aloud) cancels the tap held here.
  useEffect(() => {
    const drop = () => { setIntent(null); setVoiceGo(null); };
    window.addEventListener(GAME_INTENT_CANCELLED, drop);
    return () => window.removeEventListener(GAME_INTENT_CANCELLED, drop);
  }, []);
  useEffect(() => {
    if (!intent || !hydrated) return;
    if (!gameIntentAllowed(intent, { teamId: live.teamId, nowMs: Date.now() })) { setIntent(null); return; }
    if (intent.action === 'start_game') {
      if (startFound.current === null) startFound.current = sessionMark;
      // A game is on (this tap just started it, or the coach did), or the game here changed: nothing more to do.
      if (live.stage === 'live' || startFound.current !== sessionMark) setIntent(null);
      return; // otherwise the Start Game card starts it once the plays are known
    }
    // Stop Game and the recording buttons: decided once, now.
    if (decided.current) return;
    decided.current = true;
    setIntent(null);
    const gameId = live.session.gameId;
    const match = sessionMatch(live.session, intent);
    if (!gameId || match === 'none' || match === 'other') return;
    // Every check again at the instant something really happens: inside the stop, and inside the voice bar.
    const teamId = live.teamId;
    const stillAllowed = () => gameIntentAllowed(intent, { teamId, nowMs: Date.now() });
    if (match === 'unknown') {
      if (!window.confirm(intentQuestion(intent))) return;
      if (!stillAllowed()) return; // the question stayed open too long, or another notification action came in
    }
    if (intent.action === 'stop_game') stopGameById(gameId, stillAllowed);
    else setVoiceGo({ action: intent.action, gameId, intent });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [intent, hydrated, live.stage, live.teamId, sessionMark, stopGameById]);
  // The voice bar (a child, so its effects run first) has had its one look at the button: take it away again.
  useEffect(() => { if (voiceGo) setVoiceGo(null); }, [voiceGo]);

  // The next game on the calendar; its game-time reminders are queued for the team's coaches when this opens.
  const reminders = useGameReminders(currentTeam ? { id: currentTeam.id, name: currentTeam.name } : null);

  // Coming from a game plan: "Launch Game Day" starts the game with its plays; with a game already on,
  // the rotation switches to that plan. Once per plan.
  const { data: planPlays = [] } = useGamePlanPlays(planId || undefined);
  const appliedPlan = useRef<string | null>(null);
  const { stage } = live;
  useEffect(() => {
    if (!planId || appliedPlan.current === planId || planPlays.length === 0 || plays.length === 0 || plansLoading) return;
    const known = new Set(plays.map((p) => p.id));
    const ids = planPlays.map((p) => p.play_id).filter((id): id is string => !!id && known.has(id));
    if (ids.length === 0) return;
    const plan = { id: planId, name: plans.find((p) => p.id === planId)?.name ?? null };
    if (stage === 'live') {
      appliedPlan.current = planId;
      if (live.session.planId !== planId) live.setPlan(ids, plan);
      onPlanApplied?.();
    } else if (autoStart) {
      appliedPlan.current = planId;
      live.start({ planIds: ids, plan, playClockSeconds: settings.shotClockDuration });
      onPlanApplied?.();
    }
  }, [planId, planPlays, plays, plans, plansLoading, stage, autoStart]); // eslint-disable-line react-hooks/exhaustive-deps

  // Start Game and Stop Game change the whole screen: bring its top back into view, wherever the coach had scrolled to.
  const lastStage = useRef(stage);
  useEffect(() => {
    if (lastStage.current === stage) return;
    lastStage.current = stage;
    if (typeof document !== 'undefined' && document.scrollingElement) document.scrollingElement.scrollTop = 0;
  }, [stage]);

  const { game, ruleSet, choice, league, session } = live;
  const key = situationKey(game, live.reminders.map((r) => r.id));
  const upPlay: Play | null = useMemo(
    () => (live.upNext ? (allPlays as Play[]).find((p) => p.id === live.upNext!.id) ?? null : null),
    [allPlays, live.upNext],
  );

  const bannerText =
    choice.kind === 'league' ? `${choice.ruleSet.name}: league rules`
    : choice.kind === 'reference' ? `${choice.ruleSet.name}: NFL FLAG reference rules`
    : league ? `${league.name}: no situational rules set up yet` : 'No league chosen for this team';

  const strip = (
    <ReminderStrip reminders={live.fresh} situationKey={key} onShown={live.markShown} muted={live.muted} />
  );

  const rulesCard = (
    <Card>
      <CardContent className="flex flex-wrap items-center justify-between gap-2 py-3">
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold" data-testid="live-rule-source">{bannerText}</p>
          <p className="text-xs text-muted-foreground" data-testid="live-situation-label">
            {game.phase === 'pat' ? 'Extra point try' : `${ordinal(game.down)} and ${game.distance} at ${positionLabel(game.fieldPosition, live.field.playingYards)}`}
            {' '}| {game.ourScore} to {game.opponentScore} | {game.possession === 'offense' ? 'we have the ball' : 'they have the ball'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1">
          {choice.kind === 'none' && (
            <>
              {!league && (
                <Button asChild variant="outline" className="min-h-11 px-3 text-sm">
                  <Link to="/settings?tab=teams">Choose your league</Link>
                </Button>
              )}
              <Button type="button" variant="outline" className="min-h-11 px-3 text-sm" onClick={() => live.setUseReference(true)} data-testid="use-reference">
                Use {live.referenceName} as a reference
              </Button>
            </>
          )}
          {choice.kind !== 'none' && live.useReference && choice.kind === 'reference' && (
            <Button type="button" variant="ghost" className="min-h-11 px-3 text-sm" onClick={() => live.setUseReference(false)}>Stop using the reference</Button>
          )}
          <Button
            type="button"
            variant="ghost"
            className="min-h-11 min-w-11 px-3"
            onClick={() => live.setMuted(!live.muted)}
            aria-pressed={live.muted}
            aria-label={live.muted ? 'Turn rule reminders on' : 'Mute rule reminders'}
            data-testid="mute-reminders"
          >
            {live.muted ? <BellOff className="h-4 w-4" aria-hidden /> : <Bell className="h-4 w-4" aria-hidden />}
          </Button>
          {stage !== 'ready' && (
            <Button
              type="button"
              variant="ghost"
              className="min-h-11 min-w-11 gap-1 px-3 text-sm"
              onClick={() => { if (window.confirm('Start a new game? This clears the score, the rotation and the history on this device.')) live.reset(); }}
              data-testid="new-game"
            >
              <RotateCcw className="h-4 w-4" aria-hidden /> New game
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );

  const picker = (
    <PlayPicker
      open={pickerOpen}
      onOpenChange={setPickerOpen}
      teamId={live.teamId === 'no-team' ? undefined : live.teamId}
      plays={plays}
      selected={session.planIds}
      onSave={(ids) => {
        if (stage === 'ended') setPickedAfter(session.gameId);
        // During a game the play that is up stays up; before or after one, the rotation starts from its first play.
        if (stage === 'live') live.reorder(ids); else live.setPlan(ids);
      }}
      initialPlanId={planId}
    />
  );

  if (stage !== 'live') {
    return (
      <div className="space-y-3" data-testid="live-game-panel" data-stage={stage}>
        <StartGameCard
          plans={plans}
          plays={plays}
          pickedCount={live.rotation.length}
          pickedFromLastGame={stage === 'ended' && pickedAfter !== session.gameId}
          initialPlanId={planId}
          startNow={startOk}
          plansReady={!plansLoading}
          nextGame={reminders.next}
          lastGame={stage === 'ended' ? { ourScore: game.ourScore, opponentScore: game.opponentScore, plays: session.history.length } : null}
          onStart={(o, fromReminder) => {
            if (fromReminder) {
              // The reminder's Start Game is carried out now, so it is checked again now (not when the screen was
              // drawn): still the newest tap, still fresh, this team, the game near. And it starts only if the game
              // on this device is still the one this screen saw. The game remembers which calendar game it is.
              if (!intent || !hydrated || !gameIntentAllowed(intent, { teamId: live.teamId, nowMs: Date.now() })) { setIntent(null); return; }
              appliedPlan.current = planId ?? null;
              const teamId = live.teamId;
              live.startIfStill(sessionMark, { playClockSeconds: settings.shotClockDuration, ...o, eventId: intent.eventId },
                () => gameIntentAllowed(intent, { teamId, nowMs: Date.now() }));
              if (planId) onPlanApplied?.();
              return;
            }
            // The coach chose what to run: a plan still in the address must not replace it afterwards.
            appliedPlan.current = planId ?? null;
            // Started by hand: the game remembers no calendar game (nothing is guessed from the calendar).
            live.start({ playClockSeconds: settings.shotClockDuration, ...o, eventId: null });
            if (planId) onPlanApplied?.();
          }}
          onPickPlays={() => setPickerOpen(true)}
        />
        {rulesCard}
        {stage === 'ended' && session.gameId && <HuddleVoiceClips teamId={live.teamId} gameId={session.gameId} />}
        {stage === 'ended' && session.history.length > 0 && (
          <PlayRotationCard
            game={game}
            rotation={live.rotation}
            upNext={live.upNext}
            index={session.index}
            awaiting={false}
            history={session.history}
            canUndo={false}
            readOnly
            onBreak={() => {}}
            onResult={() => {}}
            onUndo={() => {}}
            onJump={() => {}}
            onPickPlays={() => {}}
          />
        )}
        {picker}
      </div>
    );
  }

  const playNo = session.history.length + 1;

  return (
    <div
      className={cn('grid grid-cols-[minmax(0,1fr)] gap-4 md:items-start', view === 'stats' && 'md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]')}
      data-testid="live-game-panel"
      data-stage={stage}
      data-view={view}
    >
      <LiveGameBoard
        live={live}
        view={view}
        onViewChange={changeView}
        onOpenBoard={() => setBoardOpen(true)}
        onOpenRotation={() => setRotationOpen(true)}
        play={upPlay}
        formations={formations as Formation[]}
        surface={surface}
        onPickPlays={() => setPickerOpen(true)}
        reminders={strip}
        extra={session.gameId ? (
          <HuddleVoiceBar
            intent={voiceGo && voiceGo.gameId === session.gameId ? voiceGo.action : null}
            intentCheck={(gameId) => !!voiceGo && gameId === voiceGo.gameId
              && gameIntentAllowed(voiceGo.intent, { teamId: live.teamId, nowMs: Date.now() })}
            context={{ teamId: live.teamId, gameId: session.gameId, playNo, playId: live.upNext?.id ?? null, playName: live.upNext?.name ?? null }}
          />
        ) : null}
      />

      {view === 'stats' && <div className="min-w-0 space-y-3" data-testid="live-details">
        {ruleSet?.note && choice.kind === 'league' && live.reminders.length === 0 && ruleSet.rules.length === 0 && (
          <p className="text-xs text-muted-foreground" data-testid="live-rule-note">{ruleSet.note}</p>
        )}
        <PlayRotationCard
          game={game}
          rotation={live.rotation}
          upNext={live.upNext}
          index={session.index}
          awaiting={session.awaiting}
          history={session.history}
          canUndo={!!session.prev}
          onBreak={live.breakPlay}
          onResult={live.log}
          onUndo={live.undo}
          onJump={live.jumpTo}
          onPickPlays={() => setPickerOpen(true)}
        />
        <HuddleVoiceClips teamId={live.teamId} gameId={session.gameId} />
        <Card>
          <CardContent className="pt-4">
            <SituationControls game={game} field={live.field} divisions={ruleSet?.divisions ?? []} onChange={live.patch} onMoveBall={live.setBall} />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="space-y-1.5 py-3">
            <p className="text-xs font-medium text-muted-foreground">Countdown between plays</p>
            <div className="grid grid-cols-5 gap-1" role="group" aria-label="Countdown between plays, in seconds" data-testid="play-clock-choices">
              {PLAY_CLOCK_CHOICES.map((sec) => (
                <Button
                  key={sec}
                  type="button"
                  variant={session.playClockSeconds === sec ? 'default' : 'outline'}
                  aria-pressed={session.playClockSeconds === sec}
                  className={cn('min-h-11 px-1 font-mono text-base')}
                  onClick={() => live.setPlayClockSeconds(sec)}
                  data-testid={`play-clock-${sec}`}
                >
                  {sec}s
                </Button>
              ))}
            </div>
          </CardContent>
        </Card>
        {rulesCard}
      </div>}

      {picker}
      <WhiteboardSheet open={boardOpen} playId={live.upNext?.id ?? null} onClose={closeBoard} />
      <RotationSheet
        open={rotationOpen}
        onOpenChange={setRotationOpen}
        rotation={live.rotation}
        upIndex={live.rotation.length > 0 ? session.index % live.rotation.length : 0}
        planName={session.planName}
        onReorder={live.reorder}
        onRunNow={live.jumpTo}
        onChangePlays={() => setPickerOpen(true)}
      />
    </div>
  );
}
