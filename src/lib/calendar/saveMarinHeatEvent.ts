import { supabase } from '@/integrations/supabase/client';
import type { MarinHeatEvent } from './marinHeat';

/** Keep the same calendar association across uploads, retries and provider reschedules. */
export async function saveMarinHeatEvent(teamId: string, event: MarinHeatEvent) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`marin-heat-zorts:${teamId}:${event.id}`));
  const bytes = new Uint8Array(digest);
  bytes[6] = (bytes[6] & 0x0f) | 0x80;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes.slice(0, 16), (byte) => byte.toString(16).padStart(2, '0')).join('');
  const id = `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;

  const { error } = await supabase.from('season_calendar').upsert({
    id,
    team_id: teamId,
    external_id: `zorts:${event.id}`,
    event_date: event.event_date,
    event_time: event.event_time,
    event_type: event.event_type,
    home_team: event.home_team,
    away_team: event.away_team,
    location: event.location,
    field_name: event.field_name,
    status: event.status,
    is_cancelled: event.is_cancelled,
  }, { onConflict: 'id' });
  if (error) throw error;
  return id;
}
