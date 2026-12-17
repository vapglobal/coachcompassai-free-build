import { useEffect, useState } from 'react';
import { useTeamTheme, applyTeamTheme, resetToDefaultTheme } from '@/hooks/useTeamTheme';
import { useTeams } from '@/hooks/useTeams';
import { useAuth } from '@/contexts/AuthContext';
import { resolveTeamIdentity, TEAM_IDENTITY_EVENT } from '@/lib/teamIdentity';
import { coachNameFromUser, setActiveTeamContext } from '@/lib/teamIdentityActive';

interface TeamThemeProviderProps {
  children: React.ReactNode;
}

/**
 * Applies the current team's colours to the app and publishes the team and coach for printouts.
 * The theme follows the team switcher and goes back to CoachCompass pink on sign-out.
 */
export function TeamThemeProvider({ children }: TeamThemeProviderProps) {
  const { user } = useAuth();
  const { currentTeam, isLoading } = useTeamTheme();
  const { teams } = useTeams();
  const [refreshKey, setRefreshKey] = useState(0);

  // Signed out: the default palette, and nothing about a team left behind for printouts.
  useEffect(() => {
    if (!user) {
      resetToDefaultTheme();
      setActiveTeamContext(null);
    }
  }, [user]);

  // The team switcher fires `teamChange`; a saved colour choice fires the identity event.
  useEffect(() => {
    const handleTeamChange = (event: Event) => {
      const newTeamId = (event as CustomEvent<{ teamId: string }>).detail?.teamId;
      const newTeam = newTeamId ? teams.find(t => t.id === newTeamId) : null;
      if (newTeam && user) applyTeamTheme(newTeam);
      setRefreshKey(k => k + 1);
    };
    const handleIdentityChange = () => setRefreshKey(k => k + 1);

    window.addEventListener('teamChange', handleTeamChange);
    window.addEventListener(TEAM_IDENTITY_EVENT, handleIdentityChange);
    return () => {
      window.removeEventListener('teamChange', handleTeamChange);
      window.removeEventListener(TEAM_IDENTITY_EVENT, handleIdentityChange);
    };
  }, [teams, user]);

  // Apply the team theme only when signed in.
  useEffect(() => {
    if (isLoading || !user) return;
    if (!currentTeam) {
      resetToDefaultTheme();
      setActiveTeamContext(null);
      return;
    }
    applyTeamTheme(currentTeam);
    setActiveTeamContext({
      teamId: currentTeam.id,
      teamName: currentTeam.name,
      coachName: coachNameFromUser(user),
      identity: resolveTeamIdentity(currentTeam),
    });
  }, [currentTeam, isLoading, user, refreshKey]);

  return <>{children}</>;
}
