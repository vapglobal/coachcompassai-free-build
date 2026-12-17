import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { BrandHome } from "@/components/BrandHome";
import { BrandLogo } from "@/components/BrandLogo";
import { Seo } from "@/components/seo/Seo";
import { AppShareQr } from "@/components/share/AppShareQr";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { fetchBetaState, IOS_DOWNLOAD_URL, TESTFLIGHT_APP_URL, type BetaState } from "@/lib/appLinks";
import { SIGN_UP_PATH } from "@/lib/demoExit";

const BETA_LINE: Record<Exclude<BetaState, "open">, string> = {
  checking: "Checking the iPhone beta...",
  closed: "The iPhone beta opens shortly, Apple is reviewing it now. Open this same link again soon.",
  full: "The iPhone beta is full right now. Open this same link again soon.",
  unknown: "We could not check the iPhone beta just now. Open this same link again soon.",
};

function useBetaState(): BetaState {
  const [state, setState] = useState<BetaState>("checking");
  useEffect(() => {
    let live = true;
    const check = () => fetchBetaState().then((next) => { if (live) setState(next); });
    const onReturn = () => { if (document.visibilityState === "visible") void check(); };
    void check();
    document.addEventListener("visibilitychange", onReturn);
    return () => {
      live = false;
      document.removeEventListener("visibilitychange", onReturn);
    };
  }, []);
  return state;
}

function InstallSteps() {
  return (
    <ol className="space-y-4">
      <li className="space-y-2">
        <p className="font-medium">1. Get TestFlight, Apple's free beta app</p>
        <Button asChild className="min-h-12 w-full"><a href={TESTFLIGHT_APP_URL}>Get TestFlight</a></Button>
      </li>
      <li className="space-y-2">
        <p className="font-medium">2. Come back here and tap Join</p>
        <Button asChild className="min-h-12 w-full"><a href={IOS_DOWNLOAD_URL}>Join the CoachCompass beta</a></Button>
      </li>
    </ol>
  );
}

/** /get - the one link. It reads Apple's live state, so nobody who opens it lands on a page that turns them away. */
export default function GetApp() {
  const beta = useBetaState();
  const open = beta === "open";
  return (
    <main className="flex min-h-screen items-center justify-center bg-background p-4 text-foreground">
      <Seo title="Get CoachCompass" description="Get the CoachCompass iPhone app or use it in your browser." path="/get" />
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <BrandHome className="mx-auto mb-2 flex-col"><BrandLogo size={64} /></BrandHome>
          <CardTitle className="text-2xl">Get CoachCompass</CardTitle>
          <CardDescription>Rosters, lineups, plays and game day for youth sports coaches.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {open ? (
            <>
              <InstallSteps />
              <Button asChild variant="outline" className="min-h-12 w-full"><Link to={SIGN_UP_PATH}>Use it in your browser instead</Link></Button>
            </>
          ) : (
            <>
              <Button asChild className="min-h-14 w-full text-lg"><Link to={SIGN_UP_PATH}>Use CoachCompass now</Link></Button>
              <p role="status" className="text-center text-sm text-muted-foreground">{BETA_LINE[beta]}</p>
            </>
          )}
          <p className="text-center text-sm text-muted-foreground">Your account works in both.</p>
          <AppShareQr surface="get_page" className="border-t pt-4" />
        </CardContent>
      </Card>
    </main>
  );
}
