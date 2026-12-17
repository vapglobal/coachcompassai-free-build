import { useState, useMemo } from 'react';
import { PlayerWithAttributes, Position, OFFENSIVE_POSITIONS, DEFENSIVE_POSITIONS, LineupProfile } from '@/types';

export interface HalfSlot {
  position: Position;
  starter: PlayerWithAttributes | null;
  backup: PlayerWithAttributes | null;
}

export interface HalfLineup {
  offense: HalfSlot[];
  defense: HalfSlot[];
  captain: PlayerWithAttributes | null;
}

export interface FullWeekendLineup {
  game1Half1: HalfLineup;
  game1Half2: HalfLineup;
  game2Half1: HalfLineup;
  game2Half2: HalfLineup;
}

type HalfKey = keyof FullWeekendLineup;

const HALF_KEYS: HalfKey[] = ['game1Half1', 'game1Half2', 'game2Half1', 'game2Half2'];

export function useMultiGameLineup(availablePlayers: PlayerWithAttributes[]) {
  const [lineup, setLineup] = useState<FullWeekendLineup | null>(null);
  const [game1Profile, setGame1Profile] = useState<LineupProfile | null>(null);
  const [game2Profile, setGame2Profile] = useState<LineupProfile | null>(null);

  // Build position-based depth chart from players
  const buildDepthChart = (
    players: PlayerWithAttributes[],
    positions: Position[],
    strategy: 'development' | 'balanced' | 'aggressive'
  ): HalfSlot[] => {
    let sorted: PlayerWithAttributes[];

    if (strategy === 'aggressive') {
      // Sort by string assignment then CCIndex score
      sorted = [...players].sort((a, b) => {
        const stringDiff = (a.string_assignment || 2) - (b.string_assignment || 2);
        if (stringDiff !== 0) return stringDiff;
        return (b.horse_score || 0) - (a.horse_score || 0);
      });
    } else if (strategy === 'development') {
      // Shuffle for fair rotation
      sorted = [...players].sort(() => Math.random() - 0.5);
    } else {
      // Balanced: interleave by age/skill
      const byAge = [...players].sort((a, b) => (a.calculated_age || 0) - (b.calculated_age || 0));
      sorted = [];
      let left = 0, right = byAge.length - 1;
      while (left <= right) {
        if (sorted.length % 2 === 0) sorted.push(byAge[right--]);
        else sorted.push(byAge[left++]);
      }
    }

    const assigned = new Set<string>();
    return positions.map(position => {
      const available = sorted.filter(p => !assigned.has(p.id));
      const starter = available[0] || null;
      const backup = available[1] || null;
      if (starter) assigned.add(starter.id);
      if (backup) assigned.add(backup.id);
      return { position, starter, backup };
    });
  };

  // Generate a single half lineup
  const generateHalf = (
    players: PlayerWithAttributes[],
    strategy: 'development' | 'balanced' | 'aggressive',
    rotationIndex: number
  ): HalfLineup => {
    // Apply rotation to give different players different positions each half
    const rotated = [...players];
    for (let i = 0; i < rotationIndex; i++) {
      const first = rotated.shift();
      if (first) rotated.push(first);
    }

    const offense = buildDepthChart(rotated, OFFENSIVE_POSITIONS, strategy);
    const defense = buildDepthChart(rotated, DEFENSIVE_POSITIONS, strategy);

    // Pick captain based on leadership
    const captain = [...players]
      .sort((a, b) => (b.attributes?.leadership || 0) - (a.attributes?.leadership || 0))[rotationIndex % players.length] || null;

    return { offense, defense, captain };
  };

  const generateAllLineups = (
    profile1: LineupProfile | null,
    profile2: LineupProfile | null
  ) => {
    if (availablePlayers.length < 6) {
      throw new Error('Need at least 6 available players');
    }

    const strat1 = (profile1?.strategy_type || 'development') as 'development' | 'balanced' | 'aggressive';
    const strat2 = (profile2?.strategy_type || 'development') as 'development' | 'balanced' | 'aggressive';

    const newLineup: FullWeekendLineup = {
      game1Half1: generateHalf(availablePlayers, strat1, 0),
      game1Half2: generateHalf(availablePlayers, strat1, 3),
      game2Half1: generateHalf(availablePlayers, strat2, 6),
      game2Half2: generateHalf(availablePlayers, strat2, 9),
    };

    setLineup(newLineup);
    setGame1Profile(profile1);
    setGame2Profile(profile2);

    return newLineup;
  };

  const swapPlayer = (
    halfKey: HalfKey,
    side: 'offense' | 'defense',
    position: Position,
    newPlayer: PlayerWithAttributes
  ) => {
    if (!lineup) return;

    const updated = { ...lineup };
    const half = { ...updated[halfKey] };
    const slots = half[side].map(slot => {
      if (slot.position === position) {
        return { ...slot, starter: newPlayer };
      }
      return slot;
    });
    half[side] = slots;
    updated[halfKey] = half;
    setLineup(updated);
  };

  const setCaptain = (halfKey: HalfKey, player: PlayerWithAttributes) => {
    if (!lineup) return;
    const updated = { ...lineup };
    updated[halfKey] = { ...updated[halfKey], captain: player };
    setLineup(updated);
  };

  const setLineupDirectly = (newLineup: FullWeekendLineup) => {
    setLineup(newLineup);
  };

  return {
    lineup,
    game1Profile,
    game2Profile,
    generateAllLineups,
    swapPlayer,
    setCaptain,
    setLineupDirectly,
    HALF_KEYS,
  };
}

export type { HalfKey };
