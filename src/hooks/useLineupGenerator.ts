import { useState } from 'react';
import { 
  PlayerWithAttributes, 
  GameLineup, 
  LineupSlot,
  OFFENSIVE_POSITIONS,
  DEFENSIVE_POSITIONS,
  Position,
  LineupProfile
} from '@/types';
import {
  POSITION_REQUIREMENTS,
  LINEUP_PROFILES,
  SkillKey,
  calculatePlayerPositionFit,
  getProfile,
  LineupProfile as ConfigLineupProfile,
} from '@/types/lineupConfig';

// Map our config profiles to the existing LineupProfile structure
function getConfigProfile(profile: LineupProfile): ConfigLineupProfile | undefined {
  // Map strategy types to our config profiles
  if (profile.strategy_type === 'aggressive') {
    if (profile.name?.toLowerCase().includes('full') || profile.name?.toLowerCase().includes('throttle')) {
      return getProfile('full-throttle');
    }
    if (profile.name?.toLowerCase().includes('champion')) {
      return getProfile('championship-mode');
    }
    if (profile.name?.toLowerCase().includes('iron') || profile.name?.toLowerCase().includes('defense')) {
      return getProfile('iron-curtain');
    }
    return getProfile('competitive');
  }
  if (profile.strategy_type === 'balanced') {
    return getProfile('balanced');
  }
  if (profile.strategy_type === 'development') {
    return getProfile('player-development');
  }
  return getProfile('balanced');
}

// Calculate player score for a specific position using our new config
function scorePlayerForPosition(
  player: PlayerWithAttributes, 
  position: string,
  configProfile?: ConfigLineupProfile
): number {
  const posReq = POSITION_REQUIREMENTS.find(p => p.position === position);
  if (!posReq) return 0;

  const attrs = player.attributes;
  if (!attrs) return 0;

  const skills: Record<SkillKey, number> = {
    speed: attrs.speed || 5,
    catching: attrs.catching || 5,
    throwing: attrs.throwing || 5,
    athleticism: attrs.athleticism || 5,
    leadership: attrs.leadership || 5,
    defense: attrs.defense || 5,
    listening: attrs.listening || 5,
    attitude: attrs.attitude || 5,
  };

  return calculatePlayerPositionFit(skills, position as any, configProfile);
}

// Find best player for a position from available pool
function findBestPlayerForPosition(
  players: PlayerWithAttributes[],
  position: string,
  usedPlayers: Set<string>,
  configProfile?: ConfigLineupProfile
): PlayerWithAttributes | undefined {
  const available = players.filter(p => !usedPlayers.has(p.id));
  if (available.length === 0) return undefined;

  // Score each player for this position
  const scored = available.map(player => ({
    player,
    score: scorePlayerForPosition(player, position, configProfile),
  }));

  // Sort by score descending
  scored.sort((a, b) => b.score - a.score);

  return scored[0]?.player;
}

export function useLineupGenerator(availablePlayers: PlayerWithAttributes[]) {
  const [lineup, setLineup] = useState<GameLineup | null>(null);
  const [activeProfile, setActiveProfile] = useState<LineupProfile | null>(null);

  const generateLineup = (profile: LineupProfile): GameLineup => {
    const players = [...availablePlayers];
    
    if (players.length < 6) {
      throw new Error('Need at least 6 players to generate a lineup');
    }

    const configProfile = getConfigProfile(profile);
    const config = profile.config;
    const strategyType = profile.strategy_type;

    let firstHalfOffense: LineupSlot[] = [];
    let firstHalfDefense: LineupSlot[] = [];
    let secondHalfOffense: LineupSlot[] = [];
    let secondHalfDefense: LineupSlot[] = [];
    let captain: PlayerWithAttributes | undefined;

    if (strategyType === 'development' || config.prioritize_fairness) {
      // Development/Fair Rotation: Shuffle and rotate all players fairly
      const shuffled = players.sort(() => Math.random() - 0.5);
      
      const firstHalfPlayers = shuffled.slice(0, Math.min(12, shuffled.length));
      const offenseFirst = firstHalfPlayers.slice(0, 6);
      const defenseFirst = firstHalfPlayers.slice(0, 6);

      firstHalfOffense = OFFENSIVE_POSITIONS.map((pos, i) => ({
        position: pos,
        player: offenseFirst[i % offenseFirst.length],
      }));

      firstHalfDefense = DEFENSIVE_POSITIONS.map((pos, i) => ({
        position: pos,
        player: defenseFirst[i % defenseFirst.length],
      }));

      // Second half: reverse rotation
      const secondHalfPlayers = [...shuffled].reverse().slice(0, Math.min(12, shuffled.length));
      const offenseSecond = secondHalfPlayers.slice(0, 6);
      const defenseSecond = secondHalfPlayers.slice(0, 6);

      secondHalfOffense = OFFENSIVE_POSITIONS.map((pos, i) => ({
        position: pos,
        player: offenseSecond[i % offenseSecond.length],
      }));

      secondHalfDefense = DEFENSIVE_POSITIONS.map((pos, i) => ({
        position: pos,
        player: defenseSecond[i % defenseSecond.length],
      }));

      // Captain: prioritize those who haven't been captain with high leadership
      const captainCandidates = players
        .filter(p => !p.captain_history && p.attributes?.leadership)
        .sort((a, b) => (b.attributes?.leadership || 0) - (a.attributes?.leadership || 0));
      
      captain = captainCandidates[0] || players[0];

    } else if (strategyType === 'balanced') {
      // Balanced: Use position requirements but ensure fair rotation
      const usedFirstHalf = new Set<string>();
      
      // Generate first half using position-based scoring
      firstHalfOffense = OFFENSIVE_POSITIONS.map(pos => {
        const player = findBestPlayerForPosition(players, pos, usedFirstHalf, configProfile);
        if (player) usedFirstHalf.add(player.id);
        return { position: pos, player: player || players[0] };
      });

      firstHalfDefense = DEFENSIVE_POSITIONS.map(pos => {
        // Allow some overlap for defense positions
        const defenseUsed = new Set<string>();
        const player = findBestPlayerForPosition(players, pos, defenseUsed, configProfile);
        if (player) defenseUsed.add(player.id);
        return { position: pos, player: player || players[0] };
      });

      // Second half: rotate players who didn't start
      const didntStartOffense = players.filter(p => !usedFirstHalf.has(p.id));
      const usedSecondHalf = new Set<string>();
      
      secondHalfOffense = OFFENSIVE_POSITIONS.map((pos, i) => {
        const pool = didntStartOffense.length >= 5 ? didntStartOffense : players;
        const player = findBestPlayerForPosition(pool, pos, usedSecondHalf, configProfile);
        if (player) usedSecondHalf.add(player.id);
        return { position: pos, player: player || players[i % players.length] };
      });

      secondHalfDefense = DEFENSIVE_POSITIONS.map((pos, i) => {
        const player = findBestPlayerForPosition(players, pos, new Set(), configProfile);
        return { position: pos, player: player || players[i % players.length] };
      });

      captain = players.reduce((best, p) => 
        (p.attributes?.leadership || 0) > (best.attributes?.leadership || 0) ? p : best
      );

    } else if (strategyType === 'aggressive') {
      // Aggressive/Competitive: Best players at critical positions using new config
      const usedPlayers = new Set<string>();

      // CRITICAL POSITIONS FIRST (based on config)
      // 1. Safety - MUST be fastest + most athletic
      const safetyReq = POSITION_REQUIREMENTS.find(p => p.position === 'Safety');
      const bestSafety = findBestPlayerForPosition(players, 'Safety', usedPlayers, configProfile);
      if (bestSafety) usedPlayers.add(bestSafety.id);

      // 2. RB - MUST be fastest + most athletic  
      const bestRB = findBestPlayerForPosition(players, 'RB', usedPlayers, configProfile);
      if (bestRB) usedPlayers.add(bestRB.id);

      // 3. QB - Leadership + Listening (not necessarily fast)
      const bestQB = findBestPlayerForPosition(players, 'QB', usedPlayers, configProfile);
      if (bestQB) usedPlayers.add(bestQB.id);

      // 4. Rusher - Speed + Athleticism
      const bestRusher = findBestPlayerForPosition(players, 'Rusher', usedPlayers, configProfile);
      if (bestRusher) usedPlayers.add(bestRusher.id);

      // 5. WR1 - Speed + Catching
      const bestWR1 = findBestPlayerForPosition(players, 'WR1', usedPlayers, configProfile);
      if (bestWR1) usedPlayers.add(bestWR1.id);

      // Fill remaining positions
      const fillPosition = (pos: string) => {
        const best = findBestPlayerForPosition(players, pos, usedPlayers, configProfile);
        if (best) usedPlayers.add(best.id);
        return best || players.find(p => !usedPlayers.has(p.id)) || players[0];
      };

      firstHalfOffense = OFFENSIVE_POSITIONS.map((pos: string): any => {
        let player: PlayerWithAttributes;
        if (pos === 'QB') player = bestQB!;
        else if (pos === 'RB') player = bestRB!;
        else if (pos === 'WR1') player = bestWR1!;
        else player = fillPosition(pos);
        return { position: pos, player };
      });

      // For defense, map our config positions to the app's positions
      // LB covers MLB/Will/Sam concepts, CB1/CB2/CB3 cover corners
      const bestLB = findBestPlayerForPosition(players, 'MLB', usedPlayers, configProfile) || 
                     findBestPlayerForPosition(players, 'LB', usedPlayers, configProfile);
      if (bestLB) usedPlayers.add(bestLB.id);

      firstHalfDefense = DEFENSIVE_POSITIONS.map((pos: string): any => {
        let player: PlayerWithAttributes;
        if (pos === 'Safety') player = bestSafety!;
        else if (pos === 'Rusher') player = bestRusher!;
        else if (pos === 'LB') player = bestLB || fillPosition(pos);
        else player = fillPosition(pos);
        return { position: pos, player: player || players[0] };
      });

      // Aggressive profile: keep best players in place for 2nd half
      if (configProfile?.id === 'full-throttle' || configProfile?.id === 'championship-mode') {
        secondHalfOffense = [...firstHalfOffense];
        secondHalfDefense = [...firstHalfDefense];
      } else {
        // Slight rotation for non-full-throttle
        secondHalfOffense = [...firstHalfOffense];
        secondHalfDefense = [...firstHalfDefense];
      }

      // Captain: highest leadership
      captain = players.reduce((best, p) => 
        (p.attributes?.leadership || 0) > (best.attributes?.leadership || 0) ? p : best
      );
    }

    const newLineup: GameLineup = {
      firstHalf: { offense: firstHalfOffense, defense: firstHalfDefense },
      secondHalf: { offense: secondHalfOffense, defense: secondHalfDefense },
      captain,
    };

    setLineup(newLineup);
    setActiveProfile(profile);
    return newLineup;
  };

  const swapPlayer = (
    half: 'firstHalf' | 'secondHalf',
    side: 'offense' | 'defense',
    position: Position,
    newPlayer: PlayerWithAttributes
  ) => {
    if (!lineup) return;

    const updatedLineup = { ...lineup };
    const slots = updatedLineup[half][side];
    const slotIndex = slots.findIndex(s => s.position === position);
    
    if (slotIndex !== -1) {
      slots[slotIndex] = { ...slots[slotIndex], player: newPlayer };
    }

    setLineup(updatedLineup);
  };

  const setCaptain = (player: PlayerWithAttributes) => {
    if (!lineup) return;
    setLineup({ ...lineup, captain: player });
  };

  // Get position fit scores for all players
  const getPositionFitScores = (position: string): Array<{ player: PlayerWithAttributes; score: number }> => {
    const configProfile = activeProfile ? getConfigProfile(activeProfile) : undefined;
    return availablePlayers.map(player => ({
      player,
      score: scorePlayerForPosition(player, position, configProfile),
    })).sort((a, b) => b.score - a.score);
  };

  return {
    lineup,
    activeProfile,
    generateLineup,
    swapPlayer,
    setCaptain,
    getPositionFitScores,
  };
}
