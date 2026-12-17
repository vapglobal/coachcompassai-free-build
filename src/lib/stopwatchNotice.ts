// The one-time, friendly note a coach sees the first time they turn the camera on. Acknowledged once per
// person: kept in their sign-in record (so it follows them to a new phone) and mirrored on the device (so
// it holds if that save fails). It also records that they accepted the terms that cover photos and video
// of players, which is how people who signed up before those terms existed accept them.
import { supabase } from '@/integrations/supabase/client';
import { isDemoMode } from '@/lib/demoTeam';

/** Bump when the notice or the terms section it points to changes in substance: everyone sees it once more. */
export const CAMERA_NOTICE_VERSION = 1;
/** The "Last updated" date of the terms this acknowledgement covers. */
export const CAMERA_NOTICE_TERMS = '2026-11-11';

type Stored = { version: number; terms: string; at: string };
type NoticeUser = { id: string; user_metadata?: Record<string, unknown> };
const LOCAL_PREFIX = 'coachcompass:camera-notice:';

const isStored = (v: unknown): v is Stored => {
  const s = v as Stored | null;
  return !!s && s.version === CAMERA_NOTICE_VERSION && typeof s.at === 'string';
};

function readLocal(userId: string): Stored | null {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(LOCAL_PREFIX + userId) ?? 'null');
    return isStored(parsed) ? parsed : null;
  } catch { return null; }
}

/** True when this person still needs to see the note. Never in demo mode, never for a signed-out visitor. */
export function needsCameraNotice(user: NoticeUser | null | undefined): boolean {
  if (!user || isDemoMode()) return false;
  return !readLocal(user.id) && !isStored(user.user_metadata?.camera_notice);
}

export async function acknowledgeCameraNotice(userId: string, now: Date = new Date()): Promise<void> {
  const stored: Stored = { version: CAMERA_NOTICE_VERSION, terms: CAMERA_NOTICE_TERMS, at: now.toISOString() };
  try { localStorage.setItem(LOCAL_PREFIX + userId, JSON.stringify(stored)); } catch { /* storage blocked: the account copy below still holds it */ }
  if (isDemoMode()) return;
  try { await supabase.auth.updateUser({ data: { camera_notice: stored } }); } catch { /* offline: this device keeps it */ }
}
