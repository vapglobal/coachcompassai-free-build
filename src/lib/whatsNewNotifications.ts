/**
 * The app's in-app notifications list. There was no bell or inbox before feature updates, so this is the
 * small shared shape for one: any part of the app can add a source, and every item looks the same in the
 * list. Feature updates are the first source. Pure functions; the list component lives in
 * src/components/whatsnew/NotificationsList.tsx.
 */
import { featureUpdatesNewestFirst, type FeatureUpdate } from '@/data/featureUpdates';
import { isRead, markSeen, matchesViewer, updatePath, updatesForRole, type Viewer, type WhatsNewState } from '@/lib/whatsNew';

/** Every kind of item the list can hold. A new kind is one more name here and one more provider below. */
export type NotificationKind = 'feature-update';

export interface AppNotification {
  /** Unique across sources, for example "update:top-bar-search". */
  id: string;
  kind: NotificationKind;
  title: string;
  body: string;
  /** YYYY-MM-DD. */
  date: string;
  unread: boolean;
  /** In-app address the item opens. */
  href: string;
}

export function updateNotification(update: FeatureUpdate, state: WhatsNewState): AppNotification {
  return {
    id: `update:${update.id}`, kind: 'feature-update', title: update.title, body: update.benefit,
    date: update.date, unread: !isRead(state, update.id), href: updatePath(update.id),
  };
}

/** Feature updates as notifications for this person, newest first. Nothing when they switched updates off. */
export function featureUpdateNotifications(state: WhatsNewState, viewer: Viewer): AppNotification[] {
  if (state.off) return [];
  return featureUpdatesNewestFirst().filter((u) => matchesViewer(u, viewer)).map((u) => updateNotification(u, state));
}

/** What a provider is given: who is looking and the state the app already keeps for them. */
export interface NotificationContext {
  viewer: Viewer;
  whatsNew: WhatsNewState;
}

/**
 * One source of notifications. `list` is the provider function: it returns that kind's items for this person,
 * with nothing for people the items are not meant for. `markAllRead` clears that kind's unread items.
 */
export interface NotificationProvider {
  kind: NotificationKind;
  list: (ctx: NotificationContext) => AppNotification[];
  markAllRead?: (ctx: NotificationContext) => void;
}

/** Every source the bell and the notifications list read. To add a kind, add its provider here. */
export const NOTIFICATION_PROVIDERS: NotificationProvider[] = [
  {
    kind: 'feature-update',
    list: (ctx) => featureUpdateNotifications(ctx.whatsNew, ctx.viewer),
    markAllRead: (ctx) => { markSeen(ctx.viewer.userId, updatesForRole(ctx.viewer).map((u) => u.id)); },
  },
];

/** All notifications for this person from every provider, newest first. Nobody signed in gets none. */
export function collectNotifications(ctx: NotificationContext, providers: NotificationProvider[] = NOTIFICATION_PROVIDERS): AppNotification[] {
  if (!ctx.viewer.userId) return [];
  return sortNotifications(providers.flatMap((p) => p.list(ctx)));
}

export function markAllNotificationsRead(ctx: NotificationContext, providers: NotificationProvider[] = NOTIFICATION_PROVIDERS): void {
  for (const p of providers) p.markAllRead?.(ctx);
}

/** Newest first; on the same day unread items come before read ones. Stable otherwise. */
export function sortNotifications(items: AppNotification[]): AppNotification[] {
  return items
    .map((n, i) => ({ n, i }))
    .sort((a, b) => (a.n.date < b.n.date ? 1 : a.n.date > b.n.date ? -1 : Number(b.n.unread) - Number(a.n.unread) || a.i - b.i))
    .map((x) => x.n);
}

export const shortDate = (iso: string): string => {
  const d = new Date(`${iso}T12:00:00`);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
};
