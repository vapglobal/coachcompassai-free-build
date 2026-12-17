import type { AppRole } from '@/types';

/**
 * Team ownership and roles (2026-11-03).
 *
 * One person can hold any role on any number of teams. Each team has an owner (usually the head or co-head
 * coach) who approves join requests and sends invites. Pure helpers only: the data hooks live in
 * src/hooks/useTeamMembership.ts and the rules are enforced in the database
 * (supabase/migrations/20261103140100_team_ownership_join_requests.sql).
 */

/** Roles a family member, volunteer or athlete may ASK for with a team code. Never a coach role. */
export const REQUESTABLE_ROLES: AppRole[] = ['parent', 'parent_helper', 'volunteer', 'athlete'];

/** Roles an owner or head coach can pick when approving a request or sending an invite. */
export const ASSIGNABLE_ROLES: AppRole[] = [
  'head_coach', 'co_head_coach', 'assistant_coach', 'temp_coach', 'stat_keeper',
  'volunteer', 'parent_helper', 'parent', 'athlete',
];

export const REQUESTABLE_ROLE_HELP: Record<string, string> = {
  parent: 'Parent or guardian: schedule, roster and game updates',
  parent_helper: 'Parent helper: can also keep stats during games',
  volunteer: 'Volunteer or team parent: snacks, scorebook, carpool',
  athlete: 'Athlete: your own login to see plays and schedule',
};

// No 0/O/1/I so a code read aloud or typed from a flyer is hard to get wrong. Matches gen_team_join_code().
const CODE_RE = /^[A-HJ-NP-Z2-9]{8}$/;

export function normalizeJoinCode(input: string): string {
  return (input || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
}

export function isValidJoinCode(input: string): boolean {
  return CODE_RE.test(normalizeJoinCode(input));
}

/** Accepts a bare code or a pasted /join/CODE link and returns the normalized code ('' if none). */
export function extractJoinCode(input: string): string {
  const raw = (input || '').trim();
  const fromLink = raw.match(/\/join\/([A-Za-z0-9-]+)/);
  return normalizeJoinCode(fromLink ? fromLink[1] : raw);
}

export function buildJoinLink(origin: string, code: string): string {
  return `${origin.replace(/\/+$/, '')}/join/${normalizeJoinCode(code)}`;
}

export function isRequestableRole(role: string): boolean {
  return (REQUESTABLE_ROLES as string[]).includes(role);
}

/** Summary used under the team name: "Owner, Head Coach" or "Parent, Volunteer". */
export function describeMyRoles(roles: string[] | null | undefined, isOwner: boolean, label: (r: string) => string): string {
  const names = (roles ?? []).map(label);
  return [...(isOwner ? ['Owner'] : []), ...Array.from(new Set(names))].join(', ') || 'Member';
}

export interface MemberRow {
  member_id: string;
  user_id: string;
  name: string | null;
  email: string | null;
  role: string;
  is_owner: boolean;
  joined_at: string;
}

export interface MemberPerson {
  userId: string;
  name: string;
  email: string | null;
  isOwner: boolean;
  roles: { memberId: string; role: string }[];
}

/** One line per person, with every role they hold on this team. Owner first, then by join date. */
export function groupMembers(rows: MemberRow[]): MemberPerson[] {
  const byUser = new Map<string, MemberPerson & { first: string }>();
  for (const r of rows) {
    const cur = byUser.get(r.user_id);
    if (cur) {
      cur.roles.push({ memberId: r.member_id, role: r.role });
      if (r.joined_at < cur.first) cur.first = r.joined_at;
    } else {
      byUser.set(r.user_id, {
        userId: r.user_id, name: r.name?.trim() || 'Member', email: r.email, isOwner: r.is_owner,
        roles: [{ memberId: r.member_id, role: r.role }], first: r.joined_at,
      });
    }
  }
  return [...byUser.values()]
    .sort((a, b) => Number(b.isOwner) - Number(a.isOwner) || a.first.localeCompare(b.first))
    .map(({ first: _first, ...p }) => p);
}
