import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/integrations/supabase/types';
import type { AppRole } from '@/types';

/**
 * Invites and role selection (P0 tenant isolation, 2026-10-15).
 *
 * Roles are never chosen by the person signing up. Every signup gets the
 * lowest role ('parent') from a database trigger; a team admin grants a higher
 * role by creating a pending invite for that email + team, which the database
 * claims once the email is confirmed. See
 * docs/INCIDENTS/2026-10-15_P0_tenant_isolation.md.
 */

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function normalizeInviteEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function isValidInviteEmail(email: string): boolean {
  return EMAIL_RE.test(normalizeInviteEmail(email));
}

export interface PendingInviteInput {
  email: string;
  role: AppRole;
  teamId: string | null | undefined;
  displayName?: string;
  phone?: string;
}

/** Records a pending invite. RLS only lets a head coach of `teamId` do this. */
export async function createPendingInvite(
  client: SupabaseClient<Database>,
  input: PendingInviteInput,
): Promise<{ error: Error | null }> {
  const email = normalizeInviteEmail(input.email);
  if (!isValidInviteEmail(email)) return { error: new Error('A valid email is required to invite someone') };
  if (!input.teamId) return { error: new Error('Select a team before inviting someone') };

  const { data: auth } = await client.auth.getUser();
  if (!auth?.user) return { error: new Error('You must be signed in to invite someone') };

  const { error } = await client.from('pending_invites').insert({
    email,
    role: input.role,
    team_id: input.teamId,
    display_name: input.displayName?.trim() || null,
    phone: input.phone?.trim() || null,
    invited_by: auth.user.id,
  });
  if (!error) return { error: null };
  if (error.code === '23505') return { error: new Error('This email already has an open invite for this team') };
  return { error: new Error(error.message) };
}

/**
 * Builds the signup link sent to an invitee. It deliberately carries NO role:
 * the role comes from the pending invite, never from the URL.
 */
export function buildInviteLink(origin: string, name?: string): string {
  const params = new URLSearchParams({ invite: 'true' });
  if (name?.trim()) params.set('name', name.trim());
  return `${origin}/auth?${params.toString()}`;
}

const ROLE_RANK: AppRole[] = ['head_coach', 'co_head_coach', 'assistant_coach', 'temp_coach', 'stat_keeper', 'parent_helper', 'volunteer', 'parent', 'athlete'];

/** A user can hold several role rows (one per invite); the UI acts on the strongest. */
export function pickPrimaryRole<T extends { role: AppRole }>(rows: T[] | null | undefined): T | null {
  if (!rows || rows.length === 0) return null;
  return [...rows].sort((a, b) => rankOf(a.role) - rankOf(b.role))[0];
}

function rankOf(role: AppRole): number {
  const i = ROLE_RANK.indexOf(role);
  return i === -1 ? ROLE_RANK.length : i;
}

