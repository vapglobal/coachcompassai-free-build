import { useAuth } from '@/contexts/AuthContext';
import { useGameReminders } from '@/hooks/useGameReminders';
import { useCurrentTeam } from '@/hooks/useTeams';

function Sync() {
  const { currentTeam } = useCurrentTeam();
  useGameReminders(currentTeam ? { id: currentTeam.id, name: currentTeam.name } : null);
  return null;
}

/**
 * Keeps game-time reminders queued for the current team's upcoming games whenever a signed-in coach has the app
 * open, on any screen. Renders nothing. Mount once inside the app providers. Other members and signed-out
 * visitors mount nothing, so no calendar or team request is made for them here.
 */
export function GameReminderSync() {
  const { user, isCoach, isLoading } = useAuth();
  if (isLoading || !user || !isCoach) return null;
  return <Sync />;
}
