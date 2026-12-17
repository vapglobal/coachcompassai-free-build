import { useEffect, useRef, useState, type MouseEvent } from 'react';
import { Mic, MicOff } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { BrandedMediaFileActions } from '@/components/media/BrandedMediaFileActions';
import { applyHighlightDictation, drawHighlightEffects, highlightPreset, HIGHLIGHT_PRESETS, pointAt, type HighlightPreset } from '@/lib/mediaHighlightEffects';
import { playableVideoUrl } from '@/lib/mediaPlayback';
import { isPlayerLinkedMedia } from '@/lib/stopwatch';
import { useSpeechInput } from '@/lib/speechInput';
import type { MediaItem } from '@/hooks/useMediaItems';

export function MediaHighlightComposer({item}: {item: MediaItem}) {
  const [effects, setEffects] = useState(() => highlightPreset('fire'));
  const [time, setTime] = useState(0);
  const [marking, setMarking] = useState(false);
  const video = useRef<HTMLVideoElement>(null);
  const preview = useRef<HTMLCanvasElement>(null);
  const [previewSize, setPreviewSize] = useState({width: 0, height: 0});
  const sizePreview = (width: number, height: number) => {
    const scale = Math.min(1, 960 / Math.max(width, height));
    if (width && height) setPreviewSize({width: Math.round(width * scale), height: Math.round(height * scale)});
  };
  useEffect(() => {
    const ctx = preview.current?.getContext('2d');
    if (!ctx || !previewSize.width) return;
    ctx.clearRect(0, 0, previewSize.width, previewSize.height);
    drawHighlightEffects(ctx, effects, time);
  }, [effects, time, previewSize]);
  const isVideo = item.file_type === 'video';
  const speech = useSpeechInput(text => setEffects(current => applyHighlightDictation(current, text)));
  const needsAnchors = effects.flames || effects.trail || effects.target;
  const hasEnoughPoints = !needsAnchors || effects.points.length >= (isVideo && effects.trail ? 2 : 1);
  const active = pointAt(effects.points, time);
  const controls: ReadonlyArray<{key: 'flames' | 'lightning' | 'trail' | 'target' | 'pulse' | 'fullResolution'; label: string}> = [
    {key: 'flames', label: 'Flames'},
    {key: 'lightning', label: 'Lightning'},
    {key: 'trail', label: 'Motion trail'},
    {key: 'target', label: 'Player ring'},
    ...(isVideo ? ([{key: 'pulse', label: 'Original percussion'}, {key: 'fullResolution', label: 'Up to 4K source resolution'}] as const) : []),
  ];

  function mark(event: MouseEvent<HTMLButtonElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    const point = {
      time: video.current?.currentTime ?? 0,
      x: Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width)),
      y: Math.min(1, Math.max(0, (event.clientY - rect.top) / rect.height)),
    };
    setEffects(current => ({
      ...current, points: [...(isVideo ? current.points.filter(p => Math.abs(p.time - point.time) > .1) : []), point]
        .sort((a, b) => a.time - b.time).slice(0, 48),
    }));
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {(Object.keys(HIGHLIGHT_PRESETS) as HighlightPreset[]).map(key => (
          <Button type="button" key={key} size="sm" variant={effects.preset === key ? 'default' : 'outline'}
            aria-pressed={key === effects.preset} onClick={() => setEffects(highlightPreset(key))}>
            {HIGHLIGHT_PRESETS[key].label}
          </Button>
        ))}
      </div>
      <div className="flex items-end gap-2">
        <label className="min-w-0 flex-1 space-y-1 text-sm">
          Headline
          <Input value={effects.headline} maxLength={48} onChange={event => setEffects(current => ({...current, headline: event.target.value}))} />
        </label>
        <Button type="button" size="icon" variant="outline" aria-label={speech.listening ? 'Stop dictation' : 'Dictate effects or headline'}
          disabled={!speech.supported}
          onClick={speech.listening ? speech.stop : speech.start}>
          {speech.listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
        </Button>
      </div>
      {speech.listening && <p role="status" className="text-xs">{speech.interim || 'Listening…'}</p>}
      {speech.error && <p role="alert" className="text-xs">{speech.error}</p>}
      <p className="text-xs text-muted-foreground">Try “Add flames and a trail. Text: great run!” Your browser may process dictation online.</p>
      <fieldset className="flex flex-wrap gap-3 text-sm">
        <legend className="sr-only">Effects</legend>
        {controls.map(({key, label}) => <label key={key} className="flex items-center gap-1.5">
          <input type="checkbox" checked={effects[key]} onChange={event => setEffects(current => ({...current, [key]: event.target.checked}))} />
          {label}
        </label>)}
      </fieldset>
      <div className="relative mx-auto w-fit max-w-full overflow-hidden rounded bg-black">
        {isVideo ? <video ref={video} src={playableVideoUrl(item.file_url)} playsInline controls={!marking} preload="metadata"
          onLoadedMetadata={event => sizePreview(event.currentTarget.videoWidth, event.currentTarget.videoHeight)}
          onTimeUpdate={event => setTime(event.currentTarget.currentTime)} className="block max-h-[34dvh] max-w-full" />
          : <img src={item.file_url} alt={item.caption || item.file_name}
            onLoad={event => sizePreview(event.currentTarget.naturalWidth, event.currentTarget.naturalHeight)} className="block max-h-[34dvh] max-w-full" />}
        <canvas ref={preview} width={previewSize.width} height={previewSize.height} aria-hidden="true"
          className={`pointer-events-none absolute inset-0 h-full w-full ${isVideo && !marking ? 'z-0' : ''}`} />
        {marking && active && <span aria-hidden="true" className="pointer-events-none absolute h-6 w-6 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-primary"
          style={{left: active.x * 100 + '%', top: active.y * 100 + '%'}} />}
        {marking && <button type="button" aria-label="Mark athlete position" className="absolute inset-0 cursor-crosshair" onClick={mark} />}
      </div>
      {needsAnchors && (
        <>
          <div className="flex flex-wrap gap-2">
            <Button type="button" size="sm" variant="outline" aria-pressed={marking} onClick={() => {
              if (!marking) video.current?.pause();
              setMarking(value => !value);
            }}>{marking ? 'Done marking' : 'Mark athlete position'}</Button>
            {effects.points.length > 0 && <Button type="button" size="sm" variant="ghost" onClick={() => setEffects(current => ({...current,points:[]}))}>Clear points</Button>}
          </div>
          <p className="text-xs text-muted-foreground">{isVideo
            ? `${effects.points.length} points. Scrub the video, then mark the athlete’s feet at each turn. The export draws the path between those points.`
            : 'Tap the athlete’s feet to position the effects.'}</p>
        </>
      )}
      {hasEnoughPoints && <BrandedMediaFileActions key={JSON.stringify(effects)} item={item} effects={effects}
        downloadOnly={isPlayerLinkedMedia(item) || item.visibility === 'private'} />}
    </div>
  );
}
