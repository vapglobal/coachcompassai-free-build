import { useEffect, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { usePlatformAdmin } from '@/hooks/usePlatformAdmin';
import { useTeams } from '@/hooks/useTeams';
import { isDemoMode } from '@/lib/demoTeam';
import { teamLeagueSlug } from '@/lib/leagues/teamLeague';
import { setRows, setViewer } from '@/lib/contentVisibility/store';
import { sanitizeRows, type Viewer, type VisibilityRow } from '@/lib/contentVisibility/visibility';

// public.content_visibility is created by supabase/migrations/20261103130000_content_visibility.sql
// and is not in the generated client types yet.
export const visibilityTable = () => supabase.from('content_visibility' as never) as unknown as {
  select: (c: string) => Promise<{ data: unknown[] | null; error: { message: string } | null }>;
  upsert: (row: Record<string, unknown>, opts: { onConflict: string }) => Promise<{ error: { message: string } | null }>;
  delete: () => { eq: (k: string, v: string) => { eq: (k: string, v: string) => Promise<{ error: { message: string } | null }> } };
};

export const VISIBILITY_QUERY_KEY = ['content-visibility'] as const;
const COLUMNS = 'content_kind,content_key,visibility,reason,updated_at,updated_by';

export async function fetchVisibilityRows(): Promise<VisibilityRow[]> {
  const { data, error } = await visibilityTable().select(COLUMNS);
  if (error) throw new Error(error.message);
  return sanitizeRows(data);
}

/** The viewer as the visibility rules see them. Demo visitors are never admins or team members. */
function useComputedViewer(): Viewer {
  const { user } = useAuth();
  const isPlatformAdmin = usePlatformAdmin();
  const { teams } = useTeams();
  const demo = isDemoMode();
  return useMemo<Viewer>(() => ({
    isPlatformAdmin: !demo && isPlatformAdmin,
    isTeamMember: !demo && !!user && teams.length > 0,
    teamLeagueSlugs: demo ? [] : teams.map((t) => teamLeagueSlug(t)).filter((s): s is string => !!s),
  }), [demo, isPlatformAdmin, user, teams]);
}

/**
 * Mounted once, inside the app providers: fetches the settings and works out the viewer, then puts
 * both in the store every screen reads. A failed or missing fetch (table not created yet, offline)
 * keeps the last settings this device stored, and "everyone" when it never had any.
 */
export function useContentVisibilitySync() {
  const viewer = useComputedViewer();
  const query = useQuery({
    queryKey: VISIBILITY_QUERY_KEY,
    staleTime: 5 * 60_000,
    retry: false,
    queryFn: fetchVisibilityRows,
  });

  useEffect(() => { setViewer(viewer); }, [viewer]);
  useEffect(() => { if (query.data) setRows(query.data); }, [query.data]);

  return { isLoading: query.isLoading, loadError: query.error ? query.error.message : null, refetch: query.refetch };
}
