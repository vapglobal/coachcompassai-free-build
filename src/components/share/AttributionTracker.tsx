import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { initAnalytics, trackPageView } from "@/lib/analytics";
import { captureAttribution, recordAttributionOnAccount } from "@/lib/attribution";

/**
 * Mounted once inside the router. On every screen it notes how the visitor arrived (share link, QR, referral)
 * and sends a page view; after sign-in it saves the first arrival on the account, once. Renders nothing.
 * Google Analytics stays off until VITE_GA4_MEASUREMENT_ID is set (src/lib/analytics.ts).
 */
export function AttributionTracker() {
  const { pathname, search } = useLocation();
  const { user } = useAuth();

  useEffect(() => {
    initAnalytics();
  }, []);

  useEffect(() => {
    captureAttribution({ pathname, search });
    trackPageView(pathname, search);
  }, [pathname, search]);

  useEffect(() => {
    if (!user) return;
    void recordAttributionOnAccount(user, supabase).catch(() => undefined);
  }, [user]);

  return null;
}
