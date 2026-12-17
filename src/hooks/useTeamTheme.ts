import { useCallback, useEffect } from 'react';
import { useCurrentTeam, Team } from './useTeams';
import { isDefaultColors, resolveTeamIdentity, TEAM_IDENTITY_EVENT } from '@/lib/teamIdentity';
import { applyTeamColors, clearTeamColors } from '@/lib/teamIdentityTheme';

/**
 * Skins the app with the team's colours. Contrast is handled in src/lib/teamIdentityTheme.ts: a colour that
 * cannot be read on the current light or dark background is adjusted, and text on it is white or near-black.
 * A team that never picked colours keeps the CoachCompass palette.
 */
export function applyTeamTheme(team: Team | null) {
  if (!team) return;
  const identity = resolveTeamIdentity(team);
  if (isDefaultColors(identity)) {
    clearTeamColors();
  } else {
    applyTeamColors(identity);
  }
  document.documentElement.style.setProperty('--team-name', JSON.stringify(team.name));
}

/** Back to the CoachCompass palette from the stylesheet (signed out, or no team). */
export function resetToDefaultTheme() {
  clearTeamColors();
}

export function useTeamTheme() {
  const { currentTeam, isLoading } = useCurrentTeam();

  const applyTheme = useCallback(() => {
    if (currentTeam) {
      applyTeamTheme(currentTeam);
    } else {
      resetToDefaultTheme();
    }
  }, [currentTeam]);

  // Re-apply when the team's colours are saved and when light/dark mode flips
  // (the readable version of a colour differs between the two).
  useEffect(() => {
    if (isLoading) return undefined;
    window.addEventListener(TEAM_IDENTITY_EVENT, applyTheme);
    const observer = typeof MutationObserver === 'function' ? new MutationObserver(applyTheme) : null;
    observer?.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    return () => {
      window.removeEventListener(TEAM_IDENTITY_EVENT, applyTheme);
      observer?.disconnect();
    };
  }, [isLoading, applyTheme]);

  return {
    currentTeam,
    isLoading,
    applyTheme,
    resetToDefaultTheme,
  };
}
