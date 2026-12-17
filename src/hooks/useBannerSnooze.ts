import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { isDemoMode } from '@/lib/demoTeam';
import {
  isBannerHidden, mergeChoices, NO_CHOICE, readLocalChoice, snoozeChoice, writeLocalChoice,
  type BannerChoice, type SnoozeId,
} from '@/lib/bannerSnooze';

/** Hide/snooze state for one banner, for the signed-in user. */
export function useBannerSnooze(bannerKey: string) {
  const { user } = useAuth();
  const uid = user?.id;
  const [choice, setChoice] = useState<BannerChoice>(() => (uid ? readLocalChoice(uid, bannerKey) : NO_CHOICE));

  useEffect(() => {
    if (!uid || !bannerKey) return;
    const local = readLocalChoice(uid, bannerKey);
    setChoice(local);
    if (isDemoMode()) return;
    let live = true;
    supabase.from('banner_dismissals').select('dismissed, snoozed_until').eq('user_id', uid).eq('banner_key', bannerKey).maybeSingle()
      .then(({ data }) => {
        if (!live || !data) return;
        const merged = mergeChoices(local, { dismissed: data.dismissed, snoozedUntil: data.snoozed_until ? Date.parse(data.snoozed_until) : null });
        writeLocalChoice(uid, bannerKey, merged);
        setChoice(merged);
      });
    return () => { live = false; };
  }, [uid, bannerKey]);

  const save = useCallback((c: BannerChoice) => {
    setChoice(c);
    if (!uid) return;
    writeLocalChoice(uid, bannerKey, c);
    if (isDemoMode()) return;
    void supabase.from('banner_dismissals').upsert({
      user_id: uid, banner_key: bannerKey, dismissed: c.dismissed,
      snoozed_until: c.snoozedUntil ? new Date(c.snoozedUntil).toISOString() : null, updated_at: new Date().toISOString(),
    }, { onConflict: 'user_id,banner_key' });
  }, [uid, bannerKey]);

  return {
    hidden: isBannerHidden(choice),
    dismiss: () => save({ dismissed: true, snoozedUntil: null }),
    snooze: (id: SnoozeId) => save(snoozeChoice(id)),
  };
}
