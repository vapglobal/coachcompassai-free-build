// Live game on the Apple Watch: the game state -> the watch's Game Day module, and watch taps -> the same live-game
// actions the Game Day buttons call. Kit: native/apple-platforms-kit (vendored from the EngineWare platform; never edit
// it here). Action ids match ios-native/Watch/watch_config.json. Kit 1.3.0: taps arrive through the app's one
// watch hub (watchHub.tsx); this screen registers for the game prefixes while it is open.
import { useEffect, useRef } from 'react';
import { formatClock } from '@/lib/situational/engine';
import { ordinal, positionLabel } from '@/lib/situational/liveGame';
import type { LiveGame } from '@/hooks/useLiveGame';
import {
  pushWatchContext,
  registerWatchHandler,
  setWatchModule,
  type WatchAction,
  type WatchContext,
  type WatchModuleContext,
} from '../../../native/apple-platforms-kit/web/ewWatch';
import { GAME_IDLE_TEXT, GAME_PREFIXES } from './watchHub';

type GameView = Pick<LiveGame, 'game' | 'field' | 'session' | 'upNext' | 'reminders' | 'muted'>;

const RESULT_ACTIONS = ['log.gain', 'log.loss', 'log.incomplete', 'log.td', 'log.turnover', 'log.flag'];

/** What the wrist shows for this moment of the game. Pure, so it is tested without a watch. */
export function gameToWatchContext(live: GameView): WatchContext {
  const { game, session } = live;
  const pat = game.phase === 'pat';
  const headline = pat
    ? 'Extra point try'
    : `${ordinal(game.down)} & ${game.distance} at ${positionLabel(game.fieldPosition, live.field.playingYards)}`;
  const sub = session.awaiting
    ? 'Play is on: log the result'
    : live.upNext ? `Up next: ${live.upNext.name}` : 'No play rotation set';
  const disabled: string[] = [];
  if (session.awaiting) disabled.push('play.break');
  if (!session.prev) disabled.push('game.undo');
  if (game.timeoutsRemaining <= 0) disabled.push('game.timeout');
  if (pat) disabled.push(...RESULT_ACTIONS);
  else disabled.push('log.pat');
  return {
    active: true,
    headline,
    sub,
    tiles: [
      { key: 'score', label: 'Score', value: `${game.ourScore}-${game.opponentScore}` },
      { key: 'clock', label: `Half ${game.half}`, value: formatClock(game.timeRemaining) || '--' },
      { key: 'timeouts', label: 'Timeouts', value: String(game.timeoutsRemaining) },
      { key: 'ball', label: 'Ball', value: game.possession === 'offense' ? 'Ours' : 'Theirs' },
    ],
    alerts: live.muted
      ? []
      : live.reminders.map((r) => ({ id: r.id, text: r.title || r.message, severity: r.severity === 'must' ? 'must' : 'info' })),
    disabled,
  };
}

type GameActions = Pick<LiveGame, 'game' | 'breakPlay' | 'log' | 'undo' | 'patch'>;

/** Taps older than this are dropped: a tap held while Game Day was closed must never land in the next game. */
export const LIVE_TAP_MAX_AGE_SECONDS = 10;

/** Apply one watch tap. Returns false for an action this screen does not know or cannot take now (ignored). */
export function applyWatchAction(a: WatchAction, live: GameActions, disabled: readonly string[] = []): boolean {
  if (disabled.includes(a.action)) return false;
  const yards = Math.max(0, Math.round(a.value ?? 0));
  switch (a.action) {
    case 'play.break': live.breakPlay(); return true;
    case 'log.gain': live.log({ kind: 'gain', yards }); return true;
    case 'log.loss': live.log({ kind: 'loss', yards }); return true;
    case 'log.incomplete': live.log({ kind: 'incomplete' }); return true;
    case 'log.td': live.log({ kind: 'td' }); return true;
    case 'log.turnover': live.log({ kind: 'turnover' }); return true;
    case 'log.flag': live.log({ kind: 'flag' }); return true;
    case 'log.pat': live.log({ kind: 'pat', points: Math.min(2, yards) }); return true;
    case 'game.undo': live.undo(); return true;
    case 'game.timeout':
      live.patch({ timeoutsRemaining: Math.max(0, live.game.timeoutsRemaining - 1) });
      return true;
    default: return false;
  }
}

/** The Game Day module's wrist state (kit 1.3.0). Alerts stay top-level so they tap the wrist on any screen. */
export function gameModule(ctx: WatchContext): WatchModuleContext {
  return { active: ctx.active, headline: ctx.headline, sub: ctx.sub, tiles: ctx.tiles, disabled: ctx.disabled };
}

const IDLE: WatchModuleContext = { active: false, sub: GAME_IDLE_TEXT };

function publish(ctx: WatchContext | null): void {
  if (!ctx) {
    void pushWatchContext({ alerts: [] });
    void setWatchModule('gameday', IDLE);
    return;
  }
  void pushWatchContext({ alerts: ctx.alerts ?? [] });
  void setWatchModule('gameday', gameModule(ctx));
}

/** Keep the watch in step with the live game while Game Day > Live is open. No-op outside the iOS app. */
export function useGameWatch(live: LiveGame): void {
  const latest = useRef(live);
  latest.current = live;

  useEffect(() => {
    const off = registerWatchHandler('game-live', {
      prefixes: GAME_PREFIXES,
      handle: (a: WatchAction) => applyWatchAction(a, latest.current, gameToWatchContext(latest.current).disabled),
      maxAgeSeconds: LIVE_TAP_MAX_AGE_SECONDS,
      unavailable: 'Not available at this point of the game',
    });
    // A backgrounded or killed app never unmounts: tell the wrist the game is not live while hidden.
    const onVisibility = () => {
      publish(document.visibilityState === 'hidden' ? null : gameToWatchContext(latest.current));
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      off();
      document.removeEventListener('visibilitychange', onVisibility);
      publish(null);
    };
  }, []);

  const ctx = gameToWatchContext(live);
  const key = JSON.stringify(ctx);
  useEffect(() => {
    publish(ctx);
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
}
