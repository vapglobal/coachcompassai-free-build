// Apple Watch hub for the whole app (kit 1.3.0). One listener for every wrist tap, mounted once inside the router:
// "nav.*" opens that screen on the iPhone; game taps go to Game Day > Live while it is open (gameWatch.ts) and
// otherwise get an honest "open Game Day" reply instead of a silent drop. Action ids: ios-native/Watch/watch_config.json.
import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  registerWatchHandler,
  setWatchModule,
  startWatchHub,
  type WatchAction,
} from '../../../native/apple-platforms-kit/web/ewWatch';

/** Wrist button -> screen. Keys match the "nav.*" action ids in watch_config.json. */
export const WATCH_ROUTES: Record<string, { path: string; label: string }> = {
  'nav.gameday': { path: '/gameday', label: 'Game Day' },
  'nav.practice': { path: '/practice', label: 'Practice plan' },
  'nav.drills': { path: '/drills', label: 'Drills' },
  'nav.whiteboard': { path: '/whiteboard', label: 'Whiteboard' },
  'nav.stopwatch': { path: '/stopwatch', label: 'Stopwatch' },
  'nav.benchmarks': { path: '/benchmarks', label: 'Benchmarks' },
  'nav.roster': { path: '/roster', label: 'Roster' },
  'nav.members': { path: '/team/members', label: 'Members' },
  'nav.skills': { path: '/skills', label: 'Skills' },
  'nav.stats': { path: '/stats', label: 'Stat tracker' },
  'nav.games': { path: '/games', label: 'Game history' },
  'nav.analytics': { path: '/analytics', label: 'Analytics' },
  'nav.calendar': { path: '/calendar', label: 'Calendar' },
  'nav.gameplan': { path: '/gameplan', label: 'Game plan' },
  'nav.rules': { path: '/rules', label: 'Rules' },
  'nav.whatsnew': { path: '/whats-new', label: "What's new" },
  'nav.media': { path: '/media', label: 'Media' },
};

/** Game actions handled by Game Day > Live (gameWatch.ts registers the same prefixes while it is open). */
export const GAME_PREFIXES = ['play.', 'log.', 'game.'];

export const GAME_IDLE_TEXT = 'No game is live. Open Game Day > Live on your iPhone.';

/** A "nav.*" tap: open the screen. Returns the reply text, or false for an unknown id. Pure for tests. */
export function openFromWatch(a: WatchAction, navigate: (path: string) => void): string | false {
  const target = WATCH_ROUTES[a.action];
  if (!target) return false;
  navigate(target.path);
  return `Opened ${target.label} on your iPhone`;
}

/** Wire the hub. Exported for tests; WatchHub calls it once. Returns the cleanup. */
export function installWatchHandlers(navigate: (path: string) => void): () => void {
  const offNav = registerWatchHandler('nav', {
    prefixes: ['nav.'],
    handle: (a) => openFromWatch(a, navigate),
    maxAgeSeconds: 30,
    unavailable: 'That screen is not on this version yet',
  });
  // Fallback while Game Day > Live is closed: the newer Live registration takes over the same prefixes.
  const offIdle = registerWatchHandler('game-idle', {
    prefixes: GAME_PREFIXES,
    handle: () => false,
    unavailable: 'Open Game Day > Live on your iPhone first',
  });
  void setWatchModule('gameday', { active: false, sub: GAME_IDLE_TEXT });
  return () => {
    offNav();
    offIdle();
  };
}

/** Mount once inside <BrowserRouter>. Renders nothing; a no-op outside the iOS app. */
export function WatchHub(): null {
  const navigate = useNavigate();
  const nav = useRef(navigate);
  nav.current = navigate;

  useEffect(() => {
    const off = installWatchHandlers((path) => nav.current(path));
    let stop: () => void = () => undefined;
    let cancelled = false;
    void startWatchHub({ notHandled: 'Open CoachCompass on your iPhone' }).then((s) => {
      if (cancelled) s();
      else stop = s;
    });
    return () => {
      cancelled = true;
      stop();
      off();
    };
  }, []);

  return null;
}
