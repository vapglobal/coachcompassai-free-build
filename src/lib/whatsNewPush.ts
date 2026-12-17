/**
 * Lock-screen notification for a feature update, in the same shape the coaching reminder cards use
 * (category coach.moment: title, subtitle, body, the page to open, and the card's label, colour and symbol).
 *
 * Nothing in the app sends these. This module only describes them, so the people who send notifications and
 * the app agree on the exact text and on the page a tap opens. Pure functions: no network, no storage.
 */
import { DEFAULT_PUBLIC_APP_ORIGIN } from '@/lib/publicOrigin';
import { FEATURE_UPDATES, getFeatureUpdate, type FeatureUpdate } from '@/data/featureUpdates';
import { WHATS_NEW_PATH, updatePath } from '@/lib/whatsNew';

export const FEATURE_UPDATE_CATEGORY = 'coach.moment';
export const FEATURE_UPDATE_MOMENT = 'feature_update';
const CARD_LABEL = 'COACHCOMPASS';
const CARD_ACCENT = '#E5398D';

export interface FeatureUpdatePush {
  title: string;
  subtitle: string;
  body: string;
  category: typeof FEATURE_UPDATE_CATEGORY;
  /** Opens the app on the update, which then goes to the feature and starts its tour. */
  click_url: string;
  /** One notification per update on a phone: a resend replaces the earlier one. */
  collapse_id: string;
  media: { label: string; accent: string; icon: string };
  extra: { moment: typeof FEATURE_UPDATE_MOMENT; update: string; help_url: string; audience: FeatureUpdate['audience']; platform: FeatureUpdate['platform'] };
}

/** Full address a notification opens. Always the public site; the app turns it into its own page. */
export function updateDeepLink(id: string, origin: string = DEFAULT_PUBLIC_APP_ORIGIN): string {
  return `${origin.replace(/\/+$/, '')}${updatePath(id)}`;
}

export function helpLink(slug: string, origin: string = DEFAULT_PUBLIC_APP_ORIGIN): string {
  return `${origin.replace(/\/+$/, '')}/help/${slug}`;
}

export function buildFeatureUpdatePush(update: FeatureUpdate, origin: string = DEFAULT_PUBLIC_APP_ORIGIN): FeatureUpdatePush {
  return {
    title: update.title,
    subtitle: "What's new in CoachCompass",
    body: `${update.benefit} Tap to see how it works.`,
    category: FEATURE_UPDATE_CATEGORY,
    click_url: updateDeepLink(update.id, origin),
    collapse_id: `whatsnew-${update.id}`.slice(0, 64),
    media: { label: CARD_LABEL, accent: CARD_ACCENT, icon: update.pushIcon },
    extra: {
      moment: FEATURE_UPDATE_MOMENT,
      update: update.id,
      help_url: helpLink(update.helpSlug, origin),
      audience: update.audience,
      platform: update.platform,
    },
  };
}

/** Every update's notification, keyed by update id (the file in docs is generated from this). */
export function allFeatureUpdatePushes(origin?: string): Record<string, FeatureUpdatePush> {
  return Object.fromEntries(FEATURE_UPDATES.map((u) => [u.id, buildFeatureUpdatePush(u, origin)]));
}

/**
 * The update a path or link points at: /whats-new/<id>, with or without the site in front. Returns null
 * for anything else, including an id that is not in the list, so a stale link lands on the list instead.
 */
export function updateFromLink(link: string | null | undefined): FeatureUpdate | null {
  if (!link) return null;
  let path = link;
  try {
    if (/^https?:\/\//i.test(link)) path = new URL(link).pathname;
  } catch {
    return null;
  }
  const match = path.split(/[?#]/)[0].match(new RegExp(`^${WHATS_NEW_PATH}/([a-z0-9-]{1,60})/?$`));
  return match ? getFeatureUpdate(match[1]) ?? null : null;
}
