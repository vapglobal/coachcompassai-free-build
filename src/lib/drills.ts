/**
 * Training drill model. A drill is a layout on the practice turf (the shared
 * 100 x 140 viewBox: 2 units = 1 yard, "forward" is up the screen) plus player
 * markers and the paths they run. The paths are ordinary PlayerRoutes, so the
 * drill animation reuses the whiteboard route animation.
 */
import type { DrawingPath, FieldPosition, PlayerRoute, RoutePoint } from '@/types/playbook';
import { positionColor } from '@/lib/surfaces';

export const EQUIPMENT_TYPES = ['cone', 'disc', 'ladder', 'dot', 'flag', 'hurdle', 'bag', 'sled', 'marker', 'ball', 'coach'] as const;
export type EquipmentType = (typeof EQUIPMENT_TYPES)[number];

export const EQUIPMENT_LABELS: Record<EquipmentType, { singular: string; plural: string }> = {
  cone: { singular: 'cone', plural: 'cones' },
  disc: { singular: 'flat disc cone', plural: 'flat disc cones' },
  bag: { singular: 'stand-up bag', plural: 'stand-up bags' },
  sled: { singular: 'sled', plural: 'sleds' },
  marker: { singular: 'yard marker', plural: 'yard markers' },
  ladder: { singular: 'agility ladder', plural: 'agility ladders' },
  dot: { singular: 'spot marker', plural: 'spot markers' },
  flag: { singular: 'flag marker', plural: 'flag markers' },
  hurdle: { singular: 'mini hurdle', plural: 'mini hurdles' },
  ball: { singular: 'ball', plural: 'balls' },
  coach: { singular: 'coach marker', plural: 'coach markers' },
};

export const DRILL_CATEGORIES = [
  { id: 'agility', label: 'Agility and footwork' },
  { id: 'route-running', label: 'Route running' },
  { id: 'catching', label: 'Catching' },
  { id: 'flag-pulling', label: 'Flag pulling' },
  { id: 'qb', label: 'Quarterback' },
  { id: 'defense', label: 'Defense' },
  { id: 'warmup', label: 'Warm-up and conditioning' },
] as const;
export type DrillCategory = (typeof DRILL_CATEGORIES)[number]['id'];

export const AGE_BANDS = ['5-7', '8-10', '11-14', 'all'] as const;
export type AgeBand = (typeof AGE_BANDS)[number];

export interface DrillObject {
  id: string;
  type: EquipmentType;
  x: number;
  y: number;
  /** Degrees, clockwise. Ladders point up the screen at 0; hurdles run across it. */
  rotation?: number;
  label?: string;
}

export interface DrillPlayer {
  /** Also the route key, so it must be unique within the drill. */
  id: string;
  x: number;
  y: number;
  /** Plain-words job of this player in the drill. */
  role?: string;
}

export interface DrillPath {
  /** DrillPlayer id. The first point is the player's start spot. */
  player: string;
  points: RoutePoint[];
  /** Drawn dotted. */
  dashed?: boolean;
}

export interface Drill {
  id: string;
  name: string;
  category: DrillCategory;
  ageBand: AgeBand;
  minutes: number;
  /** Gear that is not drawn on the board (stopwatch, whistle ...). */
  extraGear?: string[];
  setup: string[];
  coachingPoints: string[];
  objects: DrillObject[];
  players: DrillPlayer[];
  paths: DrillPath[];
  /** Freehand pen strokes a coach drew on the board. */
  drawings?: DrawingPath[];
  /** Saved by a coach rather than shipped in the library. */
  custom?: boolean;
  basedOn?: string;
  /** Epoch ms when a coach saved this drill (used for newest-first ordering). */
  savedAt?: number;
}

export function categoryLabel(id: DrillCategory): string {
  return DRILL_CATEGORIES.find((c) => c.id === id)?.label ?? id;
}

/** "6 cones", "1 agility ladder", ... counted from the layout, plus any extra gear. */
export function drillEquipmentList(drill: Drill): string[] {
  const counts = new Map<EquipmentType, number>();
  for (const o of drill.objects) counts.set(o.type, (counts.get(o.type) ?? 0) + 1);
  const out: string[] = [];
  for (const type of EQUIPMENT_TYPES) {
    const n = counts.get(type);
    if (!n) continue;
    out.push(`${n} ${n === 1 ? EQUIPMENT_LABELS[type].singular : EQUIPMENT_LABELS[type].plural}`);
  }
  return [...out, ...(drill.extraGear ?? [])];
}

export function drillToPositions(drill: Pick<Drill, 'players'>): FieldPosition[] {
  return drill.players.map((p) => ({ position: p.id, x: p.x, y: p.y }));
}

export function drillToRoutes(drill: Pick<Drill, 'paths'>): PlayerRoute[] {
  return drill.paths
    .filter((p) => p.points.length >= 2)
    .map((p) => ({ player: p.player, route: p.points.map((pt) => ({ ...pt })), color: positionColor(p.player), dashed: p.dashed }));
}

export function cloneDrill(drill: Drill): Drill {
  return JSON.parse(JSON.stringify(drill)) as Drill;
}

const FIELD_W = 100;
const FIELD_H = 140;

/** Structural check used by tests and before saving: returns a list of problems (empty = fine). */
export function validateDrill(drill: Drill): string[] {
  const problems: string[] = [];
  const inField = (x: number, y: number) => x >= 0 && x <= FIELD_W && y >= 0 && y <= FIELD_H;
  if (!drill.id) problems.push('missing id');
  if (!drill.name.trim()) problems.push('missing name');
  if (!DRILL_CATEGORIES.some((c) => c.id === drill.category)) problems.push(`bad category ${drill.category}`);
  if (!AGE_BANDS.includes(drill.ageBand)) problems.push(`bad age band ${drill.ageBand}`);
  if (drill.setup.length === 0) problems.push('no setup steps');
  if (drill.coachingPoints.length === 0) problems.push('no coaching points');
  if (drill.objects.length + drill.players.length === 0) problems.push('empty layout');
  if (drill.paths.length === 0 && !(drill.drawings && drill.drawings.length > 0)) problems.push('no player paths');
  const ids = new Set<string>();
  for (const o of drill.objects) {
    if (!EQUIPMENT_TYPES.includes(o.type)) problems.push(`bad equipment type ${o.type}`);
    if (!inField(o.x, o.y)) problems.push(`object ${o.id} off the field`);
    if (ids.has(o.id)) problems.push(`duplicate object id ${o.id}`);
    ids.add(o.id);
  }
  const playerIds = new Set<string>();
  for (const p of drill.players) {
    if (!inField(p.x, p.y)) problems.push(`player ${p.id} off the field`);
    if (playerIds.has(p.id)) problems.push(`duplicate player id ${p.id}`);
    playerIds.add(p.id);
  }
  for (const path of drill.paths) {
    const owner = drill.players.find((p) => p.id === path.player);
    if (!owner) {
      problems.push(`path for unknown player ${path.player}`);
      continue;
    }
    if (path.points.length < 2) problems.push(`path for ${path.player} is too short`);
    if (path.points.some((pt) => !inField(pt.x, pt.y))) problems.push(`path for ${path.player} leaves the field`);
    const first = path.points[0];
    if (first && Math.hypot(first.x - owner.x, first.y - owner.y) > 0.01) problems.push(`path for ${path.player} does not start at the player`);
  }
  return problems;
}

export interface DrillFocus {
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * Crop of the field that frames a drill's layout (same 10:14 shape as the field), so a
 * small drill such as the 5-dot pattern fills the board instead of sitting in the middle
 * of an empty turf. Never wider than the full field, never tighter than 50%.
 */
export function drillFocus(drill: Pick<Drill, 'objects' | 'players' | 'paths'>): DrillFocus {
  const pts: Array<{ x: number; y: number }> = [
    ...drill.objects,
    ...drill.players,
    ...drill.paths.flatMap((p) => p.points),
  ];
  if (pts.length === 0) return { x: 0, y: 0, w: FIELD_W, h: FIELD_H };
  const xs = pts.map((p) => p.x);
  const ys = pts.map((p) => p.y);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  const pad = 14;
  const scale = Math.min(1, Math.max(0.5, Math.max((maxX - minX + 2 * pad) / FIELD_W, (maxY - minY + 2 * pad) / FIELD_H)));
  const w = FIELD_W * scale;
  const h = FIELD_H * scale;
  const x = Math.min(FIELD_W - w, Math.max(0, (minX + maxX) / 2 - w / 2));
  const y = Math.min(FIELD_H - h, Math.max(0, (minY + maxY) / 2 - h / 2));
  return { x, y, w, h };
}

export const focusToViewBox = (f: DrillFocus): string => `${f.x.toFixed(2)} ${f.y.toFixed(2)} ${f.w.toFixed(2)} ${f.h.toFixed(2)}`;
