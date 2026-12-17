import { ANONYMOUS_VIEWER, sanitizeRows, type Viewer, type VisibilityRow } from './visibility';

/**
 * What every screen reads: the last visibility settings this device received and who the viewer is.
 * The settings are kept in memory and in localStorage, so a hidden rulebook stays hidden while
 * offline or before the first fetch finishes. The database is the source of truth: every successful
 * fetch replaces what is stored here. Until the viewer is known they count as anonymous, so anything
 * restricted stays out of sight (fail closed).
 *
 * A plain external store (no React providers needed) keeps low-level components, such as a route
 * list or a coverage menu, testable on their own. <ContentVisibilitySync /> fills it once per app.
 */
const KEY = 'coachcompass:content-visibility:v1';

function readStored(): VisibilityRow[] {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? sanitizeRows(JSON.parse(raw)) : [];
  } catch {
    return [];
  }
}

export interface VisibilitySnapshot {
  rows: VisibilityRow[];
  viewer: Viewer;
}

let snapshot: VisibilitySnapshot = { rows: readStored(), viewer: ANONYMOUS_VIEWER };
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((fn) => fn());
}

export function getSnapshot(): VisibilitySnapshot {
  return snapshot;
}

export function setRows(next: readonly VisibilityRow[]): void {
  snapshot = { ...snapshot, rows: [...next] };
  try { localStorage.setItem(KEY, JSON.stringify(snapshot.rows)); } catch { /* storage blocked: memory copy still applies */ }
  emit();
}

function sameViewer(a: Viewer, b: Viewer): boolean {
  return a.isPlatformAdmin === b.isPlatformAdmin
    && a.isTeamMember === b.isTeamMember
    && a.teamLeagueSlugs.length === b.teamLeagueSlugs.length
    && a.teamLeagueSlugs.every((s, i) => s === b.teamLeagueSlugs[i]);
}

export function setViewer(next: Viewer): void {
  if (sameViewer(snapshot.viewer, next)) return;
  snapshot = { ...snapshot, viewer: next };
  emit();
}

export function subscribe(fn: () => void): () => void {
  listeners.add(fn);
  return () => { listeners.delete(fn); };
}

/** Test helper: forget the settings and the viewer, in memory and on the device. */
export function resetVisibilityStore(): void {
  snapshot = { rows: [], viewer: ANONYMOUS_VIEWER };
  try { localStorage.removeItem(KEY); } catch { /* ignore */ }
  emit();
}
