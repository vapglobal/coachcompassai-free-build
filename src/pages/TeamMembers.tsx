import { useEffect, useMemo, useState } from 'react';
import { Link, Navigate, useSearchParams } from 'react-router-dom';
import { Check, Copy, Crown, Link2, QrCode, RefreshCw, Send, Trash2, UserPlus, Users, X } from 'lucide-react';
import { toast } from 'sonner';
import { Header } from '@/components/Header';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { InviteShareSheet } from '@/components/share/InviteShareSheet';
import { useAuth } from '@/contexts/AuthContext';
import {
  useJoinRequests, useMyTeams, useOpenInvites, useTeamMembers, useTeamMembershipActions,
} from '@/hooks/useTeamMembership';
import { buildInviteLink, isValidInviteEmail } from '@/lib/invites';
import { shareOrigin } from '@/lib/publicOrigin';
import { buildEmailInviteMessage, buildTeamInviteMessage } from '@/lib/appLinks';
import { leaveDemo } from '@/lib/demoExit';
import { isDemoMode } from '@/lib/demoTeam';
import { shareMessage } from '@/lib/share';
import {
  ASSIGNABLE_ROLES, buildJoinLink, describeMyRoles, extractJoinCode, groupMembers, isValidJoinCode,
} from '@/lib/teamAccess';
import { ROLE_LABELS, type AppRole } from '@/types';

const label = (r: string) => ROLE_LABELS[r as AppRole] ?? r;

async function copy(text: string, what: string) {
  try {
    await navigator.clipboard.writeText(text);
    toast.success(`${what} copied`);
  } catch {
    // The app's web view can refuse the clipboard; the share sheet has a Copy button of its own.
    await send(text, 'CoachCompass');
  }
}

/** Opens the person's own apps with the message ready, and always says what happened. */
async function send(text: string, title: string) {
  const outcome = await shareMessage({ title, text });
  if (outcome === 'copied') toast.success('Invite copied. Paste it into a text or email.');
  if (outcome === 'failed') toast.error('Could not open sharing. Press and hold the link above to copy it.');
}

/**
 * /team/members - one screen for who is on each of your teams. Owners and head coaches approve or decline join
 * requests, share the team code and link, and invite by email with a role. Everyone else sees the teams they
 * are on, the roles they hold there, and a box to join another team with a code.
 */
export default function TeamMembers() {
  const { user, isLoading: authLoading } = useAuth();
  const [params, setParams] = useSearchParams();
  const teamsQ = useMyTeams();
  const teams = useMemo(() => teamsQ.data ?? [], [teamsQ.data]);
  const wanted = params.get('team');
  const team = teams.find((t) => t.team_id === wanted) ?? teams[0];
  const teamId = team?.team_id;
  const canManage = !!team?.can_manage;

  const membersQ = useTeamMembers(teamId);
  const requestsQ = useJoinRequests(teamId, canManage);
  const invitesQ = useOpenInvites(teamId, canManage);
  const act = useTeamMembershipActions(teamId);

  const people = useMemo(() => groupMembers(membersQ.data ?? []), [membersQ.data]);
  const requests = requestsQ.data ?? [];
  const invites = invitesQ.data ?? [];

  const [roleFor, setRoleFor] = useState<Record<string, string>>({});
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [inviteRole, setInviteRole] = useState<AppRole>('parent');
  const [joinInput, setJoinInput] = useState('');
  const [savedLink, setSavedLink] = useState('');
  const [shareOpen, setShareOpen] = useState(false);

  useEffect(() => { setSavedLink(''); }, [teamId]);

  if (authLoading) {
    return <div className="min-h-screen bg-background flex items-center justify-center"><div className="w-10 h-10 border-4 border-primary border-t-transparent rounded-full animate-spin" /></div>;
  }
  if (!user) return <Navigate to="/auth?next=%2Fteam%2Fmembers" replace />;

  const origin = shareOrigin();
  const joinLink = team?.join_code ? buildJoinLink(origin, team.join_code) : '';
  const typedCode = extractJoinCode(joinInput);
  const demoMode = isDemoMode();

  const sendInvite = () => {
    if (!isValidInviteEmail(email)) { toast.error('Enter a valid email address'); return; }
    act.invite.mutate({ email, role: inviteRole, displayName: name }, {
      onSuccess: () => {
        const link = buildInviteLink(origin, name);
        setSavedLink(link);
        setEmail('');
        setName('');
        if (!demoMode) void send(buildEmailInviteMessage(label(inviteRole), link, name), 'Join CoachCompass');
      },
    });
  };

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <main className="container max-w-4xl space-y-6 py-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <Users className="h-8 w-8 text-primary" aria-hidden />
            <div>
              <h1 className="text-2xl font-bold">Members and invites</h1>
              <p className="text-muted-foreground">Who is on your teams, and who can join.</p>
            </div>
          </div>
          <Button variant="outline" className="min-h-11 gap-2 sm:ml-auto" data-testid="members-invite-share" onClick={() => setShareOpen(true)}>
            <QrCode className="h-4 w-4" aria-hidden />Invite and share
          </Button>
          {teams.length > 1 && (
            <div className="w-full sm:w-72">
              <Label htmlFor="my-teams" className="sr-only">My teams</Label>
              <Select value={team?.team_id} onValueChange={(v) => setParams({ team: v })}>
                <SelectTrigger id="my-teams" aria-label="My teams" className="min-h-11"><SelectValue placeholder="My teams" /></SelectTrigger>
                <SelectContent>
                  {teams.map((t) => (
                    <SelectItem key={t.team_id} value={t.team_id}>
                      {t.name} ({describeMyRoles(t.roles, t.is_owner, label)})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
        </div>

        {teamsQ.isLoading && <p className="text-muted-foreground">Loading your teams...</p>}

        {!teamsQ.isLoading && !team && (
          <Card>
            <CardHeader>
              <CardTitle>You are not on a team yet</CardTitle>
              <CardDescription>Ask your coach for the team code or link, then paste it here.</CardDescription>
            </CardHeader>
            <CardContent><JoinBox value={joinInput} onChange={setJoinInput} code={typedCode} /></CardContent>
          </Card>
        )}

        {team && (
          <>
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="flex flex-wrap items-center gap-2 text-xl">
                  {team.name}
                  {team.is_owner && <Badge className="gap-1"><Crown className="h-3 w-3" aria-hidden />Owner</Badge>}
                </CardTitle>
                <CardDescription>You are: {describeMyRoles(team.roles, team.is_owner, label)}</CardDescription>
              </CardHeader>
            </Card>

            {canManage && (
              <Card data-testid="join-requests">
                <CardHeader>
                  <CardTitle>Join requests {requests.length > 0 && <Badge variant="secondary">{requests.length}</Badge>}</CardTitle>
                  <CardDescription>Families and volunteers who used your team code. Nobody gets in until you approve.</CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
                  {requests.length === 0 && <p className="text-sm text-muted-foreground">No requests waiting.</p>}
                  {requests.map((r) => (
                    <div key={r.id} className="flex flex-col gap-3 rounded-lg border p-3 sm:flex-row sm:items-center sm:justify-between">
                      <div className="min-w-0">
                        <p className="font-semibold">{r.requester_name || 'New member'}</p>
                        <p className="text-sm text-muted-foreground">Asked to join as {label(r.requested_role)}</p>
                        {r.message && <p className="mt-1 text-sm">{r.message}</p>}
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <Select value={roleFor[r.id] ?? r.requested_role} onValueChange={(v) => setRoleFor((s) => ({ ...s, [r.id]: v }))}>
                          <SelectTrigger aria-label={`Role for ${r.requester_name ?? 'member'}`} className="min-h-11 w-44"><SelectValue /></SelectTrigger>
                          <SelectContent>
                            {ASSIGNABLE_ROLES.map((role) => <SelectItem key={role} value={role}>{label(role)}</SelectItem>)}
                          </SelectContent>
                        </Select>
                        <Button className="min-h-11 gap-1" disabled={act.decide.isPending}
                          onClick={() => act.decide.mutate({ requestId: r.id, approve: true, role: roleFor[r.id] ?? r.requested_role })}>
                          <Check className="h-4 w-4" aria-hidden />Approve
                        </Button>
                        <Button variant="outline" className="min-h-11 gap-1" disabled={act.decide.isPending}
                          onClick={() => act.decide.mutate({ requestId: r.id, approve: false })}>
                          <X className="h-4 w-4" aria-hidden />Decline
                        </Button>
                      </div>
                    </div>
                  ))}
                </CardContent>
              </Card>
            )}

            {canManage && (
              <Card data-testid="invite-people">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2"><UserPlus className="h-5 w-5" aria-hidden />Invite people</CardTitle>
                  <CardDescription>Share the team link or code, or invite one person by email with a role already set.</CardDescription>
                </CardHeader>
                <CardContent className="space-y-5">
                  {demoMode ? (
                    <div data-testid="demo-invite-notice" className="space-y-2 rounded-md border border-primary/30 bg-primary/10 p-3">
                      <p className="text-sm font-medium">This is the demo, so nobody receives these invites and this code only works here. Start free to invite real people.</p>
                      <Button className="min-h-11" onClick={() => leaveDemo()}>Start free</Button>
                    </div>
                  ) : (
                    <Button className="min-h-12 w-full gap-2" onClick={() => void send(buildTeamInviteMessage(team.name, joinLink, team.join_code), `Join ${team.name}`)}>
                      <Send className="h-4 w-4" aria-hidden />Send team invite
                    </Button>
                  )}
                  <div className="space-y-2">
                    <Label>Team link and code</Label>
                    <div className="flex flex-col gap-2 sm:flex-row">
                      <Input readOnly value={joinLink} aria-label="Team join link" className="min-h-11 font-mono text-sm" onFocus={(e) => e.currentTarget.select()} />
                      <Button variant="outline" className="min-h-11 gap-1" disabled={demoMode} onClick={() => void copy(joinLink, 'Link')}><Link2 className="h-4 w-4" aria-hidden />Copy link</Button>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-md border bg-muted px-3 py-2 font-mono text-lg font-bold tracking-widest" data-testid="join-code">{team.join_code}</span>
                      <Button variant="outline" className="min-h-11 gap-1" disabled={demoMode} onClick={() => void copy(team.join_code ?? '', 'Code')}><Copy className="h-4 w-4" aria-hidden />Copy code</Button>
                      <Button variant="ghost" className="min-h-11 gap-1" disabled={act.joinSettings.isPending}
                        onClick={() => act.joinSettings.mutate({ rotate: true }, { onSuccess: () => toast.success('New code made. The old link stops working.') })}>
                        <RefreshCw className="h-4 w-4" aria-hidden />New code
                      </Button>
                    </div>
                    <div className="flex min-h-11 items-center gap-3">
                      <Switch id="join-enabled" checked={team.join_enabled} onCheckedChange={(v) => act.joinSettings.mutate({ enabled: v })} />
                      <Label htmlFor="join-enabled">Accept new join requests</Label>
                    </div>
                  </div>

                  <div className="space-y-2 border-t pt-4">
                    <Label htmlFor="invite-email">Invite by email</Label>
                    <div className="grid gap-2 sm:grid-cols-[1fr_1fr_11rem_auto]">
                      <Input id="invite-email" type="email" inputMode="email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} className="min-h-11 text-base" />
                      <Input aria-label="Name (optional)" placeholder="Name (optional)" value={name} onChange={(e) => setName(e.target.value)} className="min-h-11 text-base" />
                      <Select value={inviteRole} onValueChange={(v) => setInviteRole(v as AppRole)}>
                        <SelectTrigger aria-label="Role for the invite" className="min-h-11"><SelectValue /></SelectTrigger>
                        <SelectContent>{ASSIGNABLE_ROLES.map((role) => <SelectItem key={role} value={role}>{label(role)}</SelectItem>)}</SelectContent>
                      </Select>
                      <Button className="min-h-11" disabled={act.invite.isPending} onClick={sendInvite}>Send invite</Button>
                    </div>
                    {savedLink && (
                      <div className="flex flex-col gap-2 rounded-md border bg-muted/50 p-3 sm:flex-row sm:items-center">
                        <p className="text-sm">Invite saved. Didn't send it yet? They must sign up with the email you invited.</p>
                        <Button variant="outline" className="min-h-11 gap-1" disabled={demoMode} onClick={() => void send(buildEmailInviteMessage('a team member', savedLink), 'Join CoachCompass')}><Send className="h-4 w-4" aria-hidden />Send it again</Button>
                      </div>
                    )}
                    {invites.length > 0 && (
                      <ul className="divide-y rounded-md border">
                        {invites.map((i) => (
                          <li key={i.id} className="flex items-center justify-between gap-2 p-3">
                            <span className="min-w-0 truncate text-sm">{i.display_name ? `${i.display_name} - ` : ''}{i.email} <Badge variant="outline">{label(i.role)}</Badge></span>
                            <Button variant="ghost" size="icon" className="h-11 w-11" aria-label={`Cancel invite for ${i.email}`} onClick={() => act.cancelInvite.mutate(i.id)}><Trash2 className="h-4 w-4" aria-hidden /></Button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </CardContent>
              </Card>
            )}

            <Card data-testid="members-list">
              <CardHeader>
                <CardTitle>Members</CardTitle>
                <CardDescription>
                  {canManage || team.roles.some((r) => ['assistant_coach', 'temp_coach'].includes(r))
                    ? 'One person can hold several roles on the same team.'
                    : 'Coaches and the team owner can see everyone on the team.'}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <ul className="divide-y rounded-md border">
                  {people.map((p) => (
                    <li key={p.userId} className="flex flex-col gap-2 p-3 sm:flex-row sm:items-center sm:justify-between">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 font-semibold">
                          {p.name}{p.isOwner && <Crown className="h-4 w-4 text-primary" aria-label="Team owner" />}
                          {p.userId === user.id && <Badge variant="secondary">You</Badge>}
                        </div>
                        {canManage && p.email && <p className="truncate text-sm text-muted-foreground">{p.email}</p>}
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        {p.roles.map((r) => (
                          <Badge key={r.memberId} variant="outline" className="gap-1">
                            {label(r.role)}
                            {canManage && !p.isOwner && (
                              <button type="button" aria-label={`Remove ${label(r.role)} from ${p.name}`} className="ml-1 rounded p-1 hover:bg-muted"
                                onClick={() => act.removeMember.mutate(r.memberId)}><X className="h-3 w-3" aria-hidden /></button>
                            )}
                          </Badge>
                        ))}
                        {canManage && !p.isOwner && p.userId !== user.id && (
                          <Button variant="ghost" size="sm" className="min-h-11" onClick={() => act.makeOwner.mutate(p.userId)}>Make owner</Button>
                        )}
                      </div>
                    </li>
                  ))}
                  {people.length === 0 && <li className="p-3 text-sm text-muted-foreground">No members yet.</li>}
                </ul>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Join another team</CardTitle>
                <CardDescription>Different team, different role. Paste the code or link from that team.</CardDescription>
              </CardHeader>
              <CardContent><JoinBox value={joinInput} onChange={setJoinInput} code={typedCode} /></CardContent>
            </Card>
          </>
        )}
      </main>
      <InviteShareSheet open={shareOpen} onOpenChange={setShareOpen} surface="members_page" teamId={teamId} />
    </div>
  );
}

function JoinBox({ value, onChange, code }: { value: string; onChange: (v: string) => void; code: string }) {
  return (
    <div className="flex flex-col gap-2 sm:flex-row">
      <Input aria-label="Team code or link" placeholder="Team code or link" value={value} onChange={(e) => onChange(e.target.value)} className="min-h-11 font-mono text-base" />
      {isValidJoinCode(code) ? (
        <Button asChild className="min-h-11"><Link to={`/join/${code}`}>Continue</Link></Button>
      ) : (
        <Button className="min-h-11" disabled>Continue</Button>
      )}
    </div>
  );
}
