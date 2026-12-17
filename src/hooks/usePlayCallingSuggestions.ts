import { useMemo } from 'react';
import { usePlayers } from '@/hooks/usePlayers';
import { PlayerForSuggestion, GameSituation } from '@/types/playCalling';
import { generatePlaySuggestions, analyzeSituation } from '@/lib/playCallingSuggestions';
import { PlayerWithAttributes } from '@/types';

export function usePlayCallingSuggestions(situation: GameSituation) {
  const { players, isLoading } = usePlayers();

  // Transform players into the format needed for suggestions
  const playersForSuggestion = useMemo<PlayerForSuggestion[]>(() => {
    if (!players) return [];
    
    return players.map(player => ({
      id: player.id,
      name: player.name || player.last_name || 'Unknown',
      jerseyNumber: player.jersey_number,
      speed: player.attributes?.speed || 5,
      catching: player.attributes?.catching || 5,
      athleticism: player.attributes?.athleticism || 5,
      leadership: player.attributes?.leadership || 5,
      defense: player.attributes?.defense || 5,
      compositeScore: calculateComposite(player),
      availability: player.availability ?? true,
      stringAssignment: player.string_assignment || undefined,
    }));
  }, [players]);

  // Generate suggestions based on current situation
  const suggestions = useMemo(() => {
    if (playersForSuggestion.length === 0) return [];
    return generatePlaySuggestions(situation, playersForSuggestion, 5);
  }, [situation, playersForSuggestion]);

  // Analyze the current situation
  const analysis = useMemo(() => {
    return analyzeSituation(situation);
  }, [situation]);

  return {
    players: playersForSuggestion,
    suggestions,
    analysis,
    isLoading,
  };
}

function calculateComposite(player: PlayerWithAttributes): number {
  const attrs = player.attributes;
  if (!attrs) return 5;
  
  const skills = [
    attrs.speed || 5,
    attrs.catching || 5,
    attrs.athleticism || 5,
    attrs.leadership || 5,
    attrs.defense || 5,
    attrs.attitude || 5,
    attrs.listening || 5,
  ];
  return Math.round(skills.reduce((a, b) => a + b, 0) / skills.length * 10) / 10;
}
