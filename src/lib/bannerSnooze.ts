/**
 * Dismiss / snooze state for persistent banners. Saved per signed-in user: on this device right
 * away (so the banner never flashes back) and in the account so other devices agree.
 */
export const SNOOZE_OPTIONS = [
  { id: '1d', label: 'Snooze 1 day', ms: 24 * 60 * 60 * 1000 },
  { id: '1w', label: 'Snooze 1 week', ms: 7 * 24 * 60 * 60 * 1000 },
] as const;
export type SnoozeId = (typeof SNOOZE_OPTIONS)[number]['id'];

export interface BannerChoice { dismissed: boolean; snoozedUntil: number | null }
export const NO_CHOICE: BannerChoice = { dismissed: false, snoozedUntil: null };

export const bannerStorageKey = (userId: string, bannerKey: string) => `coachcompass:banner:${userId}:${bannerKey}`;

export function isBannerHidden(c: BannerChoice, now = Date.now()): boolean {
  return c.dismissed || (c.snoozedUntil !== null && c.snoozedUntil > now);
}

export function snoozeChoice(id: SnoozeId, now = Date.now()): BannerChoice {
  const opt = SNOOZE_OPTIONS.find((o) => o.id === id)!;
  return { dismissed: false, snoozedUntil: now + opt.ms };
}

export function readLocalChoice(userId: string, bannerKey: string): BannerChoice {
  try {
    const raw = localStorage.getItem(bannerStorageKey(userId, bannerKey));
    if (!raw) return NO_CHOICE;
    const v = JSON.parse(raw) as Partial<BannerChoice>;
    return { dismissed: v.dismissed === true, snoozedUntil: typeof v.snoozedUntil === 'number' ? v.snoozedUntil : null };
  } catch { return NO_CHOICE; }
}

export function writeLocalChoice(userId: string, bannerKey: string, c: BannerChoice) {
  try { localStorage.setItem(bannerStorageKey(userId, bannerKey), JSON.stringify(c)); } catch { /* private mode */ }
}

/** The choice that hides the banner longest wins, so a newer device never un-dismisses. */
export function mergeChoices(a: BannerChoice, b: BannerChoice): BannerChoice {
  return { dismissed: a.dismissed || b.dismissed, snoozedUntil: Math.max(a.snoozedUntil ?? 0, b.snoozedUntil ?? 0) || null };
}
