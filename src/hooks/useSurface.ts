import { useCallback, useState } from 'react';
import { readStoredSurface, surfaceForSport, writeStoredSurface, type SurfaceId } from '@/lib/surfaces';

/**
 * The playing surface for a whiteboard: defaults to the team's sport, a manual choice
 * overrides it and is remembered on this device (per team).
 */
export function useSurface(sport: string | null | undefined, teamKey = 'default') {
  const [override, setOverride] = useState<SurfaceId | null>(() => readStoredSurface(teamKey));
  const teamDefault = surfaceForSport(sport);
  const surface = override ?? teamDefault;

  const setSurface = useCallback(
    (next: SurfaceId) => {
      setOverride(next);
      writeStoredSurface(teamKey, next);
    },
    [teamKey],
  );

  return { surface, setSurface, teamDefault, isOverride: override !== null && override !== teamDefault };
}
