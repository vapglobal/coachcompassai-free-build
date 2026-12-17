/**
 * Saving practice plans.
 *
 * Signed-in coaches with a team save to the `practice_plans` table (the plan body - sport,
 * weights and ordered drills - goes in its `drills` JSON column). Demo mode and signed-out use keep
 * plans in localStorage (`coachcompass:demo:practice-plans` in demo mode, `coachcompass:practice-plans`
 * otherwise), the same split the board drills use.
 */
import type { Json } from '@/integrations/supabase/types';
import { supabase } from '@/integrations/supabase/client';
import { isDemoMode } from '@/lib/demoTeam';
import { minutesBySkill, planTotalMinutes, type PlanItem, type PracticePlan, type Weights } from '@/lib/practicePlans';
import { SPORTS, type SportId } from '@/lib/drillCatalogTypes';

const KEY_DEMO = 'coachcompass:demo:practice-plans';
const KEY_LOCAL = 'coachcompass:practice-plans';
const key = () => (isDemoMode() ? KEY_DEMO : KEY_LOCAL);

const isSport = (s: unknown): s is SportId => SPORTS.some((x) => x.id === s);

function isItem(i: unknown): i is PlanItem {
  const o = i as PlanItem;
  return !!o && typeof o.uid === 'string' && typeof o.drillId === 'string' && typeof o.name === 'string' && typeof o.minutes === 'number';
}

function sanitize(p: unknown): PracticePlan | null {
  const o = p as PracticePlan;
  if (!o || typeof o.id !== 'string' || typeof o.name !== 'string' || !Array.isArray(o.items)) return null;
  return {
    id: o.id,
    name: o.name,
    sport: isSport(o.sport) ? o.sport : 'flag_football',
    notes: typeof o.notes === 'string' ? o.notes : '',
    weights: o.weights && typeof o.weights === 'object' ? o.weights : {},
    items: o.items.filter(isItem),
    updatedAt: typeof o.updatedAt === 'number' ? o.updatedAt : 0,
  };
}

export function loadLocalPlans(): PracticePlan[] {
  try {
    const raw = localStorage.getItem(key());
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.map(sanitize).filter((p): p is PracticePlan => p !== null).sort((a, b) => b.updatedAt - a.updatedAt);
  } catch {
    return [];
  }
}

function persistLocal(list: PracticePlan[]): boolean {
  try {
    localStorage.setItem(key(), JSON.stringify(list));
    return true;
  } catch {
    return false;
  }
}

/** Inserts or replaces by id. Returns false when storage is blocked. */
export function saveLocalPlan(plan: PracticePlan): boolean {
  const clean: PracticePlan = { ...plan, prebuilt: undefined, tier: undefined, blurb: undefined, updatedAt: Date.now() };
  return persistLocal([clean, ...loadLocalPlans().filter((p) => p.id !== plan.id)]);
}

export function deleteLocalPlan(id: string): void {
  persistLocal(loadLocalPlans().filter((p) => p.id !== id));
}

// ------------------------------------------------------------------ Supabase
interface PlanBody {
  v: 1;
  sport: SportId;
  weights: Weights;
  items: PlanItem[];
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isRemoteId = (id: string): boolean => UUID.test(id);

export function planToRow(plan: PracticePlan, teamId: string, userId: string | null) {
  const body: PlanBody = { v: 1, sport: plan.sport, weights: plan.weights, items: plan.items };
  const by = minutesBySkill(plan.items);
  return {
    team_id: teamId,
    created_by: userId,
    name: plan.name,
    notes: plan.notes || null,
    duration_minutes: planTotalMinutes(plan.items),
    focus_skills: Object.keys(by).filter((k) => !['warmup', 'stretching', 'cooldown', 'game'].includes(k)),
    drills: body as unknown as Json,
    status: 'draft',
  };
}

export function rowToPlan(row: { id: string; name: string; notes: string | null; drills: Json | null; updated_at: string }): PracticePlan | null {
  const body = row.drills as unknown as Partial<PlanBody> | null;
  if (!body || !Array.isArray(body.items)) return null;
  return sanitize({
    id: row.id,
    name: row.name,
    sport: body.sport,
    notes: row.notes ?? '',
    weights: body.weights ?? {},
    items: body.items,
    updatedAt: Date.parse(row.updated_at) || 0,
  });
}

export async function loadRemotePlans(teamId: string): Promise<PracticePlan[]> {
  const { data, error } = await supabase.from('practice_plans').select('*').eq('team_id', teamId).order('created_at', { ascending: false });
  if (error) throw error;
  return (data ?? []).map(rowToPlan).filter((p): p is PracticePlan => p !== null);
}

/** Saves and returns the stored plan (the id becomes the table's uuid on first save). */
export async function saveRemotePlan(plan: PracticePlan, teamId: string, userId: string | null): Promise<PracticePlan> {
  const row = planToRow(plan, teamId, userId);
  if (isRemoteId(plan.id)) {
    const { error } = await supabase.from('practice_plans').update({ ...row, updated_at: new Date().toISOString() }).eq('id', plan.id);
    if (error) throw error;
    return { ...plan, updatedAt: Date.now() };
  }
  const { data, error } = await supabase.from('practice_plans').insert(row).select('id').single();
  if (error) throw error;
  return { ...plan, id: data.id, updatedAt: Date.now() };
}

export async function deleteRemotePlan(id: string): Promise<void> {
  const { error } = await supabase.from('practice_plans').delete().eq('id', id);
  if (error) throw error;
}
