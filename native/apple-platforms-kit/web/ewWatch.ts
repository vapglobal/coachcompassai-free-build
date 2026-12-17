// EngineWare Apple platforms kit - web side of the watch bridge (vendored; never edit a copy).
// Kit 1.3.0: the app mounts startWatchHub() once; each module calls registerWatchHandler() and setWatchModule().
// Apps on the 1.2 API (pushWatchContext + onWatchAction) keep working.
import { Capacitor, registerPlugin, type PluginListenerHandle } from '@capacitor/core';

export interface WatchTile { key: string; label: string; value: string }
export interface WatchAlert { id: string; text: string; severity?: 'must' | 'info' }
export interface WatchChoice { id: string; label: string; destructive?: boolean }
export interface WatchCard { id: string; title: string; body?: string; choices: WatchChoice[] }
/** Kit 1.3.0: what one module shows (same fields as the top level). */
export interface WatchModuleContext {
  active?: boolean;
  headline?: string;
  sub?: string;
  tiles?: WatchTile[];
  disabled?: string[];
}
export interface WatchContext {
  active?: boolean;
  headline?: string;
  sub?: string;
  tiles?: WatchTile[];
  alerts?: WatchAlert[];
  cards?: WatchCard[];
  /** Action ids the app cannot take right now. */
  disabled?: string[];
  /** Kit 1.3.0: per-module state keyed by module id (watch_config.json modules). */
  modules?: Record<string, WatchModuleContext>;
}
export interface WatchAction {
  v: 1;
  id: string;
  action: string;
  value?: number;
  card?: string;
  choice?: string;
  url?: string;
  at: number;
}
export interface WatchStatus { supported: boolean; activated?: boolean; paired: boolean; installed: boolean; reachable: boolean }

interface EWWatchPlugin {
  status(): Promise<WatchStatus>;
  updateContext(options: { json: string }): Promise<{ delivered: boolean; reachable?: boolean; reason?: string }>;
  reply(options: { id: string; ok: boolean; message?: string }): Promise<{ delivered: boolean }>;
  addListener(event: 'watchAction', fn: (e: { json: string }) => void): Promise<PluginListenerHandle>;
}

const EWWatch = registerPlugin<EWWatchPlugin>('EWWatch');

/** True only inside the iOS app (the plugin does not exist on the web or Android). */
export function watchAvailable(): boolean {
  return Capacitor.getPlatform() === 'ios' && Capacitor.isPluginAvailable('EWWatch');
}

let last = '';
let deny: RegExp[] = [];
const MAX_TEXT = 120;

/**
 * Privacy floor for everything that reaches the wrist (shown without unlock, cached on the watch).
 * A tenant with sealed material registers patterns here; any text matching one is replaced, never sent.
 */
export function configureWatchPrivacy(opts: { deny: RegExp[] }): void {
  deny = [...opts.deny];
}

function safe(text: string | undefined): string | undefined {
  if (text == null) return undefined;
  const s = String(text).slice(0, MAX_TEXT);
  return deny.some((re) => { re.lastIndex = 0; return re.test(s); }) ? 'Open the app to see this' : s;
}

function sanitizeModule(m: WatchModuleContext): WatchModuleContext {
  const out: WatchModuleContext = {};
  if (m.active !== undefined) out.active = !!m.active;
  if (m.headline !== undefined) out.headline = safe(m.headline);
  if (m.sub !== undefined) out.sub = safe(m.sub);
  if (m.tiles) out.tiles = m.tiles.slice(0, 6).map((t) => ({ key: String(t.key), label: safe(t.label) ?? '', value: safe(t.value) ?? '' }));
  if (m.disabled) out.disabled = m.disabled.map(String);
  return out;
}

/** Only the known fields, texts capped and screened. Exported for tests. */
export function sanitizeWatchContext(ctx: WatchContext): WatchContext {
  const out: WatchContext = {};
  if (ctx.active !== undefined) out.active = !!ctx.active;
  if (ctx.headline !== undefined) out.headline = safe(ctx.headline);
  if (ctx.sub !== undefined) out.sub = safe(ctx.sub);
  if (ctx.tiles) out.tiles = ctx.tiles.slice(0, 6).map((t) => ({ key: String(t.key), label: safe(t.label) ?? '', value: safe(t.value) ?? '' }));
  if (ctx.alerts) out.alerts = ctx.alerts.slice(0, 5).map((a) => ({ id: String(a.id), text: safe(a.text) ?? '', severity: a.severity === 'must' ? 'must' : 'info' }));
  if (ctx.cards) {
    out.cards = ctx.cards.slice(0, 10).map((c) => ({
      id: String(c.id),
      title: safe(c.title) ?? '',
      body: safe(c.body),
      choices: c.choices.slice(0, 4).map((ch) => ({ id: String(ch.id), label: safe(ch.label) ?? '', destructive: !!ch.destructive })),
    }));
  }
  if (ctx.disabled) out.disabled = ctx.disabled.map(String);
  if (ctx.modules) {
    const mods: Record<string, WatchModuleContext> = {};
    for (const [id, m] of Object.entries(ctx.modules).slice(0, 12)) if (m) mods[String(id)] = sanitizeModule(m);
    out.modules = mods;
  }
  return out;
}

let base: WatchContext = {};
const moduleState: Record<string, WatchModuleContext> = {};

/** The context actually sent: the app's top-level context plus every module registered with setWatchModule. */
function combined(raw: WatchContext): WatchContext {
  const mods = { ...(raw.modules ?? {}), ...moduleState };
  return Object.keys(mods).length ? { ...raw, modules: mods } : { ...raw };
}

/** Send the latest state to the watch. Identical states are not re-sent. Never throws. */
export async function pushWatchContext(raw: WatchContext): Promise<boolean> {
  base = { ...raw };
  delete base.modules;
  if (!watchAvailable()) return false;
  const ctx = sanitizeWatchContext(combined(raw));
  const json = JSON.stringify({ v: 1, updated: Date.now() / 1000, ...ctx });
  const key = JSON.stringify(ctx);
  if (key === last) return true;
  try {
    const r = await EWWatch.updateContext({ json });
    if (r.delivered) last = key;
    return r.delivered;
  } catch {
    return false;
  }
}

/** Parse a raw envelope; anything malformed is dropped. Exported for tests. */
export function parseWatchAction(json: string): WatchAction | null {
  try {
    const a = JSON.parse(json) as WatchAction;
    return a && a.v === 1 && typeof a.action === 'string' && typeof a.id === 'string' ? a : null;
  } catch {
    return null;
  }
}

const seen = new Set<string>();

/** True when a tap is too old to apply (live actions held while no screen listened). Exported for tests. */
export function isStale(a: WatchAction, maxAgeSeconds: number | undefined, nowMs = Date.now()): boolean {
  return maxAgeSeconds != null && (typeof a.at !== 'number' || nowMs / 1000 - a.at > maxAgeSeconds);
}

/**
 * What a handler returns: false = could not do it now (the watch says so), a string = done with that message,
 * anything else = done.
 */
export type WatchHandlerResult = boolean | string | void | undefined;

/** Turn a handler result into the watch's reply. Exported for tests. */
export function replyFor(result: WatchHandlerResult, fallback = 'Not available right now'): { ok: boolean; message: string } {
  if (result === false) return { ok: false, message: fallback };
  if (typeof result === 'string' && result.trim()) return { ok: true, message: result.trim().slice(0, 80) };
  return { ok: true, message: 'Done' };
}

/** Answer a live tap on the watch (kit 1.3.0). Never throws; an older native plugin simply has no reply. */
export async function replyToWatch(id: string, ok: boolean, message?: string): Promise<void> {
  if (!watchAvailable()) return;
  try {
    await EWWatch.reply({ id, ok, message });
  } catch {
    /* kit <= 1.2 native side: the watch already got "Sent" */
  }
}

/**
 * Subscribe to watch taps. Each envelope id is handled once even if WatchConnectivity redelivers it.
 * maxAgeSeconds: drop taps older than this (use it for live actions such as game state; the plugin holds taps
 * that arrive while no screen listens, and a held "TD" must never land in the next game).
 * Kit 1.3.0: the watch hears back only after the handler ran (see WatchHandlerResult).
 * Use ONE listener per app (startWatchHub); two listeners would race for the same tap.
 */
export async function onWatchAction(
  handler: (a: WatchAction) => WatchHandlerResult,
  opts: { maxAgeSeconds?: number } = {},
): Promise<() => void> {
  if (!watchAvailable()) return () => undefined;
  const handle = await EWWatch.addListener('watchAction', (e) => {
    const a = parseWatchAction(e.json);
    if (!a || seen.has(a.id)) return;
    seen.add(a.id);
    if (isStale(a, opts.maxAgeSeconds)) {
      void replyToWatch(a.id, false, 'Too late, not applied');
      return;
    }
    let result: WatchHandlerResult;
    try {
      result = handler(a);
    } catch {
      result = false;
    }
    const r = replyFor(result);
    void replyToWatch(a.id, r.ok, r.message);
  });
  return () => void handle.remove();
}

// MARK: Kit 1.3.0 - one hub per app: modules register handlers and their own wrist state.

export interface WatchHandlerEntry {
  /** Action ids or prefixes ending in "." this handler takes (e.g. "log.", "game.undo"). */
  prefixes: string[];
  handle: (a: WatchAction) => WatchHandlerResult;
  /** Drop taps older than this for these actions (live game: 10). */
  maxAgeSeconds?: number;
  /** Shown on the watch when this handler returns false. */
  unavailable?: string;
}

const handlers: { key: string; entry: WatchHandlerEntry }[] = [];

function matches(prefix: string, action: string): boolean {
  return prefix.endsWith('.') ? action.startsWith(prefix) : action === prefix;
}

/** The handler for an action: longest matching prefix, newest registration wins ties. Exported for tests. */
export function findWatchHandler(action: string): WatchHandlerEntry | null {
  let best: WatchHandlerEntry | null = null;
  let bestLen = -1;
  for (const { entry } of handlers) {
    for (const p of entry.prefixes) {
      if (matches(p, action) && p.length >= bestLen) {
        best = entry;
        bestLen = p.length;
      }
    }
  }
  return best;
}

/** Register a module's handler (replaces one with the same key). Returns the unregister function. */
export function registerWatchHandler(key: string, entry: WatchHandlerEntry): () => void {
  const at = handlers.findIndex((h) => h.key === key);
  if (at >= 0) handlers.splice(at, 1);
  const item = { key, entry };
  handlers.push(item);
  return () => {
    const i = handlers.indexOf(item);
    if (i >= 0) handlers.splice(i, 1);
  };
}

/** Route one tap through the registered handlers. Exported for tests (no native plugin needed). */
export function routeWatchAction(a: WatchAction, notHandled = 'Open the app on your iPhone first', nowMs = Date.now()): { ok: boolean; message: string } {
  const entry = findWatchHandler(a.action);
  if (!entry) return { ok: false, message: notHandled };
  if (isStale(a, entry.maxAgeSeconds, nowMs)) return { ok: false, message: 'Too late, not applied' };
  let result: WatchHandlerResult;
  try {
    result = entry.handle(a);
  } catch {
    result = false;
  }
  return replyFor(result, entry.unavailable);
}

let hubOff: (() => void) | null = null;

/** Start the app's single watch listener (idempotent). Mount once at app level, inside the router. */
export async function startWatchHub(opts: { notHandled?: string } = {}): Promise<() => void> {
  if (hubOff) return hubOff;
  if (!watchAvailable()) return () => undefined;
  const handle = await EWWatch.addListener('watchAction', (e) => {
    const a = parseWatchAction(e.json);
    if (!a || seen.has(a.id)) return;
    seen.add(a.id);
    const r = routeWatchAction(a, opts.notHandled);
    void replyToWatch(a.id, r.ok, r.message);
  });
  hubOff = () => {
    void handle.remove();
    hubOff = null;
  };
  return hubOff;
}

/** Set (or clear with null) one module's wrist state and push it with the rest. */
export async function setWatchModule(id: string, ctx: WatchModuleContext | null): Promise<boolean> {
  if (ctx) moduleState[id] = ctx;
  else delete moduleState[id];
  return pushWatchContext(base);
}

/** Test helper: forget registered handlers, module state and seen ids. */
export function resetWatchHubForTests(): void {
  handlers.splice(0, handlers.length);
  for (const k of Object.keys(moduleState)) delete moduleState[k];
  base = {};
  seen.clear();
}

export async function watchStatus(): Promise<WatchStatus | null> {
  if (!watchAvailable()) return null;
  try {
    return await EWWatch.status();
  } catch {
    return null;
  }
}
