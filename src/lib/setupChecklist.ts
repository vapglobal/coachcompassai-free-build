/**
 * New-coach setup checklist: create or join a team, add players, open Game Day. Stored per team on this device.
 * The clock starts when the coach first sees "Set up your team" and stops when Game Day first opens with players,
 * so "team setup in 60 seconds or less" is measured on every real setup, not guessed.
 */
export const SETUP_TARGET_SECONDS = 60;
const STARTED_KEY = 'coachcompass:setup:startedAt';
const SNOOZE_MS = 24 * 60 * 60 * 1000;

export type SetupState = {
  gameDayOpened?: boolean;
  dismissed?: boolean;
  snoozeUntil?: number;
  seconds?: number;
};

const keyFor = (teamId: string) => `coachcompass:setup:v1:${teamId}`;

function read<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function write(key: string, value: unknown): void {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage blocked: the checklist just shows again */ }
}

export function getSetupState(teamId: string | undefined | null): SetupState {
  if (!teamId) return {};
  return read<SetupState>(keyFor(teamId)) ?? {};
}

function update(teamId: string, patch: Partial<SetupState>): SetupState {
  const next = { ...getSetupState(teamId), ...patch };
  write(keyFor(teamId), next);
  window.dispatchEvent(new CustomEvent('coachcompass:setup', { detail: { teamId } }));
  return next;
}

/** Called when "Set up your team" first shows: the start of the measured setup. */
export function markSetupStarted(now: number = Date.now()): void {
  if (read<number>(STARTED_KEY) === null) write(STARTED_KEY, now);
}

/** Called when Game Day opens. With players on the team, this completes setup and records how long it took. */
export function markGameDayOpened(teamId: string | undefined | null, playerCount: number, now: number = Date.now()): SetupState | null {
  if (!teamId) return null;
  const state = getSetupState(teamId);
  if (state.gameDayOpened || playerCount < 1) return state;
  const started = read<number>(STARTED_KEY);
  const seconds = started !== null ? Math.max(1, Math.round((now - started) / 1000)) : undefined;
  if (started !== null) {
    try { localStorage.removeItem(STARTED_KEY); } catch { /* ignore */ }
    console.info(`[setup] team setup took ${seconds}s (target ${SETUP_TARGET_SECONDS}s)`);
  }
  return update(teamId, { gameDayOpened: true, seconds });
}

export function snoozeSetup(teamId: string, now: number = Date.now()): SetupState {
  return update(teamId, { snoozeUntil: now + SNOOZE_MS });
}

export function dismissSetup(teamId: string): SetupState {
  return update(teamId, { dismissed: true });
}

export function isSetupHidden(state: SetupState, now: number = Date.now()): boolean {
  return Boolean(state.dismissed || (state.snoozeUntil && now < state.snoozeUntil));
}

/**
 * Turns "Ava Lopez 12", "#7 Ben" or "Cara" into players. A number anywhere on the line is the jersey;
 * lines without one get the next free number. Blank lines are ignored.
 */
export function parsePlayerLines(text: string, takenNumbers: number[] = []): { name: string; last_name: string | null; jersey_number: number }[] {
  const taken = new Set(takenNumbers);
  const rows: { name: string; last_name: string | null; jersey_number: number | null }[] = [];
  for (const raw of text.split(/[\n,]+/)) {
    const line = raw.trim();
    if (!line) continue;
    const num = line.match(/#?\b(\d{1,3})\b/);
    const jersey = num ? Number(num[1]) : null;
    const words = line.replace(/#?\b\d{1,3}\b/, ' ').trim().split(/\s+/).filter(Boolean);
    if (words.length === 0) continue;
    if (jersey !== null) taken.add(jersey);
    rows.push({ name: words[0].slice(0, 40), last_name: words.slice(1).join(' ').slice(0, 60) || null, jersey_number: jersey });
  }
  let next = 1;
  return rows.map((r) => {
    if (r.jersey_number !== null) return { ...r, jersey_number: r.jersey_number };
    while (taken.has(next)) next += 1;
    taken.add(next);
    return { ...r, jersey_number: next };
  });
}
