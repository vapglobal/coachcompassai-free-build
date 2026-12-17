import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/contexts/AuthContext';
import { isDemoMode } from '@/lib/demoTeam';
import { isIosApp, loadStoreKit, restorePurchases } from '@/lib/iap';

const MESSAGES = {
  restored: 'Your subscription has been restored.',
  inactive: 'Your previous subscription is no longer active.',
  none: 'No previous purchases were found for this Apple ID.',
} as const;

/** Restore Purchases outside the purchase screen (App Store guideline 3.1.1). iPhone app only; runs only when tapped. */
export function RestorePurchasesButton() {
  const { user } = useAuth();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  if (!isIosApp()) return null;

  const restore = async () => {
    if (isDemoMode() || !user) {
      setMessage('Sign in first, so your subscription is linked to your account. Demo mode has no purchases.');
      return;
    }
    setBusy(true);
    setMessage('Restoring...');
    try {
      setMessage(MESSAGES[await restorePurchases(user.id, loadStoreKit)]);
    } catch {
      setMessage('Restore failed. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-1">
      <Button variant="outline" className="min-h-11" onClick={restore} disabled={busy}>Restore Purchases</Button>
      {message && <p role="status" className="text-sm text-muted-foreground">{message}</p>}
    </div>
  );
}
