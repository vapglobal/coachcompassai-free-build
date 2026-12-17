/**
 * Shadow defense: a faint theory defense drawn behind the offense on the
 * flag-football field, plus how it reacts while a play animates (zone drops,
 * blitz arrows, man defenders shadowing their receivers).
 *
 * Pure geometry: given the offense, its routes and the global animation
 * progress, computeShadowDefense returns where every defender stands and which
 * zones are lit. Rendering lives in components/whiteboard/DefensiveOverlay.
 *
 * Field model (shared with the whiteboards): viewBox 100 x 140, offense lines up
 * below the line of scrimmage (larger y), defense above it (smaller y), so
 * "depth" means y = los - depth. 2 units = 1 yard.
 */
import type { FieldPosition, PlayerRoute } from '@/types/playbook';
import { pointAlongRoute, routeFraction } from '@/lib/routeAnimation';

export type CoverageId = 'cover2' | 'cover3' | 'man' | 'blitz';

export interface CoverageInfo {
  id: CoverageId;
  label: string;
  /** Tight-toolbar label. */
  short: string;
  blurb: string;
}

export const COVERAGES: CoverageInfo[] = [
  { id: 'cover2', label: 'Cover 2', short: 'C2', blurb: 'Two deep halves, flats and a hook underneath' },
  { id: 'cover3', label: 'Cover 3', short: 'C3', blurb: 'Three deep thirds, two underneath curls' },
  { id: 'man', label: 'Man', short: 'Man', blurb: 'Each defender shadows a receiver' },
  { id: 'blitz', label: 'Blitz', short: 'Blitz', blurb: 'Three rushers, corners in man, one deep safety' },
];

export const DEFAULT_COVERAGE: CoverageId = 'cover2';

export function isCoverageId(value: unknown): value is CoverageId {
  return COVERAGES.some((c) => c.id === value);
}

export interface Pt { x: number; y: number }

export interface ShadowDefender {
  id: string;
  /** Text inside the marker. */
  label: string;
  x: number;
  y: number;
  /** Theory (pre-snap) spot. */
  pre: Pt;
  role: 'rush' | 'zone' | 'man' | 'deep';
  /** Offense position this defender shadows (man roles). */
  target?: string;
}

export interface ShadowZone {
  id: string;
  label: string;
  kind: 'rect' | 'ellipse';
  /** Bounding box (ellipse is inscribed in it). */
  x: number;
  y: number;
  w: number;
  h: number;
  /** A receiver is inside right now. */
  hot: boolean;
}

export interface ShadowArrow {
  id: string;
  kind: 'blitz' | 'drop' | 'man';
  from: Pt;
  to: Pt;
}

export interface ShadowDefenseFrame {
  coverage: CoverageId;
  los: number;
  defenders: ShadowDefender[];
  zones: ShadowZone[];
  arrows: ShadowArrow[];
}

export interface ShadowDefenseInput {
  coverage: CoverageId;
  positions: ReadonlyArray<FieldPosition>;
  routes: ReadonlyArray<PlayerRoute>;
  /** Global timeline 0..1; use 0 for the static pre-snap picture. */
  progress: number;
  routeSpeeds?: Record<string, number>;
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const smooth = (t: number) => {
  const c = clamp(t, 0, 1);
  return c * c * (3 - 2 * c);
};
const lerpPt = (a: Pt, b: Pt, t: number): Pt => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });

/** Line of scrimmage: the most upfield offensive player, kept in a sane band. */
export function estimateLos(positions: ReadonlyArray<FieldPosition>): number {
  if (positions.length === 0) return 73;
  return clamp(Math.min(...positions.map((p) => p.y)), 50, 95);
}

const isEligible = (p: FieldPosition) => p.position !== 'QB' && p.position !== 'C';

/** Where an offensive player is at the given timeline progress. */
export function playerAt(
  p: FieldPosition,
  routes: ReadonlyArray<PlayerRoute>,
  progress: number,
  routeSpeeds?: Record<string, number>,
): Pt {
  const route = routes.find((r) => r.player === p.position && r.route.length >= 2);
  if (!route) return { x: p.x, y: p.y };
  return pointAlongRoute(route.route, routeFraction(progress, route, routes, routeSpeeds));
}

interface Spec {
  id: string;
  label: string;
  pre: Pt;
  /** Zone drop spot, or rush / man spot. */
  role: ShadowDefender['role'];
  post?: Pt;
  zone?: Omit<ShadowZone, 'id' | 'label' | 'hot'>;
  zoneLabel?: string;
}

function zoneSpecs(coverage: 'cover2' | 'cover3', los: number): Spec[] {
  const y = (depth: number) => Math.max(4, los - depth);
  const rusher: Spec = { id: 'R', label: 'R', pre: { x: 50, y: y(14) }, role: 'rush' };
  if (coverage === 'cover2') {
    return [
      rusher,
      { id: 'LB', label: 'LB', role: 'zone', pre: { x: 40, y: y(7) }, post: { x: 46, y: y(15) },
        zone: { kind: 'ellipse', x: 34, y: y(21), w: 32, h: 13 }, zoneLabel: 'Hook' },
      { id: 'CB1', label: 'CB', role: 'zone', pre: { x: 13, y: y(7) }, post: { x: 15, y: y(14) },
        zone: { kind: 'ellipse', x: 2, y: y(20), w: 26, h: 13 }, zoneLabel: 'Flat' },
      { id: 'CB2', label: 'CB', role: 'zone', pre: { x: 87, y: y(7) }, post: { x: 85, y: y(14) },
        zone: { kind: 'ellipse', x: 72, y: y(20), w: 26, h: 13 }, zoneLabel: 'Flat' },
      { id: 'S1', label: 'S', role: 'zone', pre: { x: 30, y: y(22) }, post: { x: 27, y: y(34) },
        zone: { kind: 'rect', x: 1, y: y(48), w: 48, h: 30 }, zoneLabel: 'Deep half' },
      { id: 'S2', label: 'S', role: 'zone', pre: { x: 70, y: y(22) }, post: { x: 73, y: y(34) },
        zone: { kind: 'rect', x: 51, y: y(48), w: 48, h: 30 }, zoneLabel: 'Deep half' },
    ];
  }
  return [
    rusher,
    { id: 'LB', label: 'LB', role: 'zone', pre: { x: 34, y: y(8) }, post: { x: 33, y: y(15) },
      zone: { kind: 'ellipse', x: 18, y: y(21), w: 32, h: 13 }, zoneLabel: 'Curl' },
    { id: 'S2', label: 'S', role: 'zone', pre: { x: 66, y: y(8) }, post: { x: 67, y: y(15) },
      zone: { kind: 'ellipse', x: 50, y: y(21), w: 32, h: 13 }, zoneLabel: 'Curl' },
    { id: 'CB1', label: 'CB', role: 'zone', pre: { x: 13, y: y(7) }, post: { x: 16, y: y(32) },
      zone: { kind: 'rect', x: 1, y: y(48), w: 31, h: 28 }, zoneLabel: 'Deep third' },
    { id: 'S1', label: 'S', role: 'zone', pre: { x: 50, y: y(22) }, post: { x: 50, y: y(34) },
      zone: { kind: 'rect', x: 34, y: y(48), w: 32, h: 28 }, zoneLabel: 'Deep third' },
    { id: 'CB2', label: 'CB', role: 'zone', pre: { x: 87, y: y(7) }, post: { x: 84, y: y(32) },
      zone: { kind: 'rect', x: 68, y: y(48), w: 31, h: 28 }, zoneLabel: 'Deep third' },
  ];
}

const inBox = (p: Pt, z: Omit<ShadowZone, 'id' | 'label' | 'hot'>, margin = 0) => {
  if (z.kind === 'rect') {
    return p.x >= z.x - margin && p.x <= z.x + z.w + margin && p.y >= z.y - margin && p.y <= z.y + z.h + margin;
  }
  const rx = z.w / 2 + margin;
  const ry = z.h / 2 + margin;
  const dx = (p.x - (z.x + z.w / 2)) / rx;
  const dy = (p.y - (z.y + z.h / 2)) / ry;
  return dx * dx + dy * dy <= 1;
};

/** Everything the overlay needs to draw one frame of the shadow defense. */
export function computeShadowDefense(input: ShadowDefenseInput): ShadowDefenseFrame {
  const { coverage, positions, routes, routeSpeeds } = input;
  const progress = clamp(input.progress, 0, 1);
  const los = estimateLos(positions);
  const qbPos = positions.find((p) => p.position === 'QB');
  const qb: Pt = qbPos ? { x: qbPos.x, y: qbPos.y } : { x: 50, y: los + 12 };
  const eligible = positions.filter(isEligible);
  const at = (p: FieldPosition, t: number) => playerAt(p, routes, t, routeSpeeds);
  const receiversNow = eligible.map((p) => ({ p, now: at(p, progress) }));

  const defenders: ShadowDefender[] = [];
  const zones: ShadowZone[] = [];
  const arrows: ShadowArrow[] = [];

  /** Rush: from the rush line toward the QB, stopping a few units short. */
  const rushTo = (spec: { id: string; label: string; pre: Pt }, hurry: number, stopShort = 8) => {
    const dist = Math.hypot(qb.x - spec.pre.x, qb.y - spec.pre.y) || 1;
    const k = Math.max(0, (dist - stopShort) / dist);
    const dest = { x: spec.pre.x + (qb.x - spec.pre.x) * k, y: spec.pre.y + (qb.y - spec.pre.y) * k };
    const pos = lerpPt(spec.pre, dest, smooth(progress / hurry));
    defenders.push({ id: spec.id, label: spec.label, x: pos.x, y: pos.y, pre: spec.pre, role: 'rush' });
    arrows.push({ id: `rush-${spec.id}`, kind: 'blitz', from: spec.pre, to: dest });
  };

  /** Man: stay on the receiver, a step off, leveraging from the front at the snap to trailing later. */
  const shadow = (id: string, label: string, target: FieldPosition) => {
    const lagged = at(target, Math.max(0, progress - 0.05));
    // Pre-snap the defender lines up in front of the receiver but never inside the offense's backfield.
    const start = { x: target.x, y: Math.min(target.y - 6, los - 5) };
    const lead = smooth(progress / 0.3);
    // Trailing, leaning to the inside, far enough off the receiver that both markers stay readable.
    const inside = lagged.x < 50 ? 4 : -4;
    const trail: Pt = { x: lagged.x + inside, y: lagged.y + 7 };
    const pos = progress <= 0 ? start : lerpPt(start, trail, lead);
    defenders.push({ id, label, x: pos.x, y: pos.y, pre: start, role: 'man', target: target.position });
    arrows.push({ id: `man-${id}`, kind: 'man', from: pos, to: receiversNow.find((r) => r.p === target)?.now ?? { x: target.x, y: target.y } });
  };

  if (coverage === 'cover2' || coverage === 'cover3') {
    const specs = zoneSpecs(coverage, los);
    for (const spec of specs) {
      if (spec.role === 'rush') {
        rushTo(spec, 0.55);
        continue;
      }
      const drop = smooth(progress / 0.3);
      const base = lerpPt(spec.pre, spec.post!, drop);
      const zoneBox = spec.zone!;
      const inside = receiversNow.filter((r) => inBox(r.now, zoneBox, 3));
      // After the drop, slide toward the nearest receiver working through the zone.
      let pos = base;
      if (inside.length > 0) {
        const near = inside.reduce((a, b) =>
          Math.hypot(a.now.x - base.x, a.now.y - base.y) <= Math.hypot(b.now.x - base.x, b.now.y - base.y) ? a : b);
        const react = smooth((progress - 0.25) / 0.35);
        const dx = clamp((near.now.x - base.x) * 0.4 * react, -9, 9);
        const dy = clamp((near.now.y - base.y) * 0.25 * react, -6, 6);
        pos = { x: base.x + dx, y: base.y + dy };
      }
      defenders.push({ id: spec.id, label: spec.label, x: pos.x, y: pos.y, pre: spec.pre, role: 'zone' });
      zones.push({ id: `zone-${spec.id}`, label: spec.zoneLabel ?? '', ...zoneBox, hot: progress > 0 && inside.length > 0 });
      arrows.push({ id: `drop-${spec.id}`, kind: 'drop', from: spec.pre, to: spec.post! });
    }
  } else if (coverage === 'man') {
    rushTo({ id: 'R', label: 'R', pre: { x: 50, y: Math.max(4, los - 14) } }, 0.55);
    const pool: Array<{ id: string; label: string; pre: Pt }> = [
      { id: 'CB1', label: 'CB', pre: { x: 13, y: los - 7 } },
      { id: 'S1', label: 'S', pre: { x: 34, y: los - 8 } },
      { id: 'LB', label: 'LB', pre: { x: 50, y: los - 9 } },
      { id: 'S2', label: 'S', pre: { x: 66, y: los - 8 } },
      { id: 'CB2', label: 'CB', pre: { x: 87, y: los - 7 } },
    ];
    const free = [...pool];
    const byX = [...eligible].sort((a, b) => a.x - b.x);
    for (const target of byX) {
      if (free.length === 0) break;
      const best = free.reduce((a, b) => (Math.abs(a.pre.x - target.x) <= Math.abs(b.pre.x - target.x) ? a : b));
      free.splice(free.indexOf(best), 1);
      shadow(best.id, best.label, target);
    }
    // Leftover defenders play help: the first sits deep in the middle, the rest hold.
    free.forEach((d, i) => {
      const dest = i === 0 ? { x: 50, y: Math.max(4, los - 30) } : d.pre;
      const pos = lerpPt(d.pre, dest, smooth(progress / 0.35));
      defenders.push({ id: d.id, label: d.label, x: pos.x, y: pos.y, pre: d.pre, role: 'deep' });
      if (i === 0) arrows.push({ id: `drop-${d.id}`, kind: 'drop', from: d.pre, to: dest });
    });
  } else {
    // blitz: R, LB and a safety come; corners are in man on the widest receivers; one safety stays deep.
    rushTo({ id: 'R', label: 'R', pre: { x: 40, y: Math.max(4, los - 10) } }, 0.4);
    rushTo({ id: 'LB', label: 'LB', pre: { x: 60, y: Math.max(4, los - 9) } }, 0.4);
    rushTo({ id: 'S1', label: 'S', pre: { x: 50, y: Math.max(4, los - 14) } }, 0.45);
    const outside = [...eligible].sort((a, b) => a.x - b.x);
    const left = outside[0];
    const right = outside.length > 1 ? outside[outside.length - 1] : undefined;
    const cb = [
      { id: 'CB1', pre: { x: 13, y: los - 7 }, target: left },
      { id: 'CB2', pre: { x: 87, y: los - 7 }, target: right },
    ];
    for (const c of cb) {
      if (c.target) shadow(c.id, 'CB', c.target);
      else defenders.push({ id: c.id, label: 'CB', x: c.pre.x, y: c.pre.y, pre: c.pre, role: 'deep' });
    }
    const deepPre = { x: 50, y: Math.max(4, los - 20) };
    const deepPost = { x: 50, y: Math.max(4, los - 32) };
    const deepZone = { kind: 'rect' as const, x: 26, y: Math.max(2, los - 48), w: 48, h: 28 };
    const inside = receiversNow.filter((r) => inBox(r.now, deepZone, 3));
    const pos = lerpPt(deepPre, deepPost, smooth(progress / 0.3));
    defenders.push({ id: 'S2', label: 'S', x: pos.x, y: pos.y, pre: deepPre, role: 'zone' });
    zones.push({ id: 'zone-S2', label: 'Deep middle', ...deepZone, hot: progress > 0 && inside.length > 0 });
    arrows.push({ id: 'drop-S2', kind: 'drop', from: deepPre, to: deepPost });
  }

  return { coverage, los, defenders, zones, arrows };
}
