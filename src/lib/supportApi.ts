import { supabase } from '@/integrations/supabase/client';
import { publicOrigin } from '@/lib/publicOrigin';
import { feedbackQaActive } from '@/lib/feedbackApi';

/**
 * Wayfinder, the EngineWare support module (phase 1 pilot): the CoachCompass Help launcher talks to
 * /v1/support/coachcompass/* on the EngineWare platform API through this site's /api proxy, with the member's
 * Supabase token as the Bearer. Answers come only from approved help articles, with citations.
 * Override with VITE_SUPPORT_API_BASE (local dev can point it at https://coachcompass.engineware.ai/api/...).
 */
export const SUPPORT_TENANT = 'coachcompass';

export interface Citation { slug: string; title: string; version?: string }
export interface SupportMessage {
  id: number;
  author: 'user' | 'assistant' | 'owner' | 'system';
  body_md: string;
  ladder: string | null;
  citations: Citation[];
  attachments: string[];
  blocked_reasons: string[];
  helpful: boolean | null;
  confidence: number | null;
  created_at: string;
}
export interface Conversation {
  id: number;
  title: string;
  status: 'open' | 'answered' | 'escalated' | 'owner_replied' | 'closed';
  status_label: string;
  lane: string;
  created_at: string;
  updated_at: string;
  messages?: SupportMessage[];
  preview?: string;
  last_author?: string | null;
  subject?: string;
}
export interface ArticleCard { slug: string; title: string; category: string; summary: string; updated: string; version: string }
export interface Article extends ArticleCard { body_md: string; verified_sha: string }
export interface SupportConfig {
  tenant: string; product_name: string; assistant_name: string; help_center_name: string; help_path: string;
  disclosure: string; launcher: { tabs?: string[]; hide_on_paths?: string[] };
  limits: { question_chars: number }; attachments: { max: number };
}
export interface AskResult { conversation: Conversation; blocked: boolean; blocked_reasons: string[]; safeguarding: boolean }

export class SupportError extends Error {
  constructor(message: string, public status: number, public disclosure?: string) { super(message); }
}

export function supportApiBase(): string {
  const raw = (import.meta.env?.VITE_SUPPORT_API_BASE as string | undefined)?.trim();
  return (raw || `${publicOrigin()}/api/v1/support/${SUPPORT_TENANT}`).replace(/\/+$/, '');
}

async function token(): Promise<string> {
  const { data } = await supabase.auth.getSession();
  const t = data?.session?.access_token;
  if (!t) throw new SupportError('Sign in to use Help.', 401);
  return t;
}

async function call<T>(path: string, init: RequestInit = {}): Promise<T> {
  const qa = qaFixture();
  if (qa) return qa(path, init) as Promise<T>;
  const t = await token();
  let r: Response;
  try {
    r = await fetch(`${supportApiBase()}${path}`, {
      ...init,
      headers: { Accept: 'application/json', 'Content-Type': 'application/json', Authorization: `Bearer ${t}`, ...(init.headers || {}) },
    });
  } catch {
    throw new SupportError('No connection. Your text is still here; try again.', 0);
  }
  if (!r.ok) {
    let detail: unknown = '';
    try { detail = (await r.json())?.detail || ''; } catch { /* not JSON */ }
    if (r.status === 428 && detail && typeof detail === 'object') {
      throw new SupportError('Please read this first.', 428, String((detail as { disclosure?: string }).disclosure || ''));
    }
    const msg = r.status === 401 ? 'Sign in to use Help.'
      : r.status === 429 ? 'You have asked a lot just now. Try again in a little while.'
      : r.status === 503 ? 'Help is not available right now. Try again later.'
      : (typeof detail === 'string' && detail) || `Help answered ${r.status}. Try again.`;
    throw new SupportError(msg, r.status);
  }
  return (await r.json()) as T;
}

export const getConfig = () => call<SupportConfig>('/config');
export const listArticles = (q = '') => call<{ articles: ArticleCard[] }>(`/articles${q.trim() ? `?q=${encodeURIComponent(q.trim())}` : ''}`);
export const getArticle = (slug: string) => call<{ article: Article }>(`/articles/${encodeURIComponent(slug)}`);
export const ask = (question: string, conversationId: number | null, ackAi: boolean) =>
  call<AskResult>('/ask', { method: 'POST', body: JSON.stringify({ question, conversation_id: conversationId, ack_ai: ackAi }) });
export const listConversations = () => call<{ conversations: Conversation[]; ai_disclosure_acknowledged: boolean }>('/conversations');
export const getConversation = (id: number) => call<{ conversation: Conversation }>(`/conversations/${id}`);
export const deleteConversation = (id: number) => call<{ deleted: number }>(`/conversations/${id}`, { method: 'DELETE' });
export const rateMessage = (id: number, helpful: boolean) =>
  call<{ message_id: number; helpful: boolean }>(`/messages/${id}/helpful`, { method: 'POST', body: JSON.stringify({ helpful }) });
export const escalate = (id: number, note: string, attachments: string[]) =>
  call<{ conversation: Conversation; card: string }>(`/conversations/${id}/escalate`, { method: 'POST', body: JSON.stringify({ note, attachments }) });
export const adminList = () => call<{ conversations: Conversation[]; spend: Record<string, number>; today: Record<string, unknown> }>('/admin/conversations');
export const adminReply = (id: number, text: string) =>
  call<{ conversation: Conversation }>(`/admin/conversations/${id}/reply`, { method: 'POST', body: JSON.stringify({ text }) });
export const adminStatus = (id: number, status: Conversation['status']) =>
  call<{ conversation: Conversation }>(`/admin/conversations/${id}/status`, { method: 'POST', body: JSON.stringify({ status }) });

/**
 * Dev-only QA fixture (never in a production build): active with the feedback QA flag (?feedbackQa=1), so the
 * signed-in launcher can be checked in a browser without a real account or the platform API.
 */
type QaHandler = (path: string, init: RequestInit) => Promise<unknown>;
let qa: { convs: Conversation[]; ack: boolean; seq: number } | null = null;
const QA_ARTICLES: Article[] = [
  { slug: 'delete-your-account', title: 'Delete your account', category: 'Account', summary: 'Permanently delete your CoachCompass account from Settings.', updated: '2026-11-10', version: 'qa', verified_sha: 'qa',
    body_md: '1. Open **Settings**.\n2. Scroll to **Delete account** and tap **Delete account…**.\n3. Type `DELETE`, then tap **Delete my account**.\n\nSee [Cancel or manage your subscription](/help/cancel-subscription).' },
  { slug: 'cancel-subscription', title: 'Cancel or manage your subscription', category: 'Billing', summary: 'Cancel on the web or through your Apple ID.', updated: '2026-11-10', version: 'qa', verified_sha: 'qa',
    body_md: '**On the web:** open **Billing** and tap **Manage or cancel subscription**.\n\n**On iPhone:** Settings > your name > **Subscriptions** > CoachCompass.' },
];
function qaFixture(): QaHandler | null {
  if (!import.meta.env.DEV || !feedbackQaActive()) return null;
  if (!qa) qa = { convs: [], ack: false, seq: 0 };
  const st = qa;
  const now = () => new Date().toISOString();
  const msg = (author: SupportMessage['author'], body_md: string, extra: Partial<SupportMessage> = {}): SupportMessage => ({
    id: ++st.seq, author, body_md, ladder: null, citations: [], attachments: [], blocked_reasons: [], helpful: null, confidence: null, created_at: now(), ...extra,
  });
  return async (path, init) => {
    const body = init.body ? JSON.parse(String(init.body)) : {};
    if (path === '/config') return { tenant: 'coachcompass', product_name: 'CoachCompass', assistant_name: 'CoachCompass Assist', help_center_name: 'Help', help_path: '/help', launcher: { tabs: ['ask', 'help', 'history', 'requests'] }, limits: { question_chars: 1200 }, attachments: { max: 3 }, disclosure: 'You are chatting with an AI assistant, not a person. It answers only from CoachCompass help articles. Do not type players’ names, ages or health details.' };
    if (path.startsWith('/articles/')) return { article: QA_ARTICLES.find((a) => a.slug === decodeURIComponent(path.slice(10))) ?? QA_ARTICLES[0] };
    if (path.startsWith('/articles')) return { articles: QA_ARTICLES };
    if (path === '/conversations') return { conversations: st.convs, ai_disclosure_acknowledged: st.ack };
    if (path === '/ask') {
      if (!st.ack && !body.ack_ai) throw new SupportError('Please read this first.', 428, 'You are chatting with an AI assistant, not a person.');
      st.ack = true;
      let c = st.convs.find((x) => x.id === body.conversation_id);
      if (!c) { c = { id: st.convs.length + 1, title: body.question.slice(0, 80), status: 'answered', status_label: 'Answered', lane: 'support', created_at: now(), updated_at: now(), messages: [] }; st.convs.unshift(c); }
      const blocked = /[A-Z][a-z]+ [A-Z][a-z]+/.test(body.question.slice(1));
      c.messages!.push(msg('user', blocked ? body.question.replace(/[A-Z][a-z]+ [A-Z][a-z]+/, '[name]') : body.question));
      c.messages!.push(blocked
        ? msg('assistant', 'I did not send this to the AI because it looks like it includes what looks like a person’s name. Please ask again without names or personal details.', { ladder: 'blocked' })
        : msg('assistant', '1. Open **Settings**.\n2. Scroll to **Delete account** and tap **Delete account…**.\n3. Type `DELETE`, then tap **Delete my account**.', { ladder: 'cheap', confidence: 0.9, citations: [{ slug: 'delete-your-account', title: 'Delete your account' }] }));
      return { conversation: c, blocked, blocked_reasons: blocked ? ['unknown_name'] : [], safeguarding: false };
    }
    const one = path.match(/^\/conversations\/(\d+)(\/escalate)?$/);
    if (one) {
      const c = st.convs.find((x) => x.id === Number(one[1]))!;
      if (one[2]) { c.messages!.push(msg('system', 'Sent to the CoachCompass team. A person will reply in this conversation.', { ladder: 'escalated' })); c.status = 'escalated'; c.status_label = 'Waiting for the team'; return { conversation: c, card: 'created' }; }
      if (init.method === 'DELETE') { st.convs = st.convs.filter((x) => x !== c); return { deleted: c.id }; }
      return { conversation: c };
    }
    const rate = path.match(/^\/messages\/(\d+)\/helpful$/);
    if (rate) return { message_id: Number(rate[1]), helpful: body.helpful };
    if (path === '/admin/conversations') return { conversations: st.convs, spend: { global_today_usd: 0.0123, tenant_today_usd: 0.0123, global_ceiling_usd: 3, tenant_cap_usd: 2 }, today: {} };
    const reply = path.match(/^\/admin\/conversations\/(\d+)\/(reply|status)$/);
    if (reply) {
      const c = st.convs.find((x) => x.id === Number(reply[1]))!;
      if (reply[2] === 'reply') { c.messages!.push(msg('owner', body.text)); c.status = 'owner_replied'; c.status_label = 'The team replied'; } else { c.status = body.status; }
      return { conversation: c };
    }
    return {};
  };
}
