import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Header } from "@/components/Header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/contexts/AuthContext";
import { createMyTeam } from "@/hooks/useTeamMembership";
import { ROLE_CACHE_PREFIX } from "@/lib/offlineDb";
import { extractJoinCode, isValidJoinCode } from "@/lib/teamAccess";
import { cn } from "@/lib/utils";
import { markSetupStarted } from "@/lib/setupChecklist";
import { PalettePicker, Swatches } from "@/components/team-identity/PalettePicker";
import { DEFAULT_COLORS, type TeamColors } from "@/lib/teamIdentity";
import { saveTeamColors } from "@/lib/teamIdentitySave";

const SPORTS = [
  { value: "flag_football", label: "Flag football" },
  { value: "basketball", label: "Basketball" },
  { value: "baseball", label: "Baseball" },
  { value: "soccer", label: "Soccer" },
];

/**
 * First screen for a signed-in person with no team: start one as its head coach, or join one with a code.
 * Without this a new coach had a parent role, no team and nothing to do.
 */
export function TeamSetup() {
  const { user } = useAuth();
  const [name, setName] = useState("");
  const [sport, setSport] = useState("flag_football");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [joinInput, setJoinInput] = useState("");
  // Optional: the coach can pick the team's colours now, or later under Settings.
  const [colors, setColors] = useState<TeamColors | null>(null);
  const [showColors, setShowColors] = useState(false);
  const code = extractJoinCode(joinInput);
  // The measured "team setup in 60 seconds" starts here.
  useEffect(() => { markSetupStarted(); }, []);

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const teamId = await createMyTeam(name, sport);
      if (colors && typeof teamId === "string") await saveTeamColors(teamId, colors);
      // The new head coach role must be read fresh, so drop the cached one and start clean.
      try {
        if (user) localStorage.removeItem(ROLE_CACHE_PREFIX + user.id);
      } catch { /* a stale cache only delays the role by one read */ }
      window.location.assign("/");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create the team. Please try again.");
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <main className="container max-w-lg space-y-6 py-6">
        <Card data-testid="team-setup">
          <CardHeader>
            <p className="text-xs font-bold uppercase text-primary">Step 1 of 3 · about a minute</p>
            <CardTitle className="text-2xl">Set up your team</CardTitle>
            <CardDescription>Name it and pick the sport. Next you add players, then open Game Day.</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={create} className="space-y-4">
              <div className="space-y-1">
                <Label htmlFor="team-name">Team name</Label>
                <Input id="team-name" value={name} maxLength={80} required onChange={(e) => setName(e.target.value)}
                  placeholder="Team name" className="min-h-11 text-base" />
              </div>
              <fieldset className="space-y-2">
                <legend className="text-sm font-medium">Sport</legend>
                <div className="grid grid-cols-2 gap-2">
                  {SPORTS.map((s) => (
                    <button key={s.value} type="button" aria-pressed={sport === s.value} onClick={() => setSport(s.value)}
                      className={cn("min-h-11 rounded-md border px-3 text-sm font-semibold transition-colors",
                        sport === s.value ? "border-primary bg-primary text-primary-foreground" : "border-border hover:bg-muted")}>
                      {s.label}
                    </button>
                  ))}
                </div>
              </fieldset>
              <div className="space-y-2">
                <button type="button" aria-expanded={showColors} onClick={() => setShowColors((v) => !v)} data-testid="setup-colors-toggle"
                  className="flex min-h-11 w-full items-center gap-3 rounded-md border border-border px-3 text-left text-sm font-semibold hover:bg-muted">
                  {colors && <Swatches colors={[...new Set([colors.primary, colors.secondary, colors.accent])]} />}
                  <span className="flex-1">{colors ? "Team colours picked" : "Pick team colours (optional)"}</span>
                  <span className="text-xs font-normal text-muted-foreground">{showColors ? "Hide" : "Show"}</span>
                </button>
                {showColors && <PalettePicker value={colors ?? DEFAULT_COLORS} onPick={setColors} />}
              </div>
              {error &&<p role="alert" className="text-sm text-destructive">{error}</p>}
              <Button type="submit" className="min-h-11 w-full" disabled={busy || name.trim().length < 2}>
                {busy ? "Creating..." : "Create my team"}
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Joining someone else's team?</CardTitle>
            <CardDescription>Paste the team code or link from your coach. If you already asked to join, the team shows up here once the owner approves you.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-2 sm:flex-row">
            <Input aria-label="Team code or link" placeholder="Team code or link" value={joinInput}
              onChange={(e) => setJoinInput(e.target.value)} className="min-h-11 font-mono text-base" />
            {isValidJoinCode(code) ? (
              <Button asChild className="min-h-11"><Link to={`/join/${code}`}>Continue</Link></Button>
            ) : (
              <Button className="min-h-11" disabled>Continue</Button>
            )}
          </CardContent>
        </Card>
      </main>
    </div>
  );
}

export default TeamSetup;
