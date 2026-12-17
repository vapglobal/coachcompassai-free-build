import { FunctionsHttpError } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';

export type GoogleConnectorId = 'google_mail' | 'google_calendar' | 'google_docs';
export const GOOGLE_CONNECTORS: Array<{ id: GoogleConnectorId; label: string; what: string }> = [
  { id: 'google_mail', label: 'Gmail', what: 'Team emails show up here, matched to your team.' },
  { id: 'google_calendar', label: 'Google Calendar', what: 'Practices and games on your calendar sync in; moves and cancellations alert you.' },
  { id: 'google_docs', label: 'Google Docs', what: 'Send a practice plan to a Google Doc in your account.' },
];

export async function callFn<T>(name: string, body: unknown): Promise<T> {
  const { data, error } = await supabase.functions.invoke(name, { body });
  if (error) {
    const details = error instanceof FunctionsHttpError ? await error.context.text() : error.message;
    let msg = details;
    try { const j = JSON.parse(details); msg = j.message ?? j.error ?? details; } catch { /* plain text */ }
    throw new Error(typeof msg === 'string' ? msg : 'Request failed');
  }
  return data as T;
}

function waitForOAuth(popup: Window, connectorId: string) {
  return new Promise<void>((resolve, reject) => {
    let poll: number | undefined;
    const cleanup = () => { window.removeEventListener('message', onMessage); if (poll !== undefined) window.clearInterval(poll); };
    const onMessage = (e: MessageEvent) => {
      const type = e.data?.type;
      if (e.origin !== window.location.origin || e.source !== popup || e.data?.connectorId !== connectorId
        || (type !== 'appUserConnectorOAuthComplete' && type !== 'appUserConnectorOAuthFailed')) return;
      cleanup();
      if (type === 'appUserConnectorOAuthComplete') { resolve(); return; }
      popup.close();
      reject(new Error(e.data?.reason ?? 'Connection did not finish.'));
    };
    window.addEventListener('message', onMessage);
    poll = window.setInterval(() => { if (popup.closed) { cleanup(); reject(new Error('The sign-in window closed before finishing.')); } }, 500);
  });
}

/** One-time Google sign-in for this account in a popup. Must be called from a click. */
export async function connectGoogle(connectorId: GoogleConnectorId) {
  const popup = window.open('', 'coachcompass-oauth', 'width=600,height=720');
  if (!popup) throw new Error('Popup blocked. Allow popups and try again.');
  try {
    sessionStorage.setItem('coachcompass:oauth-connector', connectorId);
    const { authorizationUrl } = await callFn<{ authorizationUrl: string }>('google-connect', { action: 'start', connectorId, origin: window.location.origin });
    const done = waitForOAuth(popup, connectorId);
    popup.location.href = authorizationUrl;
    await done;
  } catch (e) { popup.close(); throw e; }
}
