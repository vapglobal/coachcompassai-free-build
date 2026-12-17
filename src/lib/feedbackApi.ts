import { Capacitor } from '@capacitor/core';
import { supabase } from '@/integrations/supabase/client';
import { publicOrigin } from '@/lib/publicOrigin';
import { uploadToCloudinary } from '@/lib/cloudinaryUpload';

/**
 * In-app feature requests and feedback. The EngineWare platform API (/v1/coach/feedback) stores each item,
 * dedupes similar titles on a team, and opens a card on the EngineWare action list (line "coachcompass") so
 * agents work it. Reached through this site's /api proxy with the member's Supabase token as the Bearer.
 * Override with VITE_FEEDBACK_API_BASE (local dev points it at https://coachcompass.engineware.ai/api/...).
 */
export type FeedbackKind = 'idea' | 'bug' | 'question' | 'praise';
export type FeedbackStatus = 'new' | 'planned' | 'in_progress' | 'shipped' | 'wont_do';

export const KIND_LABEL: Record<FeedbackKind, string> = { idea: 'Idea', bug: 'Bug', question: 'Question', praise: 'Praise' };
export const STATUS_LABEL: Record<FeedbackStatus, string> = {
  new: 'New', planned: 'Planned', in_progress: 'In progress', shipped: 'Shipped', wont_do: "Won't do",
};
export const MAX_SCREENSHOTS = 3;
export const MAX_SCREENSHOT_BYTES = 5_000_000;

export interface FeedbackItem {
  id: number;
  kind: FeedbackKind;
  title: string;
  details: string;
  status: FeedbackStatus;
  status_label: string;
  screenshots: string[];
  team_id: string | null;
  duplicate_of: number | null;
  created_at: string;
  votes: number;
  voted: boolean;
  mine: boolean;
  is_test?: boolean;
  user_email?: string | null;
  context?: Record<string, string>;
}
export interface FeedbackContext {
  page: string; app_version: string; build_sha: string; platform: string; team_id: string; plan: string;
  user_agent: string; screen: string;
}
export interface CreateResult { item: FeedbackItem; duplicate_of: FeedbackItem | null; card: string }
export interface MineResult { mine: FeedbackItem[]; team: FeedbackItem[] }

export class FeedbackError extends Error {
  constructor(message: string, public status: number) { super(message); }
}

export function feedbackApiBase(): string {
  const raw = (import.meta.env?.VITE_FEEDBACK_API_BASE as string | undefined)?.trim();
  return (raw || `${publicOrigin()}/api/v1/coach/feedback`).replace(/\/+$/, '');
}

/** What the app knows about where the coach is, sent with every item so agents can reproduce it. */
export function captureContext(teamId: string | null | undefined, plan: string | null | undefined): FeedbackContext {
  let platform = 'web';
  try { platform = Capacitor.isNativePlatform() ? Capacitor.getPlatform() : 'web'; } catch { /* web */ }
  const w = typeof window !== 'undefined' ? window : undefined;
  return {
    page: w ? `${w.location.pathname}${w.location.search}` : '',
    app_version: typeof __APP_VERSION__ === 'string' ? __APP_VERSION__ : 'unknown',
    build_sha: typeof __BUILD_SHA__ === 'string' ? __BUILD_SHA__ : 'unknown',
    platform,
    team_id: teamId || '',
    plan: plan || '',
    user_agent: typeof navigator !== 'undefined' ? navigator.userAgent.slice(0, 300) : '',
    screen: w ? `${w.innerWidth}x${w.innerHeight}` : '',
  };
}

async function token(): Promise<string> {
  const { data } = await supabase.auth.getSession();
  const t = data?.session?.access_token;
  if (!t) throw new FeedbackError('Sign in to send feedback.', 401);
  return t;
}

async function call<T>(path: string, init: RequestInit = {}): Promise<T> {
  const qa = qaFixture();
  if (qa) return qa(path, init) as Promise<T>;
  const t = await token();
  let r: Response;
  try {
    r = await fetch(`${feedbackApiBase()}${path}`, {
      ...init,
      headers: { Accept: 'application/json', 'Content-Type': 'application/json', Authorization: `Bearer ${t}`, ...(init.headers || {}) },
    });
  } catch {
    throw new FeedbackError('No connection. Your text is still here; try again.', 0);
  }
  if (!r.ok) {
    let detail = '';
    try { detail = (await r.json())?.detail || ''; } catch { /* not JSON */ }
    const msg = r.status === 401 ? 'Sign in to send feedback.'
      : r.status === 429 ? 'You have sent a lot just now. Try again in a little while.'
      : detail || `The feedback service answered ${r.status}. Try again.`;
    throw new FeedbackError(typeof msg === 'string' ? msg : 'Something went wrong.', r.status);
  }
  return (await r.json()) as T;
}

export async function uploadScreenshots(files: File[], onProgress?: (done: number) => void): Promise<string[]> {
  const urls: string[] = [];
  for (const [i, f] of files.slice(0, MAX_SCREENSHOTS).entries()) {
    if (qaFixture()) { urls.push(`https://res.cloudinary.com/qa/image/upload/v1/coachcompass/qa-user/${encodeURIComponent(f.name)}`); continue; }
    const r = await uploadToCloudinary(f, f.name || `screenshot-${i + 1}.png`);
    urls.push(r.url);
    onProgress?.(i + 1);
  }
  return urls;
}

export function createFeedback(body: {
  kind: FeedbackKind; title: string; details: string; screenshots: string[]; context: FeedbackContext;
}): Promise<CreateResult> {
  return call<CreateResult>('', { method: 'POST', body: JSON.stringify(body) });
}

export function listMine(teamId?: string | null): Promise<MineResult> {
  return call<MineResult>(`/mine${teamId ? `?team_id=${encodeURIComponent(teamId)}` : ''}`);
}

export function voteFeedback(id: number, on: boolean): Promise<{ item: FeedbackItem }> {
  return call<{ item: FeedbackItem }>(`/${id}/vote`, { method: 'POST', body: JSON.stringify({ on }) });
}

export function listAll(): Promise<{ items: FeedbackItem[] }> {
  return call<{ items: FeedbackItem[] }>('/admin');
}

export function setFeedbackStatus(id: number, status: FeedbackStatus): Promise<{ item: FeedbackItem }> {
  return call<{ item: FeedbackItem }>(`/${id}/status`, { method: 'POST', body: JSON.stringify({ status }) });
}

/**
 * Dev-only QA fixture (never in a production build): open the app with ?feedbackQa=1 to drive the sheet
 * against an in-memory server, so the signed-in flow can be checked in a browser without a real account.
 */
type QaHandler = (path: string, init: RequestInit) => Promise<unknown>;
let qaState: { items: FeedbackItem[]; seq: number } | null = null;
function qaFixture(): QaHandler | null {
  if (!import.meta.env.DEV || typeof window === 'undefined') return null;
  try {
    if (new URLSearchParams(window.location.search).get('feedbackQa') === '1') sessionStorage.setItem('cc-feedback-qa', '1');
    if (sessionStorage.getItem('cc-feedback-qa') !== '1') return null;
  } catch { return null; }
  if (!qaState) {
    const t = new Date().toISOString();
    qaState = { seq: 3, items: [
      { id: 1, kind: 'idea', title: 'Print the depth chart for the sideline', details: 'One page, big names.', status: 'planned', status_label: 'Planned', screenshots: [], team_id: 'qa-team', duplicate_of: null, created_at: t, votes: 3, voted: false, mine: false },
      { id: 2, kind: 'bug', title: 'Roster photo spins on upload', details: '', status: 'in_progress', status_label: 'In progress', screenshots: [], team_id: 'qa-team', duplicate_of: null, created_at: t, votes: 1, voted: false, mine: false },
      { id: 3, kind: 'praise', title: 'Game day view is great', details: '', status: 'shipped', status_label: 'Shipped', screenshots: [], team_id: 'qa-team', duplicate_of: null, created_at: t, votes: 1, voted: false, mine: true },
    ] };
  }
  const st = qaState;
  return async (path, init) => {
    const body = init.body ? JSON.parse(String(init.body)) : {};
    if (path === '' && init.method === 'POST') {
      st.seq += 1;
      const item: FeedbackItem = { id: st.seq, kind: body.kind, title: body.title, details: body.details, status: 'new', status_label: 'New', screenshots: body.screenshots, team_id: body.context?.team_id || null, duplicate_of: null, created_at: new Date().toISOString(), votes: 1, voted: false, mine: true };
      st.items.unshift(item);
      return { item, duplicate_of: null, card: 'created' };
    }
    const vote = path.match(/^\/(\d+)\/vote$/);
    if (vote) {
      const it = st.items.find((x) => x.id === Number(vote[1]));
      if (it && it.voted !== (body.on !== false)) { it.voted = body.on !== false; it.votes += it.voted ? 1 : -1; }
      return { item: it };
    }
    if (path === '/admin') return { items: st.items };
    const status = path.match(/^\/(\d+)\/status$/);
    if (status) {
      const it = st.items.find((x) => x.id === Number(status[1]));
      if (it) { it.status = body.status; it.status_label = STATUS_LABEL[body.status as FeedbackStatus]; }
      return { item: it };
    }
    return { mine: st.items.filter((x) => x.mine), team: st.items.filter((x) => !x.mine) };
  };
}

/** True while the dev-only QA fixture drives the API (lets the sheet open without a signed-in account). */
export function feedbackQaActive(): boolean {
  return qaFixture() !== null;
}
