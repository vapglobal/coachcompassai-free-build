import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { trackEvent } from '@/lib/analytics';
import { getFeatureUpdate } from '@/data/featureUpdates';
import {
  cardAllowedOnPath, clearTour, dismissUpdate, nextCardUpdate, openedFromCard, screenIsBusy, snoozeUpdate,
} from '@/lib/whatsNew';
import { GuidedTour } from './GuidedTour';
import { WhatsNewCard } from './WhatsNewCard';
import { useShowUpdate, useTourRequest, useViewer, useWhatsNewState } from './useWhatsNew';

/** Lets a page settle (and the first-login tour open) before the card may appear. */
const SETTLE_MS = 1500;

/** True while a dialog, sheet, lock screen or full-screen board has the screen. Re-checked as the page changes. */
function useScreenBusy(pathname: string): boolean {
  const [busy, setBusy] = useState(true);
  useEffect(() => {
    const check = () => setBusy(screenIsBusy());
    check();
    const observer = new MutationObserver(check);
    observer.observe(document.body, { childList: true });
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-board-maximized'] });
    const timer = window.setInterval(check, 1000);
    return () => { observer.disconnect(); window.clearInterval(timer); };
  }, [pathname]);
  return busy;
}

/**
 * Mounted once for the whole app. Shows the "What's new" card (one update at a time, for the right people,
 * never over a working screen) and runs the guided tour that "Show me" or a notification asks for.
 */
export function WhatsNewHost() {
  const { pathname } = useLocation();
  const viewer = useViewer();
  const state = useWhatsNewState(viewer.userId);
  const tour = useTourRequest();
  const showUpdate = useShowUpdate();
  const busy = useScreenBusy(pathname);
  const [settled, setSettled] = useState(false);

  useEffect(() => {
    setSettled(false);
    const timer = window.setTimeout(() => setSettled(true), SETTLE_MS);
    return () => window.clearTimeout(timer);
  }, [pathname, viewer.userId]);

  const tourUpdate = tour ? getFeatureUpdate(tour.updateId) : undefined;
  const card = viewer.ready && settled && !busy && !tour && cardAllowedOnPath(pathname)
    ? nextCardUpdate(state, viewer, Date.now())
    : null;

  return (
    <>
      {card && (
        <WhatsNewCard
          key={card.id}
          update={card}
          onShow={() => { openedFromCard(viewer.userId, card.id); showUpdate(card, 'card'); }}
          onLater={(choice) => { snoozeUpdate(viewer.userId, card.id, choice); trackEvent('whats_new', { action: `later_${choice}`, update: card.id }); }}
          onDismiss={() => { dismissUpdate(viewer.userId, card.id); trackEvent('whats_new', { action: 'dismiss', update: card.id }); }}
        />
      )}
      {tour && tourUpdate?.tour?.length ? (
        <GuidedTour
          key={tour.nonce}
          steps={tourUpdate.tour}
          title={tourUpdate.title}
          onEnd={(reason) => { clearTour(); trackEvent('whats_new', { action: `tour_${reason}`, update: tourUpdate.id }); }}
        />
      ) : null}
    </>
  );
}

export default WhatsNewHost;
