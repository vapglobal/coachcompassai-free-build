import { Button } from "@/components/ui/button";
import { leaveDemo, SIGN_IN_PATH, SIGN_UP_PATH } from "@/lib/demoExit";

/** Always on screen in demo mode: says what this is and is the way out to a real account. */
export function DemoBar() {
  return (
    <div data-testid="demo-bar" className="border-t border-primary/30 bg-primary/10">
      <div className="container flex flex-wrap items-center justify-between gap-2 py-1.5">
        <p className="min-w-0 text-sm font-medium">Demo mode: sample team, nothing is saved or sent.</p>
        <div className="flex shrink-0 items-center gap-2">
          <Button size="sm" className="min-h-11" onClick={() => leaveDemo(SIGN_UP_PATH)}>Start free</Button>
          <Button size="sm" variant="outline" className="min-h-11" onClick={() => leaveDemo(SIGN_IN_PATH)}>Sign in</Button>
        </div>
      </div>
    </div>
  );
}

export default DemoBar;
