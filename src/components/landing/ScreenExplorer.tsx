import { useState } from "react";
import { BarChart3, CalendarDays, ClipboardList, Images, Radio, Route, Users } from "lucide-react";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { LazyMediaImage } from "@/components/landing/LazyMediaImage";
import dashboardShot from "@/assets/landing-ff-dashboard.jpg";
import playsShot from "@/assets/landing-playbook-grid.png";
import whiteboardShot from "@/assets/landing-whiteboard-routes.png";
import statsShot from "@/assets/landing-stats.jpg";
import skillsRosterShot from "@/assets/landing-skills-roster-sanitized.png";
import analyticsShot from "@/assets/landing-analytics-trends.png";

const screens = {
  command: {
    tab: "Command center",
    title: "Know what needs your attention before warmups",
    copy: "The opening view connects today's schedule, player availability, recent progress and the next coaching decision.",
    image: dashboardShot,
    alt: "CoachCompass team command center with schedule, roster readiness and season progress",
    icon: CalendarDays,
    details: ["Game and practice timeline", "Availability changes surfaced", "Quick paths to the active plan"],
  },
  lineup: {
    tab: "Whiteboard & Routes",
    title: "Interactive route runner & animated playbook",
    copy: "Touch-designed route drawing with motion speed controls, shot clocks, route progressions and primary target highlighting.",
    image: whiteboardShot,
    alt: "CoachCompass whiteboard settings and animated route display",
    icon: Users,
    details: ["Position assignments & animations", "Route labels & read progression", "Custom shot clock duration"],
  },
  playbook: {
    tab: "Playbook Grid",
    title: "25+ situational plays ready in one tap",
    copy: "Categorized by passing, running, goal line, and trick plays. Instantly loadable during high-pressure timeouts.",
    image: playsShot,
    alt: "CoachCompass 25-play library grid selector",
    icon: Route,
    details: ["One-tap huddle execution", "Goal line, passing & trick sets", "Active play countdown timer"],
  },
  stats: {
    tab: "Live stats & Analytics",
    title: "Skill trends over time & live game metrics",
    copy: "Track individual skill growth across 8 attributes, composite team indexes, and custom time ranges.",
    image: analyticsShot,
    alt: "CoachCompass coach analytics dashboard showing skill trends over time",
    icon: BarChart3,
    details: ["Multi-week time series data", "Attribute regression & distribution", "Printable weekly reports & exports"],
  },
  intelligence: {
    tab: "Skills Roster",
    title: "Rate players 1-10 and track season-long growth",
    copy: "Interactive sliders with immediate visual tiers from Needs Work to Elite across speed, catching, throwing, defense, and attitude.",
    image: skillsRosterShot,
    alt: "CoachCompass skills roster rating cards with development tracking",
    icon: Radio,
    details: ["8 core attribute rubrics", "Live composite rating calculations", "Historical snapshot timeline"],
  },
  media: {
    tab: "Media & Data Hub",
    title: "Printable packages for games, practices & athletes",
    copy: "Generate clipboard-ready practice sheets, pre-game lineups, individual athlete packets, and team stat exports.",
    image: dashboardShot,
    alt: "CoachCompass team workspace screenshot; media hub imagery",
    icon: Images,
    details: ["Player and event organization", "1-click PDF/CSV package builder", "Private team isolation"],
  },
} as const;

type ScreenKey = keyof typeof screens;

export function ScreenExplorer() {
  const [active, setActive] = useState<ScreenKey>("command");
  const screen = screens[active];
  const Icon = screen.icon;

  return (
    <section className="border-y border-border bg-card/30" aria-labelledby="screens-heading">
      <div className="mx-auto max-w-6xl px-4 py-20">
        <p className="text-sm font-bold uppercase text-primary">Explore individual screens</p>
        <h2 id="screens-heading" className="mt-2 max-w-3xl text-3xl font-black leading-tight md:text-4xl">A closer look at how the work actually flows</h2>
        <p className="mt-4 max-w-2xl leading-relaxed text-muted-foreground">Detailed, read-only examples show the experience coaches use without exposing private team data or proprietary scoring logic.</p>

        <Tabs value={active} onValueChange={(value) => setActive(value as ScreenKey)} className="mt-8">
          <TabsList className="grid h-auto w-full grid-cols-2 gap-2 bg-transparent p-0 md:grid-cols-3 lg:grid-cols-6" aria-label="Choose a product screen">
            {(Object.entries(screens) as [ScreenKey, typeof screens[ScreenKey]][]).map(([key, item]) => (
              <TabsTrigger key={key} value={key} className="min-h-14 whitespace-normal rounded-md border border-border bg-secondary px-2 py-2 font-bold leading-tight text-secondary-foreground shadow-[var(--shadow-panel)] transition-all duration-200 hover:-translate-y-0.5 hover:border-primary hover:text-foreground hover:shadow-[var(--shadow-control)] data-[state=active]:border-primary data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-[var(--shadow-pink)] motion-reduce:transform-none motion-reduce:transition-none">{item.tab}</TabsTrigger>
            ))}
          </TabsList>
        </Tabs>

        <div className="mt-6 grid overflow-hidden rounded-lg border border-border bg-card shadow-[var(--shadow-panel)] lg:grid-cols-[0.9fr_1.1fr]">
          <div key={active} className="p-6 animate-in fade-in duration-200 motion-reduce:animate-none sm:p-8" aria-live="polite">
            <Icon className="h-8 w-8 text-primary" aria-hidden="true" />
            <h3 className="mt-5 text-2xl font-black leading-tight">{screen.title}</h3>
            <p className="mt-3 leading-relaxed text-muted-foreground">{screen.copy}</p>
            <div className="mt-7 space-y-3">
              {screen.details.map((detail, index) => (
                <div key={detail} className="flex items-center gap-3 border-b border-border pb-3 last:border-0">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-black text-primary">{index + 1}</span>
                  <p className="font-semibold leading-tight">{detail}</p>
                </div>
              ))}
            </div>
            <div className="mt-7 flex items-center gap-2 text-xs font-semibold uppercase text-muted-foreground"><ClipboardList className="h-4 w-4 text-primary" /> Demonstration content · read only</div>
          </div>
          <div className="relative min-h-[300px] border-t border-border lg:min-h-[540px] lg:border-l lg:border-t-0">
            <div className="absolute inset-0">
              <LazyMediaImage key={active} src={screen.image} alt={screen.alt} width={1600} height={1008} sizes="(max-width: 1024px) 100vw, 55vw" className="object-contain object-top" />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}