/** Shared OAuth callback contract. Provider launch/scopes remain owned by each app's auth broker. */
type SessionResult = { data?: { session?: { access_token?: string; user?: { id?: string } } | null }; error?: unknown };
type SessionAuth = {
  setSession(tokens: { access_token: string; refresh_token: string }): Promise<SessionResult>;
  exchangeCodeForSession(code: string): Promise<SessionResult>;
};
export type NativeAuthResult = 'ignored' | 'signed-in' | 'error';
export const NATIVE_AUTH_RECOVERY = 'Sign-in could not be completed. Please try again, or sign in with your email.';
type AttemptStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
const ATTEMPT_TTL_MS = 10 * 60 * 1000;
export const NATIVE_AUTH_ATTEMPT_PARAM = 'ew_native_state';
const attemptKey = (callbackUrl: string) => 'engineware:native-auth-attempt:' + callbackUrl;

/** Persist only unpredictable launch intent, never tokens. The HTTPS bridge retains this redirect query. */
export function beginNativeAuthAttempt(options: { callbackUrl: string; bridgeUrl: string; storage: AttemptStorage }) {
  const bytes = new Uint8Array(32);
  // No Math.random fallback: inability to create or persist strong state must stop OAuth launch.
  globalThis.crypto.getRandomValues(bytes);
  const nonce = Array.from(bytes, (value) => value.toString(16).padStart(2, '0')).join('');
  const now = Date.now();
  options.storage.setItem(attemptKey(options.callbackUrl), JSON.stringify({ nonce, createdAt: now, expiresAt: now + ATTEMPT_TTL_MS }));
  const redirect = new URL(options.bridgeUrl);
  redirect.searchParams.set(NATIVE_AUTH_ATTEMPT_PARAM, nonce);
  return { nonce, redirectUri: redirect.href };
}

/** A late dismiss event must never cancel a newer launch attempt. */
export function cancelNativeAuthAttempt(storage: AttemptStorage, callbackUrl: string, nonce: string) {
  try {
    const pending = JSON.parse(storage.getItem(attemptKey(callbackUrl)) || 'null');
    if (pending?.nonce === nonce) storage.removeItem(attemptKey(callbackUrl));
  } catch { /* No session can be established while storage is unavailable. */ }
}

function consumeAttempt(storage: AttemptStorage, callbackUrl: string, parsed: URL): boolean {
  try {
    const key = attemptKey(callbackUrl), pending = JSON.parse(storage.getItem(key) || 'null'), now = Date.now();
    if (!pending || !/^[0-9a-f]{64}$/.test(pending.nonce) || !Number.isFinite(pending.createdAt) ||
        !Number.isFinite(pending.expiresAt) || pending.createdAt > now || pending.expiresAt <= now ||
        pending.expiresAt - pending.createdAt !== ATTEMPT_TTL_MS) {
      storage.removeItem(key); return false;
    }
    const values = parsed.searchParams.getAll(NATIVE_AUTH_ATTEMPT_PARAM);
    if (values.length !== 1 || values[0] !== pending.nonce) return false;
    // Synchronous single-use consumption precedes Browser.close and token exchange, including concurrent OS deliveries.
    storage.removeItem(key);
    return true;
  } catch { return false; }
}

export async function completeNativeAuthUrl(url: string, options: {
  callbackUrl: string; attemptStorage: AttemptStorage; auth: SessionAuth; closeBrowser: () => Promise<unknown>;
}): Promise<NativeAuthResult> {
  let parsed: URL, expected: URL;
  try { parsed = new URL(url); expected = new URL(options.callbackUrl); } catch { return 'ignored'; }
  // Custom schemes have opaque "null" origins: compare every routing component explicitly.
  if (parsed.protocol !== expected.protocol || parsed.host !== expected.host || parsed.pathname !== expected.pathname ||
      parsed.username || parsed.password) return 'ignored';
  const hash = new URLSearchParams(parsed.hash.replace(/^#/, ''));
  const pick = (key: string) => hash.get(key) ?? parsed.searchParams.get(key);
  if (!['access_token', 'refresh_token', 'code', 'error', 'error_description'].some((key) => pick(key) !== null)) return 'ignored';
  try {
    // Capacitor retains lastURL across WebView reloads. Keep only a digest, never the callback's tokens.
    const digest = await globalThis.crypto.subtle.digest('SHA-256', new TextEncoder().encode(parsed.href));
    const fingerprint = Array.from(new Uint8Array(digest), (value) => value.toString(16).padStart(2, '0')).join('');
    const handledKey = attemptKey(options.callbackUrl) + ':handled';
    if (options.attemptStorage.getItem(handledKey) === fingerprint) return 'ignored';
    options.attemptStorage.setItem(handledKey, fingerprint);
  } catch { return 'error'; }
  if (!consumeAttempt(options.attemptStorage, options.callbackUrl, parsed)) return 'error';
  try { await options.closeBrowser(); } catch { /* Browser may already have dismissed. */ }
  // Do not log provider text, callback URLs, tokens, or exception messages.
  if (pick('error') || pick('error_description')) return 'error';
  try {
    const access = pick('access_token'), refresh = pick('refresh_token'), code = pick('code');
    let result: SessionResult;
    if (access && refresh) result = await options.auth.setSession({ access_token: access, refresh_token: refresh });
    else if (code && !access && !refresh) result = await options.auth.exchangeCodeForSession(code);
    else return 'error';
    // A transport success without an authenticated session must never navigate into the member app.
    return !result.error && result.data?.session?.access_token && result.data.session.user?.id ? 'signed-in' : 'error';
  } catch { return 'error'; }
}

/** Register warm callbacks before reading the cold-start URL; deduplicate overlapping OS delivery. */
export async function registerNativeAuthCallbacks(app: {
  addListener(event: 'appUrlOpen', handler: (event: { url: string }) => void): Promise<unknown>;
  getLaunchUrl(): Promise<{ url?: string } | undefined>;
}, handle: (url: string) => Promise<unknown>): Promise<void> {
  const pending = new Map<string, Promise<unknown>>();
  const consume = (url: string) => {
    if (!pending.has(url)) {
      const task = Promise.resolve().then(() => handle(url)).finally(() => pending.delete(url));
      pending.set(url, task);
    }
    return pending.get(url)!;
  };
  await app.addListener('appUrlOpen', ({ url }) => { void consume(url).catch(() => {}); });
  const launch = await app.getLaunchUrl();
  if (launch?.url) await consume(launch.url);
}
