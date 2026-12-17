/**
 * Coach-made drills.
 *
 * Demo mode keeps them under `coachcompass:demo:drills` (same family as the other demo
 * edits in lib/demoTeam). Signed-in coaches keep them in `coachcompass:drills` on this
 * device.
 *
 * TODO(drills-sync): the existing `team_drills` table only stores title / category / level /
 * instructions text, so it cannot hold a board layout (equipment positions and player paths).
 * When a layout column or a `team_drill_layouts` table exists, mirror saves there and keep
 * this module as the offline cache.
 */
import { isDemoMode } from '@/lib/demoTeam';
import { validateDrill, type Drill } from '@/lib/drills';

const KEY_DEMO = 'coachcompass:demo:drills';
const KEY_LOCAL = 'coachcompass:drills';

const key = () => (isDemoMode() ? KEY_DEMO : KEY_LOCAL);

export function loadCustomDrills(): Drill[] {
  try {
    const raw = localStorage.getItem(key());
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return (parsed as Drill[]).filter((d) => d && typeof d.id === 'string' && validateDrill(d).length === 0);
  } catch {
    return [];
  }
}

function persist(list: Drill[]): boolean {
  try {
    localStorage.setItem(key(), JSON.stringify(list));
    return true;
  } catch {
    return false;
  }
}

export function newDrillId(): string {
  const rnd = typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID().slice(0, 8) : Math.random().toString(36).slice(2, 10);
  return `custom-${rnd}`;
}

/** Saves a copy of the drill as a custom drill. Returns the saved drill, or null when storage is blocked. */
export function saveCustomDrill(drill: Drill): Drill | null {
  const saved: Drill = { ...drill, id: newDrillId(), custom: true, savedAt: Date.now() };
  return persist([...loadCustomDrills(), saved]) ? saved : null;
}

export function deleteCustomDrill(id: string): void {
  persist(loadCustomDrills().filter((d) => d.id !== id));
}
