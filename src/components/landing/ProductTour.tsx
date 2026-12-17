import { useState } from "react";
import { ShieldCheck } from "lucide-react";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { LazyMediaImage } from "@/components/landing/LazyMediaImage";
import ffDashboardShot from "@/assets/landing-ff-dashboard.jpg";
import basketballShot from "@/assets/landing-basketball-preview.jpg";
import baseballShot from "@/assets/landing-baseball-preview.jpg";
import soccerShot from "@/assets/landing-soccer-preview.jpg";
import athleteShot from "@/assets/landing-skills-roster-sanitized.png";

const tours = {
  flag: {
    name: "Flag football",
    label: "Live experience",
    image: ffDashboardShot,
    alt: "Read-only preview of the CoachCompass flag football dashboard",
    heading: "Saturday game command center",
    summary: "See availability, the next matchup and the game-day plan without switching apps.",
    details: ["Roster readiness", "Drive-by-drive planning", "Saved play queue"],
  },
  basketball: {
    name: "Basketball",
    label: "Illustrative preview",
    image: basketballShot,
    alt: "Illustrative concept of a basketball period rotation screen, not a live app screenshot",
    heading: "Rotation and game overview",
    summary: "Move from period plans to live scoring and player development in one familiar view.",
    details: ["Court positions", "Period rotations", "Playing time"],
  },
  baseball: {
    name: "Baseball",
    label: "Illustrative preview",
    image: baseballShot,
    alt: "Concept preview of the CoachCompass baseball experience",
    heading: "Inning and position planner",
    summary: "Preview batting order, field rotations and pitch-count awareness built around the same team workflow.",
    details: ["Field positions", "Inning lineups", "Batting order"],
  },
  soccer: {
    name: "Soccer",
    label: "Illustrative preview",
    image: soccerShot,
    alt: "Concept preview of the CoachCompass soccer experience",
    heading: "Formation and match overview",
    summary: "Preview formation planning, substitution windows and match events with balanced playing time in view.",
    details: ["Formation planning", "Substitution windows", "Match events"],
  },
  athletes: {
    name: "Athlete & Skills view",
    label: "Actual app screen · sanitized live data",
    image: athleteShot,
    alt: "Actual CoachCompass skills roster screen with 8-attribute development rubrics and progression tracking",
    heading: "Track development, season after season",
    summary: "Player development, attribute rubrics, availability and skill progress stay organized in one live view.",
    details: ["8-Attribute rubrics", "Live composite rating", "Development history"],
  },
} as const;

type TourKey = keyof typeof tours;

export function ProductTour() {
  const [active, setActive] = useState<TourKey>("flag");
  const tour = tours[active];

  return (
    <section className="border-y border-border bg-card/30" aria-labelledby="tour-heading">
      <div className="mx-auto max-w-6xl px-4 py-20">
        <div className="max-w-3xl">
          <p className="text-sm font-bold uppercase text-primary">Product tour</p>
          <h2 id="tour-heading" className="mt-2 text-3xl font-black leading-tight md:text-4xl">One coaching rhythm, shaped for every sport</h2>
          <p className="mt-4 leading-relaxed text-muted-foreground">See the coaching workspace by sport. Illustrative previews are marked clearly; the athlete screen uses demonstration data.</p>
        </div>

        <Tabs value={active} onValueChange={(value) => setActive(value as TourKey)} className="mt-8">
          <TabsList className="grid h-auto w-full grid-cols-2 gap-2 bg-transparent p-0 sm:grid-cols-3 lg:grid-cols-5" aria-label="Choose a sport or athlete experience">
            {(Object.entries(tours) as [TourKey, typeof tours[TourKey]][]).map(([key, item]) => (
              <TabsTrigger key={key} value={key} className="min-h-12 whitespace-normal rounded-md border border-border bg-secondary px-3 py-2 font-bold leading-tight text-secondary-foreground shadow-[var(--shadow-panel)] transition-all duration-200 hover:-translate-y-0.5 hover:border-primary hover:text-foreground hover:shadow-[var(--shadow-control)] data-[state=active]:border-primary data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-[var(--shadow-pink)] motion-reduce:transform-none motion-reduce:transition-none">{item.name}</TabsTrigger>
            ))}
          </TabsList>
        </Tabs>

        <div className="mt-6 overflow-hidden rounded-lg border border-border bg-card shadow-[var(--shadow-panel)]">
          <div className="grid lg:grid-cols-[1.15fr_0.85fr]">
            <div className="relative min-h-[260px] border-b border-border lg:min-h-[520px] lg:border-b-0 lg:border-r">
              <div className="absolute inset-0">
                <LazyMediaImage key={active} src={tour.image} alt={tour.alt} width={1600} height={1008} sizes="(max-width: 1024px) 100vw, 58vw" className="object-contain" />
              </div>
              <div className="absolute left-4 top-4 rounded-md border border-border bg-background/90 px-3 py-1.5 text-xs font-bold uppercase text-foreground backdrop-blur">{tour.label}</div>
            </div>
            <div key={active} className="p-5 sm:p-7 animate-in fade-in duration-200 motion-reduce:animate-none" aria-live="polite">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-semibold text-primary">{tour.name}</p>
                  <h3 className="mt-1 text-2xl font-black leading-tight">{tour.heading}</h3>
                </div>
                <ShieldCheck className="h-7 w-7 shrink-0 text-primary" aria-label="Read-only demonstration" />
              </div>
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{tour.summary}</p>

              <div className="mt-6 grid gap-2 sm:grid-cols-3">
                {tour.details.map((detail) => (
                  <div key={detail} className="flex min-h-16 items-center rounded-md border border-primary/30 bg-primary/10 p-3 text-sm font-bold leading-tight text-foreground shadow-[var(--shadow-control)]">
                    {detail}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
