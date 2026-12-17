import { Capacitor } from "@capacitor/core";
import { trackEvent } from "@/lib/analytics";
import { DEFAULT_PUBLIC_APP_ORIGIN } from "@/lib/publicOrigin";
import { youtubeChannelUrl } from "@/config/social";

export interface PublicVideo {
  item_key: string;
  publication_id: number;
  title: string;
  description: string;
  video_id: string;
  poster_url: string;
  youtube_url: string;
  embed_url: string;
  json_ld?: Record<string, unknown>;
  metrics?: { views?: number; likes?: number; comments?: number; shares?: number; subscribers_gained?: number; subscribers_lost?: number; captured_at?: string };
  affiliate_url?: string;
}
export interface VideoCategory { key: string; title: string; items: PublicVideo[] }
export interface PublicVideoFeed {
  tenant: "coachcompass";
  available: boolean;
  channel_url: string;
  subscribe_url: string;
  categories: VideoCategory[];
  generated_at?: string;
}
export type VideoEvent = "play" | "ended" | "share_click" | "subscribe_click" | "youtube_click" | "affiliate_click";
export type VideoSurface = "landing" | "help";

export const emptyVideoFeed = (): PublicVideoFeed => {
  const channel = youtubeChannelUrl() || "https://www.youtube.com/@coachcompassai";
  return { tenant: "coachcompass", available: false, channel_url: channel, subscribe_url: `${channel}?sub_confirmation=1`, categories: [] };
};

/** Reject executable, credential-bearing and local destinations supplied by an invalid response. */
export function safeVideoLink(raw: unknown): string | undefined {
  if (typeof raw !== "string" || raw.length > 2000) return undefined;
  try {
    const u = new URL(raw);
    if (u.protocol !== "https:" || u.username || u.password || !u.hostname.includes(".")
      || /^(localhost|127\.|10\.|192\.168\.|169\.254\.)/i.test(u.hostname)
      || /^(172\.(1[6-9]|2\d|3[01])\.)/.test(u.hostname)) return undefined;
    return u.href;
  } catch { return undefined; }
}

/** The server enforces ownership and publication gates; the client also rejects malformed media URLs. */
export function parsePublicVideoFeed(raw: unknown): PublicVideoFeed {
  const fallback = emptyVideoFeed();
  if (!raw || typeof raw !== "object") return fallback;
  const input = raw as Record<string, unknown>;
  if (input.tenant !== "coachcompass" || input.available !== true || !Array.isArray(input.categories)) return fallback;
  const categories: VideoCategory[] = [];
  const seen = new Set<number>();
  for (const value of input.categories.slice(0, 20)) {
    if (!value || typeof value !== "object") continue;
    const cat = value as Record<string, unknown>;
    if (typeof cat.key !== "string" || !/^[a-z0-9-]{1,60}$/.test(cat.key) || typeof cat.title !== "string" || !Array.isArray(cat.items)) continue;
    const items: PublicVideo[] = [];
    for (const entry of cat.items.slice(0, 100)) {
      if (!entry || typeof entry !== "object") continue;
      const v = entry as PublicVideo;
      if (!Number.isSafeInteger(v.publication_id) || v.publication_id < 1 || seen.has(v.publication_id)
        || typeof v.video_id !== "string" || !/^[A-Za-z0-9_-]{11}$/.test(v.video_id)
        || typeof v.item_key !== "string" || !/^[a-z0-9-]{1,80}$/.test(v.item_key)
        || typeof v.title !== "string" || !v.title.trim()) continue;
      const watch = safeVideoLink(v.youtube_url);
      const embed = safeVideoLink(v.embed_url);
      const poster = safeVideoLink(v.poster_url);
      if (!watch || !embed || !poster) continue;
      const w = new URL(watch), e = new URL(embed), p = new URL(poster);
      if (w.hostname !== "www.youtube.com" || w.pathname !== "/watch" || w.searchParams.get("v") !== v.video_id
        || e.hostname !== "www.youtube-nocookie.com" || e.pathname !== `/embed/${v.video_id}`
        || p.hostname !== "i.ytimg.com" || !p.pathname.startsWith(`/vi/${v.video_id}/`)) continue;
      seen.add(v.publication_id);
      const metrics = v.metrics && typeof v.metrics === "object" ? v.metrics : {};
      const views = typeof metrics.views === "number" && Number.isFinite(metrics.views) && metrics.views >= 0 ? metrics.views : undefined;
      const captured = typeof metrics.captured_at === "string" && Number.isFinite(Date.parse(metrics.captured_at)) ? metrics.captured_at : undefined;
      items.push({ ...v, title: v.title.slice(0, 200), description: typeof v.description === "string" ? v.description.slice(0, 1000) : "",
        youtube_url: watch, embed_url: embed, poster_url: poster,
        metrics: { views, captured_at: captured }, affiliate_url: safeVideoLink(v.affiliate_url) });
    }
    if (items.length) categories.push({ key: cat.key, title: cat.title.slice(0, 100), items });
  }
  return { ...fallback, available: categories.length > 0, categories,
    generated_at: typeof input.generated_at === "string" ? input.generated_at : undefined };
}

// Published previews have no API proxy; all clients use the established production proxy.
export const publicVideoBase = () => `${DEFAULT_PUBLIC_APP_ORIGIN}/api/v1/distribution/public`;

/** A partial publication rollout must not remove access to existing demonstrations. */
export function videoFeedCovers(feed: PublicVideoFeed, itemKeys: readonly string[]): boolean {
  const published = new Set(feed.categories.flatMap((category) => category.items.map((video) => video.item_key)));
  return feed.available && itemKeys.length > 0 && itemKeys.every((key) => published.has(key));
}

export async function fetchPublicVideoFeed(signal?: AbortSignal): Promise<PublicVideoFeed> {
  const r = await fetch(`${publicVideoBase()}/playlists/coachcompass`, { signal, credentials: "omit", headers: { Accept: "application/json" } });
  if (!r.ok) throw new Error("Video feed unavailable");
  return parsePublicVideoFeed(await r.json());
}

/** Browser interaction telemetry, never a claim about YouTube views or acquired subscribers. */
export async function recordVideoEvent(video: PublicVideo, event: VideoEvent, surface: VideoSurface): Promise<boolean> {
  if (Capacitor.isNativePlatform() || typeof crypto === "undefined" || typeof crypto.randomUUID !== "function") return false;
  trackEvent(`ew_video_${event}`, { publication_id: video.publication_id, video_id: video.video_id, surface });
  try {
    const response = await fetch(`${publicVideoBase()}/events/coachcompass`, {
      method: "POST", credentials: "omit", keepalive: true, headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ publication_id: video.publication_id, event, surface, event_id: crypto.randomUUID() }),
    });
    return response.ok;
  } catch { return false; }
}

/** Use measured publication metadata only. No invented duration or upload date. */
export function publicVideoJsonLd(video: PublicVideo | undefined): Record<string, unknown> | undefined {
  const ld = video?.json_ld;
  if (!video || !ld || ld["@type"] !== "VideoObject" || typeof ld.uploadDate !== "string" || !Number.isFinite(Date.parse(ld.uploadDate))) return undefined;
  return { "@type": "VideoObject", name: video.title, description: video.description || video.title,
    embedUrl: video.embed_url.split("?")[0], thumbnailUrl: [video.poster_url], uploadDate: ld.uploadDate,
    ...(typeof ld.duration === "string" && /^PT(?=\d)(?:\d+H)?(?:\d+M)?(?:\d+S)?$/.test(ld.duration) ? { duration: ld.duration } : {}) };
}
