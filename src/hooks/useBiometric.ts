import { useEffect, useState } from 'react';
import {
  getBiometricSupport, getLockAfter, getStoredAccountLabel, getStoredUserId, isBiometricPlatform, subscribeBiometricState,
  type BiometricSupport,
} from '@/lib/biometricAuth';
import type { LockAfter } from '@/lib/biometricLock';

export interface BiometricState {
  /** Inside the iOS or Android app. False on the web: every biometric control stays hidden. */
  native: boolean;
  /** False until the device and the Keychain have answered. */
  ready: boolean;
  support: BiometricSupport;
  /** The coach whose sign-in is saved on this device, or null. */
  enabledUserId: string | null;
  /** Masked label of that saved sign-in ("c•••@example.com"), or null. Never the full address. */
  accountLabel: string | null;
  lockAfter: LockAfter;
}

const NO_SUPPORT: BiometricSupport = { available: false, kind: 'biometrics', label: 'biometrics' };

/** Live view of Face ID / fingerprint on this device. On the web it settles at once to "nothing". */
export function useBiometric(): BiometricState {
  const native = isBiometricPlatform();
  const [state, setState] = useState<Omit<BiometricState, 'native'>>({
    ready: !native,
    support: NO_SUPPORT,
    enabledUserId: null,
    accountLabel: null,
    lockAfter: getLockAfter(),
  });

  useEffect(() => {
    if (!native) return;
    let alive = true;
    const load = async () => {
      const [support, enabledUserId] = await Promise.all([getBiometricSupport(), getStoredUserId()]);
      const accountLabel = enabledUserId ? await getStoredAccountLabel() : null;
      if (alive) setState({ ready: true, support, enabledUserId, accountLabel, lockAfter: getLockAfter() });
    };
    void load();
    const unsubscribe = subscribeBiometricState(() => { void load(); });
    return () => { alive = false; unsubscribe(); };
  }, [native]);

  return { native, ...state };
}
