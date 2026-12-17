import { Capacitor } from '@capacitor/core';
import { PushNotifications } from '@capacitor/push-notifications';
import { publicOrigin } from '@/lib/publicOrigin';
import { clearGameIntent, pathForPushAction, saveGameIntent } from '@/lib/gameIntent';

export type NativePushState = {
  phase: 'unsupported' | 'permission_needed' | 'denied' | 'connecting' | 'connected' | 'error';
  message: string;
  token?: string;
};

/** Hosts that are this app; a push link to any other host opens in the system browser. */
const APP_HOSTS = new Set(['coachcompass.engineware.ai', 'coachcompassai.lovable.app', 'localhost']);

let state: NativePushState = { phase: 'unsupported', message: 'CoachCompass push notifications initialized.' };
let currentToken = '';
let memberId = '';

/** Tell the platform which CoachCompass member owns this device, so trial and billing pushes reach only them. */
export async function linkPushToMember(id: string): Promise<void> {
  memberId = id;
  if (!Capacitor.isNativePlatform()) return;
  let token = currentToken;
  try {
    token = token || localStorage.getItem('coachcompass_apns_token') || '';
  } catch {
    /* storage blocked */
  }
  if (token) await registerToken(token);
}

/** The version this build was made from (vite define), so device rows show which build registered. */
function appVersion(): string {
  try {
    return typeof __APP_VERSION__ === 'string' && __APP_VERSION__ ? __APP_VERSION__ : 'unknown';
  } catch {
    return 'unknown';
  }
}

async function registerToken(value: string): Promise<void> {
  // Absolute: inside the app a relative URL hits the local webview (https://localhost), never the server.
  try {
    const r = await fetch(`${publicOrigin()}/api/v1/coach/push/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        token: value,
        bundle_id: 'ai.coachcompass.app',
        platform: 'ios',
        // TestFlight and App Store builds are signed with aps-environment production (ios-testflight.yml).
        environment: 'production',
        app_version: appVersion(),
        ...(memberId ? { label: `cc:${memberId}` } : {}),
      }),
    });
    // fetch only rejects on a network error; a 4xx/5xx from the server is a failed registration too.
    if (!r.ok) console.warn('[Push] Backend token registration refused:', r.status);
  } catch (err) {
    console.warn('[Push] Backend token registration deferred:', err);
  }
}

const BACKGROUND_SIGNALS = new Set(['reply', 'snooze', 'done']);

/** The signed link for a background lock-screen action, only on this app's own host. */
export function signalFor(data: { cc?: { signals?: Record<string, unknown> } }, actionId: string): string | null {
  if (!BACKGROUND_SIGNALS.has(actionId)) return null;
  const raw = data?.cc?.signals?.[actionId];
  if (typeof raw !== 'string') return null;
  try {
    const url = new URL(raw);
    return url.protocol === 'https:' && url.hostname === 'coachcompass.engineware.ai' ? url.href : null;
  } catch {
    return null;
  }
}

async function runSignal(url: string, text?: string): Promise<void> {
  const typed = (text || '').trim();
  try {
    await fetch(url, typed
      ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text: typed }) }
      : { method: 'GET' });
  } catch (err) {
    console.warn('[Push] Lock-screen action did not reach the server:', err);
  }
}

export function getNativePushState(): NativePushState {
  return state;
}

export async function initPushNotifications(): Promise<void> {
  if (!Capacitor.isNativePlatform()) {
    return;
  }

  try {
    let permStatus = await PushNotifications.checkPermissions();
    if (permStatus.receive === 'prompt') {
      permStatus = await PushNotifications.requestPermissions();
    }

    if (permStatus.receive !== 'granted') {
      state = { phase: 'denied', message: 'Notifications permission denied by user.' };
      console.warn('[Push] Push notifications permission not granted:', permStatus.receive);
      return;
    }

    state = { phase: 'connecting', message: 'Registering with Apple Push Notification service...' };

    await PushNotifications.addListener('registration', async ({ value }) => {
      console.log('[Push] Registered with APNs, device token:', value);
      currentToken = value;
      state = { phase: 'connected', message: 'Push notifications active.', token: value };
      
      try {
        localStorage.setItem('coachcompass_apns_token', value);
        
        await registerToken(value);
      } catch (err) {
        console.warn('[Push] Error handling token registration:', err);
      }
    });

    await PushNotifications.addListener('registrationError', (err) => {
      console.error('[Push] Registration error:', err);
      state = { phase: 'error', message: `Registration failed: ${err.error}` };
    });

    await PushNotifications.addListener('pushNotificationReceived', (notification) => {
      console.log('[Push] Push notification received in foreground:', notification);
    });

    await PushNotifications.addListener('pushNotificationActionPerformed', (action) => {
      console.log('[Push] Push notification action performed:', action.actionId, action.notification);
      // Whatever was tapped now, a game button tapped earlier and not carried out yet is thrown away first:
      // every path below (read aloud, a signed background action, a link) leaves nothing old waiting.
      clearGameIntent();

      // SILENCE any speech synthesis immediately whenever a notification is tapped or opened
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }

      // Voiceover NEVER auto-starts! ONLY speak if the user explicitly clicked the "read_aloud" action button.
      const isVoiceoverAction = ['read_aloud', 'read', 'speak'].includes(
        String(action.actionId || '').toLowerCase()
      );
      if (isVoiceoverAction) {
        const bodyText = action.notification?.body || action.notification?.title || '';
        if (bodyText && typeof window !== 'undefined' && 'speechSynthesis' in window) {
          import('sonner').then(({ toast }) => {
            toast.info('Voiceover reading alert', {
              id: 'coach-voiceover',
              duration: 25000,
              action: {
                label: 'Stop',
                onClick: () => {
                  window.speechSynthesis.cancel();
                  toast.dismiss('coach-voiceover');
                },
              },
            });
          }).catch(() => {});

          const utterance = new SpeechSynthesisUtterance(bodyText);
          utterance.onend = () => {
            import('sonner').then(({ toast }) => toast.dismiss('coach-voiceover')).catch(() => {});
          };
          window.speechSynthesis.speak(utterance);
        }
      }

      const data = action.notification?.data || {};
      // Coach Moments (2026-11-10): Reply, Snooze and Mark done from the lock screen run their signed link in
      // the background and stay out of the app, the same as inside the long-press card.
      const signal = signalFor(data, String(action.actionId || ''));
      if (signal) {
        void runSignal(signal, action.inputValue);
        return;
      }
      // Game reminder buttons (Start Game, Stop Game, Pause or Resume Recording, Whiteboard): the tap is noted and
      // the app opens the screen that carries it out. A push button cannot act inside the app by itself.
      saveGameIntent(action.actionId, data.cc?.game);
      const buttonPath = pathForPushAction(action.actionId);
      // The server puts the link under cc (mycdb send_apns); top level is the older shape.
      const targetUrl = buttonPath || data.cc?.click_url || data.url || data.click_url;
      if (targetUrl) {
        if (targetUrl.startsWith('/')) {
          window.location.pathname = targetUrl;
        } else {
          try {
            const parsed = new URL(targetUrl);
            if (APP_HOSTS.has(parsed.hostname)) {
              window.location.pathname = parsed.pathname;
            } else {
              // Another site (Apple, the hub) opens in the system browser. Routing its path inside
              // the app showed the CoachCompass 404 page (owner report 2026-11-09).
              void import('@capacitor/browser')
                .then(({ Browser }) => Browser.open({ url: parsed.href }))
                .catch(() => { window.open(parsed.href, '_blank'); });
            }
          } catch {
            // ignore
          }
        }
      }
    });

    await PushNotifications.register();
  } catch (err) {
    console.error('[Push] Failed to initialize push notifications:', err);
    state = { phase: 'error', message: err instanceof Error ? err.message : String(err) };
  }
}
