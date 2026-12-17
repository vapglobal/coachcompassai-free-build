import { supabase } from "@/integrations/supabase/client";

/** Resolve the current session at the request boundary. Never place tokens in DOM attributes or URLs. */
export async function paymentAuthHeaders(memberId: string, verifyMember = false): Promise<Record<string, string>> {
  const { data, error } = await supabase.auth.getSession();
  const session = data?.session;
  if (error || !session?.access_token || !session.user?.id || !memberId) {
    throw new Error("Sign in to view or manage your subscription.");
  }
  if (session.user.id !== memberId) {
    throw new Error("Your signed-in account changed. Open billing again to continue.");
  }
  if (verifyMember) {
    // Native billing must confirm the token's current authoritative subject before opening StoreKit.
    const { data: verified, error: verificationError } = await supabase.auth.getUser(session.access_token);
    if (verificationError || !verified?.user?.id) throw new Error("Sign in again to continue with your subscription.");
    if (verified.user.id !== memberId) throw new Error("Your signed-in account changed. Open billing again to continue.");
  }
  return { Authorization: `Bearer ${session.access_token}` };
}
