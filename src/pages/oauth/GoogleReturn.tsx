import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';

/** Popup landing page after Google sign-in: trades the one-time code, then tells the app. */
export default function GoogleReturn() {
  const [message, setMessage] = useState('Finishing connection...');
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const connectorId = params.get('connector_id') ?? window.opener?.sessionStorage?.getItem?.('coachcompass:oauth-connector') ?? '';
    const notify = (type: 'appUserConnectorOAuthComplete' | 'appUserConnectorOAuthFailed', reason?: string) => {
      window.opener?.postMessage({ type, connectorId, reason }, window.location.origin);
      if (!reason) window.close();
    };
    if (params.get('success') !== 'true') { setMessage(params.get('error') ?? 'Sign-in did not finish.'); notify('appUserConnectorOAuthFailed'); window.close(); return; }
    const code = params.get('code');
    if (!code) {
      const reason = params.get('offline_access_allowed') === 'false'
        ? 'This connection cannot be used yet: a workspace admin must turn on offline access for the Google client.'
        : 'Sign-in finished without a code.';
      setMessage(reason); notify('appUserConnectorOAuthFailed', reason); return;
    }
    void supabase.functions.invoke('google-connect', { body: { action: 'complete', connectorId, code } })
      .then(({ error }) => { if (error) throw error; notify('appUserConnectorOAuthComplete'); })
      .catch(() => { setMessage('Could not finish the connection.'); notify('appUserConnectorOAuthFailed'); window.close(); });
  }, []);
  return <main className="flex min-h-screen items-center justify-center p-6"><p className="text-lg font-semibold">{message}</p></main>;
}
