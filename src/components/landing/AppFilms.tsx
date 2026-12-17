import { useState } from "react";
import { Link } from "react-router-dom";
import { FilmPicker, FilmPlayer, filmSrc, type Film } from "./WhiteboardFilms";
import { usePublicVideoFeed } from "@/hooks/usePublicVideoFeed";
import { PublicVideoPlaylists } from "./PublicVideoPlaylists";

// "Inside the app" walkthroughs (2026-11-03): short screen recordings of the real app in demo mode, one per feature.
// Web copies live in public/films (w01-... to w17-..., 1280x720 plus a poster). URLs go through filmSrc() so they
// resolve to the public site inside the iOS app too. Masters are in the EngineWare Collateral Library
// (service CoachCompass, tags walkthrough, app).
/** `help` is the Help Center manual section (/docs?section=<id>) that explains the same feature in words. */
export type AppFilm = Film & { readonly help: string };

export const APP_FILMS: readonly AppFilm[] = [
  { id: "w01-tour", title: "Tour of the app", line: "Start the demo, take the five-step tour and open any tool from the menu.", help: "getting-started" },
  { id: "w02-roster", title: "Roster and player profiles", line: "Sort your players, then open a profile for skills, stats and a development plan.", help: "roster-management" },
  { id: "w03-whiteboard", title: "Whiteboard: draw, name, run", line: "Pick a formation, draw the routes, name the play and watch it run.", help: "whiteboard" },
  { id: "w04-sports", title: "Every sport", line: "Basketball half and full court, soccer, the diamond and flag football on one board.", help: "whiteboard" },
  { id: "w05-playbook", title: "Playbook and formations", line: "Switch formations and open saved plays, trick plays included.", help: "whiteboard" },
  { id: "w06-drills", title: "Drill library", line: "Search, filter, tick a few drills and print a tearsheet for each.", help: "skills-tracking" },
  { id: "w07-plan", title: "Practice plan builder", line: "Start from a plan, weight the skills your team needs and see the total time.", help: "skills-tracking" },
  { id: "w08-gameday", title: "Game Day", line: "Maximize the field, pinch to zoom, then set the lineup and depth chart.", help: "game-day" },
  { id: "w09-rules", title: "League rules", line: "Pick your league, search its rules and open the real rulebook PDF in the app.", help: "game-day" },
  { id: "w10-calendar", title: "Calendar and scheduling", line: "Schedule a weekly practice and subscribe from Google, Outlook or Apple Calendar.", help: "calendar" },
  { id: "w11-sharing", title: "Sharing with parents", line: "Share the roster, a player card, a play video or the schedule link.", help: "exports" },
  { id: "w12-help", title: "Settings and help center", line: "Team settings, guides for every screen, release notes and support.", help: "troubleshooting" },
  { id: "w13-phone", title: "On your phone", line: "The key flows at phone size: whiteboard, roster, calendar and rules.", help: "getting-started" },
  { id: "w14-gameday-live", title: "Game Day Live", line: "Tap the down, ball spot and score, hit Break, and see the league rule reminder for that moment.", help: "game-day" },
  { id: "w15-billing", title: "Billing and the free trial", line: "The 14-day trial terms, the price and date shown up front, and the consent box. Nothing is charged during the trial.", help: "billing" },
  { id: "w16-terms", title: "Terms of use", line: "Your account, the free trial, automatic renewal and how to cancel, in plain words.", help: "billing" },
  { id: "w17-team-roles", title: "Team roles and invites", line: "Create a team, assign head and assistant coaches, add volunteers and invite your roster's families.", help: "team-members" },
] as const;

/** Landing page section: one big player and a one-row picker, same pattern as the whiteboard films. */
export function InsideTheApp() {
  return (
    <section id="inside-the-app" aria-labelledby="inside-heading" className="scroll-mt-20 mx-auto max-w-4xl px-4 py-20">
      <p className="text-sm font-bold uppercase text-primary">Inside the app</p>
      <h2 id="inside-heading" className="mt-2 max-w-3xl text-3xl font-black leading-tight tracking-tight md:text-4xl">
        See every screen before you sign up.
      </h2>
      <p className="mt-4 max-w-2xl leading-relaxed text-muted-foreground">
        Short screen recordings of the real app with a demo team. One film per feature, about half a minute each.
      </p>
      <div className="mt-8">
        <FilmPicker films={APP_FILMS} label="Inside the app films" />
      </div>
    </section>
  );
}

/** Help Center "Watch how" list: a card per feature film; tapping a card plays it above the list. */
export function WatchHow() {
  const [active, setActive] = useState<AppFilm | null>(null);
  const feed = usePublicVideoFeed();
  // Only published public walkthroughs are offered by this feed. Missing films retain local playback.
  const helpFeed = { ...feed, categories: feed.categories.map((category) => ({ ...category,
    items: category.items.filter((video) => video.item_key !== "w16-terms" && APP_FILMS.some((film) => film.id === video.item_key)),
  })).filter((category) => category.items.length > 0) };
  const published = active && helpFeed.categories.some((category) => category.items.some((video) => video.item_key === active.id));
  return (
    <section aria-labelledby="watch-how-heading" className="print:hidden border-b bg-card/40 p-4 md:p-6">
      <p id="watch-how-heading" className="mb-4 text-sm font-bold uppercase tracking-widest text-primary">Watch how</p>
      {active && (
        <div className="mb-4 max-w-3xl">
          {published ? <PublicVideoPlaylists key={active.id} feed={helpFeed} surface="help" initialItemKey={active.id} /> : <FilmPlayer film={active} />}
          <p className="mt-3 font-bold leading-tight">{active.title}</p>
          <p className="mt-1 text-sm text-muted-foreground">{active.line}</p>
          <Link to={`/docs?section=${active.help}`} className="mt-1 inline-flex min-h-[44px] items-center text-sm font-bold text-primary underline">
            Read the guide
          </Link>
        </div>
      )}
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {APP_FILMS.map((f) => (
          <li key={f.id}>
            <button
              type="button"
              onClick={() => setActive(f)}
              aria-pressed={active?.id === f.id}
              className={`flex min-h-[44px] w-full items-center gap-3 rounded-md border p-2 text-left transition-colors ${
                active?.id === f.id ? "border-primary ring-2 ring-primary" : "border-border hover:border-primary/60"
              }`}
            >
              <img src={filmSrc(f.id, "jpg")} alt="" loading="lazy" decoding="async" className="aspect-video w-28 shrink-0 rounded object-cover" />
              <span>
                <span className="block text-sm font-bold leading-tight">{f.title}</span>
                <span className="mt-0.5 block text-xs leading-snug text-muted-foreground">{f.line}</span>
              </span>
            </button>
            <Link to={`/docs?section=${f.help}`} className="mt-1 inline-flex min-h-[44px] items-center px-1 text-xs font-bold text-primary underline">
              Read the guide
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
