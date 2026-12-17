import { useEffect, useRef, useState } from "react";
import { Play, Volume2 } from "lucide-react";
import { publicOrigin } from "@/lib/publicOrigin";

// Whiteboard films (v1.1, 2026-11-02): real recordings of the CoachCompass whiteboard with the Demo Comets team.
// Web copies live in public/films. The iOS build strips them (ios-testflight.yml), so every URL is built from
// publicOrigin(): the website itself on the web, https://coachcompass.engineware.ai inside the app.
// Masters and 4K picks are in the EngineWare Collateral Library (service CoachCompass, tag whiteboard).
export const FILMS = [
  { id: "01-hail-mary", title: "Watch it run", line: "Pick a saved play, hit show, and every kid sees their route at game speed." },
  { id: "07-every-sport", title: "Every sport", line: "Flag football, basketball, soccer and the diamond. Same board, the right surface." },
  { id: "02-draw-name-run", title: "Draw it. Name it. Run it.", line: "Chalk a play with your finger, name it, and it is in your playbook for good." },
  { id: "04-trick-plays", title: "Trick plays", line: "Flea flicker and double reverse on the tablet, then log the touchdown." },
  { id: "08-drills", title: "Practice drills", line: "Ladders, cones and shuttles laid out and animated before practice starts." },
  { id: "09-shadow-defense", title: "See the defense", line: "Turn on the shadow defense and watch the zones open up." },
  { id: "03-right-kid-right-spot", title: "Right kid. Right spot.", line: "Sub a player by name in one tap. She sees exactly where to go." },
  { id: "06-speed-loop", title: "Set it on loop", line: "Slow it down to walk it through, speed it up to game tempo, loop it for the huddle." },
] as const;

export type Film = { readonly id: string; readonly title: string; readonly line: string };

export const filmSrc = (id: string, ext: "mp4" | "jpg") => `${publicOrigin()}/films/${id}.${ext}`;

const reducedMotion = () =>
  typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/** One film. `ambient` starts muted and looping (hero); a tap restarts it from the top with sound and controls. */
export function FilmPlayer({ film, ambient }: { film: Film; ambient?: boolean }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [mode, setMode] = useState<"poster" | "ambient" | "sound">(ambient && !reducedMotion() ? "ambient" : "poster");

  useEffect(() => {
    setMode(ambient && !reducedMotion() ? "ambient" : "poster");
  }, [film.id, ambient]);

  const playWithSound = () => {
    setMode("sound");
    const v = ref.current;
    if (v) {
      v.muted = false;
      v.currentTime = 0;
      void v.play().catch(() => undefined);
    }
  };

  return (
    <div className="relative overflow-hidden rounded-lg border border-border bg-black shadow-[var(--shadow-panel)]">
      {mode === "poster" ? (
        <button type="button" onClick={playWithSound} className="group relative block aspect-video w-full" aria-label={`Play film: ${film.title}`}>
          <img src={filmSrc(film.id, "jpg")} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover" />
          <span className="absolute inset-0 flex items-center justify-center bg-black/30 transition-colors group-hover:bg-black/15">
            <span className="flex h-16 w-16 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-[var(--shadow-pink)]">
              <Play className="ml-1 h-7 w-7" aria-hidden="true" />
            </span>
          </span>
        </button>
      ) : (
        <>
          <video
            key={film.id}
            ref={ref}
            src={filmSrc(film.id, "mp4")}
            poster={filmSrc(film.id, "jpg")}
            className="aspect-video w-full"
            autoPlay
            muted={mode === "ambient"}
            loop={mode === "ambient"}
            controls={mode === "sound"}
            playsInline
            preload={mode === "ambient" ? "metadata" : "auto"}
          />
          {mode === "ambient" && (
            <button
              type="button"
              onClick={playWithSound}
              className="absolute bottom-3 right-3 flex min-h-11 items-center gap-2 rounded-full bg-primary px-4 text-sm font-bold text-primary-foreground shadow-[var(--shadow-pink)]"
            >
              <Volume2 className="h-4 w-4" aria-hidden="true" />
              Watch with sound
            </button>
          )}
        </>
      )}
    </div>
  );
}

/** A big player with a one-row picker: no stack of players to scroll past. */
export function FilmPicker({ films, ambient, label }: { films: readonly Film[]; ambient?: boolean; label: string }) {
  const [active, setActive] = useState<Film>(films[0]);
  return (
    <div>
      <FilmPlayer film={active} ambient={ambient} />
      <p className="mt-3 text-lg font-bold leading-tight">{active.title}</p>
      <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{active.line}</p>
      <div role="tablist" aria-label={label} className="mt-4 flex gap-3 overflow-x-auto pb-2 [scrollbar-width:thin]">
        {films.map((f) => (
          <button
            key={f.id}
            type="button"
            role="tab"
            aria-selected={f.id === active.id}
            onClick={() => setActive(f)}
            className={`w-36 shrink-0 overflow-hidden rounded-md border text-left transition-colors md:w-44 ${
              f.id === active.id ? "border-primary ring-2 ring-primary" : "border-border hover:border-primary/60"
            }`}
          >
            <img src={filmSrc(f.id, "jpg")} alt="" loading="lazy" decoding="async" className="aspect-video w-full object-cover" />
            <span className="block px-2 py-1.5 text-xs font-bold leading-tight">{f.title}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

/** Hero: the two strongest films, muted and looping until the visitor asks for sound. */
export function HeroFilms() {
  return <FilmPicker films={FILMS.slice(0, 2)} ambient label="Hero films" />;
}

export function WhiteboardFilms() {
  return (
    <section id="films" aria-labelledby="films-heading" className="scroll-mt-20 mx-auto max-w-4xl px-4 py-20">
      <p className="text-sm font-bold uppercase text-primary">See it run</p>
      <h2 id="films-heading" className="mt-2 max-w-3xl text-3xl font-black leading-tight tracking-tight md:text-4xl">
        Show them where to run. In real time.
      </h2>
      <p className="mt-4 max-w-2xl leading-relaxed text-muted-foreground">
        Don't confuse players with dry-erase art. Show clean, repeatable plays they remember. Sound on.
      </p>
      <div className="mt-8">
        <FilmPicker films={FILMS.slice(2)} label="More films" />
      </div>
    </section>
  );
}
