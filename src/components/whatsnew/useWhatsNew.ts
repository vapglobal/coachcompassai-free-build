import { useCallback, useMemo, useSyncExternalStore } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { trackEvent } from '@/lib/analytics';
import type { FeatureUpdate } from '@/data/featureUpdates';
import { collectNotifications, markAllNotificationsRead, type AppNotification } from '@/lib/whatsNewNotifications';
import {
  currentTour, isAppPlatform, markSeen, readState, requestTour, subscribe, unreadUpdates,
  type TourRequest, type Viewer, type WhatsNewState,
} from '@/lib/whatsNew';

/** Who is looking: the signed-in member (the demo coach counts), their role and whether this is the iPhone app. */
export function useViewer(): Viewer & { ready: boolean } {
  const { user, userRole, isCoach } = useAuth();
  const userId = user?.id ?? '';
  return useMemo(
    () => ({ userId, isCoach, isApp: isAppPlatform(), ready: Boolean(userId && userRole) }),
    [userId, isCoach, userRole],
  );
}

export function useWhatsNewState(userId: string): WhatsNewState {
  return useSyncExternalStore(subscribe, () => readState(userId), () => readState(userId));
}

export function useTourRequest(): TourRequest | null {
  return useSyncExternalStore(subscribe, currentTour, currentTour);
}

/** Updates this member has not opened yet. Empty until their role is known, and when they switched updates off. */
export function useUnreadUpdates(): FeatureUpdate[] {
  const viewer = useViewer();
  const state = useWhatsNewState(viewer.userId);
  return useMemo(() => (viewer.ready ? unreadUpdates(state, viewer) : []), [state, viewer]);
}

/** Everything in the notifications list for this member (every provider), with the unread count the bell shows. */
export function useNotifications(): { items: AppNotification[]; unread: number; ready: boolean; markAllRead: () => void } {
  const viewer = useViewer();
  const state = useWhatsNewState(viewer.userId);
  return useMemo(() => {
    const ctx = { viewer, whatsNew: state };
    const items = viewer.ready ? collectNotifications(ctx) : [];
    return {
      items, unread: items.filter((n) => n.unread).length, ready: viewer.ready,
      markAllRead: () => { markAllNotificationsRead(ctx); trackEvent('whats_new', { action: 'mark_all_read' }); },
    };
  }, [state, viewer]);
}

/** "Show me": mark it read, open the feature's screen and start its guided tour there. */
export function useShowUpdate(): (update: FeatureUpdate, from: string, options?: { replace?: boolean }) => void {
  const navigate = useNavigate();
  const { userId } = useViewer();
  return useCallback((update, from, options) => {
    markSeen(userId, [update.id]);
    trackEvent('whats_new', { action: 'show_me', update: update.id, from });
    navigate(update.route, { replace: options?.replace });
    if (update.tour?.length) requestTour(update.id);
  }, [navigate, userId]);
}
