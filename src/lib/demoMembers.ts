/**
 * Demo-mode members, invites and join requests for the Demo Comets team. Fictional: generic first names,
 * @example.com addresses. Nothing here touches Supabase; edits live in localStorage under
 * `coachcompass:demo:members` and vanish with "reset demo".
 */
import { DEMO_TEAM, DEMO_TEAM_ID } from '@/lib/demoTeam';
import type { MemberRow } from '@/lib/teamAccess';

const KEY = 'coachcompass:demo:members';
const STAMP = '2026-09-01T12:00:00.000Z';

export interface DemoRequest {
  id: string;
  team_id: string;
  user_id: string;
  requested_role: string;
  requester_name: string;
  requester_email: string;
  message: string | null;
  status: 'pending' | 'approved' | 'declined';
  created_at: string;
}

export interface DemoInvite {
  id: string;
  team_id: string;
  email: string;
  role: string;
  display_name: string | null;
  created_at: string;
}

interface DemoState { members: MemberRow[]; requests: DemoRequest[]; invites: DemoInvite[]; }

function seed(): DemoState {
  const m = (id: string, name: string, role: string, owner = false): MemberRow => ({
    member_id: `demo-member-${id}-${role}`, user_id: `demo-user-${id}`, name, email: `${id}@example.com`,
    role, is_owner: owner, joined_at: STAMP,
  });
  const q = (id: string, name: string, role: string, message: string | null): DemoRequest => ({
    id: `demo-request-${id}`, team_id: DEMO_TEAM_ID, user_id: `demo-user-${id}`, requested_role: role,
    requester_name: name, requester_email: `${id}@example.com`, message, status: 'pending',
    created_at: '2026-09-02T12:00:00.000Z',
  });
  return {
    members: [
      m('coach-sam', 'Coach Sam', 'head_coach', true),
      m('coach-riley', 'Coach Riley', 'assistant_coach'),
      m('parent-jordan', 'Jordan', 'parent'),
      m('parent-jordan', 'Jordan', 'volunteer'),
    ],
    requests: [
      q('parent-casey', 'Casey', 'parent', 'Parent of a new player on the team.'),
      q('parent-morgan', 'Morgan', 'volunteer', 'Happy to run the snack schedule.'),
      q('parent-taylor', 'Taylor', 'parent_helper', null),
    ],
    invites: [],
  };
}

function read(): DemoState {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return JSON.parse(raw) as DemoState;
  } catch { /* fall through to the seed */ }
  return seed();
}

function write(s: DemoState): void {
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* demo edits just do not persist */ }
}

export const DEMO_JOIN_CODE = 'DEMT4C2K';

export function getDemoMyTeam() {
  const s = read();
  return {
    team_id: DEMO_TEAM_ID, name: DEMO_TEAM.name, short_name: DEMO_TEAM.short_name, sport: DEMO_TEAM.sport,
    roles: ['head_coach'], is_owner: true, can_manage: true, join_code: DEMO_JOIN_CODE, join_enabled: true,
    pending_requests: s.requests.filter((r) => r.status === 'pending').length,
  };
}

export const getDemoMembers = (): MemberRow[] => read().members;
export const getDemoRequests = (): DemoRequest[] => read().requests.filter((r) => r.status === 'pending');
export const getDemoInvites = (): DemoInvite[] => read().invites;

export function decideDemoRequest(id: string, approve: boolean, role?: string): void {
  const s = read();
  const r = s.requests.find((x) => x.id === id);
  if (!r || r.status !== 'pending') return;
  r.status = approve ? 'approved' : 'declined';
  if (approve) {
    s.members.push({
      member_id: `demo-member-${id}`, user_id: r.user_id, name: r.requester_name, email: r.requester_email,
      role: role || r.requested_role, is_owner: false, joined_at: new Date().toISOString(),
    });
  }
  write(s);
}

export function addDemoInvite(input: { email: string; role: string; display_name?: string }): void {
  const s = read();
  s.invites.push({
    id: `demo-invite-${s.invites.length + 1}`, team_id: DEMO_TEAM_ID, email: input.email.trim().toLowerCase(),
    role: input.role, display_name: input.display_name?.trim() || null, created_at: new Date().toISOString(),
  });
  write(s);
}

export function removeDemoInvite(id: string): void {
  const s = read();
  s.invites = s.invites.filter((i) => i.id !== id);
  write(s);
}

export function removeDemoMember(memberId: string): void {
  const s = read();
  s.members = s.members.filter((m) => m.member_id !== memberId);
  write(s);
}

export function addDemoRequest(role: string, message: string | null): void {
  const s = read();
  s.requests.push({
    id: `demo-request-new-${s.requests.length + 1}`, team_id: DEMO_TEAM_ID, user_id: 'demo-user-you',
    requested_role: role, requester_name: 'You', requester_email: 'demo@example.com', message,
    status: 'pending', created_at: new Date().toISOString(),
  });
  write(s);
}

export function resetDemoMembers(): void {
  try { localStorage.removeItem(KEY); } catch { /* ignore */ }
}
