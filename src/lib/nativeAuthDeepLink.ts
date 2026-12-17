import { Browser } from "@capacitor/browser";
import { supabase } from "@/integrations/supabase/client";
import { completeNativeAuthUrl } from "../../native/apple-platforms-kit/web/ewNativeAuth";

/** Shared callback routing and session verification for implicit and PKCE returns. */
export async function handleNativeAuthUrl(url: string): Promise<boolean> {
  const result = await completeNativeAuthUrl(url, {
    callbackUrl: "ai.coachcompass.app://auth/callback",
    attemptStorage: localStorage,
    auth: supabase.auth,
    closeBrowser: () => Browser.close(),
  });
  if (result === "error") showNativeAuthFailure();
  return result === "signed-in";
}

export function showNativeAuthFailure(): void {
  // Even storage failure must not turn Capacitor's retained cold-start URL into a reload loop.
  if (window.location.pathname !== "/auth" || new URLSearchParams(window.location.search).get("native_error") !== "callback") {
    window.location.replace("/auth?native_error=callback");
  }
}
