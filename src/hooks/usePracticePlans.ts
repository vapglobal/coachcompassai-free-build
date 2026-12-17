import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { useCurrentTeam } from '@/hooks/useTeams';
import { isDemoMode } from '@/lib/demoTeam';
import type { PracticePlan } from '@/lib/practicePlans';
import {
  deleteLocalPlan, deleteRemotePlan, isRemoteId, loadLocalPlans, loadRemotePlans, saveLocalPlan, saveRemotePlan,
} from '@/lib/practicePlanStore';

/**
 * Saved practice plans: Supabase `practice_plans` for a signed-in coach with a team, localStorage
 * in demo mode or when the table cannot be reached (so a plan is never lost).
 */
export function usePracticePlans() {
  const { user } = useAuth();
  const { currentTeam } = useCurrentTeam();
  const teamId = currentTeam?.id;
  const remote = !isDemoMode() && !!user && !!teamId;
  const [plans, setPlans] = useState<PracticePlan[]>(() => loadLocalPlans());
  const [loading, setLoading] = useState(false);

  const reload = useCallback(async () => {
    const local = loadLocalPlans();
    if (!remote || !teamId) {
      setPlans(local);
      return;
    }
    setLoading(true);
    try {
      const fromDb = await loadRemotePlans(teamId);
      const ids = new Set(fromDb.map((p) => p.id));
      setPlans([...fromDb, ...local.filter((p) => !ids.has(p.id))].sort((a, b) => b.updatedAt - a.updatedAt));
    } catch {
      setPlans(local);
    } finally {
      setLoading(false);
    }
  }, [remote, teamId]);

  useEffect(() => { void reload(); }, [reload]);

  /** Returns the saved plan (its id can change on the first remote save). */
  const save = useCallback(async (plan: PracticePlan): Promise<PracticePlan | null> => {
    if (remote && teamId) {
      try {
        const saved = await saveRemotePlan(plan, teamId, user?.id ?? null);
        deleteLocalPlan(plan.id);
        await reload();
        toast.success(`Saved "${saved.name}" to your team`);
        return saved;
      } catch {
        toast.error('Could not reach your team plans, saved on this device instead');
      }
    }
    if (!saveLocalPlan(plan)) {
      toast.error('Could not save on this device (storage is blocked)');
      return null;
    }
    setPlans(loadLocalPlans());
    toast.success(`Saved "${plan.name}"`);
    return { ...plan };
  }, [remote, teamId, user?.id, reload]);

  const remove = useCallback(async (id: string) => {
    try {
      if (remote && isRemoteId(id)) await deleteRemotePlan(id);
    } catch {
      toast.error('Could not delete that plan right now');
      return;
    }
    deleteLocalPlan(id);
    await reload();
    toast.success('Plan deleted');
  }, [remote, reload]);

  return { plans, loading, save, remove, remote };
}
