import { useCallback, useMemo } from 'react';
import { ROUTE_LIBRARY, type RouteTemplate } from '@/data/routeLibrary';
import { PRESET_FORMATIONS, type PresetFormation } from '@/lib/presetFormations';
import { COVERAGES, type CoverageInfo } from '@/lib/shadowDefense';
import { PLAYBOOK_KEYS, PLAY_LIBRARY_KEYS } from '@/lib/contentVisibility/registry';
import { useContentVisibility } from '@/hooks/useContentVisibility';

/**
 * The built-in content the signed-in viewer may see. Hidden content stays in the bundle; these
 * hooks only decide whether a screen lists it. One hook per kind of built-in content.
 */

/** Route templates for the whiteboard, or none when an admin hid the route library. */
export function useVisibleRoutes() {
  const { isVisible } = useContentVisibility();
  const shown = isVisible('play_library', PLAY_LIBRARY_KEYS.routes);
  const routes = useMemo<RouteTemplate[]>(() => (shown ? ROUTE_LIBRARY : []), [shown]);
  const byCategory = useCallback(
    (category: RouteTemplate['category']) => routes.filter((r) => r.category === category).sort((a, b) => a.name.localeCompare(b.name)),
    [routes],
  );
  return { routes, byCategory };
}

/** Built-in football formations (the whiteboard presets). */
export function useVisiblePresetFormations(): PresetFormation[] {
  const { isVisible } = useContentVisibility();
  const shown = isVisible('playbook', PLAYBOOK_KEYS.presetFormations);
  return useMemo(() => (shown ? PRESET_FORMATIONS : []), [shown]);
}

/** Shadow-defense coverages. */
export function useVisibleCoverages(): CoverageInfo[] {
  const { isVisible } = useContentVisibility();
  const shown = isVisible('playbook', PLAYBOOK_KEYS.defensiveCoverages);
  return useMemo(() => (shown ? COVERAGES : []), [shown]);
}
