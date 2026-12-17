// Situational Play Calling Types - Based on NFL coordinator sheet organization
// Adapted for 5v5 youth flag football rules

export type DownNumber = 1 | 2 | 3 | 4;
export type FieldZone = 'own_territory' | 'midfield' | 'red_zone' | 'no_run_zone';
export type DistanceCategory = 'short' | 'medium' | 'long' | 'very_long';
export type PlayStyle = 'conservative' | 'balanced' | 'aggressive';
export type SituationType = 
  | 'first_down'
  | 'short_yardage'
  | 'medium_yardage'
  | 'long_yardage'
  | 'red_zone'
  | 'goal_line'
  | 'must_pass'  // No-run zone
  | 'two_minute'
  | 'protect_lead'
  | 'comeback';

export interface GameSituation {
  down: DownNumber;
  distance: number; // Yards to first down or goal
  fieldPosition: number; // 0-50, where 50 is opponent's goal line (in flag football terms)
  half: 1 | 2;
  timeRemaining?: number; // Seconds
  ourScore: number;
  opponentScore: number;
  timeoutsRemaining: number;
  blitzUsedThisDrive: boolean; // Defense can only blitz once per possession
}

export interface PlaySuggestion {
  id: string;
  name: string;
  playType: 'pass' | 'run' | 'trick';
  confidence: number; // 0-100
  reasoning: string;
  situationMatch: SituationType[];
  recommendedFormation?: string;
  recommendedRoutes?: {
    position: string;
    routeName: string;
    routeId: string;
  }[];
  playerRecommendations?: {
    position: string;
    playerId: string;
    playerName: string;
    whyThisPlayer: string;
  }[];
  riskLevel: 'low' | 'medium' | 'high';
  expectedGain: number; // Estimated yards
  tags: string[];
}

export interface PlayerForSuggestion {
  id: string;
  name: string;
  jerseyNumber: number;
  speed: number;
  catching: number;
  athleticism: number;
  leadership: number;
  defense: number;
  compositeScore: number;
  availability: boolean;
  stringAssignment?: number;
}

export interface PlayCallSheetSection {
  id: string;
  name: string;
  description: string;
  situations: SituationType[];
  plays: PlaySuggestion[];
}

// Field zone calculation for 5v5 flag football
// Field is 50 yards playing area + 10 yard end zones each
export function getFieldZone(yardLine: number): FieldZone {
  // yardLine: 0 = our goal line, 25 = midfield, 50 = opponent's goal line
  if (yardLine < 25) return 'own_territory';
  if (yardLine >= 25 && yardLine < 40) return 'midfield';
  if (yardLine >= 40 && yardLine < 45) return 'red_zone';
  return 'no_run_zone'; // Last 5 yards before end zone - must pass
}

export function getDistanceCategory(distance: number): DistanceCategory {
  if (distance <= 3) return 'short';
  if (distance <= 7) return 'medium';
  if (distance <= 15) return 'long';
  return 'very_long';
}

export function getSituationType(situation: GameSituation): SituationType[] {
  const types: SituationType[] = [];
  const zone = getFieldZone(situation.fieldPosition);
  const distCat = getDistanceCategory(situation.distance);
  
  // Check for no-run zone (must pass)
  if (zone === 'no_run_zone') {
    types.push('must_pass');
    types.push('goal_line');
  }
  
  // Check for red zone
  if (zone === 'red_zone') {
    types.push('red_zone');
  }
  
  // Down-based situations
  if (situation.down === 1) {
    types.push('first_down');
  }
  
  // Distance-based situations
  if (distCat === 'short') {
    types.push('short_yardage');
  } else if (distCat === 'medium') {
    types.push('medium_yardage');
  } else {
    types.push('long_yardage');
  }
  
  // Game state situations
  const scoreDiff = situation.ourScore - situation.opponentScore;
  if (situation.half === 2 && situation.timeRemaining && situation.timeRemaining < 120) {
    types.push('two_minute');
    if (scoreDiff < 0) {
      types.push('comeback');
    } else if (scoreDiff > 0) {
      types.push('protect_lead');
    }
  }
  
  return types;
}

// League-specific rules
export const LEAGUE_5V5_RULES = {
  fieldLength: 50, // Playing field (not including end zones)
  endZoneDepth: 10,
  noRunZoneDepth: 5, // Last 5 yards before end zone
  rushLineDistance: 7, // Blitzer must be 7 yards back
  passClockSeconds: 7, // QB has 7 seconds to throw
  blitzesPerDrive: 1, // Defense can only blitz once per possession
  playersOnField: 5,
  positions: {
    offense: ['C', 'QB', 'WR1', 'WR2', 'WR3'], // Or RB instead of WR
    defense: ['Rusher', 'CB1', 'CB2', 'LB', 'Safety'],
  },
  // Midfield is the only first down marker
  firstDownLine: 25, // Cross midfield for first down
};
