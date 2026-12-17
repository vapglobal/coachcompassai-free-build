import { useEffect, useMemo, useRef, useState } from "react";
import { Capacitor } from "@capacitor/core";
import { QRCodeSVG } from "qrcode.react";
import { Check, Copy, Download, MoreHorizontal, Printer, Share2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuth } from "@/contexts/AuthContext";
import { useMyTeams, type MyTeam } from "@/hooks/useTeamMembership";
import { trackEvent } from "@/lib/analytics";
import { buildTeamInviteMessage } from "@/lib/appLinks";
import { isDemoMode } from "@/lib/demoTeam";
import { buildQrPrintHtml, printHtml, saveQrImage } from "@/lib/qrExport";
import { shareMessage } from "@/lib/share";
import {
  buildAppShareMessage, buildShareLink, refCodeForUser, SHARE_LINK_ORIGIN, type ShareKind, type ShareSurface,
} from "@/lib/shareLinks";

type Tab = "team" | "app";

export interface InviteShareSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Which screen opened it; goes into utm_content. */
  surface: ShareSurface;
  /** Team to open on (the Members page passes the team it is showing). */
  teamId?: string;
}

/**
 * "Invite and share": one large QR code plus Copy, Share and a three-dot menu (copy, share, save QR, print QR).
 * "Invite to my team" appears only for someone who can manage a team (owner or head coach, the same rule as the
 * Members page) and never in demo mode, so a parent or a demo visitor never sees a team code here.
 * "Share the app" is for everyone and carries the sharer's own referral code when they are signed in.
 */
export function InviteShareSheet({ open, onOpenChange, surface, teamId }: InviteShareSheetProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        data-testid="invite-share-sheet"
        className="max-h-[92dvh] w-[calc(100vw-1.5rem)] max-w-md gap-3 overflow-y-auto rounded-lg p-4 sm:p-6"
      >
        <DialogHeader>
          <DialogTitle>Invite and share</DialogTitle>
          <DialogDescription>Have them scan the code with their phone camera, or send the link.</DialogDescription>
        </DialogHeader>
        {open && <SheetBody surface={surface} teamId={teamId} />}
      </DialogContent>
    </Dialog>
  );
}

function storedTeamId(): string | null {
  try {
    return localStorage.getItem("currentTeamId");
  } catch {
    return null;
  }
}

function SheetBody({ surface, teamId }: { surface: ShareSurface; teamId?: string }) {
  const { user } = useAuth();
  const demo = isDemoMode();
  const teamsQ = useMyTeams();
  const manageable = useMemo<MyTeam[]>(
    () => (demo ? [] : (teamsQ.data ?? []).filter((t) => t.can_manage && !!t.join_code)),
    [demo, teamsQ.data],
  );
  const [pickedTeam, setPickedTeam] = useState<string | undefined>(teamId);
  const team = manageable.find((t) => t.team_id === pickedTeam)
    ?? manageable.find((t) => t.team_id === storedTeamId())
    ?? manageable[0];
  const canInvite = !!team;

  const [tab, setTab] = useState<Tab>("app");
  const chose = useRef(false);
  // Coaches land on their team invite once their teams have loaded; everyone else stays on "Share the app".
  useEffect(() => {
    if (!chose.current && canInvite) setTab("team");
  }, [canInvite]);
  const active: Tab = tab === "team" && canInvite ? "team" : "app";

  const ref = demo ? "" : refCodeForUser(user?.id);
  const kind: ShareKind = active === "team" ? "team_invite" : ref ? "referral" : "app_share";
  const joinOff = active === "team" && team?.join_enabled === false;
  const link = (source: "qr" | "copy" | "native_share") =>
    buildShareLink({ kind, source, joinCode: active === "team" ? team?.join_code : undefined, ref, surface });
  const qrLink = link("qr");
  const copyLink = link("copy");

  const qrBox = useRef<HTMLDivElement>(null);
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const t = window.setTimeout(() => setCopied(false), 2500);
    return () => window.clearTimeout(t);
  }, [copied]);
  useEffect(() => { setCopied(false); }, [copyLink]);

  const sent = (method: string) => trackEvent("share", { method, content_type: kind, share_content: surface });

  const doShare = async () => {
    const url = link("native_share");
    const message = active === "team" && team
      ? buildTeamInviteMessage(team.name, url, team.join_code)
      : buildAppShareMessage(url);
    const outcome = await shareMessage({ title: active === "team" && team ? `Join ${team.name}` : "CoachCompass", text: message });
    if (outcome === "shared") sent("native_share");
    if (outcome === "copied") { sent("native_share_copied"); toast.success("Message copied. Paste it into a text or email."); }
    if (outcome === "failed") toast.error("Could not open sharing. Press and hold the link to copy it.");
  };

  const doCopy = async () => {
    try {
      await navigator.clipboard.writeText(copyLink);
      setCopied(true);
      sent("copy");
      toast.success("Link copied");
    } catch {
      // The app's web view can refuse the clipboard; its share sheet has a Copy button of its own.
      await doShare();
    }
  };

  const svg = () => qrBox.current?.querySelector("svg") ?? null;
  const fileName = active === "team" && team
    ? `coachcompass-join-${team.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "team"}-qr.png`
    : "coachcompass-qr.png";

  const doSave = async () => {
    const outcome = await saveQrImage(svg(), fileName);
    if (outcome === "saved") { sent("qr_save"); toast.success("QR image saved to your downloads"); }
    if (outcome === "shared") sent("qr_save");
    if (outcome === "failed") toast.error("Could not save the image here. Take a screenshot of the code instead.");
  };

  const doPrint = () => {
    const el = svg();
    if (!el) return;
    const html = buildQrPrintHtml({
      heading: active === "team" && team ? team.name : "CoachCompass",
      caption: active === "team" ? "Scan to join" : "Scan to get the app",
      svgMarkup: el.outerHTML,
      typedLink: `${SHARE_LINK_ORIGIN.replace(/^https?:\/\//, "")}${active === "team" && team?.join_code ? `/join/${team.join_code}` : "/get"}`,
      detail: active === "team" && team?.join_code ? `Team code: ${team.join_code}` : undefined,
    });
    if (printHtml(html)) sent("qr_print");
    else toast.error("Printing is not available here.");
  };

  const canPrint = !Capacitor.isNativePlatform();

  return (
    <div className="space-y-4">
      {canInvite && (
        <Tabs value={active} onValueChange={(v) => { chose.current = true; setTab(v as Tab); }}>
          <TabsList className="grid h-auto w-full grid-cols-2">
            <TabsTrigger value="team" className="min-h-11 whitespace-normal">Invite to my team</TabsTrigger>
            <TabsTrigger value="app" className="min-h-11 whitespace-normal">Share the app</TabsTrigger>
          </TabsList>
        </Tabs>
      )}

      {demo && (
        <p data-testid="share-demo-note" className="rounded-md border border-primary/30 bg-primary/10 p-3 text-sm">
          This is the demo, so there is no team invite here. Start free to invite your own team.
        </p>
      )}

      {active === "team" && manageable.length > 1 && (
        <div className="space-y-1">
          <Label htmlFor="share-team">Team</Label>
          <Select value={team?.team_id} onValueChange={setPickedTeam}>
            <SelectTrigger id="share-team" className="min-h-11 text-base"><SelectValue /></SelectTrigger>
            <SelectContent>
              {manageable.map((t) => <SelectItem key={t.team_id} value={t.team_id}>{t.name}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
      )}

      {joinOff ? (
        <p role="status" className="rounded-md border p-3 text-sm">
          {team?.name} is not accepting join requests. Turn on "Accept new join requests" on the Members page, then come back.
        </p>
      ) : (
        <>
          <div className="flex flex-col items-center gap-2">
            <div ref={qrBox} data-testid="share-qr" data-qr-value={qrLink} className="w-full max-w-[260px] rounded-xl border bg-white p-3">
              <QRCodeSVG
                value={qrLink}
                size={512}
                level="M"
                marginSize={2}
                bgColor="#ffffff"
                fgColor="#000000"
                title={active === "team" && team ? `QR code to join ${team.name}` : "QR code to get CoachCompass"}
                className="h-auto w-full"
              />
            </div>
            <p className="text-center text-base font-semibold">
              {active === "team" && team ? `Scan to join ${team.name}` : "Scan to get CoachCompass"}
            </p>
            <p className="text-center text-sm text-muted-foreground">
              {active === "team"
                ? "They sign up, pick how they are part of the team, and you approve them on the Members page."
                : ref
                  ? "This is your personal link, so CoachCompass can tell who came from you."
                  : "Opens the page with the iPhone app and the web app."}
            </p>
          </div>

          <div className="space-y-1">
            <Label htmlFor="share-link">{active === "team" ? "Team invite link" : "Link"}</Label>
            <Input id="share-link" readOnly value={copyLink} className="min-h-11 font-mono text-base" onFocus={(e) => e.currentTarget.select()} />
          </div>

          <div className="flex gap-2">
            <Button className="min-h-12 flex-1 gap-2" onClick={() => void doCopy()} data-testid="share-copy">
              {copied ? <Check className="h-4 w-4" aria-hidden /> : <Copy className="h-4 w-4" aria-hidden />}
              <span aria-live="polite">{copied ? "Copied" : "Copy link"}</span>
            </Button>
            <Button variant="outline" className="min-h-12 flex-1 gap-2" onClick={() => void doShare()} data-testid="share-send">
              <Share2 className="h-4 w-4" aria-hidden />Share
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="icon" className="h-12 w-12 shrink-0" aria-label="More share options">
                  <MoreHorizontal className="h-5 w-5" aria-hidden />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuItem className="min-h-11" onSelect={() => void doCopy()}><Copy className="mr-2 h-4 w-4" aria-hidden />Copy link</DropdownMenuItem>
                <DropdownMenuItem className="min-h-11" onSelect={() => void doShare()}><Share2 className="mr-2 h-4 w-4" aria-hidden />Share</DropdownMenuItem>
                <DropdownMenuItem className="min-h-11" onSelect={() => void doSave()}><Download className="mr-2 h-4 w-4" aria-hidden />Save QR image</DropdownMenuItem>
                {canPrint && (
                  <DropdownMenuItem className="min-h-11" onSelect={doPrint}><Printer className="mr-2 h-4 w-4" aria-hidden />Print QR</DropdownMenuItem>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </>
      )}
    </div>
  );
}

export default InviteShareSheet;
