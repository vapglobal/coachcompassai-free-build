// Whiteboard Types for Enhanced Player Animation and Opponent Modeling

export interface PlayerAnimationSpeed {
  playerId: string;
  playerName: string;
  baseSpeed: number; // 1-10 from player attributes
  effectiveSpeed: number; // After status discount
  animationMultiplier: number; // 0.5 to 2.0 - slower players = lower multiplier
  status: PlayerHealthStatus;
}

export type PlayerHealthStatus = 'healthy' | 'injured' | 'sick' | 'limited';

export interface PlayerGameStatus {
  id: string;
  playerId: string;
  status: PlayerHealthStatus;
  discountFactor: number; // 1.0 = 100%, 0.8 = 80% effective
  notes?: string;
  effectiveDate: string;
  expiresAt?: string;
}

export interface OpponentTeam {
  id: string;
  name: string;
  color?: string;
  gradeLevel: string;
  averageSpeed: number;
  averageAthleticism: number;
  averageLeadership: number;
  averageAwareness: number;
  winCount: number;
  lossCount: number;
  notes?: string;
  isActive: boolean;
}

export interface DefensiveScheme {
  id: string;
  name: string;
  shortName: string;
  description: string;
  coverageType: 'man' | 'zone' | 'hybrid';
  positions: DefensivePosition[];
  strengths: string[];
  weaknesses: string[];
  bestAgainst: string[];
  isPreset: boolean;
}

export interface DefensivePosition {
  position: string;
  x: number;
  y: number;
  assignment: string;
}

export interface OpponentDefenseConfig {
  scheme: DefensiveScheme;
  team?: OpponentTeam;
  // Computed defender speeds based on opponent team profile
  defenderSpeeds: Record<string, number>;
}

// Speed calculation constants
export const SPEED_ANIMATION_MAP: Record<number, number> = {
  1: 0.4,  // Very slow
  2: 0.5,
  3: 0.6,
  4: 0.7,
  5: 0.8,  // Average
  6: 0.9,
  7: 1.0,  // Above average
  8: 1.15,
  9: 1.3,
  10: 1.5, // Elite speed
};

// Status discount factors
export const STATUS_DISCOUNTS: Record<PlayerHealthStatus, number> = {
  healthy: 1.0,
  limited: 0.85, // Minor issue, 85% effective
  sick: 0.7,     // Playing through sickness, 70% effective
  injured: 0.5,  // Injured but playing, 50% effective
};

// Calculate animation speed multiplier from player speed attribute
export function calculateAnimationMultiplier(
  baseSpeed: number,
  status: PlayerHealthStatus = 'healthy'
): number {
  const speedMultiplier = SPEED_ANIMATION_MAP[Math.round(baseSpeed)] || 0.8;
  const statusDiscount = STATUS_DISCOUNTS[status];
  return speedMultiplier * statusDiscount;
}

// Calculate opponent defender speed based on team profile
export function calculateOpponentSpeed(
  opponentTeam: OpponentTeam | undefined,
  position: string
): number {
  if (!opponentTeam) return 7; // Default to 4th grader average
  
  // Different positions have different speed requirements
  const positionSpeedModifiers: Record<string, number> = {
    CB1: 1.0,   // CBs match receiver speed
    CB2: 0.95,
    CB3: 0.9,
    Safety: 1.05, // Safety slightly faster
    LB: 0.85,    // LBs slower
    Rusher: 0.95,
  };
  
  const modifier = positionSpeedModifiers[position] || 1.0;
  return Math.min(10, Math.round(opponentTeam.averageSpeed * modifier * 10) / 10);
}
