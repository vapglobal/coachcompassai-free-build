/**
 * Per-content visibility. An admin can hide any league rulebook, playbook, play library or drill book
 * from the app in one tap (for example when a league asks) while it stays built into the app bundle
 * and the database. The setting lives in public.content_visibility
 * (supabase/migrations/20261103130000_content_visibility.sql); this file is the pure part.
 */

export type ContentKind = 'league_rules' | 'playbook' | 'play_library' | 'drill_book';

export type Visibility = 'everyone' | 'my_teams' | 'admins' | 'hidden';

export const CONTENT_KINDS: Array<{ kind: ContentKind; label: string; plural: string }> = [
  { kind: 'league_rules', label: 'League rule set', plural: 'League rule sets' },
  { kind: 'playbook', label: 'Playbook', plural: 'Playbooks' },
  { kind: 'play_library', label: 'Play library', plural: 'Play libraries' },
  { kind: 'drill_book', label: 'Drill book', plural: 'Drill books' },
];

export const VISIBILITY_OPTIONS: Array<{ value: Visibility; label: string; help: string }> = [
  { value: 'everyone', label: 'Everyone', help: 'Shown to every visitor and coach.' },
  { value: 'my_teams', label: 'My teams', help: 'Shown only to coaches whose own team is tied to it (a league rule set: teams in that league; anything else: signed-in team members).' },
  { value: 'admins', label: 'Admins only', help: 'Shown only to platform admins.' },
  { value: 'hidden', label: 'Hidden', help: 'Not shown to anyone. Still built into the app, so it can be switched back on.' },
];

export const DEFAULT_VISIBILITY: Visibility = 'everyone';

export function isVisibility(v: unknown): v is Visibility {
  return v === 'everyone' || v === 'my_teams' || v === 'admins' || v === 'hidden';
}

export function isContentKind(v: unknown): v is ContentKind {
  return v === 'league_rules' || v === 'playbook' || v === 'play_library' || v === 'drill_book';
}

export interface VisibilityRow {
  content_kind: ContentKind;
  content_key: string;
  visibility: Visibility;
  reason?: string | null;
  updated_at?: string | null;
  updated_by?: string | null;
}

/** Who is looking. Demo visitors are never platform admins and never count as team members. */
export interface Viewer {
  isPlatformAdmin: boolean;
  /** Signed in with a real team (not demo mode). */
  isTeamMember: boolean;
  /** League slugs of the viewer's own teams. */
  teamLeagueSlugs: string[];
}

export const ANONYMOUS_VIEWER: Viewer = { isPlatformAdmin: false, isTeamMember: false, teamLeagueSlugs: [] };

export const rowId = (kind: ContentKind, key: string) => `${kind}\u0000${key}`;

/** The setting for one piece of content; content without a row is visible to everyone. */
export function visibilityOf(rows: readonly VisibilityRow[], kind: ContentKind, key: string): Visibility {
  const hit = rows.find((r) => r.content_kind === kind && r.content_key === key);
  return hit && isVisibility(hit.visibility) ? hit.visibility : DEFAULT_VISIBILITY;
}

/** Whether `viewer` may see content that has the given setting. */
export function canSee(visibility: Visibility, viewer: Viewer, content: { kind: ContentKind; key: string }): boolean {
  switch (visibility) {
    case 'everyone': return true;
    case 'admins': return viewer.isPlatformAdmin;
    case 'hidden': return false;
    case 'my_teams':
      if (viewer.isPlatformAdmin) return true;
      if (content.kind === 'league_rules') return viewer.teamLeagueSlugs.includes(content.key);
      return viewer.isTeamMember;
    default: return false;
  }
}

export function isVisibleTo(rows: readonly VisibilityRow[], viewer: Viewer, kind: ContentKind, key: string): boolean {
  return canSee(visibilityOf(rows, kind, key), viewer, { kind, key });
}

/** Keeps only the rows that are well formed; anything unknown is dropped rather than trusted. */
export function sanitizeRows(input: unknown): VisibilityRow[] {
  if (!Array.isArray(input)) return [];
  const out: VisibilityRow[] = [];
  for (const r of input) {
    if (!r || typeof r !== 'object') continue;
    const row = r as Record<string, unknown>;
    if (!isContentKind(row.content_kind) || typeof row.content_key !== 'string' || !isVisibility(row.visibility)) continue;
    out.push({
      content_kind: row.content_kind,
      content_key: row.content_key,
      visibility: row.visibility,
      reason: typeof row.reason === 'string' ? row.reason : null,
      updated_at: typeof row.updated_at === 'string' ? row.updated_at : null,
      updated_by: typeof row.updated_by === 'string' ? row.updated_by : null,
    });
  }
  return out;
}

/** Replaces or adds one row (returns a new list). A row set back to everyone is removed. */
export function withSetting(rows: readonly VisibilityRow[], next: VisibilityRow): VisibilityRow[] {
  const rest = rows.filter((r) => !(r.content_kind === next.content_kind && r.content_key === next.content_key));
  return next.visibility === DEFAULT_VISIBILITY ? rest : [...rest, next];
}
