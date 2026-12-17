// Lineup Configuration System
// Position-specific skill requirements based on flag football strategy

export type SkillKey = 
  | 'speed' 
  | 'catching' 
  | 'throwing'
  | 'athleticism' 
  | 'leadership' 
  | 'defense' 
  | 'listening' 
  | 'attitude';

export type OffensePosition = 'QB' | 'C' | 'RB' | 'WR1' | 'WR2' | 'WR3';
// Defense positions match the app's types (LB instead of MLB/Will/Sam for simplicity)
export type DefensePosition = 'Safety' | 'CB1' | 'CB2' | 'CB3' | 'LB' | 'Rusher';
export type Position = OffensePosition | DefensePosition;

export interface SkillWeights {
  speed: number;       // 0-100 importance weight
  catching: number;
  throwing: number;
  athleticism: number;
  leadership: number;
  defense: number;
  listening: number;
  attitude: number;
}

export interface PositionRequirement {
  position: Position;
  name: string;
  description: string;
  side: 'offense' | 'defense';
  weights: SkillWeights;
  priority: 'critical' | 'high' | 'medium' | 'low';
  minRecommendedSkill?: number; // Minimum total skill recommended for position
}

export interface OpponentDefaults {
  name: string;
  description: string;
  averageSpeed: number;
  averageAthleticism: number;
  averageLeadership: number;
  averageAwareness: number;
  gradeLevel: string;
}

export interface LineupProfile {
  id: string;
  name: string;
  description: string;
  icon: string; // Emoji or icon name
  strategyType: 'conservative' | 'balanced' | 'aggressive' | 'developmental';
  
  // Multipliers applied to base position weights
  skillMultipliers: {
    speed: number;
    catching: number;
    throwing: number;
    athleticism: number;
    leadership: number;
    defense: number;
    listening: number;
    attitude: number;
  };
  
  // Position priority overrides
  positionPriorities?: Partial<Record<Position, 'critical' | 'high' | 'medium' | 'low'>>;
  
  // Play time distribution
  starterMinutes: number; // % of time starters play
  rotationMinutes: number; // % of time rotation plays
  developmentMinutes: number; // % of time development plays
  
  // Special flags
  prioritizeExperience: boolean;
  prioritizeSpeed: boolean;
  prioritizeDefense: boolean;
  allowRiskyCombinations: boolean;
}

// ============================================
// DEFAULT POSITION REQUIREMENTS
// Based on flag football strategy for 5v5
// ============================================

export const POSITION_REQUIREMENTS: PositionRequirement[] = [
  // ========== OFFENSE ==========
  {
    position: 'QB',
    name: 'Quarterback',
    description: 'Field general - needs arm strength, awareness, and leadership. Speed not critical.',
    side: 'offense',
    priority: 'critical',
    minRecommendedSkill: 45,
    weights: {
      speed: 10,        // Not important
      catching: 30,     // Needs to handle snaps
      throwing: 100,    // CRITICAL - arm accuracy and distance
      athleticism: 25,  // Some mobility helps
      leadership: 100,  // CRITICAL - runs the offense
      defense: 5,       // N/A
      listening: 85,    // Must execute plays correctly
      attitude: 90,     // Must stay calm under pressure
    },
  },
  {
    position: 'C',
    name: 'Center',
    description: 'Snaps the ball, can release for passes. Needs reliability.',
    side: 'offense',
    priority: 'medium',
    minRecommendedSkill: 35,
    weights: {
      speed: 20,
      catching: 60,     // Must catch if releasing
      throwing: 10,     // Rarely throws
      athleticism: 30,
      leadership: 50,   // Helps with line calls
      defense: 5,
      listening: 90,    // Must snap on cadence
      attitude: 70,
    },
  },
  {
    position: 'RB',
    name: 'Running Back',
    description: 'Primary ball carrier - MUST be fastest, most athletic player. Good listener.',
    side: 'offense',
    priority: 'critical',
    minRecommendedSkill: 50,
    weights: {
      speed: 100,       // CRITICAL - outrun defenders
      catching: 70,     // Catches out of backfield
      throwing: 20,     // Occasionally throws on trick plays
      athleticism: 100, // CRITICAL - elusiveness
      leadership: 30,   // Less important
      defense: 5,
      listening: 80,    // Must know play assignments
      attitude: 60,
    },
  },
  {
    position: 'WR1',
    name: 'Wide Receiver 1 (Primary)',
    description: 'Top target - fast, good listener, draws defense. Primary route runner.',
    side: 'offense',
    priority: 'high',
    minRecommendedSkill: 45,
    weights: {
      speed: 90,        // HIGH - beat coverage
      catching: 100,    // CRITICAL - secure catches
      throwing: 5,      // Not applicable
      athleticism: 50,  // Nice to have, not required
      leadership: 40,
      defense: 5,
      listening: 85,    // Must run correct routes
      attitude: 70,
    },
  },
  {
    position: 'WR2',
    name: 'Wide Receiver 2',
    description: 'Secondary target - fast, draws coverage away from WR1.',
    side: 'offense',
    priority: 'high',
    minRecommendedSkill: 40,
    weights: {
      speed: 85,
      catching: 90,
      throwing: 5,      // Not applicable
      athleticism: 45,
      leadership: 35,
      defense: 5,
      listening: 80,
      attitude: 65,
    },
  },
  {
    position: 'WR3',
    name: 'Wide Receiver 3 (Slot)',
    description: 'Slot receiver - quick routes, good hands, reliable.',
    side: 'offense',
    priority: 'medium',
    minRecommendedSkill: 35,
    weights: {
      speed: 70,
      catching: 85,
      throwing: 5,      // Not applicable
      athleticism: 40,
      leadership: 30,
      defense: 5,
      listening: 75,
      attitude: 60,
    },
  },

  // ========== DEFENSE ==========
  {
    position: 'Safety',
    name: 'Safety (Deep)',
    description: 'Last line of defense - MUST be fastest, most athletic. Covers deep.',
    side: 'defense',
    priority: 'critical',
    minRecommendedSkill: 50,
    weights: {
      speed: 100,       // CRITICAL - cover entire field
      catching: 60,     // Intercept passes
      throwing: 5,      // Not applicable
      athleticism: 100, // CRITICAL - change direction
      leadership: 70,   // Calls out plays
      defense: 90,      // CRITICAL - flag pulling
      listening: 65,
      attitude: 70,
    },
  },
  {
    position: 'CB1',
    name: 'Cornerback 1',
    description: 'Covers WR1 - speed to match receivers, good awareness.',
    side: 'defense',
    priority: 'high',
    minRecommendedSkill: 45,
    weights: {
      speed: 90,        // Must match WR speed
      catching: 50,     // For interceptions
      throwing: 5,      // Not applicable
      athleticism: 75,
      leadership: 40,
      defense: 85,      // Flag pulling
      listening: 60,
      attitude: 65,
    },
  },
  {
    position: 'CB2',
    name: 'Cornerback 2',
    description: 'Covers WR2 - similar to CB1, can be slightly less athletic.',
    side: 'defense',
    priority: 'high',
    minRecommendedSkill: 40,
    weights: {
      speed: 85,
      catching: 45,
      throwing: 5,      // Not applicable
      athleticism: 70,
      leadership: 35,
      defense: 80,
      listening: 55,
      attitude: 60,
    },
  },
  {
    position: 'LB',
    name: 'Linebacker',
    description: 'Interior defense captain - leadership & awareness over speed. Reads plays, calls adjustments.',
    side: 'defense',
    priority: 'high',
    minRecommendedSkill: 45,
    weights: {
      speed: 50,        // Not critical
      catching: 40,
      throwing: 5,      // Not applicable
      athleticism: 55,
      leadership: 100,  // CRITICAL - calls defense
      defense: 85,
      listening: 90,    // CRITICAL - executes adjustments
      attitude: 85,     // Stays disciplined
    },
  },
  {
    position: 'CB3',
    name: 'Cornerback 3 (Slot)',
    description: 'Covers slot receiver - quick reactions, zone awareness.',
    side: 'defense',
    priority: 'medium',
    minRecommendedSkill: 38,
    weights: {
      speed: 75,
      catching: 40,
      throwing: 5,      // Not applicable
      athleticism: 60,
      leadership: 35,
      defense: 75,
      listening: 60,
      attitude: 55,
    },
  },
  {
    position: 'Rusher',
    name: 'Pass Rusher (Blitzer)',
    description: 'Rushes QB - speed and athleticism to get to QB within 7-second clock.',
    side: 'defense',
    priority: 'high',
    minRecommendedSkill: 45,
    weights: {
      speed: 85,        // Get to QB fast
      catching: 20,
      throwing: 5,      // Not applicable
      athleticism: 80,  // Navigate around blockers
      leadership: 40,
      defense: 70,
      listening: 60,    // Know when to blitz
      attitude: 75,
    },
  },
];

// ============================================
// OPPONENT PRESETS
// ============================================

export const OPPONENT_PRESETS: OpponentDefaults[] = [
  {
    name: '4th Graders (Default)',
    description: 'Average 4th grade team - higher base skills across the board',
    gradeLevel: '4th',
    averageSpeed: 7,
    averageAthleticism: 7,
    averageLeadership: 6,
    averageAwareness: 6,
  },
  {
    name: '3rd Graders',
    description: 'Younger team - lower experience but unpredictable',
    gradeLevel: '3rd',
    averageSpeed: 6,
    averageAthleticism: 6,
    averageLeadership: 4,
    averageAwareness: 4,
  },
  {
    name: '5th Graders',
    description: 'Older team - expect higher skills and strategy',
    gradeLevel: '5th',
    averageSpeed: 8,
    averageAthleticism: 8,
    averageLeadership: 7,
    averageAwareness: 7,
  },
  {
    name: 'Elite/Travel Team',
    description: 'High-level competition - all skills elevated',
    gradeLevel: 'Mixed',
    averageSpeed: 9,
    averageAthleticism: 9,
    averageLeadership: 8,
    averageAwareness: 8,
  },
  {
    name: 'Recreational Team',
    description: 'Casual team - focus on development over competition',
    gradeLevel: 'Mixed',
    averageSpeed: 5,
    averageAthleticism: 5,
    averageLeadership: 4,
    averageAwareness: 4,
  },
];

// ============================================
// LINEUP PROFILES
// ============================================

export const LINEUP_PROFILES: LineupProfile[] = [
  {
    id: 'full-throttle',
    name: 'Full Throttle 🔥',
    description: 'Maximum aggression. Best players at critical positions. Win at all costs.',
    icon: '🔥',
    strategyType: 'aggressive',
    skillMultipliers: {
      speed: 1.5,
      catching: 1.2,
      throwing: 1.3,
      athleticism: 1.5,
      leadership: 1.0,
      defense: 1.3,
      listening: 0.8,
      attitude: 0.8,
    },
    positionPriorities: {
      RB: 'critical',
      Safety: 'critical',
      QB: 'critical',
      WR1: 'critical',
    },
    starterMinutes: 80,
    rotationMinutes: 15,
    developmentMinutes: 5,
    prioritizeExperience: true,
    prioritizeSpeed: true,
    prioritizeDefense: false,
    allowRiskyCombinations: true,
  },
  {
    id: 'championship-mode',
    name: 'Championship Mode 🏆',
    description: 'Tournament finals. Strategic excellence. Experience + clutch players.',
    icon: '🏆',
    strategyType: 'aggressive',
    skillMultipliers: {
      speed: 1.3,
      catching: 1.3,
      throwing: 1.4,
      athleticism: 1.3,
      leadership: 1.5,
      defense: 1.4,
      listening: 1.2,
      attitude: 1.5,
    },
    positionPriorities: {
      QB: 'critical',
      LB: 'critical',
      Safety: 'critical',
    },
    starterMinutes: 70,
    rotationMinutes: 25,
    developmentMinutes: 5,
    prioritizeExperience: true,
    prioritizeSpeed: false,
    prioritizeDefense: true,
    allowRiskyCombinations: false,
  },
  {
    id: 'competitive',
    name: 'Competitive ⚡',
    description: 'Standard game mode. Best lineup based on position requirements.',
    icon: '⚡',
    strategyType: 'aggressive',
    skillMultipliers: {
      speed: 1.2,
      catching: 1.1,
      throwing: 1.1,
      athleticism: 1.2,
      leadership: 1.1,
      defense: 1.1,
      listening: 1.0,
      attitude: 1.0,
    },
    starterMinutes: 60,
    rotationMinutes: 30,
    developmentMinutes: 10,
    prioritizeExperience: true,
    prioritizeSpeed: true,
    prioritizeDefense: false,
    allowRiskyCombinations: false,
  },
  {
    id: 'balanced',
    name: 'Balanced ⚖️',
    description: 'Fair rotation with competitive edge. Everyone plays meaningful minutes.',
    icon: '⚖️',
    strategyType: 'balanced',
    skillMultipliers: {
      speed: 1.0,
      catching: 1.0,
      throwing: 1.0,
      athleticism: 1.0,
      leadership: 1.0,
      defense: 1.0,
      listening: 1.0,
      attitude: 1.0,
    },
    starterMinutes: 50,
    rotationMinutes: 35,
    developmentMinutes: 15,
    prioritizeExperience: false,
    prioritizeSpeed: false,
    prioritizeDefense: false,
    allowRiskyCombinations: false,
  },
  {
    id: 'player-development',
    name: 'Player Development 🌱',
    description: 'Focus on growth. Rotate positions, try new combinations.',
    icon: '🌱',
    strategyType: 'developmental',
    skillMultipliers: {
      speed: 0.7,
      catching: 0.8,
      throwing: 0.8,
      athleticism: 0.7,
      leadership: 1.3,
      defense: 0.8,
      listening: 1.5,
      attitude: 1.5,
    },
    starterMinutes: 33,
    rotationMinutes: 34,
    developmentMinutes: 33,
    prioritizeExperience: false,
    prioritizeSpeed: false,
    prioritizeDefense: false,
    allowRiskyCombinations: true,
  },
  {
    id: 'iron-curtain',
    name: 'Iron Curtain 🛡️',
    description: 'Defense wins championships. Prioritize defensive assignments.',
    icon: '🛡️',
    strategyType: 'aggressive',
    skillMultipliers: {
      speed: 1.2,
      catching: 0.8,
      throwing: 0.9,
      athleticism: 1.3,
      leadership: 1.3,
      defense: 1.8,
      listening: 1.2,
      attitude: 1.1,
    },
    positionPriorities: {
      Safety: 'critical',
      LB: 'critical',
      CB1: 'critical',
      Rusher: 'high',
    },
    starterMinutes: 65,
    rotationMinutes: 25,
    developmentMinutes: 10,
    prioritizeExperience: true,
    prioritizeSpeed: false,
    prioritizeDefense: true,
    allowRiskyCombinations: false,
  },
];

// ============================================
// HELPER FUNCTIONS
// ============================================

export function getPositionRequirement(position: Position): PositionRequirement | undefined {
  return POSITION_REQUIREMENTS.find(p => p.position === position);
}

export function getOffensePositions(): PositionRequirement[] {
  return POSITION_REQUIREMENTS.filter(p => p.side === 'offense');
}

export function getDefensePositions(): PositionRequirement[] {
  return POSITION_REQUIREMENTS.filter(p => p.side === 'defense');
}

export function getProfile(profileId: string): LineupProfile | undefined {
  return LINEUP_PROFILES.find(p => p.id === profileId);
}

export function calculatePlayerPositionFit(
  playerSkills: Record<SkillKey, number>,
  position: Position,
  profile?: LineupProfile
): number {
  const requirement = getPositionRequirement(position);
  if (!requirement) return 0;

  const multipliers = profile?.skillMultipliers || {
    speed: 1, catching: 1, athleticism: 1, 
    leadership: 1, defense: 1, listening: 1, attitude: 1
  };

  let totalWeight = 0;
  let totalScore = 0;

  (Object.keys(requirement.weights) as SkillKey[]).forEach(skill => {
    const weight = requirement.weights[skill] * multipliers[skill];
    const score = playerSkills[skill] || 5;
    totalWeight += weight;
    totalScore += score * weight;
  });

  // Return 0-100 fit score
  return totalWeight > 0 ? Math.round((totalScore / totalWeight) * 10) : 0;
}

export function rankPlayersForPosition(
  players: Array<{ id: string; name: string; skills: Record<SkillKey, number>; availability: boolean }>,
  position: Position,
  profile?: LineupProfile
): Array<{ player: typeof players[0]; fitScore: number; rank: number }> {
  const availablePlayers = players.filter(p => p.availability);
  
  const scored = availablePlayers.map(player => ({
    player,
    fitScore: calculatePlayerPositionFit(player.skills, position, profile),
    rank: 0,
  }));

  scored.sort((a, b) => b.fitScore - a.fitScore);
  scored.forEach((s, i) => s.rank = i + 1);

  return scored;
}
