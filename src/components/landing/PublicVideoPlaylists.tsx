import { useEffect, useRef, useState } from "react";
import { Capacitor } from "@capacitor/core";
import { Play, Share2, Volume2 } from "lucide-react";
import { recordVideoEvent, type PublicVideoFeed, type PublicVideo, type VideoSurface } from "@/lib/publicVideo";

interface YouTubePlayer {
  mute(): void; unMute(): void; playVideo(): void; pauseVideo(): void; destroy(): void;
  getIframe?(): HTMLIFrameElement;
}
interface PlayerEvent { target: YouTubePlayer; data: number }
interface PlayerOptions {
  videoId: string; host: string; width: string; height: string;
  playerVars: Record<string, string | number>;
  events: { onReady(e: PlayerEvent): void; onStateChange(e: PlayerEvent): void; onError(): void; onAutoplayBlocked(): void };
}
type YouTubeWindow = Window & {
  YT?: { Player: new (node: HTMLElement, options: PlayerOptions) => YouTubePlayer };
  onYouTubeIframeAPIReady?: () => void;
};
let apiPromise: Promise<NonNullable<YouTubeWindow["YT"]>> | undefined;

function loadYouTubeApi(): Promise<NonNullable<YouTubeWindow["YT"]>> {
  const w = window as YouTubeWindow;
  if (w.YT?.Player) return Promise.resolve(w.YT);
  if (apiPromise) return apiPromise;
  apiPromise = new Promise((resolve, reject) => {
    const previous = w.onYouTubeIframeAPIReady;
    let script: HTMLScriptElement | null = null;
    const timer = setTimeout(() => { script?.remove(); apiPromise = undefined; reject(new Error("YouTube did not load")); }, 12000);
    w.onYouTubeIframeAPIReady = () => {
      previous?.();
      clearTimeout(timer);
      if (w.YT?.Player) resolve(w.YT);
      else { apiPromise = undefined; reject(new Error("YouTube did not load")); }
    };
    script = document.querySelector<HTMLScriptElement>('script[data-public-youtube-api]');
    if (!script) {
      script = document.createElement("script");
      script.src = "https://www.youtube.com/iframe_api";
      script.async = true;
      script.dataset.publicYoutubeApi = "true";
      document.head.appendChild(script);
    }
    script.addEventListener("error", () => { clearTimeout(timer); script?.remove(); apiPromise = undefined; reject(new Error("YouTube did not load")); }, { once: true });
  });
  return apiPromise;
}

const reducedMotion = () => !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/** One owned-channel player shared by landing categories and public Help Center walkthroughs. */
export function PublicVideoPlaylists({ feed, surface = "landing", autoplay = false, initialItemKey }: {
  feed: PublicVideoFeed; surface?: VideoSurface; autoplay?: boolean; initialItemKey?: string;
}) {
  const [categoryKey, setCategoryKey] = useState(() => feed.categories.find((c) => c.items.some((v) => v.item_key === initialItemKey))?.key || feed.categories[0]?.key);
  const category = feed.categories.find((c) => c.key === categoryKey) || feed.categories[0];
  const [selectedId, setSelectedId] = useState<number | undefined>(() => category?.items.find((v) => v.item_key === initialItemKey)?.publication_id);
  const active = category?.items.find((v) => v.publication_id === selectedId) || category?.items[0];
  const [load, setLoad] = useState(false);
  const [visible, setVisible] = useState(false);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  const [muted, setMuted] = useState(true);
  const [countdown, setCountdown] = useState<number | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const player = useRef<YouTubePlayer>();
  const visibleRef = useRef(false);
  const readyRef = useRef(false);
  const muteRef = useRef(true);
  const played = useRef(new Set<number>());
  const next = category && active ? category.items[category.items.indexOf(active) + 1] : undefined;
  const nextRef = useRef(next);
  nextRef.current = next;

  useEffect(() => {
    const node = box.current;
    if (!node) return;
    const observe = (inView: boolean) => {
      visibleRef.current = inView && !document.hidden;
      setVisible(visibleRef.current);
      if (!visibleRef.current) { player.current?.pauseVideo(); setCountdown(null); }
      if (visibleRef.current && autoplay && !reducedMotion() && !Capacitor.isNativePlatform()) setLoad(true);
    };
    let inView = false;
    const observer = typeof IntersectionObserver === "undefined" ? null : new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      observe(inView);
    }, { threshold: 0.25 });
    if (observer) observer.observe(node);
    else { inView = true; observe(true); }
    const visibility = () => observe(inView);
    const motion = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    const motionChanged = () => { if (motion?.matches) { player.current?.pauseVideo(); setCountdown(null); } };
    document.addEventListener("visibilitychange", visibility);
    motion?.addEventListener?.("change", motionChanged);
    return () => { observer?.disconnect(); document.removeEventListener("visibilitychange", visibility); motion?.removeEventListener?.("change", motionChanged); };
  }, [autoplay]);

  useEffect(() => {
    if (!load || !active || !host.current) return;
    let disposed = false;
    let ownPlayer: YouTubePlayer | undefined;
    setReady(false); readyRef.current = false; setFailed(false); setCountdown(null);
    const node = document.createElement("div");
    host.current.replaceChildren(node);
    void loadYouTubeApi().then((YT) => {
      if (disposed) return;
      ownPlayer = new YT.Player(node, {
        host: "https://www.youtube-nocookie.com", width: "100%", height: "100%", videoId: active.video_id,
        playerVars: { playsinline: 1, rel: 0, controls: 1, autoplay: 0, origin: window.location.origin },
        events: {
          onReady: (event) => {
            if (disposed) return;
            player.current = event.target; readyRef.current = true; setReady(true);
            const iframe = event.target.getIframe?.();
            iframe?.setAttribute("referrerpolicy", "strict-origin-when-cross-origin");
            iframe?.setAttribute("title", active.title);
            if (muteRef.current) event.target.mute(); else event.target.unMute();
            if (visibleRef.current) event.target.playVideo();
          },
          onStateChange: (event) => {
            if (disposed) return;
            if (event.data === 1) {
              setCountdown(null);
              if (!played.current.has(active.publication_id)) {
                played.current.add(active.publication_id);
                void recordVideoEvent(active, "play", surface);
              }
            } else if (event.data === 0) {
              void recordVideoEvent(active, "ended", surface);
              if (nextRef.current && visibleRef.current && !reducedMotion()) setCountdown(5);
            }
          },
          onError: () => { if (!disposed) { setFailed(true); setCountdown(null); } },
          onAutoplayBlocked: () => { if (!disposed) setReady(true); },
        },
      });
      player.current = ownPlayer;
    }).catch(() => { if (!disposed) setFailed(true); });
    return () => {
      disposed = true; readyRef.current = false; ownPlayer?.destroy();
      if (player.current === ownPlayer) player.current = undefined;
    };
  }, [load, active, surface, retry]);

  useEffect(() => {
    if (countdown === null) return;
    const timer = setTimeout(() => {
      if (!visibleRef.current) { setCountdown(null); return; }
      if (countdown > 1) setCountdown(countdown - 1);
      else { setCountdown(null); if (nextRef.current) setSelectedId(nextRef.current.publication_id); }
    }, 1000);
    return () => clearTimeout(timer);
  }, [countdown]);

  const choose = (video: PublicVideo) => {
    setCountdown(null); setSelectedId(video.publication_id); setLoad(true);
    if (video.publication_id === active?.publication_id && readyRef.current) player.current?.playVideo();
  };
  const sound = () => {
    setMuted(false); muteRef.current = false; setLoad(true);
    if (readyRef.current) { player.current?.unMute(); player.current?.playVideo(); }
  };
  const share = async () => {
    if (!active) return;
    void recordVideoEvent(active, "share_click", surface);
    try {
      if (navigator.share) await navigator.share({ title: active.title, url: active.youtube_url });
      else if (navigator.clipboard) await navigator.clipboard.writeText(active.youtube_url);
    } catch { /* a dismissed share has no effect on playback */ }
  };
  if (!active || !category) return null;
  const views = active.metrics?.captured_at ? active.metrics.views : undefined;

  return (
    <div ref={box} data-testid="public-video-playlists">
      <div className="mb-4 flex flex-wrap gap-2" aria-label="Video categories">
        {feed.categories.map((c) => (
          <button type="button" key={c.key} aria-pressed={c.key === category.key} onClick={() => {
            setCountdown(null); setCategoryKey(c.key); setSelectedId(undefined);
          }} className={`min-h-11 rounded-full border px-4 py-2 text-sm font-semibold ${c.key === category.key ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card"}`}>
            {c.title}
          </button>
        ))}
      </div>
      <div className="relative aspect-video min-h-[202px] w-full overflow-hidden rounded-lg border border-border bg-black">
        {load && <div ref={host} className="absolute inset-0 h-full w-full [&_iframe]:h-full [&_iframe]:w-full" aria-label={`Video player: ${active.title}`} />}
        {(!load || !ready || failed) && (
          <button type="button" onClick={() => { if (failed) { setRetry((value) => value + 1); setFailed(false); } setLoad(true); if (!failed) player.current?.playVideo(); }}
            className="absolute inset-0 block h-full w-full" aria-label={`Play video: ${active.title}`}>
            <img src={active.poster_url} alt="" className="h-full w-full object-cover" />
            <span className="absolute inset-0 flex items-center justify-center bg-black/25">
              <span className="flex h-16 w-16 items-center justify-center rounded-full bg-primary text-primary-foreground"><Play aria-hidden="true" className="ml-1 h-7 w-7" /></span>
            </span>
          </button>
        )}
      </div>
      {failed && <p role="status" className="mt-2 text-sm text-muted-foreground">The player could not load. Use Watch on YouTube below.</p>}
      <h3 className="mt-3 text-lg font-bold leading-tight">{active.title}</h3>
      <p className="mt-1 text-sm text-muted-foreground">{active.description}</p>
      {views !== undefined && <p className="mt-2 text-xs text-muted-foreground">{views.toLocaleString()} YouTube views · updated {new Date(active.metrics!.captured_at!).toLocaleDateString()}</p>}
      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm font-semibold">
        {muted && <button type="button" className="inline-flex min-h-11 items-center gap-2" onClick={sound}><Volume2 className="h-4 w-4" aria-hidden="true" />Watch with sound</button>}
        {load && ready && !failed && <button type="button" className="min-h-11 min-w-11" onClick={() => { setCountdown(null); player.current?.playVideo(); }}>Play</button>}
        <a className="inline-flex min-h-11 items-center underline" href={active.youtube_url} target="_blank" rel="noopener noreferrer" onClick={() => { void recordVideoEvent(active, "youtube_click", surface); }}>Watch on YouTube</a>
        <a className="inline-flex min-h-11 items-center underline" href={feed.subscribe_url} target="_blank" rel="noopener noreferrer" onClick={() => { void recordVideoEvent(active, "subscribe_click", surface); }}>Subscribe</a>
        <button type="button" className="inline-flex min-h-11 items-center gap-2" onClick={() => { void share(); }}><Share2 className="h-4 w-4" aria-hidden="true" />Share video</button>
        {active.affiliate_url && <a className="inline-flex min-h-11 items-center underline" href={active.affiliate_url} target="_blank" rel="noopener noreferrer sponsored" onClick={() => { void recordVideoEvent(active, "affiliate_click", surface); }}>Partner link</a>}
      </div>
      {countdown !== null && visible && next && (
        <div role="status" className="mt-2 flex flex-wrap items-center gap-3 rounded-md border p-3 text-sm">
          <span>Next: {next.title} in {countdown}s</span>
          <button type="button" className="min-h-11 font-bold underline" onClick={() => choose(next)}>Play next</button>
          <button type="button" className="min-h-11 underline" onClick={() => setCountdown(null)}>Cancel next video</button>
        </div>
      )}
      <div className="mt-4 flex gap-3 overflow-x-auto pb-2" aria-label="Choose a video">
        {category.items.map((video) => (
          <button type="button" key={video.publication_id} aria-pressed={video.publication_id === active.publication_id} onClick={() => choose(video)}
            className={`w-36 shrink-0 overflow-hidden rounded-md border text-left md:w-44 ${video.publication_id === active.publication_id ? "border-primary ring-2 ring-primary" : "border-border"}`}>
            <img src={video.poster_url} alt="" loading="lazy" className="aspect-video w-full object-cover" />
            <span className="block px-2 py-2 text-xs font-bold leading-tight">{video.title}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
