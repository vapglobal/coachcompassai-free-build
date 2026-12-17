/**
 * Practice plans: an ordered list of drills with minutes, per-skill weights, the maths for
 * totals and for "add or trim" suggestions, and the pre-built plans (3 per sport).
 * Pure functions only; storage lives in practicePlanStore.ts.
 */
import { getLibraryDrill } from '@/lib/drillCatalog';
import {
  BLOCK_SKILLS, type CatalogDrill, type PlanTier, type SkillId, type SportId,
} from '@/lib/drillCatalogTypes';

export const WEIGHT_MIN = 0;
export const WEIGHT_MAX = 10;
export const WEIGHT_DEFAULT = 5;
/** Smallest change in minutes worth suggesting. */
export const SUGGEST_THRESHOLD = 4;
export const MIN_DRILL_MINUTES = 3;
export const MAX_DRILL_MINUTES = 60;

/** The plan tier each feature belongs to (shown as a label; nothing is blocked). */
export const FEATURE_TIERS = { weights: 'coach' as PlanTier, advancedPlans: 'coach' as PlanTier };

export interface PlanItem {
  /** Unique within the plan, so the same drill can appear twice. */
  uid: string;
  drillId: string;
  name: string;
  skill: SkillId;
  minutes: number;
}

export type Weights = Partial<Record<SkillId, number>>;

export interface PracticePlan {
  id: string;
  name: string;
  sport: SportId;
  notes: string;
  weights: Weights;
  items: PlanItem[];
  updatedAt: number;
  /** Ships with the app (read-only until copied). */
  prebuilt?: boolean;
  tier?: PlanTier;
  blurb?: string;
}

let uidCounter = 0;
export function newUid(): string {
  uidCounter += 1;
  return `i${Date.now().toString(36)}${uidCounter.toString(36)}${Math.random().toString(36).slice(2, 5)}`;
}

export function newPlanId(): string {
  const rnd = typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID().slice(0, 8) : Math.random().toString(36).slice(2, 10);
  return `plan-${rnd}`;
}

export const clampMinutes = (m: number): number => Math.min(MAX_DRILL_MINUTES, Math.max(MIN_DRILL_MINUTES, Math.round(Number.isFinite(m) ? m : 0)));

export function itemFromDrill(d: CatalogDrill, minutes?: number): PlanItem {
  return { uid: newUid(), drillId: d.id, name: d.name, skill: d.skill, minutes: clampMinutes(minutes ?? d.minutes) };
}

export function emptyPlan(sport: SportId, name = 'My practice plan'): PracticePlan {
  return { id: newPlanId(), name, sport, notes: '', weights: {}, items: [], updatedAt: Date.now() };
}

// ------------------------------------------------------------------ totals
export function planTotalMinutes(items: PlanItem[]): number {
  return items.reduce((sum, i) => sum + i.minutes, 0);
}

export function minutesBySkill(items: PlanItem[]): Partial<Record<SkillId, number>> {
  const out: Partial<Record<SkillId, number>> = {};
  for (const i of items) out[i.skill] = (out[i.skill] ?? 0) + i.minutes;
  return out;
}

/** "75 min" / "1 h 15 min". */
export function formatMinutes(total: number): string {
  if (total < 60) return `${total} min`;
  const h = Math.floor(total / 60);
  const m = total % 60;
  return m === 0 ? `${h} h` : `${h} h ${m} min`;
}

/** Clock-style start offsets ("0:00", "0:08" ...) for the printed plan. */
export function startOffsets(items: PlanItem[]): string[] {
  let t = 0;
  return items.map((i) => {
    const label = `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
    t += i.minutes;
    return label;
  });
}

// ------------------------------------------------------------------ editing
export function moveItem<T>(list: T[], from: number, to: number): T[] {
  if (from === to || from < 0 || to < 0 || from >= list.length || to >= list.length) return list;
  const copy = [...list];
  const [picked] = copy.splice(from, 1);
  copy.splice(to, 0, picked);
  return copy;
}

export const removeItem = (items: PlanItem[], uid: string): PlanItem[] => items.filter((i) => i.uid !== uid);
export const setItemMinutes = (items: PlanItem[], uid: string, minutes: number): PlanItem[] =>
  items.map((i) => (i.uid === uid ? { ...i, minutes: clampMinutes(minutes) } : i));

const BLOCK_RANK: Record<string, number> = { warmup: 0, stretching: 1, game: 3, cooldown: 4 };
const rankOf = (skill: SkillId): number => BLOCK_RANK[skill] ?? 2;

/**
 * Inserts an item so a session keeps its shape: warm-up, stretching, skill blocks, game-like play,
 * cool-down. It goes after the last item of the same or an earlier block.
 */
export function insertByStructure(items: PlanItem[], item: PlanItem): PlanItem[] {
  const r = rankOf(item.skill);
  let at = 0;
  items.forEach((i, idx) => { if (rankOf(i.skill) <= r) at = idx + 1; });
  return [...items.slice(0, at), item, ...items.slice(at)];
}

// ------------------------------------------------------------------ weights
/** Skills a coach can weight for a sport: every non-block skill that has at least one drill. */
export function weightableSkills(catalog: CatalogDrill[], sport: SportId): SkillId[] {
  const seen: SkillId[] = [];
  for (const d of catalog) {
    if ((d.sport === sport || d.sport === 'all') && !BLOCK_SKILLS.includes(d.skill) && !seen.includes(d.skill)) seen.push(d.skill);
  }
  return seen;
}

export const weightOf = (weights: Weights, skill: SkillId): number => weights[skill] ?? WEIGHT_DEFAULT;

export interface Suggestion {
  id: string;
  kind: 'add' | 'trim' | 'remove';
  skill: SkillId;
  /** Minutes added (add), or taken off (trim / remove). */
  minutes: number;
  drillId?: string;
  itemUid?: string;
  text: string;
}

export interface SkillBalanceRow {
  skill: SkillId;
  weight: number;
  actual: number;
  target: number;
  /** target - actual: positive means the plan is short on this skill. */
  gap: number;
  /** In the plan, or given a weight by the coach. Skills that are neither are left out of the balance. */
  active: boolean;
}

/**
 * Compares the minutes the plan spends on each weightable skill with the share its weight asks
 * for. A skill counts once it is in the plan or the coach has moved its slider, so a plan built
 * around three skills is not nagged about the rest. The budget is the plan's current minutes on
 * the counted skills, so adds and trims roughly cancel out.
 */
export function skillBalance(plan: PracticePlan, skills: SkillId[]): SkillBalanceRow[] {
  const by = minutesBySkill(plan.items);
  const isActive = (k: SkillId) => (by[k] ?? 0) > 0 || plan.weights[k] !== undefined;
  const active = skills.filter(isActive);
  const budget = active.reduce((s, k) => s + (by[k] ?? 0), 0);
  const wsum = active.reduce((s, k) => s + weightOf(plan.weights, k), 0);
  return skills.map((skill) => {
    const weight = weightOf(plan.weights, skill);
    const actual = by[skill] ?? 0;
    const on = isActive(skill);
    const target = on && wsum > 0 ? Math.round((budget * weight) / wsum) : 0;
    return { skill, weight, actual, target, gap: on ? target - actual : 0, active: on };
  });
}

/**
 * Suggests which drills to add (skills the weights say the team is behind on) and which to trim
 * (skills it is ahead on). Needs a catalog so it can pick a real drill for every "add".
 */
export function suggestAdjustments(plan: PracticePlan, catalog: CatalogDrill[], skills: SkillId[]): Suggestion[] {
  const rows = skillBalance(plan, skills);
  const inPlan = new Set(plan.items.map((i) => i.drillId));
  const out: Suggestion[] = [];

  for (const row of rows) {
    if (row.gap >= SUGGEST_THRESHOLD) {
      const options = catalog
        .filter((d) => d.skill === row.skill && (d.sport === plan.sport || d.sport === 'all') && !inPlan.has(d.id))
        .sort((a, b) => Math.abs(a.minutes - row.gap) - Math.abs(b.minutes - row.gap) || a.minutes - b.minutes || a.name.localeCompare(b.name));
      const pick = options[0];
      if (pick) {
        const minutes = clampMinutes(Math.min(pick.minutes, Math.max(row.gap, MIN_DRILL_MINUTES + 1)));
        out.push({
          id: `add-${row.skill}`, kind: 'add', skill: row.skill, minutes, drillId: pick.id,
          text: `Add ${pick.name} for ${minutes} min (${Math.abs(row.gap)} min short on this skill).`,
        });
      }
    } else if (row.gap <= -SUGGEST_THRESHOLD) {
      const over = -row.gap;
      const biggest = [...plan.items].filter((i) => i.skill === row.skill).sort((a, b) => b.minutes - a.minutes)[0];
      if (biggest) {
        if (biggest.minutes - over >= MIN_DRILL_MINUTES + 1) {
          out.push({
            id: `trim-${row.skill}`, kind: 'trim', skill: row.skill, minutes: over, itemUid: biggest.uid,
            text: `Trim ${biggest.name} by ${over} min to ${biggest.minutes - over} min (${over} min over on this skill).`,
          });
        } else {
          out.push({
            id: `remove-${row.skill}`, kind: 'remove', skill: row.skill, minutes: biggest.minutes, itemUid: biggest.uid,
            text: `Drop ${biggest.name} (${biggest.minutes} min) to free time (${over} min over on this skill).`,
          });
        }
      }
    }
  }
  return out;
}

export function applySuggestion(plan: PracticePlan, s: Suggestion, catalog: CatalogDrill[]): PracticePlan {
  let items = plan.items;
  if (s.kind === 'add' && s.drillId) {
    const drill = catalog.find((d) => d.id === s.drillId);
    if (!drill) return plan;
    items = insertByStructure(items, itemFromDrill(drill, s.minutes));
  } else if (s.kind === 'trim' && s.itemUid) {
    const target = items.find((i) => i.uid === s.itemUid);
    if (target) items = setItemMinutes(items, s.itemUid, target.minutes - s.minutes);
  } else if (s.kind === 'remove' && s.itemUid) {
    items = removeItem(items, s.itemUid);
  }
  return { ...plan, items, updatedAt: Date.now() };
}

// ------------------------------------------------------------------ pre-built plans
interface PrebuiltSpec {
  id: string;
  name: string;
  sport: SportId;
  tier: PlanTier;
  blurb: string;
  drills: Array<string | [string, number]>;
}

const SPECS: PrebuiltSpec[] = [
  // flag football
  { id: 'pb-ff-1', name: 'Catch and Pull Basics', sport: 'flag_football', tier: 'free', blurb: 'Easy first-month session: soft hands, simple throws, safe flag pulling.',
    drills: ['ff-dynamic-warmup', 'ff-full-body-stretch', 'catching-partner-shuffle-toss', 'ff-quick-pass-pairs', 'ff-flag-pull-chase', 'agility-ladder-in-in-out-out', 'ff-small-sided-game', 'ff-cooldown'] },
  { id: 'pb-ff-2', name: 'Footwork and Routes', sport: 'flag_football', tier: 'free', blurb: 'Quick feet, a simple route tree and catching on the move.',
    drills: ['ff-dynamic-warmup', 'ff-full-body-stretch', 'agility-5-dot', ['route-cone-route-tree', 12], 'catching-gauntlet', 'flags-mirror-and-pull', 'ff-small-sided-game', 'ff-cooldown'] },
  { id: 'pb-ff-3', name: 'Game Speed Session', sport: 'flag_football', tier: 'coach', blurb: 'Older or experienced players: sharper breaks, throws on time, pursuit angles.',
    drills: ['ff-dynamic-warmup', 'ff-full-body-stretch', 'agility-3-cone-l', ['route-stem-and-break', 10], ['qb-three-step-drop', 8], 'defense-backpedal-break', 'flags-angle-pursuit', 'ff-red-zone-scrimmage', 'ff-cooldown'] },
  // basketball
  { id: 'pb-bk-1', name: 'Ball Skills Basics', sport: 'basketball', tier: 'free', blurb: 'Dribble, pass and shoot with good form, then a small game.',
    drills: ['bk-dynamic-warmup', 'bk-full-body-stretch', 'bk-cone-dribble-moves', 'bk-partner-chest-passes', 'bk-form-shooting', 'bk-3v3-half-court', 'bk-cooldown'] },
  { id: 'pb-bk-2', name: 'Finish and Defend', sport: 'basketball', tier: 'free', blurb: 'Layups, passing angles and defensive footwork.',
    drills: ['bk-dynamic-warmup', 'bk-full-body-stretch', 'bk-lane-footwork', 'bk-layup-lines', 'bk-defensive-slides', 'bk-triangle-passing', 'bk-3v3-half-court', 'bk-cooldown'] },
  { id: 'pb-bk-3', name: 'Pace and Pressure', sport: 'basketball', tier: 'coach', blurb: 'Spot shooting, closeouts and a fast-break finish.',
    drills: ['bk-dynamic-warmup', 'bk-full-body-stretch', 'bk-dribble-tag', 'bk-spot-shooting', 'bk-closeout-and-contest', 'bk-fast-break-3v2', 'bk-cooldown'] },
  // baseball
  { id: 'pb-bb-1', name: 'Throw, Field, Hit Basics', sport: 'baseball', tier: 'free', blurb: 'The core skills in short blocks with a game-like finish.',
    drills: ['bb-dynamic-warmup', 'bb-full-body-stretch', 'bb-partner-throwing', 'bb-ground-ball-funnel', 'bb-tee-work', 'bb-base-to-base-running', 'bb-situation-scrimmage', 'bb-cooldown'] },
  { id: 'pb-bb-2', name: 'Quick Feet and Soft Toss', sport: 'baseball', tier: 'free', blurb: 'Footwork, fly-ball reads and a timing-focused hitting block.',
    drills: ['bb-dynamic-warmup', 'bb-full-body-stretch', 'bb-quick-feet-ladder', 'bb-pop-fly-reads', 'bb-soft-toss', 'bb-partner-throwing', 'bb-situation-scrimmage', 'bb-cooldown'] },
  { id: 'pb-bb-3', name: 'Arm Care and Team Play', sport: 'baseball', tier: 'coach', blurb: 'Long toss, double-play turns, leads and rundowns for experienced players.',
    drills: ['bb-dynamic-warmup', 'bb-full-body-stretch', 'bb-long-toss-ladder', 'bb-double-play-turns', 'bb-lead-and-read', 'bb-rundown-game', 'bb-cooldown'] },
  // soccer
  { id: 'pb-sc-1', name: 'First Touch Basics', sport: 'soccer', tier: 'free', blurb: 'Dribble, pass and shoot with a ball at every player, then play.',
    drills: ['sc-dynamic-warmup', 'sc-full-body-stretch', 'sc-cone-dribbling', 'sc-wall-pass-pairs', 'sc-target-shooting', 'sc-small-sided-4v4', 'sc-cooldown'] },
  { id: 'pb-sc-2', name: 'Beat the Defender', sport: 'soccer', tier: 'free', blurb: 'One-on-one moves, passing shapes and patient defending.',
    drills: ['sc-dynamic-warmup', 'sc-full-body-stretch', 'sc-ladder-and-turns', 'sc-1v1-dribble-gates', 'sc-passing-diamond', 'sc-jockey-and-delay', 'sc-small-sided-4v4', 'sc-cooldown'] },
  { id: 'pb-sc-3', name: 'Finish and Press', sport: 'soccer', tier: 'coach', blurb: 'First-time finishing, pressing as a pair and keep-away.',
    drills: ['sc-dynamic-warmup', 'sc-full-body-stretch', 'sc-first-time-finishing', 'sc-pressure-and-cover', 'sc-passing-diamond', 'sc-possession-rondo', 'sc-cooldown'] },
  // lacrosse
  { id: 'pb-lx-1', name: 'Stick Skills Basics', sport: 'lacrosse', tier: 'free', blurb: 'Scoop, cradle, pass and shoot, then a small-field game.',
    drills: ['lx-dynamic-warmup', 'lx-full-body-stretch', 'lx-scoop-and-cradle', 'lx-wall-ball-passing', 'lx-target-shooting', 'lx-3v3-small-field', 'lx-cooldown'] },
  { id: 'pb-lx-2', name: 'Pass, Catch, Check', sport: 'lacrosse', tier: 'free', blurb: 'Catching on the move and safe, legal stick checks.',
    drills: ['lx-dynamic-warmup', 'lx-full-body-stretch', 'lx-footwork-ladder', 'lx-partner-pass-catch', 'lx-catching-on-the-move', 'lx-stick-check-footwork', 'lx-3v3-small-field', 'lx-cooldown'] },
  { id: 'pb-lx-3', name: 'Clear, Ride, Slide', sport: 'lacrosse', tier: 'coach', blurb: 'Ground-ball battles, shooting on the run and team defense.',
    drills: ['lx-dynamic-warmup', 'lx-full-body-stretch', 'lx-ground-ball-battle', 'lx-shoot-on-the-run', 'lx-slide-and-recover', 'lx-clear-and-ride', 'lx-cooldown'] },
];

export const PREBUILT_SPECS = SPECS;

function buildPrebuilt(spec: PrebuiltSpec): PracticePlan {
  const items: PlanItem[] = [];
  for (const entry of spec.drills) {
    const [id, minutes] = Array.isArray(entry) ? entry : [entry, undefined];
    const drill = getLibraryDrill(id);
    if (drill) items.push({ ...itemFromDrill(drill, minutes), uid: `${spec.id}-${items.length}` });
  }
  return { id: spec.id, name: spec.name, sport: spec.sport, notes: '', weights: {}, items, updatedAt: 0, prebuilt: true, tier: spec.tier, blurb: spec.blurb };
}

let prebuiltCache: PracticePlan[] | null = null;
export function prebuiltPlans(): PracticePlan[] {
  if (!prebuiltCache) prebuiltCache = SPECS.map(buildPrebuilt);
  return prebuiltCache;
}

export const prebuiltPlansFor = (sport: SportId): PracticePlan[] => prebuiltPlans().filter((p) => p.sport === sport);

/** A fresh, editable copy of a pre-built plan. */
export function copyPlan(plan: PracticePlan, name?: string): PracticePlan {
  return {
    ...plan,
    id: newPlanId(),
    name: name ?? (plan.prebuilt ? plan.name : `${plan.name} (copy)`),
    items: plan.items.map((i) => ({ ...i, uid: newUid() })),
    weights: { ...plan.weights },
    prebuilt: false,
    tier: undefined,
    blurb: undefined,
    updatedAt: Date.now(),
  };
}
