/**
 * The team and coach the app is showing right now, published by TeamThemeProvider so screens that live
 * outside the data providers (the print preview) can read them without their own queries.
 */
import { DEFAULT_COLORS, type TeamIdentity } from '@/lib/teamIdentity';

export interface ActiveTeamContext {
  teamId: string | null;
  teamName: string;
  coachName: string;
  identity: TeamIdentity;
}

const EMPTY: ActiveTeamContext = {
  teamId: null,
  teamName: '',
  coachName: '',
  identity: { ...DEFAULT_COLORS, logoUrl: null, displayName: '' },
};

let current: ActiveTeamContext = EMPTY;
const listeners = new Set<() => void>();

export function getActiveTeamContext(): ActiveTeamContext {
  return current;
}

export function setActiveTeamContext(next: ActiveTeamContext | null): void {
  current = next ?? EMPTY;
  listeners.forEach((listener) => listener());
}

export function subscribeActiveTeamContext(listener: () => void): () => void {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

/** A person's name for printouts, from the sign-in profile. Never the email address. */
export function coachNameFromUser(user: { user_metadata?: Record<string, unknown> | null } | null | undefined): string {
  const meta = user?.user_metadata ?? {};
  const name = [meta.full_name, meta.name].find((v) => typeof v === 'string' && v.trim().length > 0);
  return typeof name === 'string' ? name.trim() : '';
}
