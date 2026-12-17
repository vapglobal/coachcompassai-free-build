import type { AudienceConfig, CommsExtras, CommsRequest } from '@/lib/commsApi';
import { isYouTubeUrl } from '@/lib/commsApi';
import type { NewEventType } from '@/lib/calendar/schedule';

/** The four steps of the "Add to the calendar" wizard. */
export const WIZARD_STEPS = [
  { id: 'basics', label: 'Event' },
  { id: 'extras', label: 'What goes with it' },
  { id: 'audience', label: 'Who gets it' },
  { id: 'preview', label: 'Preview and send' },
] as const;
export type WizardStep = (typeof WIZARD_STEPS)[number]['id'];

export interface WizardBasics {
  type: NewEventType;
  dates: string[];
  time: string;
  minutes: number;
  location: string;
  field: string;
  opponent: string;
  notes: string;
}

export interface VideoRow { id: string; title: string; video_url: string | null; category: string; skill_focus: string[] | null }

/** drill_library categories that fit each event type, most useful first. */
const FIT: Record<NewEventType, string[]> = {
  practice: ['warmup', 'skills', 'offense', 'defense', 'conditioning', 'team'],
  game: ['warmup', 'team', 'offense', 'defense'],
  tournament: ['warmup', 'team', 'conditioning'],
  event: ['team', 'warmup'],
};

/** YouTube drill videos from the library that fit the event, best fit first (only real YouTube links). */
export function suggestVideos(type: NewEventType, rows: VideoRow[], max = 6): { url: string; title: string }[] {
  const order = FIT[type];
  const rank = (c: string) => { const i = order.indexOf((c || '').toLowerCase()); return i < 0 ? order.length : i; };
  return rows
    .filter((r) => r.video_url && isYouTubeUrl(r.video_url))
    .sort((a, b) => rank(a.category) - rank(b.category) || a.title.localeCompare(b.title))
    .slice(0, max)
    .map((r) => ({ url: r.video_url as string, title: r.title }));
}

export function browserTimeZone(): string {
  try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'America/Los_Angeles'; } catch { return 'America/Los_Angeles'; }
}

/** datetime-local value (no zone, the coach's clock) to an ISO instant, or null when empty or in the past. */
export function sendLaterIso(local: string, now: Date = new Date()): string | null {
  if (!local) return null;
  const d = new Date(local);
  if (Number.isNaN(d.getTime()) || d.getTime() <= now.getTime() + 60_000) return null;
  return d.toISOString();
}

export function buildCommsRequest(args: {
  teamId: string; basics: WizardBasics; eventIds: string[]; extras: CommsExtras; audience: AudienceConfig;
  message: string; sendAt: string | null; tz?: string;
}): CommsRequest {
  const { basics: b } = args;
  return {
    team_id: args.teamId,
    tz: args.tz ?? browserTimeZone(),
    event: {
      type: b.type, date: b.dates[0], dates: b.dates, time: b.time || null, minutes: b.minutes,
      location: b.location.trim(), field: b.field.trim(), opponent: b.opponent.trim(), notes: b.notes.trim(),
      event_ids: args.eventIds,
    },
    extras: { ...args.extras, videos: args.extras.videos.filter((v) => isYouTubeUrl(v.url)) },
    audience: { ...args.audience, players: { on: args.audience.players.on, channel: 'push' } },
    message: args.message.trim(),
    send_at: args.sendAt,
  };
}

/** Plain-words summary of who gets what, for step 3 and the confirm button. */
export function audienceSummary(a: AudienceConfig): string {
  const how = (c: string) => (c === 'both' ? 'app and email' : c === 'push' ? 'app' : 'email');
  const parts: string[] = [];
  if (a.parents.on) parts.push(`parents (${how(a.parents.channel)})`);
  if (a.players.on) parts.push('players (app only)');
  if (a.assistants.on) parts.push(`assistant coaches (${how(a.assistants.channel)})`);
  return parts.length ? parts.join(', ') : 'nobody';
}
