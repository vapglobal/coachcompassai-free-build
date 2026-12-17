import type { League } from '@/lib/leagues/types';

export interface RegistryLink {
  url: string;
  title: string;
  kind: string;
  kindLabel: string;
  /** the link is an iCalendar feed that calendar apps can subscribe to directly */
  isIcs: boolean;
  /** value for league_resources.resource_type */
  resourceType: string;
}

const KIND_LABELS: Record<string, string> = {
  schedule: 'Schedule',
  standings: 'Standings',
  calendar_ics: 'Calendar feed (iCalendar)',
  registration: 'Registration',
};

/** Schedule, standings and calendar links the league library holds for a league. */
export function registryLinks(league: League): RegistryLink[] {
  const seen = new Set<string>();
  const out: RegistryLink[] = [];
  for (const s of league.sources) {
    if (!KIND_LABELS[s.kind] || seen.has(s.url)) continue;
    seen.add(s.url);
    const isIcs = s.kind === 'calendar_ics' || s.doc_type === 'ics' || /\.ics(\?|$)/i.test(s.url);
    out.push({
      url: s.url,
      title: s.title || KIND_LABELS[s.kind],
      kind: s.kind,
      kindLabel: KIND_LABELS[s.kind],
      isIcs,
      resourceType: s.kind === 'calendar_ics' ? 'schedule' : s.kind === 'registration' ? 'link' : s.kind,
    });
  }
  return out.sort((a, b) => Number(b.isIcs) - Number(a.isIcs) || a.kind.localeCompare(b.kind));
}
