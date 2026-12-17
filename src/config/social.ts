import { activeSocialLinks } from "@/lib/socialLinks";

/** The verified profile list is the default; an explicit deployment setting remains supported. */
const YOUTUBE_RE = /^https:\/\/(www\.)?youtube\.com\/(@[\w.-]{3,}|channel\/UC[\w-]{20,}|c\/[\w.-]+)\/?$/;

export function youtubeChannelUrl(raw: string | undefined = import.meta.env.VITE_YOUTUBE_CHANNEL_URL
  ?? activeSocialLinks().find((link) => link.id === "youtube")?.url): string | null {
  const url = (raw ?? '').trim();
  return YOUTUBE_RE.test(url) ? url : null;
}

/** YouTube's own subscribe confirmation for a channel URL. */
export function youtubeSubscribeUrl(channelUrl: string): string {
  return `${channelUrl.replace(/\/$/, '')}?sub_confirmation=1`;
}
