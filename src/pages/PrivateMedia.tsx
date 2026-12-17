import { rememberDestination, clearDestination } from '@/lib/authDestination';
import { playableVideoUrl } from '@/lib/mediaPlayback';
import { useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { decodeMediaId, MEDIA_SHARE_ORIGIN, MEDIA_UUID } from '@/lib/privateMedia';
import { isValidJoinCode, normalizeJoinCode } from '@/lib/teamAccess';
import { trackEvent } from '@/lib/analytics';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useLocation, useParams } from 'react-router-dom';
import { BrandLogo } from '@/components/BrandLogo';
import { Header } from '@/components/Header';
import { MediaGallery } from '@/components/media/MediaGallery';
import { ReportProblem } from '@/components/report/ReportProblem';
import type { MediaItem } from '@/hooks/useMediaItems';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';

export default function PrivateMedia() {
  const { user, isLoading: authLoading } = useAuth();
  const queryClient = useQueryClient();
  const { teamId: legacyTeamId = '', mediaId: legacyMediaId = '', '*': compactPath } = useParams();
  const mediaId = compactPath === undefined ? legacyMediaId : decodeMediaId(compactPath.split('/').filter(Boolean).pop() || '') || '';
  const { pathname, search } = useLocation();
  const params = new URLSearchParams(search);
  const candidate = params.get('j') || params.get('join') || '';
  const code = isValidJoinCode(candidate) ? normalizeJoinCode(candidate) : '';
  const returnTo = pathname + (code ? (compactPath === undefined ? '?join=' : '?j=') + encodeURIComponent(code) : '');
  const authHref = MEDIA_SHARE_ORIGIN + '/auth?next=' + encodeURIComponent(returnTo);
  useEffect(() => { trackEvent('cc_private_media_arrival'); rememberDestination(returnTo); }, [pathname, returnTo]);
  const queryKey = ['private-media', user?.id, legacyTeamId, mediaId];
  const { data: item, isPending } = useQuery({
    queryKey,
    enabled: !!user && !authLoading,
    retry: false,
    refetchInterval: query => query.state.data ? false : 15_000,
    refetchOnWindowFocus: true,
    gcTime: 0,
    queryFn: async () => {
      if (!MEDIA_UUID.test(mediaId)) return null;
      let teamId = legacyTeamId;
      if (compactPath !== undefined) {
        // This read uses the signed-in user's RLS, and requests no playable file data.
        const { data: binding, error } = await supabase.from('media_items').select('team_id').eq('id', mediaId).maybeSingle();
        if (error) throw error;
        teamId = binding?.team_id ?? '';
      }
      if (!MEDIA_UUID.test(teamId)) return null;
      const { data: member, error: membershipError } = await supabase.rpc('is_team_member', { _team_id: teamId });
      if (membershipError) throw membershipError;
      if (member !== true) return null;

      const { data, error } = await supabase.from('media_items')
        .select('id,team_id,uploaded_by,file_url,file_name,file_type,caption,description,visibility,source,player_ids,created_at,captured_at,file_size_bytes,media_category,is_favorite,is_highlight,updated_at,teams!media_items_team_id_fkey!inner(name,league_name,season)')
        .eq('id', mediaId).eq('team_id', teamId)
        .in('file_type', ['image', 'video'])
        .in('visibility', ['team', 'public'])
        .neq('source', 'stopwatch')
        .maybeSingle();
      if (error) throw error;
      if (!data) return null;
      const coach = data.uploaded_by === user?.id
        ? true
        : (await supabase.rpc('is_team_coach', { _team_id: teamId })).data === true;
      const media: MediaItem = {
        ...data,
        thumbnail_url: null, mime_type: null, width: null, height: null, duration_seconds: null,
        game_id: null, season_calendar_id: null, source_url: null, external_id: null,
        ai_tags: [], ai_description: null, ai_faces_detected: null, ai_player_matches: null,
        player_ids: data.player_ids ?? [],
        source: data.source ?? 'upload', media_category: data.media_category ?? 'general',
        visibility: data.visibility ?? 'team',
        is_highlight: data.is_highlight ?? false, is_favorite: data.is_favorite ?? false,
      };
      return { ...media, teams: data.teams, canEditSharedMedia: coach };
    },
  });

  useEffect(() => {
    if (item?.file_type) { trackEvent('cc_private_media_view', {media_type: item.file_type}); clearDestination(returnTo); }
  }, [item, returnTo]);
  if (!authLoading && !user) {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <main className="mx-auto max-w-md space-y-4 p-6">
          <h1 className="text-2xl font-bold">Your team shared private media</h1>
          <p className="text-muted-foreground">Create a free account or sign in on CoachCompass. If you’re new to the team, ask your coach to approve access. We'll return you to this share after sign-in or email confirmation.</p>
          <div className="flex flex-wrap gap-2">
            <Button asChild><a href={authHref + '&tab=signup'} onClick={() => trackEvent('cc_media_signup_click')}>Create a free account</a></Button>
            <Button asChild variant="outline"><a href={authHref} onClick={() => trackEvent('cc_media_signin_click')}>Sign in</a></Button>
          </div>
        </main>
      </div>
    );
  }

  const mediaHub = item ? '/media?team=' + encodeURIComponent(item.team_id ?? '') : '/media';
  return (
    <div className="min-h-screen bg-background">
      <Header mediaBackTo={mediaHub} />
      <main className="mx-auto max-w-3xl space-y-4 p-4">
        <nav aria-label="Media navigation" className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <Link to="/" className="inline-flex min-h-10 items-center text-sm font-semibold text-primary">Home</Link>
          <Link to={mediaHub} className="inline-flex min-h-10 items-center text-sm font-semibold text-primary">Media Hub</Link>
          <Link to="/calendar" className="inline-flex min-h-10 items-center text-sm font-semibold text-primary">Calendar</Link>
        </nav>
        {authLoading || isPending ? <p role="status">Checking team access…</p> : !item ? (
          <section className="space-y-3">
            <h1 className="text-xl font-bold">This link requires team access</h1>
            <p className="text-muted-foreground">If access is pending, this page checks again automatically after the team owner approves you. If the item was moved or removed, ask the coach for a fresh link.</p>
            {code && <Button asChild><Link to={`/join/${code}?next=${encodeURIComponent(returnTo)}`} onClick={() => trackEvent('cc_media_team_request_click')}>Request team access</Link></Button>}
            {!code && <Button asChild variant="outline"><Link to="/team/members">Find my team</Link></Button>}
          </section>
        ) : (
          <>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <h1 className="break-words text-xl font-bold">{item.file_name}</h1>
                <p className="text-sm text-muted-foreground">{[item.teams.league_name, item.teams.name, item.teams.season].filter(Boolean).join(' · ')}</p>
              </div>
              <MediaGallery items={[item]} actionsOnly canEdit={item.canEditSharedMedia} onItemSaved={saved => {
                queryClient.setQueryData(queryKey, { ...item, file_name: saved.file_name, caption: saved.caption, description: saved.description });
                void queryClient.invalidateQueries({queryKey});
              }} />
            </div>
            <figure className="relative isolate mx-auto w-fit max-w-full">
              {item.file_type === 'video' ? (
                <video src={playableVideoUrl(item.file_url)} controls playsInline preload="metadata" className="max-h-[60dvh] w-full rounded-lg bg-black" />
              ) : (
                <img src={item.file_url} alt={item.caption || item.file_name} className="mx-auto max-h-[60dvh] max-w-full rounded-lg object-contain" />
              )}
              <figcaption aria-label="Powered by Coach Compass"
                className={`pointer-events-none absolute right-2 flex items-center gap-1 rounded bg-[#220c19]/80 px-1.5 py-0.5 font-sans text-[10px] font-bold text-white ${item.file_type === 'video' ? 'bottom-12' : 'bottom-2'}`}>
                <BrandLogo size={14} className="rounded-sm" /> CoachCompass
              </figcaption>
            </figure>
            {item.caption && <p className="whitespace-pre-wrap break-words">{item.caption}</p>}
            {item.description && <p className="whitespace-pre-wrap break-words text-muted-foreground">{item.description}</p>}
            <ReportProblem target={{contentType:'media', contentId:item.id, teamId:item.team_id}} />
          </>
        )}
      </main>
    </div>
  );
}
