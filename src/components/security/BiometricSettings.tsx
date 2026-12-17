// Settings, Account security:
//   - Face ID / fingerprint sign-in on or off, and the lock timer. iOS and Android app only; that card
//     renders nothing on the web, in demo mode, or on a device without biometrics.
//   - "Sign out everywhere": every platform (it is what a coach uses from another device when a
//     phone is lost). Nothing in demo mode.
import { useState } from 'react';
import { LogOut, ScanFace } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import {
  AlertDialog, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Switch } from '@/components/ui/switch';
import { useAuth } from '@/contexts/AuthContext';
import { useBiometric } from '@/hooks/useBiometric';
import { clearStoredSession, markPrompted, setLockAfter } from '@/lib/biometricAuth';
import { LOCK_AFTER_OPTIONS } from '@/lib/biometricLock';
import { capitalize, enableBiometrics } from '@/lib/biometricSignIn';
import { isDemoMode } from '@/lib/demoTeam';
import { cn } from '@/lib/utils';

export function BiometricSettings() {
  const { user } = useAuth();
  if (!user || isDemoMode() || user.id.startsWith('cc-demo-')) return null;
  return (
    <>
      <BiometricCard />
      <SignOutEverywhere />
    </>
  );
}

/** One small link: ends every session on every device and removes the saved Face ID sign-in here. */
function SignOutEverywhere() {
  const { signOutEverywhere } = useAuth();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const confirm = async () => {
    setBusy(true);
    setError('');
    const result = await signOutEverywhere();
    if (result.error && typeof navigator !== 'undefined' && navigator.onLine === false) {
      // Offline: nothing was changed, the coach is still signed in.
      setError(result.error.message);
      setBusy(false);
      return;
    }
    if (result.error) toast.error(result.error.message);
    window.location.assign('/auth');
  };

  return (
    <div className="space-y-1" data-testid="sign-out-everywhere">
      <Button
        type="button"
        variant="ghost"
        className="min-h-11 gap-2 px-2 text-base text-muted-foreground underline underline-offset-4"
        onClick={() => { setError(''); setOpen(true); }}
        data-testid="sign-out-everywhere-open"
      >
        <LogOut className="h-4 w-4" aria-hidden /> Sign out everywhere
      </Button>
      <p className="px-2 text-sm text-muted-foreground">
        Lost a phone? This signs your account out on every phone, tablet and browser.
      </p>
      <AlertDialog open={open} onOpenChange={(next) => { if (!busy) setOpen(next); }}>
        <AlertDialogContent data-testid="sign-out-everywhere-dialog">
          <AlertDialogHeader>
            <AlertDialogTitle>Sign out everywhere?</AlertDialogTitle>
            <AlertDialogDescription className="text-base">
              Your account is signed out on every phone, tablet and browser, including this one, and any saved
              Face ID or fingerprint sign-in stops working. You will need your password to sign in again. Other
              devices can keep working for up to an hour before they are signed out.
            </AlertDialogDescription>
          </AlertDialogHeader>
          {error && <p role="alert" className="text-base text-destructive">{error}</p>}
          <AlertDialogFooter className="gap-2">
            <Button type="button" variant="outline" className="min-h-11 text-base" disabled={busy} onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              className="min-h-11 text-base"
              disabled={busy}
              onClick={() => { void confirm(); }}
              data-testid="sign-out-everywhere-confirm"
            >
              {busy ? 'Signing out...' : 'Sign out everywhere'}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function BiometricCard() {
  const { user } = useAuth();
  const bio = useBiometric();
  const [busy, setBusy] = useState(false);

  if (!bio.native || !bio.ready || !user) return null;
  const enabled = bio.enabledUserId === user.id;
  // Nothing to offer on a device with no Face ID / fingerprint, unless it is already on (so it can be turned off).
  if (!bio.support.available && !enabled) return null;

  const label = bio.support.label;
  const toggle = async (next: boolean) => {
    setBusy(true);
    try {
      if (!next) {
        await clearStoredSession();
        markPrompted(user.id);
        toast.success(`${capitalize(label)} sign-in is off. The saved sign-in was removed from this phone.`);
        return;
      }
      const result = await enableBiometrics(user.id, label);
      if (result === 'ok') {
        markPrompted(user.id);
        toast.success(`${capitalize(label)} is on.`);
      } else if (result === 'failed') {
        toast.error(`Could not turn on ${label}. Check that it is set up in your phone's settings, then try again.`);
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4 rounded-lg border border-border p-4" data-testid="biometric-settings">
      <div className="flex min-h-11 items-center justify-between gap-4">
        <label htmlFor="biometric-toggle" className="flex flex-1 items-start gap-3">
          <ScanFace className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden />
          <span>
            <span className="block text-base font-semibold">{capitalize(label)} sign-in and quick unlock</span>
            <span className="block text-sm text-muted-foreground">
              Open the app with {label} instead of your password, also after you sign out. Your password is
              never saved on this phone. Switch this off to remove the saved sign-in.
            </span>
          </span>
        </label>
        {/* 44px tap area around the switch */}
        <span className="flex min-h-11 min-w-11 items-center justify-center">
          <Switch
            id="biometric-toggle"
            checked={enabled}
            disabled={busy}
            onCheckedChange={(next) => { void toggle(next); }}
            data-testid="biometric-toggle"
          />
        </span>
      </div>

      {enabled && (
        <div className="space-y-2" role="radiogroup" aria-labelledby="biometric-lock-after-label">
          <p id="biometric-lock-after-label" className="text-base font-medium">Lock the app after it has been closed for</p>
          <div className="flex flex-wrap gap-2">
            {LOCK_AFTER_OPTIONS.map((option) => {
              const selected = bio.lockAfter === option.value;
              return (
                <button
                  key={String(option.value)}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => setLockAfter(option.value)}
                  data-testid={`biometric-lock-after-${option.value}`}
                  className={cn(
                    'min-h-11 rounded-md border px-4 text-base transition-colors',
                    selected
                      ? 'border-primary bg-primary text-primary-foreground'
                      : 'border-border bg-background text-foreground hover:bg-muted',
                  )}
                >
                  {option.label}
                </button>
              );
            })}
          </div>
          <p className="text-sm text-muted-foreground">
            Off keeps {label} for signing in only. Your phone's passcode also unlocks the app.
          </p>
        </div>
      )}
    </div>
  );
}

export default BiometricSettings;
