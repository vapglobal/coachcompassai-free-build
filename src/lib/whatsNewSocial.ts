/**
 * Draft social posts for a feature update. The link comes from the app's one tracked-link builder
 * (utm_medium=social, utm_campaign=app_share); utm_content then says which network and which update the
 * visit came from, for example "x.top-bar-search". Drafts only: nothing here posts anywhere.
 */
import { buildShareLink } from '@/lib/shareLinks';
import type { FeatureUpdate } from '@/data/featureUpdates';

export const SOCIAL_NETWORKS = ['youtube', 'instagram', 'facebook', 'x'] as const;
export type SocialNetwork = (typeof SOCIAL_NETWORKS)[number];

export const NETWORK_LABELS: Record<SocialNetwork, string> = {
  youtube: 'YouTube community', instagram: 'Instagram', facebook: 'Facebook', x: 'X',
};

export const X_LIMIT = 280;

/** utm_content for a post: network, a dot, the update id (40 characters at most, as analytics expects). */
export function postContentTag(update: FeatureUpdate, network: SocialNetwork): string {
  return `${network}.${update.id}`.slice(0, 40);
}

export function postLink(update: FeatureUpdate, network: SocialNetwork): string {
  const url = new URL(buildShareLink({ kind: 'app_share', source: 'copy' }));
  url.searchParams.set('utm_content', postContentTag(update, network));
  return url.toString();
}

/** The short post: text, link, hashtags. This is the X post, and the others start from it. */
export function shortPost(update: FeatureUpdate, network: SocialNetwork = 'x'): string {
  return `${update.social.text}\n${postLink(update, network)}\n${update.social.hashtags.join(' ')}`;
}

/** The longer post for YouTube community, Instagram and Facebook: what it is, how to use it, where to get it. */
export function longPost(update: FeatureUpdate, network: SocialNetwork): string {
  return [
    update.social.text,
    '',
    'How it works:',
    ...update.howTo.map((line, i) => `${i + 1}. ${line}`),
    '',
    `Try CoachCompass free: ${postLink(update, network)}`,
    '',
    update.social.hashtags.join(' '),
  ].join('\n');
}

export const postFor = (update: FeatureUpdate, network: SocialNetwork): string =>
  network === 'x' ? shortPost(update, 'x') : longPost(update, network);
