/**
 * Saving colours picked while the team is being created (the team row does not exist until then).
 * Best effort: if it fails the team simply starts with the CoachCompass palette and the coach can pick
 * colours later under Settings. Demo mode never writes to the database.
 */
import { supabase } from '@/integrations/supabase/client';
import { isDemoMode } from '@/lib/demoTeam';
import { sanitizeColors, type TeamColors } from '@/lib/teamIdentity';

export async function saveTeamColors(teamId: string, colors: TeamColors): Promise<boolean> {
  if (!teamId || isDemoMode()) return false;
  const clean = sanitizeColors(colors);
  try {
    const { error } = await supabase
      .from('teams')
      .update({ primary_color: clean.primary, secondary_color: clean.secondary, accent_color: clean.accent })
      .eq('id', teamId);
    return !error;
  } catch {
    return false;
  }
}
