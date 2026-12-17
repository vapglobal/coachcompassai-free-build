import { useQuery } from '@tanstack/react-query';
import { marinHeatFeedUrl, type MarinHeatSchedule } from '@/lib/calendar/marinHeat';

export function useMarinHeatSchedule(enabled = true) {
  return useQuery({
    queryKey: ['marin-heat-schedule'],
    queryFn: async ({ signal }): Promise<MarinHeatSchedule> => {
      const response = await fetch(`${marinHeatFeedUrl()}?format=json`, { signal });
      if (!response.ok) throw new Error('Zorts schedule is unavailable');
      const schedule = await response.json() as MarinHeatSchedule;
      if (!Array.isArray(schedule.teams) || !Array.isArray(schedule.events)) {
        throw new Error('Zorts returned an unexpected schedule');
      }
      return schedule;
    },
    enabled,
    staleTime: 5 * 60_000,
    refetchInterval: 15 * 60_000,
    retry: 1,
  });
}
