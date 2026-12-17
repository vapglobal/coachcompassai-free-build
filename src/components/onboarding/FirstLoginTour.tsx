import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, ArrowRight, Check, Clock, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useAuth } from "@/contexts/AuthContext";

// Short on purpose: three things a coach does every week. Setup (team, players) is the dashboard checklist.
const coachSteps = [
  { title: "Game Day", copy: "Fair, balanced lineups for both halves in one tap, plus live depth charts on the sideline.", to: "/gameday", action: "Open Game Day" },
  { title: "Your season", copy: "Put games and practices on the calendar so families always know what's next.", to: "/calendar", action: "Open calendar" },
  { title: "Bring your people in", copy: "Send your team link to coaches and families. You approve everyone who joins.", to: "/team/members", action: "Invite people" },
];

const parentSteps = [
  { title: "Meet the team", copy: "See the team roster and the athletes you're connected with.", to: "/", action: "View team dashboard" },
  { title: "Stay on schedule", copy: "Find practices and games on the shared calendar.", to: "/calendar", action: "Open calendar" },
  { title: "Follow their progress", copy: "See the player profile and season stats your team has shared.", to: "/stats", action: "View stats" },
  { title: "Keep the moments", copy: "Explore photos and videos shared with your team.", to: "/media", action: "Open media" },
];

const SNOOZE_MS = 24 * 60 * 60 * 1000;

export function FirstLoginTour({ enabled = true }: { enabled?: boolean } = {}) {
  const { user, userRole, isCoach, isAdmin } = useAuth();
  const key = user ? `coachcompass:onboarding:v1:${user.id}` : "";
  const [dismissed, setDismissed] = useState(false);
  const [step, setStep] = useState(0);
  const [complete, setComplete] = useState(true);
  useEffect(() => {
    if (!key) return;
    let done = false;
    let snoozed = false;
    try {
      done = window.localStorage.getItem(key) === "done";
      snoozed = Date.now() < Number(window.localStorage.getItem(`${key}:snooze`) || 0);
    } catch { /* storage blocked: show the tour */ }
    setComplete(done || snoozed);
  }, [key]);
  const steps = isCoach ? coachSteps.map((item) => {
    if (isAdmin) return item;
    if (item.title === "Bring your people in") return { ...item, copy: "Your head coach manages invitations. Review your team's shared workspace.", to: "/", action: "Open team dashboard" };
    return item;
  }) : parentSteps;
  const current = steps[step];
  const open = Boolean(enabled && user && userRole && !dismissed && !complete);

  const finish = () => {
    if (key) window.localStorage.setItem(key, "done");
    setComplete(true);
    setDismissed(true);
  };

  // Snooze: hide the tour for a day; it returns on the next visit after that.
  const snooze = () => {
    try { if (key) window.localStorage.setItem(`${key}:snooze`, String(Date.now() + SNOOZE_MS)); } catch { /* ignore */ }
    setComplete(true);
    setDismissed(true);
  };

  return (
    <Dialog open={open} onOpenChange={(value) => { if (!value) finish(); }}>
      <DialogContent className="max-h-[90dvh] w-[calc(100%-2rem)] max-w-md overflow-y-auto rounded-lg border-primary/30 bg-card shadow-[var(--shadow-pink)]">
        <DialogHeader className="pr-5 text-left">
          <p className="text-xs font-bold uppercase text-primary">Welcome to CoachCompass · {step + 1} of {steps.length}</p>
          <DialogTitle className="mt-2 text-2xl font-black leading-tight">{current.title}</DialogTitle>
          <DialogDescription className="pt-2 text-base leading-relaxed">{current.copy}</DialogDescription>
        </DialogHeader>
        <div className="flex gap-1" aria-label={`Step ${step + 1} of ${steps.length}`}>
          {steps.map((item, index) => <span key={item.title} className={`h-1.5 flex-1 rounded-full ${index <= step ? "bg-primary" : "bg-muted"}`} />)}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Button type="button" variant="ghost" size="sm" onClick={finish}><X className="mr-1 h-4 w-4" /> Skip tour</Button>
          <Button type="button" variant="ghost" size="sm" className="min-h-11" onClick={snooze}><Clock className="mr-1 h-4 w-4" /> Remind me tomorrow</Button>
          <div className="flex items-center gap-2">
            {step > 0 && <Button type="button" variant="outline" size="sm" onClick={() => setStep(step - 1)}><ArrowLeft className="mr-1 h-4 w-4" /> Back</Button>}
            <Button type="button" size="sm" className="shadow-[var(--shadow-control)]" onClick={() => step === steps.length - 1 ? finish() : setStep(step + 1)}>
              {step === steps.length - 1 ? <>Done <Check className="ml-1 h-4 w-4" /></> : <>Next <ArrowRight className="ml-1 h-4 w-4" /></>}
            </Button>
          </div>
        </div>
        <Button asChild variant="outline" onClick={finish} className="w-full border-primary/50">
          <Link to={current.to}>{current.action} <ArrowRight className="ml-2 h-4 w-4" /></Link>
        </Button>
      </DialogContent>
    </Dialog>
  );
}