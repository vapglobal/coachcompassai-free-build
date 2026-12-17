// Face ID / Touch ID / Android fingerprint: device check, the OS prompt, and the saved sign-in.
//
// What is saved, and where (docs/implementations/FACE_ID_SIGN_IN_AND_UNLOCK_2026-11-11.md):
//   - iOS Keychain / Android Keystore-encrypted storage, through @capgo/capacitor-native-biometric:
//       the Supabase refresh token, the id of the coach it belongs to, and a masked label for
//       that account ("c•••@example.com": first letter and domain only). Nothing else.
//       (iOS hardware protection of the token item is built but switched off: IOS_HARDWARE_PROTECTION.)
//   - localStorage: the lock timer choice, which coaches were already asked, and when the app
//       last went to the background. No token, no password.
//   - Never saved anywhere by this code: the password, the access token, the full email address.
//   - An ordinary sign-out keeps the saved sign-in, so the coach can glance and be back in.
//       "Use a different account", the Settings switch and "Sign out everywhere" remove it.
//
// On the web (and in demo mode) every function here is a no-op that reports "not available".
// The plugin's own web build is a pretend implementation that always says yes, so it is never
// loaded unless Capacitor reports a real native platform.
import { Capacitor } from '@capacitor/core';
import { DEFAULT_LOCK_AFTER, parseLockAfter, type LockAfter } from '@/lib/biometricLock';

export type BiometryKind = 'face-id' | 'touch-id' | 'fingerprint' | 'face-unlock' | 'biometrics';

export interface BiometricSupport {
  /** A biometric is enrolled and usable on this device. Always false on the web. */
  available: boolean;
  kind: BiometryKind;
  /** Wording for buttons: "Sign in with {label}", "Turn on {label}". */
  label: string;
}

export type VerifyResult = 'ok' | 'cancelled' | 'failed' | 'unavailable';

/**
 * Reading the saved refresh token after the OS confirmed the coach.
 * - missing: nothing readable is saved any more.
 * - unreadable: the Keychain did not answer for a reason that is not a "no" (the app was
 *   interrupted, for one). The saved sign-in is kept.
 */
export type UnlockTokenResult =
  | { status: 'ok'; token: string }
  | { status: 'cancelled' | 'failed' | 'unavailable' | 'missing' | 'unreadable' };

const UNSUPPORTED: BiometricSupport = { available: false, kind: 'biometrics', label: 'biometrics' };

const LABELS: Record<BiometryKind, string> = {
  'face-id': 'Face ID',
  'touch-id': 'Touch ID',
  fingerprint: 'fingerprint',
  'face-unlock': 'face unlock',
  biometrics: 'biometrics',
};

// Secure-storage keys (Keychain account names / Keystore aliases).
export const TOKEN_KEY = 'coachcompass.session.refresh';
export const OWNER_KEY = 'coachcompass.session.owner';
export const LABEL_KEY = 'coachcompass.session.label';

/**
 * OFF for now. iOS keeps the read path already proven on a real phone: the OS
 * sheet (Face ID, with the phone passcode as fallback), then a plain Keychain read.
 *
 * Turn ON in a later build, after a device test, to make the iOS token item carry Keychain access
 * control (any enrolled Face ID / Touch ID): the operating system, not app code, then refuses to
 * hand it over without the biometric check, and sign-in has no passcode fallback. Writing needs no
 * prompt on iOS. Android is never affected: a protected item there needs a fingerprint prompt on
 * every write, and the token is rewritten about hourly.
 */
export const IOS_HARDWARE_PROTECTION = false;
let iosHardwareProtection: boolean = IOS_HARDWARE_PROTECTION;

/** Test hook: exercise the hardened iOS path while the constant above is off. */
export function setIosHardwareProtectionForTests(on: boolean): void {
  iosHardwareProtection = on;
}

function hardwareProtected(): boolean {
  if (!iosHardwareProtection) return false;
  try { return Capacitor.getPlatform() === 'ios'; } catch { return false; }
}

/**
 * The only form of the email address this feature keeps: first letter and domain
 * ("c•••@example.com"). Enough for a coach to recognise the account, not enough to expose it on a
 * shared screen. Returns '' for anything that is not an email address.
 */
export function maskEmail(email: string | null | undefined): string {
  const value = (email ?? '').trim().toLowerCase();
  const at = value.lastIndexOf('@');
  if (at < 1 || at === value.length - 1 || /\s/.test(value)) return '';
  return `${value.charAt(0)}•••@${value.slice(at + 1)}`;
}

// localStorage keys: settings only, never a secret.
const LS_ENABLED_UID = 'coachcompass:biometric:enabled-uid';
const LS_LOCK_AFTER = 'coachcompass:biometric:lock-after';
const LS_PROMPTED = 'coachcompass:biometric:prompted';
const LS_BACKGROUNDED_AT = 'coachcompass:biometric:backgrounded-at';

/** True only inside the iOS or Android app. */
export function isBiometricPlatform(): boolean {
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

async function plugin() {
  return import('@capgo/capacitor-native-biometric');
}

function lsGet(key: string): string | null {
  try { return localStorage.getItem(key); } catch { return null; }
}
function lsSet(key: string, value: string | null): void {
  try {
    if (value === null) localStorage.removeItem(key); else localStorage.setItem(key, value);
  } catch { /* storage blocked: settings just do not persist */ }
}

// ------------------------------------------------------------------ device check

/** What this device can do. Never throws; the web and any plugin error report "not available". */
export async function getBiometricSupport(): Promise<BiometricSupport> {
  if (!isBiometricPlatform()) return UNSUPPORTED;
  try {
    const { NativeBiometric, BiometryType } = await plugin();
    const result = await NativeBiometric.isAvailable({ useFallback: false });
    let kind: BiometryKind = 'biometrics';
    switch (result.biometryType) {
      case BiometryType.FACE_ID: kind = 'face-id'; break;
      case BiometryType.TOUCH_ID: kind = 'touch-id'; break;
      case BiometryType.FINGERPRINT: kind = 'fingerprint'; break;
      case BiometryType.FACE_AUTHENTICATION: kind = 'face-unlock'; break;
      default: kind = 'biometrics';
    }
    return { available: Boolean(result.isAvailable), kind, label: LABELS[kind] };
  } catch {
    return UNSUPPORTED;
  }
}

// ------------------------------------------------------------------ the OS prompt

let promptsInFlight = 0;

/**
 * True while the Face ID / fingerprint sheet is up. On Android the sheet is its own screen, so the
 * app reports "went to the background" while it shows; the lock timer ignores that.
 */
export function isBiometricPromptOpen(): boolean {
  return promptsInFlight > 0;
}

// Plugin error codes (BiometricAuthError): the user or the system dismissed the sheet.
const CANCEL_CODES = new Set(['11', '15', '16', '17']);
// No hardware, nothing enrolled, or no passcode on the device.
const UNAVAILABLE_CODES = new Set(['1', '3', '14']);
// Protected Keychain read: the biometric check itself said no (wrong face, or locked out).
const SECURE_FAILED_CODES = new Set(['2', '4', '10']);
// Protected Keychain read: there is no protected item under that key.
const SECURE_MISSING_CODE = '21';

function classify(err: unknown): VerifyResult {
  const code = String((err as { code?: unknown } | null)?.code ?? '');
  const message = String((err as { message?: unknown } | null)?.message ?? '');
  if (CANCEL_CODES.has(code)) return 'cancelled';
  if (UNAVAILABLE_CODES.has(code) || /not available/i.test(message)) return 'unavailable';
  return 'failed';
}

/**
 * Shows the OS biometric sheet. The device passcode is offered as the fallback by the OS itself
 * (iOS: the "Enter Passcode" button; Android: PIN, pattern or password).
 */
export async function verifyBiometric(reason: string): Promise<VerifyResult> {
  if (!isBiometricPlatform()) return 'unavailable';
  promptsInFlight += 1;
  try {
    const { NativeBiometric, BiometryType } = await plugin();
    const android = Capacitor.getPlatform() === 'android';
    await NativeBiometric.verifyIdentity({
      reason,
      title: 'CoachCompass',
      subtitle: reason,
      useFallback: true,
      ...(android
        ? { allowedBiometryTypes: [BiometryType.FINGERPRINT, BiometryType.FACE_AUTHENTICATION, BiometryType.DEVICE_CREDENTIAL], maxAttempts: 3 }
        : {}),
    });
    return 'ok';
  } catch (err) {
    return classify(err);
  } finally {
    promptsInFlight -= 1;
  }
}

// ------------------------------------------------------------------ the saved sign-in

type Listener = () => void;
const listeners = new Set<Listener>();
/** undefined = not read from the Keychain yet; null = nothing saved. */
let ownerCache: string | null | undefined;
/** Masked account label that goes with ownerCache; null when none was saved. */
let labelCache: string | null = null;
let lastWrittenToken: string | null = null;
/** iOS: the copy written by builds before hardware protection was removed in this app run. */
let legacyTokenPurged = false;
/** Bumped by the test reset, so a Keychain read that began before it cannot write a stale answer. */
let generation = 0;
let queue: Promise<unknown> = Promise.resolve();

/** Runs storage work one at a time, so an older token can never overwrite a newer one. */
function serial<T>(work: () => Promise<T>): Promise<T> {
  const next = queue.then(work, work);
  queue = next.catch(() => undefined);
  return next;
}

function setOwner(userId: string | null, label: string | null = null): void {
  const nextLabel = userId === null ? null : label;
  const changed = ownerCache !== userId || labelCache !== nextLabel;
  ownerCache = userId;
  labelCache = nextLabel;
  lsSet(LS_ENABLED_UID, userId);
  if (changed) listeners.forEach((fn) => fn());
}

/** Tells components when Face ID is turned on or off. Returns the unsubscribe function. */
export function subscribeBiometricState(fn: Listener): () => void {
  listeners.add(fn);
  return () => { listeners.delete(fn); };
}

/**
 * The coach whose sign-in is saved, straight from localStorage. Instant, used only to decide
 * whether to cover the screen on the very first paint; the Keychain is the source of truth.
 */
export function storedUserIdHint(): string | null {
  if (!isBiometricPlatform()) return null;
  return ownerCache !== undefined ? ownerCache : lsGet(LS_ENABLED_UID);
}

/** The coach whose sign-in is saved in the Keychain / Keystore, or null. Never shows a prompt. */
export async function getStoredUserId(): Promise<string | null> {
  if (!isBiometricPlatform()) return null;
  if (ownerCache !== undefined) return ownerCache;
  return serial(async () => {
    if (ownerCache !== undefined) return ownerCache;
    const startedIn = generation;
    let owner: string | null = null;
    let label: string | null = null;
    try {
      const { NativeBiometric } = await plugin();
      const { isSaved } = await NativeBiometric.isDataSaved({ key: OWNER_KEY });
      if (isSaved) owner = (await NativeBiometric.getData({ key: OWNER_KEY })).value || null;
      if (owner) {
        // Saved sign-ins from before the label existed have none; it is added at the next sign-in.
        label = await NativeBiometric.getData({ key: LABEL_KEY }).then((r) => r.value || null, () => null);
      }
    } catch {
      owner = null;
    }
    if (startedIn !== generation) return owner;
    setOwner(owner, label);
    return owner;
  });
}

/**
 * The masked label ("c•••@example.com") of the saved sign-in, or null. Shown on the sign-in screen
 * so the coach knows which account Face ID will open. Never shows a prompt.
 */
export async function getStoredAccountLabel(): Promise<string | null> {
  if ((await getStoredUserId()) === null) return null;
  return labelCache;
}

export async function hasStoredSession(): Promise<boolean> {
  return (await getStoredUserId()) !== null;
}

/**
 * Saves (or replaces) the sign-in for one coach. Written: the refresh token, the coach id and,
 * when given, the masked account label (see maskEmail). Nothing else.
 */
export async function storeSession(userId: string, refreshToken: string, accountLabel?: string | null): Promise<boolean> {
  if (!isBiometricPlatform() || !userId || !refreshToken) return false;
  return serial(async () => {
    try {
      const { NativeBiometric, AccessControl } = await plugin();
      if (hardwareProtected()) {
        if (!legacyTokenPurged) {
          // Removes the unprotected copy an earlier build wrote (and any protected one; it is rewritten next).
          await NativeBiometric.deleteData({ key: TOKEN_KEY }).catch(() => undefined);
          legacyTokenPurged = true;
        }
        await NativeBiometric.setData({ key: TOKEN_KEY, value: refreshToken, accessControl: AccessControl.BIOMETRY_ANY });
      } else {
        await NativeBiometric.setData({ key: TOKEN_KEY, value: refreshToken });
      }
      await NativeBiometric.setData({ key: OWNER_KEY, value: userId });
      const sameOwner = ownerCache === userId;
      let label = sameOwner ? labelCache : null;
      if (accountLabel && accountLabel !== label) {
        await NativeBiometric.setData({ key: LABEL_KEY, value: accountLabel });
        label = accountLabel;
      } else if (!sameOwner && !accountLabel) {
        // A different coach with no label: never leave the previous coach's label behind.
        await NativeBiometric.deleteData({ key: LABEL_KEY }).catch(() => undefined);
      }
      lastWrittenToken = refreshToken;
      setOwner(userId, label);
      return true;
    } catch (err) {
      console.warn('[Biometric] Could not save the sign-in:', (err as Error)?.message);
      return false;
    }
  });
}

/**
 * The saved refresh token from unprotected storage (Android, and iOS items written before hardware
 * protection). Call only after verifyBiometric() returned 'ok'. Sign-in uses unlockRefreshToken().
 */
export async function readRefreshToken(): Promise<string | null> {
  if (!isBiometricPlatform()) return null;
  return serial(async () => {
    try {
      const { NativeBiometric } = await plugin();
      return (await NativeBiometric.getData({ key: TOKEN_KEY })).value || null;
    } catch {
      return null;
    }
  });
}

/**
 * Proves it is the coach, then hands over the saved refresh token.
 * - Default (iOS and Android): the OS sheet first (passcode fallback offered), then the read.
 * - iOS with IOS_HARDWARE_PROTECTION on: one Face ID / Touch ID sheet, shown by the Keychain itself
 *   when the protected item is read; no passcode fallback (the password form is the fallback). An
 *   item saved unprotected is still read the default way.
 */
export async function unlockRefreshToken(reason: string): Promise<UnlockTokenResult> {
  if (!isBiometricPlatform()) return { status: 'unavailable' };
  if (hardwareProtected()) {
    promptsInFlight += 1;
    try {
      const { NativeBiometric } = await plugin();
      const { value } = await NativeBiometric.getSecureData({ key: TOKEN_KEY, reason });
      return value ? { status: 'ok', token: value } : { status: 'missing' };
    } catch (err) {
      const code = String((err as { code?: unknown } | null)?.code ?? '');
      if (code !== SECURE_MISSING_CODE) {
        if (CANCEL_CODES.has(code)) return { status: 'cancelled' };
        if (SECURE_FAILED_CODES.has(code)) return { status: 'failed' };
        if (UNAVAILABLE_CODES.has(code)) return { status: 'unavailable' };
        return { status: 'unreadable' };
      }
      // No protected item: fall through to the copy an earlier build saved.
    } finally {
      promptsInFlight -= 1;
    }
  }
  const verified = await verifyBiometric(reason);
  if (verified !== 'ok') return { status: verified };
  const token = await readRefreshToken();
  return token ? { status: 'ok', token } : { status: 'missing' };
}

/**
 * Removes the saved sign-in: the Settings switch, "Use a different account", "Sign out
 * everywhere", a different coach signing in, a failed or expired sign-in. Not an ordinary sign-out.
 */
export async function clearStoredSession(): Promise<void> {
  if (!isBiometricPlatform()) return;
  await serial(async () => {
    try {
      const { NativeBiometric } = await plugin();
      await NativeBiometric.deleteData({ key: TOKEN_KEY }).catch(() => undefined);
      await NativeBiometric.deleteData({ key: OWNER_KEY }).catch(() => undefined);
      await NativeBiometric.deleteData({ key: LABEL_KEY }).catch(() => undefined);
    } catch { /* plugin missing: nothing was saved */ }
    lastWrittenToken = null;
    setOwner(null);
  });
}

/**
 * Keeps the saved token in step with the live session. Supabase replaces the refresh token on
 * every refresh, so a copy that is not updated goes stale within the hour.
 * - Signed out: the saved sign-in is KEPT, so "Sign in with Face ID" is there on the sign-in
 *   screen. If the session ended because it was revoked or expired, the saved token is dead too:
 *   the next Face ID sign-in finds that out, removes it and falls back to the form.
 * - A different coach signed in: the previous coach's saved sign-in is removed.
 * - Same coach, new token: the saved copy is replaced (and the masked label added if missing).
 */
export async function syncStoredSession(
  event: string,
  session: { refresh_token?: string | null; user?: { id: string; email?: string | null } | null } | null,
): Promise<void> {
  if (!isBiometricPlatform()) return;
  try {
    if (event === 'SIGNED_OUT') return;
    const userId = session?.user?.id;
    if (!userId) return;
    const owner = await getStoredUserId();
    if (!owner) return;
    if (owner !== userId) { await clearStoredSession(); return; }
    const token = session?.refresh_token;
    const label = maskEmail(session?.user?.email);
    if (token && (token !== lastWrittenToken || (label !== '' && label !== labelCache))) {
      await storeSession(userId, token, label);
    }
  } catch (err) {
    console.warn('[Biometric] Sync skipped:', (err as Error)?.message);
  }
}

// ------------------------------------------------------------------ settings (not secret)

export function getLockAfter(): LockAfter {
  const raw = lsGet(LS_LOCK_AFTER);
  return raw === null ? DEFAULT_LOCK_AFTER : parseLockAfter(raw);
}

export function setLockAfter(value: LockAfter): void {
  lsSet(LS_LOCK_AFTER, String(value));
  listeners.forEach((fn) => fn());
}

function promptedList(): string[] {
  try {
    const parsed = JSON.parse(lsGet(LS_PROMPTED) || '[]');
    return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === 'string') : [];
  } catch {
    return [];
  }
}

/** The one-time "Turn on Face ID?" question was already answered by this coach on this device. */
export function wasPrompted(userId: string): boolean {
  return promptedList().includes(userId);
}

export function markPrompted(userId: string): void {
  const list = promptedList();
  if (!list.includes(userId)) lsSet(LS_PROMPTED, JSON.stringify([...list, userId].slice(-20)));
}

/** After a saved sign-in was removed without the coach turning the feature off, offer it again next time. */
export function forgetPrompted(userId: string | null): void {
  if (!userId) return;
  lsSet(LS_PROMPTED, JSON.stringify(promptedList().filter((id) => id !== userId)));
}

export function getBackgroundedAt(): number | null {
  const raw = lsGet(LS_BACKGROUNDED_AT);
  const n = raw === null ? NaN : Number(raw);
  return Number.isFinite(n) ? n : null;
}

export function setBackgroundedAt(at: number | null): void {
  lsSet(LS_BACKGROUNDED_AT, at === null ? null : String(at));
}

/** Test hook: forget everything held in memory. */
export function resetBiometricStateForTests(): void {
  generation += 1;
  iosHardwareProtection = IOS_HARDWARE_PROTECTION;
  ownerCache = undefined;
  labelCache = null;
  legacyTokenPurged = false;
  lastWrittenToken = null;
  promptsInFlight = 0;
  queue = Promise.resolve();
  listeners.clear();
}
