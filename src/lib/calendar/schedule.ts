import { addMinutes } from './ics';

export type NewEventType = 'practice' | 'game' | 'tournament' | 'event';

export const EVENT_TYPES: Array<{ id: NewEventType; label: string; defaultMinutes: number }> = [
  { id: 'practice', label: 'Practice', defaultMinutes: 90 },
  { id: 'game', label: 'Game', defaultMinutes: 60 },
  { id: 'tournament', label: 'Tournament', defaultMinutes: 240 },
  { id: 'event', label: 'Other', defaultMinutes: 60 },
];

export const DURATIONS = [30, 45, 60, 75, 90, 120, 180, 240];

/** Dates for a weekly series: the start date, then every 7 days, `weeks` occurrences in total (max 26). */
export function weeklyDates(startDate: string, weeks: number): string[] {
  const n = Math.max(1, Math.min(26, Math.floor(weeks) || 1));
  const out: string[] = [];
  let cur = startDate.slice(0, 10);
  for (let i = 0; i < n; i += 1) {
    out.push(cur);
    cur = addMinutes(cur, '00:00', 7 * 24 * 60).date;
  }
  return out;
}

export interface Slot {
  date: string;
  time: string | null;
  durationMin: number;
  location?: string | null;
}

export interface Conflict {
  date: string;
  /** the existing event the new slot overlaps */
  withId: string;
  withLabel: string;
  reason: 'overlap' | 'travel';
}

function toMinutes(time: string): number {
  const [h = 0, m = 0] = time.split(':').map(Number);
  return h * 60 + m;
}

interface ExistingLike {
  id: string;
  event_date: string;
  event_time: string | null;
  event_type: string;
  location?: string | null;
  field_name?: string | null;
  is_cancelled?: boolean | null;
  home_team?: string | null;
  away_team?: string | null;
}

/**
 * Conflicts of new slots against the team's calendar: same-day time overlap, or a different place
 * closer than `travelBufferMin` minutes apart. All-day or untimed events never conflict.
 */
export function findConflicts(slots: Slot[], existing: ExistingLike[], travelBufferMin = 30): Conflict[] {
  const out: Conflict[] = [];
  for (const slot of slots) {
    if (!slot.time) continue;
    const start = toMinutes(slot.time);
    const end = start + slot.durationMin;
    for (const e of existing) {
      if (e.is_cancelled || !e.event_time || e.event_date.slice(0, 10) !== slot.date) continue;
      const eStart = toMinutes(e.event_time);
      const eEnd = eStart + (e.event_type === 'practice' ? 90 : e.event_type === 'tournament' ? 240 : 60);
      const label = `${e.event_type === 'game' ? `${e.away_team ?? 'TBD'} @ ${e.home_team ?? 'TBD'}` : e.event_type} at ${e.event_time.slice(0, 5)}`;
      if (start < eEnd && eStart < end) {
        out.push({ date: slot.date, withId: e.id, withLabel: label, reason: 'overlap' });
        continue;
      }
      const samePlace = !slot.location || !e.location || slot.location.trim().toLowerCase() === e.location.trim().toLowerCase();
      if (!samePlace && (start - eEnd < travelBufferMin && start >= eEnd || eStart - end < travelBufferMin && eStart >= end)) {
        out.push({ date: slot.date, withId: e.id, withLabel: label, reason: 'travel' });
      }
    }
  }
  return out;
}
