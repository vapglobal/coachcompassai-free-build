/**
 * Generic demo team for demo mode (marketing films, screenshots, App Review,
 * owner demos). Demo mode = localStorage `coachcompass:offline-owner` is
 * `cc-demo-head-coach` (see Auth.startDemo and AuthContext).
 *
 * Everything here is fictional: generic first names, @example.com emails,
 * 555-01xx phones, "Demo Elementary". No real people, teams or schools.
 *
 * In demo mode the data hooks read from this module instead of Supabase and
 * never write to Supabase. Anything a demo visitor saves (plays, formations,
 * roster edits, games) goes to localStorage under `coachcompass:demo:*`.
 */
import type { PlayerAttributes, PlayerContact, PlayerWithAttributes } from '@/types';
import type { Formation, FieldPosition, Game, Play, PlayerRoute, RoutePoint } from '@/types/playbook';
import type { Team } from '@/hooks/useTeams';
import type { BenchmarkRow } from '@/hooks/usePlayerBenchmarks';
import type { LeagueSeason, SeasonCalendarEvent } from '@/hooks/useSeasonCalendar';
import type { GamePlan, GamePlanPlay } from '@/hooks/useGamePlans';

export const DEMO_OWNER_ID = 'cc-demo-head-coach';
export const DEMO_TEAM_ID = 'demo-team-comets';
const LS_PREFIX = 'coachcompass:demo:';

/** Pages that read or manage real account data, so a demo visitor never sees them. */
export const DEMO_HIDDEN_PATHS = ['/data', '/assistant-access'] as const;

/** True when `href` (a path, optionally with ?query or #hash) must be hidden because we are in demo mode. */
export function isHiddenInDemo(href: string): boolean {
  if (!isDemoMode()) return false;
  const path = href.split(/[?#]/)[0];
  return DEMO_HIDDEN_PATHS.some((p) => path === p || path.startsWith(p + '/'));
}

/** True when this browser is in demo mode. The single source of truth. */
export function isDemoMode(): boolean {
  try {
    return typeof localStorage !== 'undefined'
      && localStorage.getItem('coachcompass:offline-owner') === DEMO_OWNER_ID;
  } catch {
    return false;
  }
}

// ---------------------------------------------------------------- local store
function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(LS_PREFIX + key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, value: unknown): void {
  try {
    localStorage.setItem(LS_PREFIX + key, JSON.stringify(value));
  } catch { /* storage full or blocked: demo edits just do not persist */ }
}

/** Removes every locally saved demo edit (used by tests and "reset demo"). */
export function resetDemoStore(): void {
  try {
    for (const k of [
      'plays', 'formations', 'players', 'attributes', 'games', 'game-patches', 'calendar-events', 'calendar-removed',
      'game-plans', 'game-plan-patches', 'game-plans-removed', 'game-plan-plays', 'game-plan-plays-removed', 'game-plan-play-orders',
    ]) {
      localStorage.removeItem(LS_PREFIX + k);
    }
  } catch { /* ignore */ }
}

// ------------------------------------------------------------------- dates
const DAY = 24 * 60 * 60 * 1000;
function dayOffset(days: number): string {
  return new Date(Date.now() + days * DAY).toISOString().split('T')[0];
}
function birthday(yearsAgo: number, mmdd: string): string {
  return `${new Date().getFullYear() - yearsAgo}-${mmdd}`;
}
const STAMP = '2026-09-01T12:00:00.000Z';

// -------------------------------------------------------------------- team
export const DEMO_TEAM: Team = {
  id: DEMO_TEAM_ID,
  name: 'Demo Comets',
  short_name: 'COMETS',
  sport: 'flag_football',
  logo_url: null,
  // The demo shows the CoachCompass palette (src/lib/brandColors.ts), not a purple one.
  primary_color: '#ff1491',
  secondary_color: '#361123',
  accent_color: '#fbbf24',
  grade_level: '3rd-4th grade (5v5)',
  league_name: 'Demo Youth Flag League',
  league_url: null,
  season: 'Fall 2026',
  rulebook_variant: 'standard',
  config: { format: '5v5', demo: true },
  is_active: true,
  created_by: null,
  created_at: STAMP,
  updated_at: STAMP,
};

// ----------------------------------------------------------------- players
export interface DemoPlayerSeed {
  key: string;
  name: string;
  jersey: number;
  /** Primary position label shown in notes and used by the film recorder. */
  position: string;
  bday: string;
  grade: string;
  string_assignment: number;
  /** speed, catching, throwing, listening, leadership, defense, athleticism, attitude (1-5) */
  a: [number, number, number, number, number, number, number, number];
  note: string;
}

export const DEMO_PLAYER_SEEDS: DemoPlayerSeed[] = [
  { key: 'ava',    name: 'Ava',    jersey: 7,  position: 'QB',     bday: '03-14', grade: '4', string_assignment: 1, a: [4, 4, 5, 5, 5, 3, 4, 5], note: 'Calm under pressure. Reads the field well.' },
  { key: 'bella',  name: 'Bella',  jersey: 12, position: 'C',      bday: '07-02', grade: '4', string_assignment: 1, a: [3, 4, 3, 5, 4, 4, 4, 5], note: 'Reliable snaps. Great communicator.' },
  { key: 'chloe',  name: 'Chloe',  jersey: 3,  position: 'RB',     bday: '11-21', grade: '3', string_assignment: 1, a: [5, 4, 2, 4, 3, 3, 5, 4], note: 'Fastest on the team. Loves the jet sweep.' },
  { key: 'daisy',  name: 'Daisy',  jersey: 21, position: 'WR',     bday: '05-30', grade: '4', string_assignment: 1, a: [4, 5, 2, 4, 3, 3, 4, 5], note: 'Soft hands. Runs crisp routes.' },
  { key: 'emma',   name: 'Emma',   jersey: 9,  position: 'WR',     bday: '01-17', grade: '3', string_assignment: 1, a: [5, 4, 2, 3, 3, 3, 5, 4], note: 'Deep threat. Seam route specialist.' },
  { key: 'fiona',  name: 'Fiona',  jersey: 14, position: 'WR',     bday: '09-08', grade: '3', string_assignment: 2, a: [3, 4, 2, 4, 3, 4, 3, 5], note: 'Two-way player. Improving every week.' },
  { key: 'grace',  name: 'Grace',  jersey: 5,  position: 'Rusher', bday: '02-25', grade: '4', string_assignment: 1, a: [4, 3, 2, 4, 4, 5, 4, 5], note: 'Great first step off the rush line.' },
  { key: 'harper', name: 'Harper', jersey: 18, position: 'LB',     bday: '06-11', grade: '4', string_assignment: 2, a: [3, 3, 2, 5, 3, 5, 3, 4], note: 'Tracks the ball. Sure flag puller.' },
  { key: 'ivy',    name: 'Ivy',    jersey: 11, position: 'Safety', bday: '12-03', grade: '3', string_assignment: 2, a: [4, 3, 2, 4, 4, 4, 4, 5], note: 'Plays the deep half with confidence.' },
  { key: 'jade',   name: 'Jade',   jersey: 22, position: 'CB',     bday: '04-19', grade: '3', string_assignment: 3, a: [4, 3, 2, 3, 2, 4, 4, 4], note: 'Quick feet in man coverage.' },
];

export const demoPlayerId = (key: string) => `demo-player-${key}`;

function buildBasePlayers(): PlayerWithAttributes[] {
  return DEMO_PLAYER_SEEDS.map((s, i) => {
    const id = demoPlayerId(s.key);
    const [speed, catching, throwing, listening, leadership, defense, athleticism, attitude] = s.a;
    const attributes: PlayerAttributes = {
      id: `demo-attr-${s.key}`,
      player_id: id,
      speed, catching, throwing, listening, leadership, defense, athleticism, attitude,
      coach_notes: `${s.position}. ${s.note}`,
      created_at: STAMP,
      updated_at: STAMP,
    };
    const contacts: PlayerContact[] = [
      {
        id: `demo-contact-${s.key}-1`,
        player_id: id,
        contact_order: 1,
        contact_name: `${s.name}'s parent`,
        relationship: 'Parent',
        email: `${s.key}.parent@example.com`,
        phone: `555-01${String(10 + i).padStart(2, '0')}`,
        created_at: STAMP,
        updated_at: STAMP,
      },
      {
        id: `demo-contact-${s.key}-2`,
        player_id: id,
        contact_order: 2,
        contact_name: `${s.name}'s guardian`,
        relationship: 'Guardian',
        email: `${s.key}.guardian@example.com`,
        phone: `555-01${String(30 + i).padStart(2, '0')}`,
        created_at: STAMP,
        updated_at: STAMP,
      },
    ];
    const ageYears = s.grade === '4' ? 9 : 8;
    return {
      id,
      name: s.name,
      last_name: null,
      jersey_number: s.jersey,
      birthday: birthday(ageYears, s.bday),
      grade: s.grade,
      school: 'Demo Elementary',
      captain_history: s.key === 'ava' || s.key === 'bella',
      availability: true,
      string_assignment: s.string_assignment,
      headshot_url: null,
      reference_photo_url: null,
      created_at: STAMP,
      updated_at: STAMP,
      attributes,
      contacts,
      composite_score: speed + catching + listening + leadership + defense + athleticism + attitude,
      horse_score: speed + defense + athleticism,
      calculated_age: ageYears,
    };
  });
}

type PlayerOverrides = Record<string, Partial<Omit<PlayerWithAttributes, 'attributes' | 'contacts'>>>;
type AttributeOverrides = Record<string, Partial<PlayerAttributes>>;

/** Demo roster with any locally saved edits (availability, ratings, names). */
export function getDemoPlayers(): PlayerWithAttributes[] {
  const po = readJson<PlayerOverrides>('players', {});
  const ao = readJson<AttributeOverrides>('attributes', {});
  return buildBasePlayers().map((p) => {
    const merged: PlayerWithAttributes = { ...p, ...(po[p.id] || {}) };
    if (p.attributes && ao[p.id]) merged.attributes = { ...p.attributes, ...ao[p.id] };
    const at = merged.attributes;
    if (at) {
      merged.composite_score = at.speed + at.catching + at.listening + at.leadership + at.defense + at.athleticism + at.attitude;
      merged.horse_score = at.speed + at.defense + at.athleticism;
    }
    return merged;
  });
}

export function patchDemoPlayer(id: string, patch: Partial<PlayerWithAttributes>): void {
  const po = readJson<PlayerOverrides>('players', {});
  po[id] = { ...(po[id] || {}), ...patch };
  writeJson('players', po);
}

export function patchDemoAttributes(playerId: string, patch: Partial<PlayerAttributes>): void {
  const ao = readJson<AttributeOverrides>('attributes', {});
  ao[playerId] = { ...(ao[playerId] || {}), ...patch };
  writeJson('attributes', ao);
}

// -------------------------------------------------------------- formations
const POS = (position: string, x: number, y: number, key?: string): FieldPosition => {
  const seed = key ? DEMO_PLAYER_SEEDS.find((s) => s.key === key) : undefined;
  return seed
    ? { position, x, y, playerId: demoPlayerId(seed.key), playerName: seed.name, jerseyNumber: seed.jersey }
    : { position, x, y };
};

/** Offense lines up below the line of scrimmage (y 70), defense above it. */
const OFFENSE_ROSTER = { C: 'bella', QB: 'ava', RB: 'chloe', WR1: 'daisy', WR2: 'emma', WR3: 'fiona' } as const;
const DEFENSE_ROSTER = { Rusher: 'grace', LB: 'harper', Safety: 'ivy', CB1: 'jade', CB2: 'fiona' } as const;

const off = (p: keyof typeof OFFENSE_ROSTER, x: number, y: number) => POS(p, x, y, OFFENSE_ROSTER[p]);
const def = (p: keyof typeof DEFENSE_ROSTER, x: number, y: number) => POS(p, x, y, DEFENSE_ROSTER[p]);

const F_TRIPS = 'demo-formation-trips-right';
const F_BUNCH = 'demo-formation-bunch-right';
const F_SPREAD = 'demo-formation-spread';
const F_COVER2 = 'demo-formation-cover-2-shell';
const F_MAN = 'demo-formation-man-lock';
const F_BLITZ = 'demo-formation-blitz-zero';

function formation(id: string, name: string, play_type: 'offense' | 'defense', positions: FieldPosition[], description: string): Formation {
  return { id, name, play_type, positions, description, is_preset: false, created_at: STAMP, updated_at: STAMP };
}

const BASE_FORMATIONS: Formation[] = [
  formation(F_TRIPS, 'Comets Trips Right', 'offense', [
    off('C', 50, 75), off('QB', 50, 82), off('RB', 40, 90),
    off('WR1', 75, 73), off('WR2', 85, 73), off('WR3', 90, 75),
  ], 'Three receivers stacked right, back behind the QB.'),
  formation(F_BUNCH, 'Comets Bunch Right', 'offense', [
    off('C', 50, 75), off('QB', 50, 82), off('RB', 38, 90),
    off('WR1', 82, 73), off('WR2', 88, 76), off('WR3', 76, 76),
  ], 'Three receivers bunched tight on the right.'),
  formation(F_SPREAD, 'Comets Spread', 'offense', [
    off('C', 50, 75), off('QB', 50, 82), off('RB', 50, 90),
    off('WR1', 10, 73), off('WR2', 90, 73), off('WR3', 25, 73),
  ], 'Receivers spread wide, back behind the QB.'),
  formation(F_COVER2, 'Comets Cover 2 Shell', 'defense', [
    def('Rusher', 50, 56), def('LB', 50, 64), def('Safety', 50, 34), def('CB1', 18, 62), def('CB2', 82, 62),
  ], 'Corners sink to the flat, safety plays the deep middle.'),
  formation(F_MAN, 'Comets Man Lock', 'defense', [
    def('Rusher', 50, 56), def('LB', 30, 66), def('Safety', 50, 48), def('CB1', 12, 66), def('CB2', 88, 66),
  ], 'Man to man on the outside, safety help over the top.'),
  formation(F_BLITZ, 'Comets Blitz Zero', 'defense', [
    def('Rusher', 50, 56), def('LB', 35, 62), def('Safety', 65, 62), def('CB1', 12, 64), def('CB2', 88, 64),
  ], 'Three rushers, corners lock up man to man, no deep help.'),
];

export const DEMO_FORMATIONS: Formation[] = BASE_FORMATIONS;

export function getDemoFormations(): Formation[] {
  return [...BASE_FORMATIONS, ...readJson<Formation[]>('formations', [])];
}

// ------------------------------------------------------------------- plays
const COLORS: Record<string, string> = {
  C: '#FF1493', QB: '#FFD700', RB: '#00FF00', WR1: '#00BFFF', WR2: '#FF6B6B', WR3: '#9B59B6',
  Rusher: '#FF4444', LB: '#44FF44', Safety: '#4444FF', CB1: '#FF44FF', CB2: '#FF66FF',
};

/** Route points are absolute field units (x 0-100, y 0-140), first point = the player's spot. */
const R = (player: string, pts: Array<[number, number]>): PlayerRoute => ({
  player,
  route: pts.map(([x, y]): RoutePoint => ({ x, y })),
  color: COLORS[player] || '#FFFFFF',
});

function play(
  id: string,
  name: string,
  play_type: 'offense' | 'defense',
  category: Play['category'],
  formation_id: string,
  routes: PlayerRoute[],
  description: string,
  notes: string,
): Play {
  return { id, name, play_type, category, formation_id, routes, description, notes, is_preset: false, created_at: STAMP, updated_at: STAMP };
}

export const DEMO_PLAY_IDS = {
  jetSweepSeam: 'demo-play-jet-sweep-hail-mary-seam',
  tripsSmash: 'demo-play-trips-smash',
  bunchRub: 'demo-play-bunch-rub',
  fleaFlicker: 'demo-play-flea-flicker',
  doubleReverse: 'demo-play-double-reverse',
  fourVerticals: 'demo-play-four-verticals',
  cover2: 'demo-play-cover-2-shell',
  manLock: 'demo-play-man-lock',
  blitzZero: 'demo-play-blitz-zero',
} as const;

const BASE_PLAYS: Play[] = [
  play(DEMO_PLAY_IDS.jetSweepSeam, 'Comet: Jet Sweep + Hail Mary Seam', 'offense', 'trick', F_TRIPS, [
    R('C', [[50, 75], [50, 70], [38, 66]]),
    R('QB', [[50, 82], [46, 83]]),
    R('RB', [[40, 90], [32, 86], [20, 80], [12, 70], [10, 56]]),
    R('WR1', [[75, 73], [70, 68], [58, 64]]),
    R('WR2', [[85, 73], [85, 60], [80, 45], [76, 30], [74, 15]]),
    R('WR3', [[90, 75], [90, 58], [84, 44], [66, 34]]),
  ], 'Jet sweep motion freezes the defense while the outside receiver runs a Hail Mary seam all the way to the end zone.',
  'Fake the handoff on the jet sweep, then QB launches it deep to the seam.'),
  play(DEMO_PLAY_IDS.tripsSmash, 'Trips Smash', 'offense', 'passing', F_TRIPS, [
    R('C', [[50, 75], [50, 68], [44, 62]]),
    R('QB', [[50, 82], [50, 87]]),
    R('RB', [[40, 90], [34, 84], [26, 80]]),
    R('WR1', [[75, 73], [66, 66], [52, 64]]),
    R('WR2', [[85, 73], [85, 56], [95, 42]]),
    R('WR3', [[90, 75], [90, 60], [90, 64]]),
  ], 'Hitch from the outside, corner from the middle receiver, shallow cross underneath.',
  'Read the corner: if he sits on the hitch, throw the corner.'),
  play(DEMO_PLAY_IDS.bunchRub, 'Bunch Rub', 'offense', 'passing', F_BUNCH, [
    R('C', [[50, 75], [50, 66], [56, 62]]),
    R('QB', [[50, 82], [50, 87]]),
    R('RB', [[38, 90], [30, 86], [22, 76]]),
    R('WR1', [[82, 73], [82, 62], [94, 56]]),
    R('WR2', [[88, 76], [80, 68], [62, 64]]),
    R('WR3', [[76, 76], [76, 70], [64, 56]]),
  ], 'Tight bunch crosses paths to rub off the man defenders.',
  'Release at the same time and stay on your lane.'),
  play(DEMO_PLAY_IDS.fleaFlicker, 'Flea Flicker', 'offense', 'trick', F_SPREAD, [
    R('C', [[50, 75], [50, 70]]),
    R('QB', [[50, 82], [50, 84], [50, 86]]),
    R('RB', [[50, 90], [50, 80], [48, 76]]),
    R('WR1', [[10, 73], [10, 50], [10, 20]]),
    R('WR2', [[90, 73], [90, 55], [62, 30]]),
    R('WR3', [[25, 73], [25, 55], [30, 38], [36, 22]]),
  ], 'Handoff to the back, pitch back to the QB, deep throw downfield.',
  'Sell the run, then the RB pitches back to the QB for the deep shot.'),
  play(DEMO_PLAY_IDS.doubleReverse, 'Double Reverse', 'offense', 'trick', F_SPREAD, [
    R('C', [[50, 75], [50, 70]]),
    R('QB', [[50, 82], [44, 84]]),
    R('RB', [[50, 90], [40, 86], [26, 80], [14, 76]]),
    R('WR1', [[10, 73], [8, 78], [20, 82], [50, 86], [78, 78], [88, 60], [90, 40]]),
    R('WR2', [[90, 73], [82, 84], [60, 88], [30, 84], [16, 80]]),
    R('WR3', [[25, 73], [30, 66], [40, 60]]),
  ], 'Handoff left, reverse right, then reverse back left for a big gain.',
  'Patience on the handoffs. Blockers hold their lane.'),
  play(DEMO_PLAY_IDS.fourVerticals, 'Four Verticals', 'offense', 'passing', F_SPREAD, [
    R('C', [[50, 75], [50, 70]]),
    R('QB', [[50, 82], [50, 87]]),
    R('RB', [[50, 90], [58, 82], [62, 50], [60, 24]]),
    R('WR1', [[10, 73], [10, 50], [10, 18]]),
    R('WR2', [[90, 73], [90, 50], [90, 18]]),
    R('WR3', [[25, 73], [25, 50], [30, 22]]),
  ], 'Four receivers run vertical routes to stretch the deep zones.',
  'Throw to the open lane. Check down to the center if nothing is there.'),
  play(DEMO_PLAY_IDS.cover2, 'Cover 2 Shell', 'defense', 'custom', F_COVER2, [
    R('Rusher', [[50, 56], [50, 70], [50, 80]]),
    R('LB', [[50, 64], [50, 56], [50, 50]]),
    R('Safety', [[50, 34], [38, 30]]),
    R('CB1', [[18, 62], [18, 56], [14, 42]]),
    R('CB2', [[82, 62], [82, 56], [86, 42]]),
  ], 'Two deep halves, corners sink to the flat, linebacker takes the hook.',
  'Keep everything in front of you.'),
  play(DEMO_PLAY_IDS.manLock, 'Man Lock', 'defense', 'custom', F_MAN, [
    R('Rusher', [[50, 56], [50, 70], [50, 80]]),
    R('LB', [[30, 66], [40, 74], [46, 80]]),
    R('Safety', [[50, 48], [50, 36], [50, 28]]),
    R('CB1', [[12, 66], [12, 52], [12, 30]]),
    R('CB2', [[88, 66], [88, 52], [88, 30]]),
  ], 'Corners lock the outside receivers, linebacker spies the back, safety over the top.',
  'Eyes on your receiver, not the QB.'),
  play(DEMO_PLAY_IDS.blitzZero, 'Blitz Zero', 'defense', 'custom', F_BLITZ, [
    R('Rusher', [[50, 56], [50, 72], [50, 80]]),
    R('LB', [[35, 62], [42, 74], [48, 82]]),
    R('Safety', [[65, 62], [60, 74], [54, 82]]),
    R('CB1', [[12, 64], [12, 50], [12, 30]]),
    R('CB2', [[88, 64], [88, 50], [88, 30]]),
  ], 'Three rushers, corners in man, no deep help. High risk, high reward.',
  'Only call it when the QB holds the ball.'),
];

export const DEMO_PLAYS: Play[] = BASE_PLAYS;

export function getDemoPlays(): Play[] {
  return [...BASE_PLAYS, ...readJson<Play[]>('plays', [])];
}

function demoId(prefix: string): string {
  const rnd = typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : Math.random().toString(36).slice(2);
  return `${prefix}-${rnd}`;
}

/** Saves a play locally (demo mode never writes to Supabase). */
export function saveDemoPlay(input: Omit<Play, 'id' | 'created_at' | 'updated_at'>): Play {
  const now = new Date().toISOString();
  const saved: Play = { ...input, is_preset: false, id: demoId('demo-play-saved'), created_at: now, updated_at: now };
  writeJson('plays', [...readJson<Play[]>('plays', []), saved]);
  return saved;
}

export function saveDemoFormation(input: Omit<Formation, 'id' | 'created_at' | 'updated_at'>): Formation {
  const now = new Date().toISOString();
  const saved: Formation = { ...input, is_preset: false, id: demoId('demo-formation-saved'), created_at: now, updated_at: now };
  writeJson('formations', [...readJson<Formation[]>('formations', []), saved]);
  return saved;
}

// ------------------------------------------------------------------- games
const BASE_GAMES: Game[] = [
  { id: 'demo-game-1', game_date: dayOffset(-21), opponent_name: 'Rockets', opponent_color: '#dc2626', location: 'Demo Park Field 1', our_score: 24, opponent_score: 12, half: 2, quarter: 4, notes: 'Opening win.', is_active: false, created_at: STAMP, updated_at: STAMP },
  { id: 'demo-game-2', game_date: dayOffset(-14), opponent_name: 'Lightning', opponent_color: '#f59e0b', location: 'Demo Park Field 2', our_score: 18, opponent_score: 21, half: 2, quarter: 4, notes: 'Close one. Late interception.', is_active: false, created_at: STAMP, updated_at: STAMP },
  { id: 'demo-game-3', game_date: dayOffset(-7), opponent_name: 'Sharks', opponent_color: '#0ea5e9', location: 'Demo Park Field 1', our_score: 30, opponent_score: 6, half: 2, quarter: 4, notes: 'Big win. Deep seam touchdown.', is_active: false, created_at: STAMP, updated_at: STAMP },
  { id: 'demo-game-4', game_date: dayOffset(3), opponent_name: 'Falcons', opponent_color: '#16a34a', location: 'Demo Park Field 3', our_score: 0, opponent_score: 0, half: 1, quarter: 1, notes: 'Next game.', is_active: true, created_at: STAMP, updated_at: STAMP },
  { id: 'demo-game-5', game_date: dayOffset(10), opponent_name: 'Wolves', opponent_color: '#64748b', location: 'Demo Park Field 2', our_score: 0, opponent_score: 0, half: 1, quarter: 1, notes: 'Season finale.', is_active: false, created_at: STAMP, updated_at: STAMP },
];

export const DEMO_GAMES: Game[] = BASE_GAMES;

export function getDemoGames(): Game[] {
  const extra = readJson<Game[]>('games', []);
  const patches = readJson<Record<string, Partial<Game>>>('game-patches', {});
  return [...BASE_GAMES, ...extra]
    .map((g) => ({ ...g, ...(patches[g.id] || {}) }))
    .sort((a, b) => b.game_date.localeCompare(a.game_date));
}

export function saveDemoGame(input: Omit<Game, 'id' | 'created_at' | 'updated_at' | 'created_by'>): Game {
  const now = new Date().toISOString();
  const saved: Game = { ...input, id: demoId('demo-game-saved'), created_at: now, updated_at: now };
  writeJson('games', [...readJson<Game[]>('games', []), saved]);
  return saved;
}

export function patchDemoGame(id: string, patch: Partial<Game>): void {
  const patches = readJson<Record<string, Partial<Game>>>('game-patches', {});
  patches[id] = { ...(patches[id] || {}), ...patch };
  writeJson('game-patches', patches);
}

// -------------------------------------------------------------- game plans
export const DEMO_GAME_PLAN_ID = 'demo-game-plan-falcons';

const BASE_GAME_PLANS: GamePlan[] = [
  {
    id: DEMO_GAME_PLAN_ID, name: 'Falcons game plan', description: 'Six plays for the next game, in the order we call them.',
    opponent_team_id: null, game_date: dayOffset(3), game_id: 'demo-game-4',
    strategy_notes: 'Open with the quick game, take the deep shot once they creep up.',
    status: 'draft', created_by: DEMO_OWNER_ID, team_id: DEMO_TEAM_ID, created_at: STAMP, updated_at: STAMP,
  },
];

const BASE_GAME_PLAN_PLAYS: GamePlanPlay[] = [
  DEMO_PLAY_IDS.tripsSmash, DEMO_PLAY_IDS.bunchRub, DEMO_PLAY_IDS.jetSweepSeam,
  DEMO_PLAY_IDS.fourVerticals, DEMO_PLAY_IDS.doubleReverse, DEMO_PLAY_IDS.fleaFlicker,
].map((play_id, i) => ({
  id: `demo-plan-play-${i + 1}`, game_plan_id: DEMO_GAME_PLAN_ID, play_id, formation_id: null, play_order: i,
  situation: i === 0 ? 'Opening Drive' : null, notes: null, is_mirror: false, created_at: STAMP,
}));

/** Demo game plans: the sample plan plus anything the visitor built, minus what they deleted. Local only. */
export function getDemoGamePlans(): GamePlan[] {
  const removed = new Set(readJson<string[]>('game-plans-removed', []));
  const patches = readJson<Record<string, Partial<GamePlan>>>('game-plan-patches', {});
  return [...readJson<GamePlan[]>('game-plans', []).slice().reverse(), ...BASE_GAME_PLANS]
    .filter((p) => !removed.has(p.id))
    .map((p) => ({ ...p, ...(patches[p.id] || {}) }));
}

export function getDemoGamePlanPlays(planId: string): GamePlanPlay[] {
  const removed = new Set(readJson<string[]>('game-plan-plays-removed', []));
  const orders = readJson<Record<string, number>>('game-plan-play-orders', {});
  return [...BASE_GAME_PLAN_PLAYS, ...readJson<GamePlanPlay[]>('game-plan-plays', [])]
    .filter((p) => p.game_plan_id === planId && !removed.has(p.id))
    .map((p) => (p.id in orders ? { ...p, play_order: orders[p.id] } : p))
    .sort((a, b) => a.play_order - b.play_order);
}

export function saveDemoGamePlan(input: Omit<GamePlan, 'id' | 'created_at' | 'updated_at' | 'created_by'>): GamePlan {
  const now = new Date().toISOString();
  const saved: GamePlan = { ...input, team_id: DEMO_TEAM_ID, id: demoId('demo-game-plan'), created_by: DEMO_OWNER_ID, created_at: now, updated_at: now };
  writeJson('game-plans', [...readJson<GamePlan[]>('game-plans', []), saved]);
  return saved;
}

export function patchDemoGamePlan(id: string, patch: Partial<GamePlan>): void {
  const patches = readJson<Record<string, Partial<GamePlan>>>('game-plan-patches', {});
  patches[id] = { ...(patches[id] || {}), ...patch, updated_at: new Date().toISOString() };
  writeJson('game-plan-patches', patches);
}

export function removeDemoGamePlan(id: string): void {
  writeJson('game-plans-removed', [...readJson<string[]>('game-plans-removed', []), id]);
}

export function addDemoGamePlanPlay(input: Omit<GamePlanPlay, 'id' | 'created_at'>): GamePlanPlay {
  const saved: GamePlanPlay = { ...input, id: demoId('demo-plan-play'), created_at: new Date().toISOString() };
  writeJson('game-plan-plays', [...readJson<GamePlanPlay[]>('game-plan-plays', []), saved]);
  return saved;
}

export function removeDemoGamePlanPlay(id: string): void {
  writeJson('game-plan-plays-removed', [...readJson<string[]>('game-plan-plays-removed', []), id]);
}

export function reorderDemoGamePlanPlays(plays: ReadonlyArray<{ id: string; play_order: number }>): void {
  const orders = readJson<Record<string, number>>('game-plan-play-orders', {});
  for (const p of plays) orders[p.id] = p.play_order;
  writeJson('game-plan-play-orders', orders);
}

// --------------------------------------------------- season calendar + league
export const DEMO_LEAGUE_SEASON_ID = 'demo-league-season';

export function getDemoLeagueSeasons(): LeagueSeason[] {
  return [{
    id: DEMO_LEAGUE_SEASON_ID,
    name: 'Fall 2026 Demo Youth Flag League',
    short_name: 'Fall 2026',
    league_name: 'Demo Youth Flag League',
    league_url: null,
    schedule_url: null,
    standings_url: null,
    division: 'Division A',
    grade_level: '3rd-4th grade',
    sport: 'flag_football',
    season_start: dayOffset(-28),
    season_end: dayOffset(14),
    is_active: true,
    team_id: DEMO_TEAM_ID,
    last_synced_at: null,
    created_at: STAMP,
  }];
}

export function getDemoCalendarEvents(): SeasonCalendarEvent[] {
  const removed = new Set(readJson<string[]>('calendar-removed', []));
  const own = readJson<SeasonCalendarEvent[]>('calendar-events', []);
  return [...baseDemoCalendarEvents(), ...own]
    .filter((e) => !removed.has(e.id))
    .sort((a, b) => a.event_date.localeCompare(b.event_date) || String(a.event_time ?? '').localeCompare(String(b.event_time ?? '')));
}

/** Calendar events a demo visitor adds are kept on this device only. */
export function addDemoCalendarEvents(rows: Array<Omit<SeasonCalendarEvent, 'id' | 'created_at'>>): SeasonCalendarEvent[] {
  const now = new Date().toISOString();
  const added = rows.map((r) => ({ ...r, id: demoId('demo-event-own'), created_at: now }) as SeasonCalendarEvent);
  writeJson('calendar-events', [...readJson<SeasonCalendarEvent[]>('calendar-events', []), ...added]);
  return added;
}

export function removeDemoCalendarEvent(id: string): void {
  const own = readJson<SeasonCalendarEvent[]>('calendar-events', []);
  if (own.some((e) => e.id === id)) writeJson('calendar-events', own.filter((e) => e.id !== id));
  else writeJson('calendar-removed', [...readJson<string[]>('calendar-removed', []), id]);
}

function baseDemoCalendarEvents(): SeasonCalendarEvent[] {
  return BASE_GAMES.map((g, i) => {
    const done = !g.is_active && g.our_score + g.opponent_score > 0;
    return {
      id: `demo-event-${i + 1}`,
      league_season_id: DEMO_LEAGUE_SEASON_ID,
      event_type: 'game',
      event_date: g.game_date,
      event_time: '09:00',
      home_team: i % 2 === 0 ? 'Demo Comets' : g.opponent_name,
      away_team: i % 2 === 0 ? g.opponent_name : 'Demo Comets',
      home_score: done ? (i % 2 === 0 ? g.our_score : g.opponent_score) : null,
      away_score: done ? (i % 2 === 0 ? g.opponent_score : g.our_score) : null,
      location: g.location ?? null,
      field_name: g.location ?? null,
      status: done ? 'completed' : 'scheduled',
      notes: g.notes ?? null,
      mvp_home: null,
      mvp_away: null,
      week_number: i + 1,
      is_cancelled: false,
      team_id: DEMO_TEAM_ID,
      created_at: STAMP,
    };
  });
}

// -------------------------------------------------------------- benchmarks
export function getDemoBenchmarks(): BenchmarkRow[] {
  const tests: Array<[string, string, number[]]> = [
    ['sprint_10yd', 's', [2.4, 2.6, 2.2, 2.5, 2.3, 2.7, 2.5, 2.7, 2.5, 2.6]],
    ['sprint_40yd', 's', [8.9, 9.4, 8.3, 9.0, 8.5, 9.6, 9.1, 9.5, 9.0, 9.2]],
    ['shuttle_5105', 's', [6.2, 6.5, 5.9, 6.3, 6.0, 6.6, 6.3, 6.6, 6.2, 6.4]],
    ['lift_ladder', 'lb', [25, 30, 25, 20, 25, 20, 30, 25, 20, 20]],
    ['vertical_jump', 'in', [10, 9, 12, 11, 12, 9, 10, 9, 10, 10]],
    ['broad_jump', 'in', [48, 46, 54, 50, 53, 45, 49, 47, 50, 48]],
    ['throw_distance', 'yd', [22, 14, 10, 12, 11, 10, 12, 11, 11, 10]],
    ['catches_10', '/10', [7, 8, 8, 9, 8, 8, 6, 6, 6, 7]],
  ];
  const rows: BenchmarkRow[] = [];
  DEMO_PLAYER_SEEDS.forEach((s, pi) => {
    tests.forEach(([key, unit, vals]) => {
      rows.push({
        id: `demo-bench-${s.key}-${key}`,
        player_id: demoPlayerId(s.key),
        test_key: key,
        status: 'recorded',
        value: vals[pi],
        unit,
        recorded_at: `${dayOffset(-25)}T12:00:00.000Z`,
      });
    });
  });
  return rows;
}

// ----------------------------------------------------------------- summary
/**
 * Machine-readable description of the demo team for the film recorder:
 * who plays where, every saved play with the exact player positions, who runs
 * what, and the UI paths that show saved plays.
 */
export function buildDemoSummary() {
  const formations = new Map(BASE_FORMATIONS.map((f) => [f.id, f]));
  return {
    team: { id: DEMO_TEAM.id, name: DEMO_TEAM.name, sport: DEMO_TEAM.sport, format: '5v5', season: DEMO_TEAM.season, colors: [DEMO_TEAM.primary_color, DEMO_TEAM.secondary_color, DEMO_TEAM.accent_color] },
    demo_mode: {
      enable_url: 'https://coachcompass.engineware.ai/auth?demo=true',
      localStorage: { 'coachcompass:offline-owner': DEMO_OWNER_ID },
    },
    field_units: { x: '0-100 (left to right)', y: '0-140 (top end zone to bottom end zone)', line_of_scrimmage_y: 70, offense: 'lines up below the line (y > 70) and runs toward y 0', defense: 'lines up above the line (y < 70)' },
    players: DEMO_PLAYER_SEEDS.map((s) => ({ id: demoPlayerId(s.key), name: s.name, jersey: s.jersey, position: s.position })),
    saved_plays: BASE_PLAYS.map((p) => {
      const f = formations.get(p.formation_id || '');
      return {
        id: p.id,
        name: p.name,
        play_type: p.play_type,
        category: p.category,
        formation: f ? { id: f.id, name: f.name } : null,
        player_positions: (f?.positions || []).map((pos) => ({ position: pos.position, player: pos.playerName, jersey: pos.jerseyNumber, x: pos.x, y: pos.y })),
        who_runs_what: p.routes.map((r) => {
          const start = r.route[0];
          const end = r.route[r.route.length - 1];
          const pos = f?.positions.find((q) => q.position === r.player);
          return { position: r.player, player: pos?.playerName, route_points: r.route.map((pt) => [pt.x, pt.y]), start: [start.x, start.y], end: [end.x, end.y] };
        }),
        description: p.description,
      };
    }),
    formations: BASE_FORMATIONS.map((f) => ({ id: f.id, name: f.name, play_type: f.play_type, positions: f.positions.map((p) => ({ position: p.position, player: p.playerName, x: p.x, y: p.y })) })),
    games: BASE_GAMES.map((g) => ({ opponent: g.opponent_name, date: g.game_date, our_score: g.our_score, opponent_score: g.opponent_score })),
    ui_paths: {
      game_day_whiteboard: 'Enter demo mode, open /whiteboard (Game Day view is the default). Use the Play dropdown in the top bar (lightning icon): every saved play is listed, with a dot. Pick a play (it loads its own formation and players), then press SHOW to animate.',
      design_whiteboard: 'On /whiteboard switch to Design view. Open the Playbook sheet to load a saved formation or play; choose a route, then tap a player to apply it.',
      playbook_sheet: 'The Playbook button on either whiteboard lists saved formations and plays by name.',
      roster: '/roster (10 players), dashboard at /',
    },
    notes: 'All names are generic. Saving a play or formation in demo mode is stored in localStorage (coachcompass:demo:plays / coachcompass:demo:formations) and appears in these lists. Nothing is written to Supabase.',
  };
}
