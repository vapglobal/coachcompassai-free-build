/**
 * Playing surfaces for the whiteboards.
 *
 * Every surface is drawn in the same SVG viewBox (0 0 100 140) so players,
 * routes, drawings and the route animation work the same everywhere. A surface
 * only changes the markings (see components/whiteboard/SurfaceArt), the position
 * palette and the preset formations.
 *
 * The default surface follows team.sport; a manual choice is remembered per
 * device (localStorage), keyed by team.
 */
import type { FieldPosition, PlayType } from '@/types/playbook';
import { OFFENSIVE_POSITIONS, DEFENSIVE_POSITIONS, POSITION_COLORS } from '@/types/playbook';
import { PRESET_FORMATIONS, type PresetFormation } from '@/lib/presetFormations';

export const FIELD_WIDTH = 100;
export const FIELD_HEIGHT = 140;

// ------------------------------------------------------------------ geometry
/**
 * Real-world court/field dimensions scaled into the shared viewBox. SurfaceArt
 * draws from these numbers and playableArea() reads the same ones, so the
 * lines on screen and the "is this player on the court" check cannot drift.
 */
export const HALF_COURT = { s: 1.92, x0: 2, y0: 6, lengthFt: 47, widthFt: 50 } as const;
const FULL_COURT_SCALE = 134 / 94;
export const FULL_COURT = {
  lengthFt: 94,
  widthFt: 50,
  y0: 3,
  s: FULL_COURT_SCALE,
  x0: (100 - 50 * FULL_COURT_SCALE) / 2,
} as const;
const SOCCER_SCALE = 134 / 105;
export const SOCCER_PITCH = {
  lengthM: 105,
  widthM: 68,
  y0: 3,
  s: SOCCER_SCALE,
  x0: (100 - 68 * SOCCER_SCALE) / 2,
} as const;
export const BASEBALL_FIELD = {
  s: 0.3,
  home: { x: 50, y: 124 },
  fenceFt: 330,
} as const;

/** A marker is about this many viewBox units wide; centers stay this far inside the lines. */
export const MARKER_INSET = 3;

export interface PlayableArea {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  /** Extra check for non-rectangular surfaces (the baseball outfield fence is an arc). */
  contains?: (x: number, y: number, inset: number) => boolean;
}

/** The playable area of a surface in viewBox units (inside the boundary lines, before the marker inset). */
export function playableArea(surface: SurfaceId): PlayableArea {
  switch (surface) {
    case 'basketball-half':
      return {
        minX: HALF_COURT.x0, maxX: HALF_COURT.x0 + HALF_COURT.widthFt * HALF_COURT.s,
        minY: HALF_COURT.y0, maxY: HALF_COURT.y0 + HALF_COURT.lengthFt * HALF_COURT.s,
      };
    case 'basketball-full':
      return {
        minX: FULL_COURT.x0, maxX: FULL_COURT.x0 + FULL_COURT.widthFt * FULL_COURT.s,
        minY: FULL_COURT.y0, maxY: FULL_COURT.y0 + FULL_COURT.lengthFt * FULL_COURT.s,
      };
    case 'soccer':
      return {
        minX: SOCCER_PITCH.x0, maxX: SOCCER_PITCH.x0 + SOCCER_PITCH.widthM * SOCCER_PITCH.s,
        minY: SOCCER_PITCH.y0, maxY: SOCCER_PITCH.y0 + SOCCER_PITCH.lengthM * SOCCER_PITCH.s,
      };
    case 'baseball': {
      const { home, s, fenceFt } = BASEBALL_FIELD;
      return {
        minX: 0, maxX: FIELD_WIDTH, minY: 0, maxY: FIELD_HEIGHT,
        // Inside the outfield fence (an arc around home plate); behind the plate is foul ground.
        contains: (x, y, inset) => Math.hypot(x - home.x, Math.min(0, y - home.y)) <= fenceFt * s - inset,
      };
    }
    default:
      return { minX: 0, maxX: FIELD_WIDTH, minY: 0, maxY: FIELD_HEIGHT };
  }
}

/** True when a marker centered at (x, y) sits fully inside the playable area of the surface. */
export function isInsidePlayArea(surface: SurfaceId, p: { x: number; y: number }, inset: number = MARKER_INSET): boolean {
  const a = playableArea(surface);
  const rectOk = p.x >= a.minX + inset && p.x <= a.maxX - inset && p.y >= a.minY + inset && p.y <= a.maxY - inset;
  return rectOk && (a.contains ? a.contains(p.x, p.y, inset) : true);
}

export type SurfaceId =
  | 'football'
  | 'basketball-half'
  | 'basketball-full'
  | 'soccer'
  | 'baseball'
  | 'practice';

export type SportId = 'football' | 'basketball' | 'soccer' | 'baseball';

export interface SurfaceDef {
  id: SurfaceId;
  label: string;
  /** Short label for tight toolbars. */
  shortLabel: string;
  sport: SportId;
  /** Shown in the selector menu under the label. */
  description: string;
  /** Selectable in the surface menu (the practice turf is drills-only). */
  selectable: boolean;
}

export const SURFACES: Record<SurfaceId, SurfaceDef> = {
  football: {
    id: 'football', label: 'Football 5v5', shortLabel: 'Football', sport: 'football',
    description: 'Flag football field with end zones and rush line', selectable: true,
  },
  'basketball-half': {
    id: 'basketball-half', label: 'Basketball half court', shortLabel: 'Half court', sport: 'basketball',
    description: 'Key, free-throw circle and three-point arc', selectable: true,
  },
  'basketball-full': {
    id: 'basketball-full', label: 'Basketball full court', shortLabel: 'Full court', sport: 'basketball',
    description: 'Both baskets, center circle and half-court line', selectable: true,
  },
  soccer: {
    id: 'soccer', label: 'Soccer field', shortLabel: 'Soccer', sport: 'soccer',
    description: 'Penalty boxes, goals and center circle', selectable: true,
  },
  baseball: {
    id: 'baseball', label: 'Baseball / softball diamond', shortLabel: 'Diamond', sport: 'baseball',
    description: 'Bases, mound, foul lines and outfield fence', selectable: true,
  },
  practice: {
    id: 'practice', label: 'Practice turf', shortLabel: 'Practice', sport: 'football',
    description: 'Plain turf with a light grid for drills', selectable: false,
  },
};

/** Base color behind the markings, so a rounding gap at the edge of the field never shows a stripe. */
export const SURFACE_BACKGROUND: Partial<Record<SurfaceId, string>> = {
  'basketball-half': '#8A5A2B',
  'basketball-full': '#8A5A2B',
  soccer: '#1F5E26',
  baseball: '#14301A',
  practice: '#2F7D3A',
};

export const SELECTABLE_SURFACES: SurfaceDef[] = Object.values(SURFACES).filter((s) => s.selectable);

export function isSurfaceId(value: unknown): value is SurfaceId {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(SURFACES, value);
}

/** Default surface for a team.sport value ("flag_football", "basketball", "soccer", "baseball" ...). */
export function surfaceForSport(sport: string | null | undefined): SurfaceId {
  const s = (sport || '').toLowerCase();
  if (s.includes('basket')) return 'basketball-half';
  if (s.includes('soccer') || s.includes('futsal')) return 'soccer';
  if (s.includes('baseball') || s.includes('softball') || s.includes('tee')) return 'baseball';
  return 'football';
}

// --------------------------------------------------------------- persistence
const STORAGE_PREFIX = 'coachcompass:surface:';

export function readStoredSurface(teamKey: string): SurfaceId | null {
  try {
    const raw = localStorage.getItem(STORAGE_PREFIX + teamKey);
    return isSurfaceId(raw) && SURFACES[raw].selectable ? raw : null;
  } catch {
    return null;
  }
}

export function writeStoredSurface(teamKey: string, surface: SurfaceId): void {
  try {
    localStorage.setItem(STORAGE_PREFIX + teamKey, surface);
  } catch { /* private mode or blocked storage: the choice just is not remembered */ }
}

// ------------------------------------------------------------------ palettes
const SOCCER_POSITIONS = ['GK', 'DF1', 'DF2', 'DF3', 'DF4', 'MF1', 'MF2', 'MF3', 'MF4', 'MF5', 'FW1', 'FW2', 'FW3'];
const BASKETBALL_POSITIONS = ['PG', 'SG', 'SF', 'PF', 'C'];
const BASEBALL_POSITIONS = ['P', 'C', '1B', '2B', '3B', 'SS', 'LF', 'CF', 'RF'];

/** Position buttons offered for a surface. Only football splits offense and defense. */
export function surfacePalette(surface: SurfaceId, playType: PlayType = 'offense'): string[] {
  switch (surface) {
    case 'basketball-half':
    case 'basketball-full':
      return BASKETBALL_POSITIONS;
    case 'soccer':
      return SOCCER_POSITIONS;
    case 'baseball':
      return BASEBALL_POSITIONS;
    default:
      return playType === 'offense' ? OFFENSIVE_POSITIONS : DEFENSIVE_POSITIONS;
  }
}

const EXTRA_COLORS: Record<string, string> = {
  // basketball
  PG: '#FFD700', SG: '#00BFFF', SF: '#00FF7F', PF: '#FF6B6B', // C shares the football color
  // soccer
  GK: '#FFD700',
  DF1: '#4F8DF7', DF2: '#4F8DF7', DF3: '#4F8DF7', DF4: '#4F8DF7',
  MF1: '#2EC27E', MF2: '#2EC27E', MF3: '#2EC27E', MF4: '#2EC27E', MF5: '#2EC27E',
  FW1: '#FF5A5F', FW2: '#FF5A5F', FW3: '#FF5A5F',
  // baseball
  P: '#FFD700', '1B': '#00BFFF', '2B': '#FF6B6B', '3B': '#9B59B6', SS: '#2EC27E',
  LF: '#FF8A3D', CF: '#FF1493', RF: '#4F8DF7',
};

const FALLBACK_COLORS = ['#38BDF8', '#F472B6', '#FACC15', '#34D399', '#A78BFA', '#FB923C', '#60A5FA', '#F87171'];

/** Marker color for any position name on any surface (drill players get a stable pick). */
export function positionColor(position: string): string {
  if (Object.prototype.hasOwnProperty.call(POSITION_COLORS, position)) return POSITION_COLORS[position];
  if (Object.prototype.hasOwnProperty.call(EXTRA_COLORS, position)) return EXTRA_COLORS[position];
  let h = 0;
  for (let i = 0; i < position.length; i++) h = (h * 31 + position.charCodeAt(i)) >>> 0;
  return FALLBACK_COLORS[h % FALLBACK_COLORS.length];
}

// Positions whose marker color is light enough to need dark text.
const DARK_TEXT_POSITIONS = new Set(['QB', 'PG', 'GK', 'P']);
export const needsDarkText = (position: string) => DARK_TEXT_POSITIONS.has(position);

/**
 * Short text inside a marker. Strips a trailing index from letter names
 * ("WR1" -> "WR", "DF3" -> "DF") but keeps baseball bases ("1B", "3B") and
 * plain numbers intact.
 */
export function positionLabel(position: string): string {
  return /^[A-Za-z]+\d$/.test(position) ? position.replace(/\d$/, '') : position;
}

/** Spawn point for a position added from the palette (stacked players fan out). */
export function spawnPoint(surface: SurfaceId, playType: PlayType, alreadyOnField: number): { x: number; y: number } {
  if (surface === 'football') return { x: 50, y: playType === 'offense' ? 70 : 40 };
  const fan = (alreadyOnField % 5) - 2;
  const base = surface === 'baseball' ? { x: 50, y: 96 } : surface === 'soccer' ? { x: 50, y: 78 } : { x: 50, y: surface === 'basketball-half' ? 62 : 80 };
  return { x: base.x + fan * 10, y: base.y + (alreadyOnField > 4 ? 10 : 0) };
}

// ----------------------------------------------------------------- formations
const P = (position: string, x: number, y: number): FieldPosition => ({ position, x, y });

const f = (
  id: string,
  name: string,
  playType: PlayType,
  description: string,
  positions: FieldPosition[],
): PresetFormation => ({ id, name, playType, description, positions });

/**
 * Preset formations per non-football surface (coordinates in the shared
 * 100 x 140 viewBox; see SurfaceArt for the exact geometry each one sits on).
 */
export const SURFACE_FORMATIONS: Record<Exclude<SurfaceId, 'football' | 'practice'>, PresetFormation[]> = {
  'basketball-half': [
    f('bbh-5out', '5-Out', 'offense', 'Five players outside the arc, space to drive',
      [P('PG', 50, 68), P('SG', 82, 52), P('SF', 18, 52), P('PF', 93, 26), P('C', 7, 26)]),
    f('bbh-4out1in', '4-Out 1-In', 'offense', 'Four outside, big man at the high post',
      [P('PG', 50, 68), P('SG', 82, 52), P('SF', 18, 52), P('PF', 93, 26), P('C', 50, 40)]),
    f('bbh-horns', 'Horns', 'offense', 'Two bigs at the elbows, guard on top',
      [P('PG', 50, 66), P('SG', 88, 50), P('SF', 12, 50), P('PF', 66, 44), P('C', 34, 44)]),
    f('bbh-23zone', '2-3 Zone', 'defense', 'Two up top, three across the baseline',
      [P('PG', 36, 48), P('SG', 64, 48), P('SF', 14, 28), P('C', 50, 30), P('PF', 86, 28)]),
  ],
  'basketball-full': [
    f('bbf-5out', '5-Out (attack top)', 'offense', 'Spread the floor against the top basket',
      [P('PG', 50, 52), P('SG', 70, 38), P('SF', 30, 38), P('PF', 78, 22), P('C', 22, 22)]),
    f('bbf-break', 'Fast Break', 'offense', 'Three lanes filling, two trailers',
      [P('PG', 50, 94), P('SG', 28, 88), P('SF', 72, 88), P('PF', 38, 108), P('C', 62, 112)]),
    f('bbf-23zone', '2-3 Zone (defend top)', 'defense', 'Zone shell around the top basket',
      [P('PG', 40, 32), P('SG', 60, 32), P('SF', 24, 20), P('C', 50, 18), P('PF', 76, 20)]),
  ],
  soccer: [
    f('soc-442', '4-4-2', 'offense', 'Two banks of four and two strikers (attacking up)',
      [P('GK', 50, 132), P('DF1', 20, 110), P('DF2', 40, 114), P('DF3', 60, 114), P('DF4', 80, 110),
        P('MF1', 18, 88), P('MF2', 40, 91), P('MF3', 60, 91), P('MF4', 82, 88), P('FW1', 40, 72), P('FW2', 60, 72)]),
    f('soc-433', '4-3-3', 'offense', 'Midfield three behind a front three',
      [P('GK', 50, 132), P('DF1', 20, 110), P('DF2', 40, 114), P('DF3', 60, 114), P('DF4', 80, 110),
        P('MF1', 30, 92), P('MF2', 50, 88), P('MF3', 70, 92), P('FW1', 22, 70), P('FW2', 50, 66), P('FW3', 78, 70)]),
    f('soc-343', '3-4-3', 'offense', 'Back three, wide midfield four, front three',
      [P('GK', 50, 132), P('DF1', 28, 112), P('DF2', 50, 116), P('DF3', 72, 112),
        P('MF1', 14, 92), P('MF2', 38, 94), P('MF3', 62, 94), P('MF4', 86, 92), P('FW1', 24, 70), P('FW2', 50, 66), P('FW3', 76, 70)]),
    f('soc-7v7', '7v7 (2-3-1)', 'offense', 'Youth 7v7: two backs, three mids, one forward',
      [P('GK', 50, 132), P('DF1', 32, 110), P('DF2', 68, 110), P('MF1', 20, 90), P('MF2', 50, 94), P('MF3', 80, 90), P('FW1', 50, 70)]),
  ],
  baseball: [
    f('bb-standard', 'Standard defense', 'defense', 'Everyone at normal depth',
      [P('P', 50, 106), P('C', 50, 134), P('1B', 71, 102), P('2B', 61, 86), P('SS', 39, 86), P('3B', 29, 102),
        P('LF', 20, 58), P('CF', 50, 42), P('RF', 80, 58)]),
    f('bb-infield-in', 'Infield in', 'defense', 'Corners and middle play in to cut off the run at home',
      [P('P', 50, 106), P('C', 50, 134), P('1B', 66, 112), P('2B', 58, 98), P('SS', 42, 98), P('3B', 34, 112),
        P('LF', 22, 62), P('CF', 50, 48), P('RF', 78, 62)]),
    f('bb-double-play', 'Double-play depth', 'defense', 'Middle infielders shade toward second base',
      [P('P', 50, 106), P('C', 50, 134), P('1B', 72, 104), P('2B', 58, 90), P('SS', 42, 90), P('3B', 28, 104),
        P('LF', 20, 56), P('CF', 50, 40), P('RF', 80, 56)]),
  ],
};

/** Preset formations offered for a surface. Football keeps its offense/defense split. */
export function surfaceFormations(surface: SurfaceId, playType: PlayType, footballPresets: readonly PresetFormation[] = PRESET_FORMATIONS): PresetFormation[] {
  if (surface === 'football') return footballPresets.filter((p) => p.playType === playType);
  if (surface === 'practice') return [];
  return SURFACE_FORMATIONS[surface];
}

/**
 * Positions to load when the coach switches surface: null keeps the current board
 * (every position still exists AND every player is inside the new playing area),
 * otherwise the first preset formation of the new surface so the board is never blank.
 * Half-court spots sit outside the narrower full court, so that switch loads a preset.
 */
export function formationForSurfaceSwitch(
  positions: ReadonlyArray<FieldPosition>,
  next: SurfaceId,
  playType: PlayType,
): FieldPosition[] | null {
  if (positions.length > 0 && positionsFitSurface(positions, next) && positions.every((p) => isInsidePlayArea(next, p))) return null;
  const first = surfaceFormations(next, playType)[0] ?? surfaceFormations(next, playType === 'offense' ? 'defense' : 'offense')[0];
  return first ? first.positions.map((p) => ({ ...p })) : [];
}

/** True when every position name on the field exists in the surface palette (either side for football). */
export function positionsFitSurface(positions: ReadonlyArray<{ position: string }>, surface: SurfaceId): boolean {
  const allowed = new Set([...surfacePalette(surface, 'offense'), ...surfacePalette(surface, 'defense')]);
  return positions.every((p) => allowed.has(p.position));
}
