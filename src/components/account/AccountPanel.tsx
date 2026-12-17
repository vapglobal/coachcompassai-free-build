// Settings > Account: who is signed in, purchases, AI consent, problem reports, and, last of all, account deletion
// (App Store guideline 5.1.1(v)). Deletion is never in the top bar: it is the bottom of this panel, opens a
// confirmation dialog, and stays locked until the coach types DELETE.
import { useState } from "react";
import { LogOut, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader,
  AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { isDemoMode } from "@/lib/demoTeam";
import { leaveDemo, SIGN_IN_PATH, SIGN_UP_PATH } from "@/lib/demoExit";
import { BuildStamp } from "@/components/BuildStamp";
import { AiConsentSetting } from "@/components/ai/AiConsentSetting";
import { RestorePurchasesButton } from "@/components/billing/RestorePurchasesButton";
import { ReportProblem } from "@/components/report/ReportProblem";
import { BiometricSettings } from "@/components/security/BiometricSettings";
import { ConnectedAccounts } from "@/components/integrations/ConnectedAccounts";

export const CONFIRM_WORD = "DELETE";

export function AccountPanel() {
  const { user, signOut, signOutEverywhere } = useAuth();
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const demo = isDemoMode();

  const deleteAccount = async () => {
    setBusy(true);
    setError("");
    const { error: rpcError } = await supabase.rpc("delete_my_account" as never);
    if (rpcError) {
      setError("Your account could not be deleted. Please try again, or email support@engineware.ai.");
      setBusy(false);
      return;
    }
    try {
      await signOutEverywhere(); // also removes the saved Face ID sign-in for the deleted account
    } catch {
      /* the session died with the account */
    }
    window.location.assign("/auth");
  };

  return (
    <section className="space-y-6" data-testid="account-panel">
      <h2 className="text-2xl font-bold">Your account</h2>
      {demo || !user ? (
        <div className="space-y-3">
          <p className="text-muted-foreground">Demo mode has no account. Start free or sign in to manage yours.</p>
          <div className="flex flex-wrap gap-2">
            <Button className="min-h-11" onClick={() => leaveDemo(SIGN_UP_PATH)}>Start free</Button>
            <Button variant="outline" className="min-h-11" onClick={() => leaveDemo(SIGN_IN_PATH)}>Sign in</Button>
          </div>
        </div>
      ) : (
        <>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-muted-foreground">Signed in as {user.email}</p>
            <Button variant="outline" className="min-h-11 gap-2" onClick={() => { void signOut().then(() => window.location.assign("/auth")); }}>
              <LogOut className="h-4 w-4" aria-hidden /> Sign out
            </Button>
          </div>
          {/* Face ID / fingerprint: iOS and Android app only, hidden on the web. */}
          <BiometricSettings />
          <RestorePurchasesButton />
          <AiConsentSetting />
          <ConnectedAccounts />
          <ReportProblem />

          <div className="space-y-3 border-t border-border pt-6">
            <h3 className="font-semibold">Delete account</h3>
            <p className="text-sm text-muted-foreground">
              Permanently removes your sign-in and any team that only you belong to. This cannot be undone.
            </p>
            <AlertDialog open={open} onOpenChange={(value) => { setOpen(value); if (!value) { setTyped(""); setError(""); } }}>
              <AlertDialogTrigger asChild>
                <Button variant="outline" className="min-h-11 gap-2 border-destructive/60 text-destructive hover:bg-destructive/10">
                  <Trash2 className="h-4 w-4" aria-hidden /> Delete account…
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Delete your account?</AlertDialogTitle>
                  <AlertDialogDescription asChild>
                    <div className="space-y-2">
                      <p>
                        This permanently deletes your account and sign-in, and any team that only you belong to. Teams
                        shared with other staff stay with them, without your name. This cannot be undone.
                      </p>
                      <p>
                        Deleting your account does not cancel a subscription. Cancel an Apple subscription first in the
                        iPhone Settings app, under your name, then Subscriptions.
                      </p>
                    </div>
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <div className="space-y-2">
                  <Label htmlFor="delete-confirm">Type {CONFIRM_WORD} to confirm</Label>
                  <Input
                    id="delete-confirm"
                    value={typed}
                    onChange={(e) => setTyped(e.target.value)}
                    autoCapitalize="characters"
                    autoComplete="off"
                    className="text-base"
                  />
                </div>
                {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
                <AlertDialogFooter>
                  <AlertDialogCancel className="min-h-11">Keep my account</AlertDialogCancel>
                  <Button variant="destructive" className="min-h-11" disabled={busy || typed !== CONFIRM_WORD} onClick={deleteAccount}>
                    {busy ? "Deleting..." : "Delete my account"}
                  </Button>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </div>
        </>
      )}
      <BuildStamp className="text-xs text-muted-foreground" />
    </section>
  );
}

export default AccountPanel;
