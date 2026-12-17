import { supabase } from '@/integrations/supabase/client';
import { DEFAULT_PUBLIC_APP_ORIGIN } from '@/lib/publicOrigin';

/**
 * Team messages that go with a calendar event (push to app users, email to parent contacts), snack sign-ups and
 * unsubscribe. The EngineWare platform API (/v1/coach/comms, /v1/coach/snacks) resolves recipients itself, as the
 * signed-in coach, so this file never sends an email address. Always the production /api (the Lovable site and the
 * iOS app have none); the proxy allows those origins and localhost. Override with VITE_COMMS_API_BASE.
 */
export type Channel = 'push' | 'email' | 'both';
export type Audience = 'parents' | 'players' | 'assistants';
export type AudienceConfig = Record<Audience, { on: boolean; channel: Channel }>;

export interface CommsEvent {
  type: 'practice' | 'game' | 'tournament' | 'event';
  date: string;
  dates: string[];
  time: string | null;
  minutes: number;
  location: string;
  field: string;
  opponent: string;
  notes: string;
  event_ids: string[];
}
export interface CommsExtras {
  plan: { id: string; name: string; items: { name: string; minutes: number }[] } | null;
  drills: { name: string; minutes: number }[];
  videos: { url: string; title: string }[];
  ics: boolean;
  snacks: boolean;
}
export interface CommsRequest {
  team_id: string;
  tz: string;
  event: CommsEvent;
  extras: CommsExtras;
  audience: AudienceConfig;
  message: string;
  send_at: string | null;
}
export interface CommsPreview {
  push: { title: string; body: string };
  email: { subject: string; html: string; text: string; ics: boolean };
  counts: { email: number; push: number; no_email: number; unsubscribed: number };
  plan: string;
  limits: { sends_per_day: number; recipients: number; scheduled: number };
}
export interface CommsSendResult {
  id: number;
  duplicate: boolean;
  status: 'queued' | 'sending' | 'sent';
  send_at: string;
  counts: CommsPreview['counts'];
  result?: { delivered: Record<string, number>; message_ids: string[] };
}
export interface SnackSignup { id: number; event_id: string; event_date: string; event_label: string; parent_name: string; note: string | null }
export interface SnackSlot { event_id: string; date: string; label: string; taken_by: string | null }

export class CommsError extends Error {
  constructor(message: string, public status: number) { super(message); }
}

export function commsApiBase(): string {
  const raw = (import.meta.env?.VITE_COMMS_API_BASE as string | undefined)?.trim();
  return (raw || `${DEFAULT_PUBLIC_APP_ORIGIN}/api/v1/coach`).replace(/\/+$/, '');
}

const YT = /^https:\/\/(www\.)?(youtube\.com\/(watch\?v=|shorts\/|embed\/)|youtu\.be\/)[\w-]{6,}[\w=&?-]*$/;
export const isYouTubeUrl = (u: string): boolean => YT.test(u.trim());

/** Every audience off except parents (push and email): the common case for a practice or game. */
export const DEFAULT_AUDIENCE: AudienceConfig = {
  parents: { on: true, channel: 'both' },
  players: { on: false, channel: 'push' },
  assistants: { on: true, channel: 'push' },
};

async function call<T>(path: string, init: RequestInit = {}, auth = true): Promise<T> {
  const qa = qaFixture();
  if (qa) return qa(path, init) as Promise<T>;
  const headers: Record<string, string> = { Accept: 'application/json', 'Content-Type': 'application/json' };
  if (auth) {
    const { data } = await supabase.auth.getSession();
    const t = data?.session?.access_token;
    if (!t) throw new CommsError('Sign in to send team messages.', 401);
    headers.Authorization = `Bearer ${t}`;
  }
  let r: Response;
  try {
    r = await fetch(`${commsApiBase()}${path}`, { ...init, headers: { ...headers, ...(init.headers as Record<string, string> || {}) } });
  } catch {
    throw new CommsError('No connection. Nothing was sent; try again.', 0);
  }
  if (!r.ok) {
    let detail = '';
    try { detail = (await r.json())?.detail || ''; } catch { /* not JSON */ }
    throw new CommsError(typeof detail === 'string' && detail ? detail : `The message service answered ${r.status}. Try again.`, r.status);
  }
  return (await r.json()) as T;
}

/** One scheduled game, for the game-time reminders the platform sends to the team's coaches. */
export interface GameReminderRequest {
  team_id: string;
  tz: string;
  event: { id: string; date: string; time: string; minutes: number; opponent: string; location: string; field: string };
}
export interface GameReminderResult {
  event_id: string;
  coaches: number;
  cancelled: number;
  scheduled: { id: number; kind: 'warn60' | 'warn15' | 'start' | 'end'; target_at: string; send_at: string; created: boolean }[];
}
export const setGameReminders = (req: GameReminderRequest) =>
  call<GameReminderResult>('/comms/game-reminders', { method: 'POST', body: JSON.stringify(req) });
export const cancelGameReminders = (teamId: string, eventId: string) =>
  call<{ event_id: string; cancelled: number }>('/comms/game-reminders/cancel', { method: 'POST', body: JSON.stringify({ team_id: teamId, event_id: eventId }) });

export const previewComms = (req: CommsRequest) => call<CommsPreview>('/comms/preview', { method: 'POST', body: JSON.stringify(req) });
export const sendComms = (req: CommsRequest) => call<CommsSendResult>('/comms', { method: 'POST', body: JSON.stringify(req) });
export const listSnacks = (teamId: string) => call<{ signups: SnackSignup[] }>(`/snacks?team_id=${encodeURIComponent(teamId)}`);
export const addSnack = (b: { team_id: string; event_id: string; date: string; label: string; name: string; note?: string }) =>
  call<{ ok: boolean; message: string }>('/snacks', { method: 'POST', body: JSON.stringify(b) });
export const removeSnack = (teamId: string, id: number) =>
  call<{ ok: boolean }>(`/snacks/${id}/remove`, { method: 'POST', body: JSON.stringify({ team_id: teamId }) });
export const snackSlots = (token: string) =>
  call<{ team_name: string; slots: SnackSlot[]; name: string }>(`/snacks/t/${encodeURIComponent(token)}`, {}, false);
export const snackSignupByLink = (token: string, b: { event_id: string; name: string; note?: string }) =>
  call<{ ok: boolean; message: string }>(`/snacks/t/${encodeURIComponent(token)}`, { method: 'POST', body: JSON.stringify(b) }, false);
export const unsubscribeByLink = (token: string) =>
  call<{ ok: boolean; message: string; team_name: string }>(`/comms/unsubscribe/${encodeURIComponent(token)}`, { method: 'POST' }, false);

/**
 * Dev-only QA fixture (never in a production build): ?commsQa=1 drives the wizard, snack and unsubscribe pages
 * against an in-memory server so the flow can be clicked through locally without an account. Its preview is marked
 * as a QA preview; the real one comes from the platform API.
 */
export const commsQaActive = (): boolean => qaFixture() !== null;

type QaHandler = (path: string, init: RequestInit) => Promise<unknown>;
const qaSnacks: SnackSignup[] = [];
function qaFixture(): QaHandler | null {
  if (!import.meta.env.DEV || typeof window === 'undefined') return null;
  try {
    if (new URLSearchParams(window.location.search).get('commsQa') === '1') sessionStorage.setItem('cc-comms-qa', '1');
    if (sessionStorage.getItem('cc-comms-qa') !== '1') return null;
  } catch { return null; }
  return async (path, init) => {
    const body = init.body ? JSON.parse(String(init.body)) : {};
    if (path === '/comms/preview') {
      const req = body as CommsRequest;
      return {
        push: { title: `QA Team: ${req.event.type}`, body: `${req.event.date} ${req.event.time ?? ''} at ${req.event.location}`.trim() },
        email: { subject: `QA preview: ${req.event.type} on ${req.event.date} | QA Team`, text: 'QA preview', ics: req.extras.ics,
          html: '<html><body style="font-family:sans-serif;padding:16px"><h1>QA preview</h1><p>The real email comes from the platform API.</p><p>A CoachCompass product, powered by EngineWare.</p></body></html>' },
        counts: { email: req.audience.parents.on && req.audience.parents.channel !== 'push' ? 14 : 0, push: 5, no_email: 4, unsubscribed: 0 },
        plan: 'free', limits: { sends_per_day: 3, recipients: 40, scheduled: 5 },
      };
    }
    if (path === '/comms') return { id: 1, duplicate: false, status: body.send_at ? 'queued' : 'sent', send_at: body.send_at || new Date().toISOString(), counts: { email: 14, push: 5, no_email: 4, unsubscribed: 0 } };
    if (path.startsWith('/snacks/t/') && init.method === 'POST') return { ok: true, message: `Thanks ${body.name}! You're on snacks.` };
    if (path.startsWith('/snacks/t/')) return { team_name: 'QA Team', name: 'Pat Parent', slots: [
      { event_id: 'e1', date: '2026-11-12', label: 'Practice, Thu Nov 12', taken_by: null },
      { event_id: 'e2', date: '2026-11-19', label: 'Practice, Thu Nov 19', taken_by: 'Sam G.' },
    ] };
    if (path.startsWith('/snacks?')) return { signups: [...qaSnacks] };
    if (path === '/snacks') { qaSnacks.push({ id: qaSnacks.length + 1, event_id: body.event_id, event_date: body.date, event_label: body.label, parent_name: body.name, note: null }); return { ok: true, message: 'Signed up' }; }
    if (path.startsWith('/comms/unsubscribe/')) return { ok: true, team_name: 'QA Team', message: 'Done. You will not get more emails from QA Team on CoachCompass.' };
    return {};
  };
}
