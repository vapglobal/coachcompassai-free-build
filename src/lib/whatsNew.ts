/**
 * "What's new": who sees which update, what they have already seen, snoozed or dismissed, and when the
 * card may appear. Pure logic plus a small per-person store; no React and no network.
 *
 * State is saved the same way the first-login tour saves its progress: in this browser's storage under a key
 * that ends with the member's id, so two people on one device never share it. If storage is blocked the
 * state lives in memory for the visit.
 */
import { Capacitor } from '@capacitor/core';
import { FEATURE_UPDATES, featureUpdatesNewestFirst, type FeatureUpdate } from '@/data/featureUpdates';

export const DAY_MS = 24 * 60 * 60 * 1000;
export const SNOOZE_MS = { tomorrow: DAY_MS, 'next-week': 7 * DAY_MS } as const;
export type SnoozeChoice = keyof typeof SNOOZE_MS;

/** After the card is answered, the next one waits this long, so new features never stack up in one sitting. */
export const CARD_REST_MS = 20 * 60 * 60 * 1000;

export interface WhatsNewState {
  /** update id -> time it was opened or read. */
  seen: Record<string, number>;
  /** update id -> time it was dismissed. */
  dismissed: Record<string, number>;
  /** update id -> time the snooze ends. */
  snoozed: Record<string, number>;
  /** No card before this time. */
  restUntil: number;
  /** "Feature updates" switched off by this person. */
  off: boolean;
}

export const EMPTY_STATE: WhatsNewState = Object.freeze({
  seen: {}, dismissed: {}, snoozed: {}, restUntil: 0, off: false,
}) as WhatsNewState;

export interface Viewer {
  /** Signed-in member id (the demo coach has one too). Empty when nobody is signed in. */
  userId: string;
  isCoach: boolean;
  /** True inside the iPhone app. */
  isApp: boolean;
}

export function isAppPlatform(): boolean {
  try { return Capacitor.isNativePlatform(); } catch { return false; }
}

// ------------------------------------------------------------------ audience

/** True when this update is meant for this person on this device. */
export function matchesViewer(update: FeatureUpdate, viewer: Viewer): boolean {
  if (!viewer.userId) return false;
  if (update.platform === 'app' && !viewer.isApp) return false;
  if (update.audience === 'everyone') return true;
  return update.audience === (viewer.isCoach ? 'coach' : 'parent');
}

/** Updates for this person's role, newest first. App-only updates stay in the list on the web (marked as such). */
export function updatesForRole(viewer: Pick<Viewer, 'userId' | 'isCoach'>, list: FeatureUpdate[] = FEATURE_UPDATES): FeatureUpdate[] {
  return featureUpdatesNewestFirst(list).filter((u) => matchesViewer(u, { ...viewer, isApp: true }));
}

// --------------------------------------------------------------------- rules

export const isRead = (state: WhatsNewState, id: string): boolean => Boolean(state.seen[id] || state.dismissed[id]);
export const isSnoozed = (state: WhatsNewState, id: string, now: number): boolean => (state.snoozed[id] ?? 0) > now;

/** Updates this person has not opened yet (drives the dot on the menu and the "New" labels). */
export function unreadUpdates(state: WhatsNewState, viewer: Viewer, list: FeatureUpdate[] = FEATURE_UPDATES): FeatureUpdate[] {
  if (state.off) return [];
  return featureUpdatesNewestFirst(list).filter((u) => matchesViewer(u, viewer) && !isRead(state, u.id));
}

/** The one update the card may show right now, or null. Newest unread first; snoozed ones wait their turn. */
export function nextCardUpdate(state: WhatsNewState, viewer: Viewer, now: number, list: FeatureUpdate[] = FEATURE_UPDATES): FeatureUpdate | null {
  if (state.off || now < state.restUntil) return null;
  return unreadUpdates(state, viewer, list).find((u) => !isSnoozed(state, u.id, now)) ?? null;
}

/** Screens the card never covers: Game Day, the stopwatch, sign-in and join pages, and the What's new page itself. */
const CARD_BLOCKED_PATHS = [
  /^\/gameday(\/|$)/, /^\/stopwatch(\/|$)/, /^\/auth(\/|$)/, /^\/reset-password/, /^\/join\//, /^\/get$/,
  /^\/snacks\//, /^\/unsubscribe\//, /^\/\.lovable\//, /^\/whats-new(\/|$)/, /^\/help(\/|$)/,
  /^\/terms$/, /^\/privacy$/, /^\/support$/, /^\/billing(\/|$)/, /^\/upgrade$/,
  // Working screens where the bottom of the page is in use: live stats, the play board and the drill board.
  /^\/stats(\/|$)/, /^\/whiteboard(\/|$)/, /^\/drills(\/|$)/, /^\/gameplan(\/|$)/,
];
export function cardAllowedOnPath(pathname: string): boolean {
  return !CARD_BLOCKED_PATHS.some((re) => re.test(pathname));
}

/**
 * True while something already has the coach's full attention: a board in full screen, any open dialog or
 * sheet (the first-login tour, the stopwatch, the lock screen), or a screen that opts out with
 * data-no-feature-card.
 */
export function screenIsBusy(doc: Document = document): boolean {
  if (doc.documentElement.hasAttribute('data-board-maximized')) return true;
  return Boolean(doc.querySelector('[role="dialog"]:not([data-feature-tour]), [role="alertdialog"], [data-no-feature-card]'));
}

// --------------------------------------------------------------- transitions

export function withSeen(state: WhatsNewState, ids: string[], now: number): WhatsNewState {
  const seen = { ...state.seen };
  for (const id of ids) if (!seen[id]) seen[id] = now;
  return { ...state, seen };
}
export function withDismissed(state: WhatsNewState, id: string, now: number): WhatsNewState {
  return { ...state, dismissed: { ...state.dismissed, [id]: now } };
}
export function withSnooze(state: WhatsNewState, id: string, choice: SnoozeChoice, now: number): WhatsNewState {
  return { ...state, snoozed: { ...state.snoozed, [id]: now + SNOOZE_MS[choice] } };
}
/** Called after the card is answered (Show me, Later or Dismiss). */
export function withCardRest(state: WhatsNewState, now: number): WhatsNewState {
  return { ...state, restUntil: now + CARD_REST_MS };
}

// --------------------------------------------------------------------- store

export const storageKey = (userId: string): string => `coachcompass:whatsnew:v1:${userId}`;

const memory = new Map<string, WhatsNewState>();
const cache = new Map<string, { raw: string | null; state: WhatsNewState }>();
const listeners = new Set<() => void>();

const numberMap = (value: unknown): Record<string, number> => {
  const out: Record<string, number> = {};
  if (value && typeof value === 'object') {
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (typeof v === 'number' && Number.isFinite(v)) out[k] = v;
    }
  }
  return out;
};

export function parseState(raw: string | null): WhatsNewState {
  if (!raw) return EMPTY_STATE;
  try {
    const v = JSON.parse(raw) as Partial<WhatsNewState> | null;
    if (!v || typeof v !== 'object') return EMPTY_STATE;
    return {
      seen: numberMap(v.seen), dismissed: numberMap(v.dismissed), snoozed: numberMap(v.snoozed),
      restUntil: typeof v.restUntil === 'number' && Number.isFinite(v.restUntil) ? v.restUntil : 0,
      off: v.off === true,
    };
  } catch {
    return EMPTY_STATE;
  }
}

/** The saved state for one person. Returns the same object until something changes (safe for React stores). */
export function readState(userId: string): WhatsNewState {
  if (!userId) return EMPTY_STATE;
  const key = storageKey(userId);
  let raw: string | null;
  try {
    raw = window.localStorage.getItem(key);
  } catch {
    return memory.get(key) ?? EMPTY_STATE;
  }
  if (raw === null && memory.has(key)) return memory.get(key)!;
  const hit = cache.get(key);
  if (hit && hit.raw === raw) return hit.state;
  const state = parseState(raw);
  cache.set(key, { raw, state });
  return state;
}

export function writeState(userId: string, state: WhatsNewState): void {
  if (!userId) return;
  const key = storageKey(userId);
  try {
    window.localStorage.setItem(key, JSON.stringify(state));
    memory.delete(key);
  } catch {
    memory.set(key, state); // storage blocked or full: keep it for this visit
  }
  listeners.forEach((fn) => fn());
}

export function updateState(userId: string, change: (state: WhatsNewState) => WhatsNewState): WhatsNewState {
  const next = change(readState(userId));
  writeState(userId, next);
  return next;
}

export function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  const onStorage = (e: StorageEvent) => { if (!e.key || e.key.startsWith('coachcompass:whatsnew:')) listener(); };
  window.addEventListener('storage', onStorage);
  return () => { listeners.delete(listener); window.removeEventListener('storage', onStorage); };
}

export const markSeen = (userId: string, ids: string[], now = Date.now()) => updateState(userId, (s) => withSeen(s, ids, now));
export const dismissUpdate = (userId: string, id: string, now = Date.now()) => updateState(userId, (s) => withCardRest(withDismissed(s, id, now), now));
export const snoozeUpdate = (userId: string, id: string, choice: SnoozeChoice, now = Date.now()) => updateState(userId, (s) => withCardRest(withSnooze(s, id, choice, now), now));
export const openedFromCard = (userId: string, id: string, now = Date.now()) => updateState(userId, (s) => withCardRest(withSeen(s, [id], now), now));
export const setFeatureUpdatesOff = (userId: string, off: boolean) => updateState(userId, (s) => ({ ...s, off }));

/** Tests only. */
export function resetWhatsNewForTests(): void {
  memory.clear();
  cache.clear();
  tour = null;
  listeners.forEach((fn) => fn());
}

// ---------------------------------------------------------------------- tour

export interface TourRequest { updateId: string; nonce: number }
let tour: TourRequest | null = null;

/** Ask the app to run the guided tour for an update once its screen is showing. */
export function requestTour(updateId: string): void {
  tour = { updateId, nonce: Date.now() + Math.random() };
  listeners.forEach((fn) => fn());
}
export function clearTour(): void {
  if (!tour) return;
  tour = null;
  listeners.forEach((fn) => fn());
}
export const currentTour = (): TourRequest | null => tour;

// ----------------------------------------------------------------- deep link

export const WHATS_NEW_PATH = '/whats-new';
/** In-app address that opens one update and starts its tour. A plain path, so it survives every kind of link. */
export const updatePath = (id: string): string => `${WHATS_NEW_PATH}/${id}`;
