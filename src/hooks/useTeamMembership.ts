import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { isDemoMode } from '@/lib/demoTeam';
import { createPendingInvite } from '@/lib/invites';
import type { AppRole } from '@/types';
import type { MemberRow } from '@/lib/teamAccess';
import {
  addDemoInvite, addDemoRequest, decideDemoRequest, DEMO_JOIN_CODE, getDemoInvites, getDemoMembers, getDemoMyTeam,
  getDemoRequests, removeDemoInvite, removeDemoMember,
} from '@/lib/demoMembers';
import { DEMO_TEAM } from '@/lib/demoTeam';

/**
 * Team ownership, members, invites and join requests. The tables and functions come from
 * supabase/migrations/20261103140100_team_ownership_join_requests.sql and are not in the generated
 * Supabase types yet, so this file talks to them through one loosely typed handle.
 * Demo mode never calls Supabase: it reads and writes the local demo store (src/lib/demoMembers.ts).
 */

type Rpc = { data: unknown; error: { message: string } | null };
type Loose = {
  rpc: (fn: string, args?: Record<string, unknown>) => Promise<Rpc>;
  from: (table: string) => any; // eslint-disable-line @typescript-eslint/no-explicit-any
};
const db = supabase as unknown as Loose;

export interface MyTeam {
  team_id: string;
  name: string;
  short_name: string;
  sport: string;
  roles: string[];
  is_owner: boolean;
  can_manage: boolean;
  join_code: string | null;
  join_enabled: boolean;
  pending_requests: number;
}

export interface JoinRequest {
  id: string;
  team_id: string;
  user_id: string;
  requested_role: string;
  requester_name: string | null;
  requester_email: string | null;
  message: string | null;
  status: string;
  created_at: string;
}

export interface OpenInvite {
  id: string;
  team_id: string;
  email: string;
  role: string;
  display_name: string | null;
  created_at: string;
}

async function rpc<T>(fn: string, args?: Record<string, unknown>): Promise<T> {
  const { data, error } = await db.rpc(fn, args);
  if (error) throw new Error(error.message);
  return data as T;
}

const demo = () => isDemoMode();

/** Starts a team with the caller as head coach and owner (public.create_my_team). Returns the new team id. */
export async function createMyTeam(name: string, sport: string): Promise<string> {
  return rpc<string>('create_my_team', { p_name: name, p_sport: sport });
}

/** "My teams": every team this person belongs to, with every role they hold on it. */
export function useMyTeams() {
  return useQuery({
    queryKey: ['my-teams', demo() ? 'demo' : 'live'],
    queryFn: async (): Promise<MyTeam[]> => (demo() ? [getDemoMyTeam()] : (await rpc<MyTeam[]>('my_teams')) ?? []),
  });
}

export function useTeamMembers(teamId: string | undefined) {
  return useQuery({
    queryKey: ['team-members', teamId, demo() ? 'demo' : 'live'],
    enabled: !!teamId,
    queryFn: async (): Promise<MemberRow[]> =>
      demo() ? getDemoMembers() : (await rpc<MemberRow[]>('list_team_members', { _team_id: teamId })) ?? [],
  });
}

export function useJoinRequests(teamId: string | undefined, enabled: boolean) {
  return useQuery({
    queryKey: ['team-join-requests', teamId, demo() ? 'demo' : 'live'],
    enabled: !!teamId && enabled,
    queryFn: async (): Promise<JoinRequest[]> => {
      if (demo()) return getDemoRequests() as JoinRequest[];
      const { data, error } = await db.from('team_join_requests').select('*')
        .eq('team_id', teamId).eq('status', 'pending').order('created_at', { ascending: true });
      if (error) throw new Error(error.message);
      return (data ?? []) as JoinRequest[];
    },
  });
}

export function useOpenInvites(teamId: string | undefined, enabled: boolean) {
  return useQuery({
    queryKey: ['team-open-invites', teamId, demo() ? 'demo' : 'live'],
    enabled: !!teamId && enabled,
    queryFn: async (): Promise<OpenInvite[]> => {
      if (demo()) return getDemoInvites();
      const { data, error } = await db.from('pending_invites').select('id, team_id, email, role, display_name, created_at')
        .eq('team_id', teamId).is('claimed_at', null).order('created_at', { ascending: false });
      if (error) throw new Error(error.message);
      return (data ?? []) as OpenInvite[];
    },
  });
}

export function useTeamMembershipActions(teamId: string | undefined) {
  const qc = useQueryClient();
  const refresh = () => {
    for (const k of ['my-teams', 'team-members', 'team-join-requests', 'team-open-invites', 'teams']) {
      void qc.invalidateQueries({ queryKey: [k] });
    }
  };
  const onError = (e: Error) => toast.error(e.message);

  const decide = useMutation({
    mutationFn: async (v: { requestId: string; approve: boolean; role?: string }) => {
      if (demo()) { decideDemoRequest(v.requestId, v.approve, v.role); return; }
      await rpc('decide_team_join_request', { _request_id: v.requestId, _approve: v.approve, _role: v.role ?? null });
    },
    onSuccess: (_d, v) => { toast.success(v.approve ? 'Approved. They now have access to this team.' : 'Request declined.'); refresh(); },
    onError,
  });

  const removeMember = useMutation({
    mutationFn: async (memberId: string) => {
      if (demo()) { removeDemoMember(memberId); return; }
      await rpc('remove_team_member', { _member_id: memberId });
    },
    onSuccess: () => { toast.success('Removed from the team.'); refresh(); },
    onError,
  });

  const invite = useMutation({
    mutationFn: async (v: { email: string; role: AppRole; displayName?: string }) => {
      if (demo()) { addDemoInvite({ email: v.email, role: v.role, display_name: v.displayName }); return; }
      const { error } = await createPendingInvite(supabase, { email: v.email, role: v.role, teamId, displayName: v.displayName });
      if (error) throw error;
    },
    onSuccess: () => { toast.success('Invite saved. Send them the link below.'); refresh(); },
    onError,
  });

  const cancelInvite = useMutation({
    mutationFn: async (id: string) => {
      if (demo()) { removeDemoInvite(id); return; }
      const { error } = await db.from('pending_invites').delete().eq('id', id);
      if (error) throw new Error(error.message);
    },
    onSuccess: () => { toast.success('Invite cancelled.'); refresh(); },
    onError,
  });

  const joinSettings = useMutation({
    mutationFn: async (v: { enabled?: boolean; rotate?: boolean }) => {
      if (demo()) { toast.info('Demo mode: join settings are not saved.'); return; }
      await rpc('update_team_join_settings', { _team_id: teamId, _enabled: v.enabled ?? null, _rotate: v.rotate ?? false });
    },
    onSuccess: refresh,
    onError,
  });

  const makeOwner = useMutation({
    mutationFn: async (userId: string) => {
      if (demo()) { toast.info('Demo mode: ownership is not changed.'); return; }
      await rpc('set_team_owner', { _team_id: teamId, _new_owner: userId });
    },
    onSuccess: () => { toast.success('Ownership transferred.'); refresh(); },
    onError,
  });

  return { decide, removeMember, invite, cancelInvite, joinSettings, makeOwner };
}

// ------------------------------------------------------------------ join by code

export interface JoinPreview { team_id: string; name: string; short_name: string; sport: string; }

export async function fetchJoinPreview(code: string): Promise<JoinPreview | null> {
  if (demo()) {
    return code === DEMO_JOIN_CODE
      ? { team_id: DEMO_TEAM.id, name: DEMO_TEAM.name, short_name: DEMO_TEAM.short_name, sport: DEMO_TEAM.sport }
      : null;
  }
  const rows = await rpc<JoinPreview[]>('get_join_preview', { _code: code });
  return rows?.[0] ?? null;
}

export async function requestToJoin(code: string, role: string, message: string): Promise<void> {
  if (demo()) { addDemoRequest(role, message.trim() || null); return; }
  await rpc('request_team_join', { _code: code, _role: role, _message: message.trim() || null });
}
