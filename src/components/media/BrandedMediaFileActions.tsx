import { useEffect, useRef, useState } from 'react';
import { Download } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ContentShareAction } from '@/components/share/ContentShareAction';
import { supabase } from '@/integrations/supabase/client';
import type { HighlightEffects } from '@/lib/mediaHighlightEffects';
import type { MediaItem } from '@/hooks/useMediaItems';

export function BrandedMediaFileActions({item, downloadOnly = false, effects}: {item: MediaItem; downloadOnly?: boolean; effects?: HighlightEffects}) {
  const [file, setFile] = useState<File>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const request = useRef<AbortController>();
  useEffect(() => () => request.current?.abort(), []);

  async function prepare() {
    if (busy) return;
    const controller = new AbortController();
    request.current = controller;
    setBusy(true);
    setError('');
    let audio: AudioContext | undefined;
    try {
      if (item.file_type === 'video') {
        if (typeof MediaRecorder === 'undefined' || !MediaRecorder.isTypeSupported('video/mp4')) {
          throw new Error('This browser cannot create branded MP4 files. Try the latest Safari or Chrome.');
        }
        audio = new AudioContext();
        // Resume while the press still counts as user interaction on iOS.
        await audio.resume();
      }
      let context = {};
      if (item.team_id) {
        const {data: member, error} = await supabase.rpc('is_team_member', {_team_id: item.team_id});
        if (error || member !== true) throw new Error('Team access is required to export this file.');
        const {data: team, error: teamError} = await supabase.from('teams')
          .select('name,league_name,season,config').eq('id', item.team_id).single();
        if (!team || teamError) throw new Error('Could not read the team details.');
        const config = team.config as {organization_name?: unknown} | null;
        context = {
          team: team.name,
          organization: typeof config?.organization_name === 'string' ? config.organization_name : team.league_name,
          season: team.season || (item.captured_at || item.created_at).slice(0, 4),
        };
      } else {
        const {data: {user}, error} = await supabase.auth.getUser();
        if (error || user?.id !== item.uploaded_by) throw new Error('Only the uploader can export media without a team.');
      }
      const {createBrandedMediaFile} = await import('@/lib/brandedMediaExport');
      controller.signal.throwIfAborted();
      setFile(await createBrandedMediaFile(item, context, controller.signal, audio, effects));
    } catch (error) {
      if (!controller.signal.aborted) setError(error instanceof Error ? error.message : 'The branded file could not be prepared.');
    } finally {
      if (audio && audio.state !== 'closed') await audio.close().catch(() => {});
      if (!controller.signal.aborted) setBusy(false);
    }
  }

  function download() {
    if (!file) return;
    const url = URL.createObjectURL(file);
    const link = document.createElement('a');
    link.href = url;
    link.download = file.name;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
  }

  const canShareFile = !!file && !downloadOnly && !!navigator.canShare?.({files: [file]});
  return (
    <div className="space-y-2">
      {!file ? (
        <Button type="button" variant="outline" size="sm" onClick={() => void prepare()} disabled={busy}>
          {busy ? 'Preparing copy…' : effects ? 'Render highlight copy' : 'Prepare branded file'}
        </Button>
      ) : (
        <div className="flex flex-wrap gap-2">
          {canShareFile && <ContentShareAction label={effects ? 'Share highlight copy' : 'Share branded file'} size="sm" onClick={async () => {
            try { await navigator.share({files: [file], title: item.file_name}); }
            catch (error) {
              if (!(error instanceof DOMException && error.name === 'AbortError')) setError('Save the file and share it from your device.');
            }
          }} />}
          <Button type="button" size="sm" variant="outline" onClick={download}>
            <Download className="mr-2 h-4 w-4" /> {effects ? 'Save highlight copy' : 'Save branded file'}
          </Button>
        </div>
      )}
      {busy && item.file_type === 'video' && <p role="status" className="text-xs text-muted-foreground">Keep this window open while the video plays through.</p>}
      {error && <p role="alert" className="text-sm text-muted-foreground">{error}</p>}
    </div>
  );
}
