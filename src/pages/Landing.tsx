import { Link } from "react-router-dom";
import { BrandHome } from "@/components/BrandHome";
import { youtubeChannelUrl, youtubeSubscribeUrl } from "@/config/social";
import { Button } from "@/components/ui/button";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Seo } from "@/components/seo/Seo";
import { ProductStructuredData } from "@/components/seo/ProductStructuredData";
import { LandingJumpNav } from "@/components/landing/LandingJumpNav";
import { DeferredLandingContent } from "@/components/landing/DeferredLandingContent";
import { AppShareQr } from "@/components/share/AppShareQr";
import { SocialLinks } from "@/components/share/SocialLinks";
import { FILMS, HeroFilms, WhiteboardFilms } from "@/components/landing/WhiteboardFilms";
import { APP_FILMS, InsideTheApp } from "@/components/landing/AppFilms";
import { PublicVideoPlaylists } from "@/components/landing/PublicVideoPlaylists";
import { usePublicVideoFeed } from "@/hooks/usePublicVideoFeed";
import { publicVideoJsonLd, videoFeedCovers } from "@/lib/publicVideo";
import { useActiveSection, scrollToSection } from "@/hooks/useActiveSection";
import {
  ClipboardList,
  Users,
  LineChart,
  PenTool,
  CalendarDays,
  Images,
  Sparkles,
  WifiOff,
  ShieldCheck,
  Trophy,
  Smartphone,
  FileText,
  Youtube,
} from "lucide-react";

import { FlowDiagram } from "@/components/flow/FlowDiagram";
import { SEASON_FLOW } from "@/data/journeyFlows";

const NAV_SECTIONS = [
  { id: "sports", label: "Sports" },
  { id: "tour", label: "Tour" },
  { id: "screens", label: "Screens" },
  { id: "how", label: "How it works" },
  { id: "features", label: "Features" },
  { id: "faq", label: "FAQ" },
];

const NAV_SECTION_IDS = NAV_SECTIONS.map((section) => section.id);
const PUBLIC_FILM_IDS = [...FILMS.map((film) => film.id), ...APP_FILMS.filter((film) => film.id !== "w16-terms").map((film) => film.id)];

const sports = [
  {
    name: "Flag Football",
    status: "Available now",
    body: "5-on-5 lineups, route-based play design, snap-by-snap tracking of touches and flag pulls, and rotation planning that keeps every kid on the field.",
    primary: true,
  },
  {
    name: "Basketball",
    status: "Available now",
    body: "Period-by-period lineups, half-court play design, live scoring and rebound tracking, and fair-minutes rotations across the roster.",
  },
  {
    name: "Baseball",
    status: "Rolling out",
    body: "Batting order and field position planning, at-bat and inning tracking, pitch-count awareness, and position rotation across a season.",
  },
  {
    name: "Soccer",
    status: "Rolling out",
    body: "Formation-based lineups, half and substitution planning, match event tracking, and balanced playing time for every player.",
  },
];

const features = [
  {
    icon: Users,
    title: "Roster & player profiles",
    body:
      "Every player in one place: photos, positions, contacts, availability and season-long development notes the whole staff can see.",
  },
  {
    icon: ClipboardList,
    title: "Lineups & rotations",
    body:
      "Build balanced lineups for every drive, period, inning or half, keep playing time fair, and carry the plan straight into game day.",
  },
  {
    icon: LineChart,
    title: "Stat tracking that keeps up",
    body:
      "Big, glove-friendly tap targets record the game as it happens. Totals, trends and per-player growth are ready the moment it ends.",
  },
  {
    icon: PenTool,
    title: "Play & formation design",
    body:
      "Draw plays with your finger on a field or court, save them to your team's library, and pull the right one up in the huddle in one tap.",
  },
  {
    icon: CalendarDays,
    title: "Season calendar",
    body:
      "Games, practices and tournaments in one schedule, shareable with families and exportable to the calendar they already use.",
  },
  {
    icon: Images,
    title: "Team media hub",
    body:
      "Game photos and highlights collected in one gallery, organised by player and event, with fast delivery on any connection.",
  },
  {
    icon: Sparkles,
    title: "AI coaching assistant",
    body:
      "Ask a question mid-practice and get a straight answer — rules, drills, matchup ideas and player development suggestions for your sport.",
  },
  {
    icon: WifiOff,
    title: "Works without signal",
    body:
      "Fields and gyms are signal graveyards. The app keeps working offline and syncs everything the moment you're back on a network.",
  },
  {
    icon: FileText,
    title: "Print-ready packages",
    body:
      "One click turns your plan into clean printouts built for a clipboard: lineups, depth charts, play sheets and practice plans.",
  },
  {
    icon: ShieldCheck,
    title: "Private by team",
    body:
      "Role-based access keeps each team's roster, families and photos separated, with staff permissions you control.",
  },
  {
    icon: Smartphone,
    title: "Phone, tablet, laptop",
    body:
      "Install it on a phone for the sideline, run it on a tablet in the huddle, plan the week on a laptop. Same data everywhere.",
  },
];

const audiences = [
  {
    title: "Head coaches",
    body: "Plan the week, set the lineup, and walk onto the field knowing exactly who plays when.",
  },
  {
    title: "Assistants & stat keepers",
    body: "Record the game from the sideline without paper, then hand over clean numbers immediately.",
  },
  {
    title: "Team managers",
    body: "Schedules, contacts, photos and paperwork organised in one place families can actually use.",
  },
];

const faqs = [
  {
    q: "What is CoachCompass?",
    a: "CoachCompass is a youth and club sports team management platform. It combines roster management, lineup and rotation planning, live stat tracking, play design, scheduling, team media and an AI coaching assistant in one app built for the sideline.",
  },
  {
    q: "Which sports does CoachCompass support?",
    a: "Flag football and basketball are available now, with baseball and soccer rolling out. Every sport shares the same roster, scheduling, stat, media and analytics tools, adapted to that sport's lineups and play design.",
  },
  {
    q: "Does it work on a field or in a gym with no signal?",
    a: "Yes. CoachCompass is offline-first. You can run a full game — lineups, stats, plays — with no connection, and everything syncs automatically once you're back online.",
  },
  {
    q: "Can my whole coaching staff use it?",
    a: "Yes. Head coaches, assistants, stat keepers, team managers and parent helpers each get their own access level, so people see what they need and nothing more.",
  },
  {
    q: "Is our team's data private?",
    a: "Team data is separated by team and protected behind sign-in with role-based permissions. Only people you invite to your team can see your roster, families and photos.",
  },
  {
    q: "How do I get started?",
    a: "Create an account, add your team and roster, and you can build your first lineup the same day. No installation or hardware required.",
  },
];

export default function Landing() {
  const activeSection = useActiveSection(NAV_SECTION_IDS);
  const youtube = youtubeChannelUrl();
  const videoFeed = usePublicVideoFeed();
  const playlistsReady = videoFeedCovers(videoFeed, PUBLIC_FILM_IDS);
  const firstVideo = playlistsReady ? videoFeed.categories[0]?.items[0] : undefined;

  return (
    <div className="landing-page min-h-screen bg-background text-foreground">
      <Seo
        title="CoachCompass | Flag Football, Basketball, Baseball & Soccer Team Management"
        description="Run your youth team from one app: rosters, fair-play lineups and rotations, live stat tracking, play design, schedules and team photos. Flag football first, plus basketball, baseball and soccer. Works offline."
        path="/"
      />
      <ProductStructuredData
        pageName="CoachCompass youth sports team management"
        pagePath="/"
        pageDescription="Youth sports team management for flag football, basketball, baseball and soccer."
        videoJsonLd={publicVideoJsonLd(firstVideo)}
      />

      {/* Nav */}
      <header className="sticky top-0 z-50 border-b border-border/60 bg-background/95 shadow-[var(--shadow-panel)] backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
          <BrandHome>
            <img src="/brand/icon-128.png" alt="" width="40" height="40" className="h-10 w-10 rounded-md object-cover" />
            <span className="text-lg font-black">CoachCompass</span>
          </BrandHome>
          <nav className="hidden items-center gap-1 text-sm text-muted-foreground md:flex">
            {NAV_SECTIONS.map((section) => (
              <a
                key={section.id}
                href={`#${section.id}`}
                aria-current={activeSection === section.id ? "true" : undefined}
                onClick={(e) => {
                  e.preventDefault();
                  window.history.replaceState(null, "", `#${section.id}`);
                  scrollToSection(section.id);
                }}
                className={
                   activeSection === section.id
                     ? "rounded-md bg-primary px-3 py-2 font-bold text-primary-foreground shadow-[var(--shadow-control)]"
                     : "rounded-md px-3 py-2 font-semibold transition-colors hover:bg-secondary hover:text-foreground"
                }
              >
                {section.label}
              </a>
            ))}
          </nav>
          <Button asChild size="sm" className="shadow-[var(--shadow-control)]">
            <Link to="/auth">Sign in</Link>
          </Button>
        </div>
      </header>

      {/* Hero */}
       <section className="relative overflow-hidden border-b border-border">
         <div className="mx-auto max-w-6xl px-4 pb-12 pt-8 text-center md:pt-20">
            <p className="mx-auto max-w-max text-xs font-bold uppercase text-primary md:text-sm">
              Built on the sideline, not in an office
            </p>
            <h1 className="mx-auto mt-4 max-w-4xl text-4xl font-black leading-tight md:mt-6 md:text-6xl">
              Lineups, live stats and plays for your{" "}
              <span className="text-primary">youth team</span>, in one app
            </h1>
            <p className="mx-auto mt-4 max-w-2xl text-sm leading-relaxed text-muted-foreground md:mt-5 md:text-lg">
              Fair playing time in one tap, stats on the sideline, and your roster, schedule and photos in one
              place. Works without Wi-Fi. Flag football, basketball, baseball and soccer.
            </p>
            <ul className="mx-auto mt-4 flex max-w-2xl flex-wrap justify-center gap-2 text-xs font-semibold md:text-sm" aria-label="Why coaches use it">
              {["Team ready in about a minute", "Fair rotations, automatically", "Free trial, cancel any time"].map((point) => (
                <li key={point} className="rounded-full border border-primary/40 bg-primary/10 px-3 py-1">{point}</li>
              ))}
            </ul>
           <div className="mt-6 flex flex-wrap items-center justify-center gap-3 md:mt-8">
             <Button asChild size="lg" className="min-h-12 flex-1 shadow-[var(--shadow-pink)] sm:flex-none">
               <Link to="/auth">Get started free</Link>
             </Button>
             <Button asChild size="lg" variant="outline" className="min-h-12 flex-1 border-primary/70 shadow-[var(--shadow-control)] sm:flex-none">
               <a href="#tour" onClick={(event) => { event.preventDefault(); window.history.replaceState(null, "", "#tour"); scrollToSection("tour"); }}>Explore the app</a>
             </Button>
           </div>

            <div className="mx-auto mt-8 max-w-4xl md:mt-12">
              {playlistsReady && firstVideo ? (
                <a href="#films" className="relative block overflow-hidden rounded-lg border border-border bg-black" aria-label="Explore CoachCompass video playlists">
                  <img src={firstVideo.poster_url} alt="" className="aspect-video w-full object-cover" />
                  <span className="absolute inset-x-0 bottom-0 bg-black/75 px-4 py-3 font-bold text-white">Explore the video playlists</span>
                </a>
              ) : <HeroFilms />}
            </div>
            {youtube && (
              <div className="mx-auto mt-4 flex max-w-4xl flex-wrap items-center justify-center gap-3 text-sm" data-testid="youtube-cta">
                <a href={youtube} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-2 font-semibold underline-offset-4 hover:underline">
                  <Youtube className="h-5 w-5 text-primary" aria-hidden /> Visit our YouTube channel
                </a>
                <Button asChild size="sm" variant="outline" className="min-h-11 border-primary/70">
                  <a href={youtubeSubscribeUrl(youtube)} target="_blank" rel="noopener noreferrer">Subscribe</a>
                </Button>
              </div>
            )}
         </div>
       </section>

      <DeferredLandingContent />

      {playlistsReady ? (
        <section id="films" aria-labelledby="films-heading" className="scroll-mt-20 mx-auto max-w-4xl px-4 py-16">
          <p className="text-sm font-bold uppercase text-primary">See it run</p>
          <h2 id="films-heading" className="mt-2 text-3xl font-black tracking-tight md:text-4xl">CoachCompass on YouTube</h2>
          <p className="mt-3 text-muted-foreground">Explore the app, choose your sport and find your next coaching tool.</p>
          <div className="mt-6"><PublicVideoPlaylists feed={videoFeed} autoplay /></div>
        </section>
      ) : <><WhiteboardFilms /><InsideTheApp /></>}


      {/* Proof strip */}
      <section className="border-y border-border bg-card/50">
        <div className="mx-auto grid max-w-6xl grid-cols-2 gap-6 px-4 py-8 text-center md:grid-cols-4">
          {[
            ["4 sports", "One consistent playbook"],
            ["Offline-first", "No signal required"],
            ["Seconds", "To set a full lineup"],
            ["Any device", "Phone, tablet, laptop"],
          ].map(([big, small]) => (
            <div key={big}>
              <p className="text-xl font-black text-primary md:text-2xl">{big}</p>
              <p className="mt-1 text-xs leading-tight text-muted-foreground md:text-sm">{small}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Sports */}
      <section id="sports" className="scroll-mt-20 mx-auto max-w-6xl px-4 py-20">
        <h2 className="max-w-3xl text-3xl font-black tracking-tight md:text-4xl">
          One platform, built sport by sport
        </h2>
        <p className="mt-4 max-w-2xl leading-relaxed text-muted-foreground">
          Every sport gets the same core tools — roster, lineups, stats, plays, schedule,
          media — shaped around how that game is actually coached. Learn it once and it
          carries from fall flag football to spring baseball.
        </p>
        <div className="mt-10 grid gap-5 md:grid-cols-2">
          {sports.map(({ name, status, body, primary }) => (
            <article
              key={name}
              className={`rounded-lg border bg-card p-6 shadow-[var(--shadow-panel)] ${
                primary ? "border-primary" : "border-border"
              }`}
            >
              <div className="flex items-center justify-between gap-3">
                <h3 className="text-xl font-black leading-tight">{name}</h3>
                <span
                  className={`rounded-full px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide ${
                    primary
                      ? "bg-primary text-primary-foreground"
                      : "bg-secondary text-secondary-foreground"
                  }`}
                >
                  {status}
                </span>
              </div>
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{body}</p>
            </article>
          ))}
        </div>
      </section>

      <section id="journey" aria-labelledby="journey-heading" className="scroll-mt-20 border-y border-border bg-card/40">
        <div className="mx-auto max-w-6xl px-4 py-20">
          <p className="text-sm font-bold uppercase tracking-widest text-primary">How a season flows</p>
          <h2 id="journey-heading" className="mt-2 text-3xl font-black leading-tight md:text-4xl">From first practice to real, measured progress</h2>
          <p className="mt-3 max-w-2xl leading-relaxed text-muted-foreground">Every player starts with a guided benchmark test (sprints, agility, strength, jumps and sport skills), so you can show families how far each one has come.</p>
          <FlowDiagram label="CoachCompass season journey" steps={SEASON_FLOW} className="mt-10" />
        </div>
      </section>

      {/* Showcase */}
      <section id="how" className="scroll-mt-20 mx-auto grid max-w-6xl gap-12 px-4 pb-20 md:grid-cols-2">
        <div className="rounded-lg border border-border bg-card p-6 shadow-[var(--shadow-panel)]">
          <div>
            <h2 className="text-3xl font-black tracking-tight md:text-4xl">
              Your whole season on one screen
            </h2>
            <p className="mt-4 leading-relaxed text-muted-foreground">
              Open the app and see what matters today: who's available, what's next on the
              calendar, how the team is trending and which players are due for attention.
              No digging through folders, texts and screenshots.
            </p>
            <ul className="mt-6 space-y-3 text-sm text-muted-foreground">
              {[
                "Roster, availability and contacts kept current by the whole staff",
                "Upcoming games and practices with everything you need attached",
                "Season trends surfaced automatically, not built by hand",
              ].map((item) => (
                <li key={item} className="flex gap-3 leading-snug">
                  <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
                  {item}
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="rounded-lg border border-border bg-card p-6 shadow-[var(--shadow-panel)]">
          <div>
            <h2 className="text-3xl font-black tracking-tight md:text-4xl">
              Draw it, save it, call it in the huddle
            </h2>
            <p className="mt-4 leading-relaxed text-muted-foreground">
              Sketch a play with your finger — routes on a field, movement on a court —
              keep it in your team's playbook, and load it in one tap when the clock is
              running. Queue the plays you expect to need before kickoff so you're never
              scrolling under pressure.
            </p>
            <ul className="mt-6 space-y-3 text-sm text-muted-foreground">
              {[
                "Finger-drawn plays with player markers and movement",
                "A shared playbook your assistants can use too",
                "Huddle-sized layout you can read at arm's length",
              ].map((item) => (
                <li key={item} className="flex gap-3 leading-snug">
                  <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
                  {item}
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="rounded-lg border border-border bg-card p-6 shadow-[var(--shadow-panel)]">
          <div>
            <h2 className="text-3xl font-black tracking-tight md:text-4xl">
              Track the game without missing it
            </h2>
            <p className="mt-4 leading-relaxed text-muted-foreground">
              Oversized tap targets and haptic feedback let you log the action with your
              eyes on the play. When the game ends, the numbers are already totalled,
              shared with your staff and rolled into each player's season picture.
            </p>
            <ul className="mt-6 space-y-3 text-sm text-muted-foreground">
              {[
                "One-thumb tracking that works with cold hands",
                "Corrections without restarting the game",
                "Post-game summaries and exports ready instantly",
              ].map((item) => (
                <li key={item} className="flex gap-3 leading-snug">
                  <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
                  {item}
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="rounded-lg border border-border bg-card p-6 shadow-[var(--shadow-panel)]">
          <div>
            <h2 className="text-3xl font-black tracking-tight md:text-4xl">
              Same app, next season, next sport
            </h2>
            <p className="mt-4 leading-relaxed text-muted-foreground">
              Coaches rarely stick to one sport, and neither do families. Move from flag
              football to basketball, baseball or soccer and keep the same workflow, the
              same staff roles and the same player history following each kid.
            </p>
            <ul className="mt-6 space-y-3 text-sm text-muted-foreground">
              {[
                "Consistent roster, lineup and stat tools across every sport",
                "Player development that carries season to season",
                "Multi-team access for coaches running more than one squad",
              ].map((item) => (
                <li key={item} className="flex gap-3 leading-snug">
                  <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
                  {item}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* Features grid */}
      <section id="features" className="scroll-mt-20 border-t border-border bg-card/30">
        <div className="mx-auto max-w-6xl px-4 py-20">
          <h2 className="max-w-3xl text-3xl font-black tracking-tight md:text-4xl">
            Everything a team needs, nothing it doesn't
          </h2>
          <p className="mt-4 max-w-2xl leading-relaxed text-muted-foreground">
            CoachCompass replaces the pile of apps, group chats, printouts and spreadsheets
            most teams run on — with tools designed for a loud sideline and a short timeout.
          </p>
          <div className="mt-10 grid overflow-hidden rounded-lg border border-primary/40 bg-card shadow-[var(--shadow-panel)] ">
              <div className="flex flex-col justify-center p-6 sm:p-8">
                <p className="inline-flex items-center gap-2 text-sm font-bold uppercase text-primary">
                  <Trophy className="h-4 w-4" aria-hidden="true" />
                  Built-in capabilities · Team awards
                </p>
                <h3 className="mt-2 text-2xl font-black leading-tight md:text-3xl">Awards &amp; Recognition Engine</h3>
                <p className="mt-3 leading-relaxed text-muted-foreground">
                  Effort, sportsmanship and heart deserve recognition all season long. Give awards from any player's card with one tap, keep each athlete's award history, and send families an end-of-season package with stats, awards, photos and a coach letter.
                </p>
                <ul className="mt-4 flex flex-wrap gap-2 text-xs font-semibold" aria-label="Award types">
                  {["Game Captain", "Game MVP", "Season MVP", "Most Improved", "Best Teammate", "Hustle Award", "Defensive & Offensive Player", "Custom awards"].map((name) => (
                    <li key={name} className="rounded-md bg-secondary/80 px-2.5 py-1 text-secondary-foreground">{name}</li>
                  ))}
                </ul>
              </div>
          </div>
          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {features.map(({ icon: Icon, title, body }) => (
              <article
                key={title}
                 className="rounded-lg border border-border bg-card p-5 shadow-[var(--shadow-panel)] transition-all duration-200 hover:border-primary/60 hover:shadow-[var(--shadow-control)] motion-reduce:transition-none"
              >
                <Icon className="h-6 w-6 text-primary" aria-hidden="true" />
                <h3 className="mt-4 text-base font-bold leading-tight">{title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{body}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* Audiences */}
      <section id="who" className="mx-auto max-w-6xl px-4 py-20">
        <h2 className="text-3xl font-black tracking-tight md:text-4xl">
          Built for the whole bench
        </h2>
        <div className="mt-10 grid gap-5 md:grid-cols-3">
          {audiences.map(({ title, body }) => (
            <div key={title} className="rounded-xl border border-border bg-card p-6">
              <h3 className="text-lg font-bold leading-tight">{title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="scroll-mt-20 border-t border-border bg-card/30">
        <div className="mx-auto max-w-3xl px-4 py-20">
          <h2 className="text-3xl font-black tracking-tight md:text-4xl">
            Frequently asked questions
          </h2>
          <Accordion type="single" collapsible className="mt-8">
            {faqs.map(({ q, a }) => (
              <AccordionItem key={q} value={q}>
                <AccordionTrigger className="text-left text-base font-semibold leading-snug">
                  {q}
                </AccordionTrigger>
                <AccordionContent className="text-sm leading-relaxed text-muted-foreground">
                  {a}
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </div>
      </section>

      {/* CTA */}
      <section className="mx-auto max-w-4xl px-4 py-20 text-center">
        <h2 className="text-3xl font-black tracking-tight md:text-4xl">
          Get your season organised before the next whistle
        </h2>
        <p className="mx-auto mt-4 max-w-xl leading-relaxed text-muted-foreground">
          Create your team, add your roster and build your first lineup today.
        </p>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
          <Button asChild size="lg" className="shadow-[var(--shadow-pink)]">
            <Link to="/auth">Get started free</Link>
          </Button>
          <Button asChild size="lg" variant="outline">
            <Link to="/auth?demo=true">Try Coach Demo</Link>
          </Button>
        </div>
        <AppShareQr surface="landing" className="mt-12" />
      </section>

      {/* Floating Jump-To Section Navigation */}
      <LandingJumpNav activeSection={activeSection} />

      {/* Professional Redesigned Footer */}
      <footer className="border-t border-border bg-card/60 backdrop-blur">
        <div className="mx-auto max-w-6xl px-4 py-12">
          <div className="grid gap-8 md:grid-cols-4">
            <div className="space-y-3 md:col-span-2">
              <BrandHome>
                <img src="/brand/icon-128.png" alt="" width="32" height="32" className="h-8 w-8 rounded-md object-cover" />
                <span className="text-lg font-black tracking-tight">CoachCompass</span>
              </BrandHome>
              <p className="text-sm font-medium text-foreground">
                Built on the sideline, not in an office.
              </p>
              <p className="max-w-md text-xs leading-relaxed text-muted-foreground">
                The all-in-one sideline command center for youth sports. Rosters, fair rotations, touch-first playbook, and live game tracking engineered for coaches, assistants, and parents.
              </p>
              <SocialLinks surface="footer" className="-ml-3" />
            </div>

            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-foreground">Navigation</p>
              <ul className="mt-3 space-y-0 text-xs text-muted-foreground md:space-y-2">
                <li><a href="#sports" className="inline-flex min-h-[44px] items-center hover:text-primary transition-colors md:min-h-0">Sports Supported</a></li>
                <li><a href="#tour" className="inline-flex min-h-[44px] items-center hover:text-primary transition-colors md:min-h-0">Interactive Tour</a></li>
                <li><a href="#screens" className="inline-flex min-h-[44px] items-center hover:text-primary transition-colors md:min-h-0">Screen Explorer</a></li>
                <li><a href="#how" className="inline-flex min-h-[44px] items-center hover:text-primary transition-colors md:min-h-0">How It Works</a></li>
                <li><a href="#faq" className="inline-flex min-h-[44px] items-center hover:text-primary transition-colors md:min-h-0">FAQ</a></li>
              </ul>
            </div>

            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-foreground">Platform &amp; Legal</p>
              <ul className="mt-3 space-y-0 text-xs text-muted-foreground md:space-y-2">
                <li><Link to="/auth" className="inline-flex min-h-[44px] items-center hover:text-primary transition-colors md:min-h-0">Coach Sign In</Link></li>
                <li><Link to="/auth?demo=true" className="inline-flex min-h-[44px] items-center hover:text-primary transition-colors md:min-h-0">Explore Demo Mode</Link></li>
                <li><Link to="/privacy" className="inline-flex min-h-[44px] items-center hover:text-primary transition-colors md:min-h-0">Privacy</Link></li>
                <li><Link to="/terms" className="inline-flex min-h-[44px] items-center hover:text-primary transition-colors md:min-h-0">Terms</Link></li>
                <li><a href="https://coachcompass.engineware.ai" className="inline-flex min-h-[44px] items-center hover:text-primary transition-colors md:min-h-0">Web Cloud App</a></li>
                <li><span className="inline-flex min-h-[44px] items-center text-muted-foreground/80 md:min-h-0">iOS App: ai.coachcompass.app</span></li>
              </ul>
            </div>
          </div>

          <div className="mt-8 flex flex-col items-center justify-between gap-4 border-t border-border/60 pt-6 text-xs text-muted-foreground sm:flex-row">
            <p>© {new Date().getFullYear()} CoachCompass. Since January 2026. All rights reserved.</p>
            <p className="flex items-center gap-1.5 font-medium">
              Powered by{" "}
              <a href="https://engineware.ai" target="_blank" rel="noopener noreferrer" className="inline-flex min-h-[44px] items-center font-semibold text-foreground underline-offset-4 hover:underline md:min-h-0">engineware.ai</a>
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
