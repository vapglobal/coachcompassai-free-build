// "Sign in with Face ID": prove it is the coach, then trade the saved refresh token for a session.
// Also the two kinds of sign-out, because what happens to the saved sign-in depends on which one it is.
import { supabase } from '@/integrations/supabase/client';
import {
  clearStoredSession, forgetPrompted, getStoredUserId, isBiometricPlatform, maskEmail, storeSession,
  unlockRefreshToken, verifyBiometric,
} from '@/lib/biometricAuth';

export type BiometricSignInResult =
  | { status: 'ok' }
  /** The coach closed the sheet, or the Keychain was interrupted. The saved sign-in is kept. */
  | { status: 'cancelled'; message: string }
  /** No connection. The saved sign-in is kept. */
  | { status: 'offline'; message: string }
  /** The check failed. The saved sign-in was removed. */
  | { status: 'failed'; message: string }
  /** The saved sign-in is no longer valid. It was removed. */
  | { status: 'expired'; message: string };

function isNetworkError(error: { name?: string; status?: number } | null): boolean {
  if (!error) return false;
  return error.name === 'AuthRetryableFetchError' || error.status === 0 || (typeof error.status === 'number' && error.status >= 500);
}

export async function signInWithBiometrics(label: string): Promise<BiometricSignInResult> {
  const owner = await getStoredUserId();
  if (!owner) {
    return { status: 'expired', message: 'No saved sign-in on this phone. Sign in with your email and password.' };
  }

  const unlocked = await unlockRefreshToken('Sign in to CoachCompass');
  if (unlocked.status === 'cancelled') {
    return { status: 'cancelled', message: `${capitalize(label)} was cancelled. Try again, or sign in below.` };
  }
  if (unlocked.status === 'unreadable') {
    return { status: 'cancelled', message: `${capitalize(label)} could not open the saved sign-in just now. Try again, or sign in below.` };
  }
  if (unlocked.status === 'missing') {
    await clearStoredSession();
    forgetPrompted(owner);
    return { status: 'expired', message: 'Your saved sign-in is gone. Sign in below and it will be offered again.' };
  }
  if (unlocked.status !== 'ok') {
    await clearStoredSession();
    forgetPrompted(owner);
    return {
      status: 'failed',
      message: `${capitalize(label)} could not confirm it is you, so the saved sign-in was removed. Sign in below; you can turn ${label} back on afterwards.`,
    };
  }

  let result: Awaited<ReturnType<typeof supabase.auth.refreshSession>>;
  try {
    result = await supabase.auth.refreshSession({ refresh_token: unlocked.token });
  } catch (err) {
    console.warn('[Biometric] Session restore threw:', (err as Error)?.message);
    return { status: 'offline', message: 'No connection. Try again when you are back online.' };
  }

  const { data, error } = result;
  if (error || !data?.session) {
    if (isNetworkError(error)) {
      return { status: 'offline', message: 'No connection. Try again when you are back online.' };
    }
    // Revoked ("Sign out everywhere", a password change on another device) or expired.
    await clearStoredSession();
    forgetPrompted(owner);
    return { status: 'expired', message: 'Your saved sign-in expired. Sign in below and it will be offered again.' };
  }

  // Supabase issued a new refresh token; the old one is now spent. Save the new one.
  await storeSession(data.session.user.id, data.session.refresh_token, maskEmail(data.session.user.email));
  return { status: 'ok' };
}

/**
 * Turns Face ID on for the coach who is signed in: confirm with the OS sheet first (this is also
 * where iOS asks for Face ID permission), then save the current refresh token.
 */
export async function enableBiometrics(userId: string, label: string): Promise<'ok' | 'cancelled' | 'failed'> {
  const verified = await verifyBiometric(`Confirm it is you to turn on ${label}`);
  if (verified === 'cancelled') return 'cancelled';
  if (verified !== 'ok') return 'failed';
  try {
    const { data } = await supabase.auth.getSession();
    const session = data?.session;
    if (!session || session.user.id !== userId || !session.refresh_token) return 'failed';
    return (await storeSession(userId, session.refresh_token, maskEmail(session.user.email))) ? 'ok' : 'failed';
  } catch {
    return 'failed';
  }
}

// ------------------------------------------------------------------ signing out

/**
 * How this phone was signed out.
 * - kept: Face ID sign-in stays on the phone. Nothing was sent to the server, because any server
 *   sign-out (even "this session only") destroys the session's refresh tokens, and the saved
 *   sign-in is one of them.
 * - plain: no saved sign-in for this coach; this session alone was ended on the server.
 */
export type DeviceSignOut = 'kept' | 'plain';

type LocalSessionRemover = { _removeSession?: () => Promise<void> };

/**
 * An ordinary "Sign out". Other devices stay signed in either way.
 *
 * With Face ID sign-in on for this coach, the session is removed from this phone only and the
 * saved refresh token stays valid behind the biometric check, so the sign-in screen can offer
 * "Sign in with Face ID". Without it, this session is ended on the server (scope "local").
 */
export async function signOutThisDevice(): Promise<DeviceSignOut> {
  if (isBiometricPlatform()) {
    try {
      const owner = await getStoredUserId();
      const session = owner ? (await supabase.auth.getSession()).data?.session ?? null : null;
      // The client's own "forget the session on this device" step: clears storage and announces
      // SIGNED_OUT without calling the server. Checked for by name because it is not part of the
      // documented surface (src/test/biometricTokenStore.test.ts fails if an upgrade removes it).
      const removeLocal = (supabase.auth as unknown as LocalSessionRemover)._removeSession;
      if (owner && session && session.user.id === owner && session.refresh_token && typeof removeLocal === 'function') {
        // The saved copy must be the newest token before the only other copy is deleted.
        const saved = await storeSession(owner, session.refresh_token, maskEmail(session.user.email));
        if (saved) {
          await removeLocal.call(supabase.auth);
          return 'kept';
        }
      }
      if (owner && session && session.user.id === owner) {
        // Could not keep it safely: the server sign-out below kills the saved token, so remove it.
        await clearStoredSession();
        forgetPrompted(owner);
      }
    } catch (err) {
      console.warn('[Biometric] Sign-out fell back to the plain path:', (err as Error)?.message);
    }
  }
  try {
    await supabase.auth.signOut({ scope: 'local' });
  } catch (err) {
    console.warn('[Auth] Sign-out request failed:', (err as Error)?.message);
  }
  return 'plain';
}

/**
 * "Sign out everywhere": ends every session of this coach on the server (all phones, tablets and
 * browsers) and removes the saved Face ID sign-in from this phone. This is the answer to a lost
 * phone, used from any other device. Needs a connection; offline it does nothing and says so.
 */
export async function signOutEverywhere(): Promise<{ error: Error | null; signedOut: boolean }> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return { signedOut: false, error: new Error('You are offline. Signing out everywhere needs a connection. Nothing was changed.') };
  }
  const owner = await getStoredUserId();
  await clearStoredSession();
  forgetPrompted(owner);
  try {
    const { error } = await supabase.auth.signOut({ scope: 'global' });
    if (error) {
      return { signedOut: true, error: new Error('This device is signed out, but the server could not be reached, so other devices may still be signed in. Sign in and try again.') };
    }
    return { signedOut: true, error: null };
  } catch {
    // Make sure this device at least is signed out before saying so.
    await supabase.auth.signOut({ scope: 'local' }).catch(() => undefined);
    return { signedOut: true, error: new Error('This device is signed out, but the server could not be reached, so other devices may still be signed in. Sign in and try again.') };
  }
}

export function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}
