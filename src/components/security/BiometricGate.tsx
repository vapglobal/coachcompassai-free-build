// Face ID quick unlock and the one-time "Turn on Face ID?" question. iOS and Android app only:
// on the web this renders nothing and loads nothing native.
//
// Lock rule (src/lib/biometricLock.ts): the app locks when it comes back after being in the
// background for at least the time chosen in Settings, Account (default 5 minutes).
import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { App as CapApp } from '@capacitor/app';
import { Lock, LogOut } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import {
  AlertDialog, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { BrandLogo } from '@/components/BrandLogo';
import { useAuth } from '@/contexts/AuthContext';
import { useBiometric } from '@/hooks/useBiometric';
import { isDemoMode } from '@/lib/demoTeam';
import {
  clearStoredSession, getBackgroundedAt, getLockAfter, isBiometricPlatform, isBiometricPromptOpen, markPrompted,
  setBackgroundedAt, storedUserIdHint, verifyBiometric, wasPrompted,
} from '@/lib/biometricAuth';
import { shouldLock } from '@/lib/biometricLock';
import { capitalize, enableBiometrics } from '@/lib/biometricSignIn';

// sessionStorage lives as long as the app process: it tells a real launch from a page reload,
// and keeps the lock up if the page reloads while locked (a tapped notification does that).
const SS_LAUNCHED = 'coachcompass:biometric:launched';
const SS_LOCKED = 'coachcompass:biometric:locked';

function ssGet(key: string): string | null {
  try { return sessionStorage.getItem(key); } catch { return null; }
}
function ssSet(key: string, value: string | null): void {
  try {
    if (value === null) sessionStorage.removeItem(key); else sessionStorage.setItem(key, value);
  } catch { /* ignore */ }
}

/** none: app visible. cover: hidden until the Keychain confirms. locked: hidden until Face ID passes. */
type Cover = 'none' | 'cover' | 'locked';

/** First paint, before the Keychain has answered: cover the screen if it looks like it should be locked. */
function initialCover(): Cover {
  if (!storedUserIdHint()) return 'none';
  if (ssGet(SS_LOCKED)) return 'cover';
  const coldStart = !ssGet(SS_LAUNCHED);
  return shouldLock({
    enabled: true, lockAfter: getLockAfter(), backgroundedAt: getBackgroundedAt(), now: Date.now(), coldStart,
  }) ? 'cover' : 'none';
}

export function BiometricGate() {
  if (!isBiometricPlatform()) return null;
  return <NativeBiometricGate />;
}

function NativeBiometricGate() {
  const { user, isLoading, signOut } = useAuth();
  const bio = useBiometric();
  const demo = isDemoMode() || Boolean(user?.id?.startsWith('cc-demo-'));
  const userId = user && !demo ? user.id : null;
  const enabled = bio.ready && userId !== null && bio.enabledUserId === userId;
  const label = bio.support.available ? bio.support.label : 'your passcode';

  const [cover, setCoverState] = useState<Cover>(initialCover);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [enrollOpen, setEnrollOpen] = useState(false);
  const [enrollBusy, setEnrollBusy] = useState(false);

  const coverRef = useRef(cover);
  const enabledRef = useRef(enabled);
  enabledRef.current = enabled;
  const settled = useRef(false);

  const setCover = useCallback((next: Cover) => {
    coverRef.current = next;
    ssSet(SS_LOCKED, next === 'none' ? null : '1');
    setCoverState(next);
  }, []);

  const unlock = useCallback(async () => {
    if (isBiometricPromptOpen()) return;
    setBusy(true);
    setMessage('');
    const result = await verifyBiometric('Unlock CoachCompass');
    setBusy(false);
    if (result === 'ok') {
      // Unlocked by hand before the launch check ran: that check must not lock it again.
      settled.current = true;
      ssSet(SS_LAUNCHED, '1');
      setBackgroundedAt(null);
      setCover('none');
    } else if (result === 'unavailable') {
      // No biometric and no passcode left on the device: nothing can pass the check, so turn it off.
      await clearStoredSession();
      setCover('none');
      toast.message('Quick unlock was turned off because this phone no longer has Face ID, fingerprint or a passcode set up.');
    } else if (result === 'cancelled') {
      setMessage('Tap Unlock to try again.');
    } else {
      setMessage('That did not work. Tap Unlock to try again, or sign out.');
    }
  }, [setCover]);

  const lock = useCallback(() => {
    setCover('locked');
    void unlock();
  }, [setCover, unlock]);

  // Launch (or page reload): once sign-in state and the Keychain have answered, lock or uncover.
  useEffect(() => {
    if (settled.current || !bio.ready || isLoading) return;
    settled.current = true;
    const coldStart = !ssGet(SS_LAUNCHED);
    ssSet(SS_LAUNCHED, '1');
    const wasLocked = Boolean(ssGet(SS_LOCKED));
    const due = wasLocked || shouldLock({
      enabled, lockAfter: getLockAfter(), backgroundedAt: getBackgroundedAt(), now: Date.now(), coldStart,
    });
    setBackgroundedAt(null);
    if (enabled && due) lock(); else setCover('none');
  }, [bio.ready, isLoading, enabled, lock, setCover]);

  // Signed out, or Face ID turned off, while covered: there is nothing left to protect.
  useEffect(() => {
    if (settled.current && !enabled && coverRef.current !== 'none') setCover('none');
  }, [enabled, setCover]);

  // Background and foreground. `pause`/`resume` are real backgrounding; the Face ID sheet on iOS
  // only makes the app inactive, and the Android sheet is ignored through isBiometricPromptOpen().
  useEffect(() => {
    const onPause = () => {
      if (isBiometricPromptOpen()) return;
      setBackgroundedAt(Date.now());
      // Cover now so the app switcher picture does not show the roster.
      if (enabledRef.current && getLockAfter() !== 'off' && coverRef.current === 'none') setCover('cover');
    };
    const onResume = () => {
      if (isBiometricPromptOpen() || !settled.current || coverRef.current === 'locked') return;
      const backgroundedAt = getBackgroundedAt();
      setBackgroundedAt(null);
      const due = shouldLock({
        enabled: enabledRef.current, lockAfter: getLockAfter(), backgroundedAt, now: Date.now(),
      });
      if (due) lock(); else setCover('none');
    };
    const handles = [CapApp.addListener('pause', onPause), CapApp.addListener('resume', onResume)];
    return () => { handles.forEach((h) => { void Promise.resolve(h).then((handle) => handle?.remove?.()).catch(() => undefined); }); };
  }, [lock, setCover]);

  // One-time question after a normal sign-in on a device with Face ID / fingerprint set up.
  const canOffer = bio.ready && !isLoading && userId !== null && bio.support.available
    && bio.enabledUserId !== userId && cover === 'none';
  useEffect(() => {
    if (!canOffer || !userId || wasPrompted(userId)) return;
    const timer = window.setTimeout(() => setEnrollOpen(true), 700);
    return () => window.clearTimeout(timer);
  }, [canOffer, userId]);

  const declineEnroll = () => {
    if (userId) markPrompted(userId);
    setEnrollOpen(false);
  };

  const acceptEnroll = async () => {
    if (!userId) return;
    markPrompted(userId);
    setEnrollBusy(true);
    const result = await enableBiometrics(userId, bio.support.label);
    setEnrollBusy(false);
    setEnrollOpen(false);
    if (result === 'ok') toast.success(`${capitalize(bio.support.label)} is on.`);
    else if (result === 'failed') toast.error(`Could not turn on ${bio.support.label}. You can try again in Settings, Account.`);
  };

  const handleSignOut = async () => {
    setBusy(true);
    try { await signOut(); } catch { /* still leave */ }
    setCover('none');
    window.location.assign('/auth');
  };

  return (
    <>
      {cover !== 'none' && createPortal(
        <div
          role="dialog"
          aria-modal="true"
          aria-label="CoachCompass is locked"
          data-testid="biometric-lock"
          className="fixed inset-0 z-[2147483000] flex flex-col items-center justify-center gap-6 overflow-y-auto bg-background p-6 text-center"
          style={{ paddingTop: 'max(1.5rem, env(safe-area-inset-top))', paddingBottom: 'max(1.5rem, env(safe-area-inset-bottom))' }}
        >
          <BrandLogo size={72} />
          <div className="space-y-2">
            <h1 className="flex items-center justify-center gap-2 text-2xl font-semibold">
              <Lock className="h-5 w-5" aria-hidden /> CoachCompass is locked
            </h1>
            <p className="text-base text-muted-foreground">Use {label} to get back to your team.</p>
          </div>
          <Button
            type="button"
            className="min-h-14 w-full max-w-xs text-base font-semibold"
            disabled={busy}
            onClick={() => { void unlock(); }}
            data-testid="biometric-unlock"
          >
            {busy ? 'Checking...' : `Unlock with ${label}`}
          </Button>
          {message && <p role="alert" className="text-base text-muted-foreground">{message}</p>}
          <Button
            type="button"
            variant="ghost"
            className="min-h-11 gap-2 text-base text-muted-foreground"
            onClick={() => { void handleSignOut(); }}
            data-testid="biometric-lock-sign-out"
          >
            <LogOut className="h-4 w-4" aria-hidden /> Sign out
          </Button>
        </div>,
        document.body,
      )}

      <AlertDialog open={enrollOpen && cover === 'none'} onOpenChange={(open) => { if (!open) declineEnroll(); }}>
        <AlertDialogContent data-testid="biometric-enroll">
          <AlertDialogHeader>
            <AlertDialogTitle>Turn on {bio.support.label}?</AlertDialogTitle>
            <AlertDialogDescription>
              Open CoachCompass with {bio.support.label} instead of typing your password. Handy on the sideline with a
              clipboard in your other hand. It keeps working after you sign out. Your password is never saved on
              this phone, and you can turn this off any time in Settings, Account.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="gap-2">
            <Button type="button" variant="outline" className="min-h-11 text-base" disabled={enrollBusy} onClick={declineEnroll}>
              Not now
            </Button>
            <Button type="button" className="min-h-11 text-base" disabled={enrollBusy} onClick={() => { void acceptEnroll(); }} data-testid="biometric-enroll-accept">
              {enrollBusy ? 'Turning on...' : `Turn on ${bio.support.label}`}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

export default BiometricGate;
