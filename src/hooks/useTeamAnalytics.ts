import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { format, startOfWeek, subWeeks } from 'date-fns';

export interface TeamWeeklySnapshot {
  weekStart: string;
  weekLabel: string;
  averageComposite: number;
  totalPlayers: number;
  playerSnapshots: {
    playerId: string;
    speed: number;
    catching: number;
    listening: number;
    leadership: number;
    defense: number;
    athleticism: number;
    attitude: number;
    composite: number;
  }[];
}

export function useTeamAnalytics(weeksBack: number | 'all' = 12, customStartDate?: string) {
  const { data: snapshots = [], isLoading } = useQuery({
    queryKey: ['team-analytics', weeksBack, customStartDate],
    queryFn: async (): Promise<TeamWeeklySnapshot[]> => {
      let query = supabase
        .from('player_attribute_history')
        .select('*')
        .order('recorded_at', { ascending: true });

      if (customStartDate) {
        query = query.gte('recorded_at', customStartDate);
      } else if (typeof weeksBack === 'number' && weeksBack > 0) {
        const startDate = format(subWeeks(new Date(), weeksBack), 'yyyy-MM-dd');
        query = query.gte('recorded_at', startDate);
      }

      const { data, error } = await query;

      if (error) throw error;

      // Group by week
      const weeklyData = new Map<string, typeof data>();
      
      (data || []).forEach(record => {
        const weekStart = format(
          startOfWeek(new Date(record.recorded_at), { weekStartsOn: 0 }), 
          'yyyy-MM-dd'
        );
        
        if (!weeklyData.has(weekStart)) {
          weeklyData.set(weekStart, []);
        }
        weeklyData.get(weekStart)!.push(record);
      });

      // Convert to snapshots
      const results: TeamWeeklySnapshot[] = [];
      
      weeklyData.forEach((records, weekStart) => {
        // Get unique player snapshots (latest per player per week)
        const playerMap = new Map<string, typeof records[0]>();
        records.forEach(r => {
          const existing = playerMap.get(r.player_id);
          if (!existing || new Date(r.recorded_at) > new Date(existing.recorded_at)) {
            playerMap.set(r.player_id, r);
          }
        });

        const playerSnapshots = Array.from(playerMap.values()).map(r => ({
          playerId: r.player_id,
          speed: r.speed,
          catching: r.catching,
          listening: r.listening,
          leadership: r.leadership,
          defense: r.defense,
          athleticism: r.athleticism,
          attitude: r.attitude,
          composite: r.speed + r.catching + r.listening + r.leadership + r.defense + r.athleticism + r.attitude,
        }));

        const totalComposite = playerSnapshots.reduce((sum, p) => sum + p.composite, 0);
        const averageComposite = playerSnapshots.length > 0 
          ? Math.round((totalComposite / playerSnapshots.length) * 10) / 10 
          : 0;

        results.push({
          weekStart,
          weekLabel: format(new Date(weekStart), 'MMM d'),
          averageComposite,
          totalPlayers: playerSnapshots.length,
          playerSnapshots,
        });
      });

      return results.sort((a, b) => a.weekStart.localeCompare(b.weekStart));
    },
  });

  // Calculate team index trend
  const teamIndexTrend = useMemo(() => {
    if (snapshots.length < 2) return 0;
    const first = snapshots[0].averageComposite;
    const last = snapshots[snapshots.length - 1].averageComposite;
    return Math.round((last - first) * 10) / 10;
  }, [snapshots]);

  // Current team average
  const currentAverage = snapshots.length > 0 
    ? snapshots[snapshots.length - 1].averageComposite 
    : 0;

  return {
    snapshots,
    isLoading,
    teamIndexTrend,
    currentAverage,
  };
}
