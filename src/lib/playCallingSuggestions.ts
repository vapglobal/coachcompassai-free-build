// Play Calling Suggestion Engine
// Based on NFL coordinator principles adapted for 5v5 flag football

import { ROUTE_LIBRARY, RouteTemplate } from '@/data/routeLibrary';
import {
  GameSituation,
  PlaySuggestion,
  PlayerForSuggestion,
  SituationType,
  getFieldZone,
  getDistanceCategory,
  getSituationType,
  LEAGUE_5V5_RULES,
} from '@/types/playCalling';

// ============================================
// SITUATIONAL PLAY CALLING LOGIC
// Based on down & distance principles:
// - 1st down: Establish rhythm, any play
// - 2nd & short (1-3): Run first, quick pass backup
// - 2nd & medium (4-7): Balanced, play-action
// - 2nd & long (8+): Pass-first, chunk plays
// - 3rd & short: Power run, quick slant
// - 3rd & medium: Dig, curl, comeback routes
// - 3rd & long: Deep shots, crossing routes
// - 4th down: Go for it (short) or punt
// - No-run zone: MUST pass (common league rule)
// ============================================

interface PlayTemplate {
  id: string;
  name: string;
  playType: 'pass' | 'run' | 'trick';
  situations: SituationType[];
  routes: { position: string; routeId: string }[];
  riskLevel: 'low' | 'medium' | 'high';
  baseExpectedGain: number;
  description: string;
  tags: string[];
  skillWeights: {
    speed?: number;
    catching?: number;
    athleticism?: number;
  };
}

// Core play templates based on situational football
const PLAY_TEMPLATES: PlayTemplate[] = [
  // ========== FIRST DOWN PLAYS ==========
  {
    id: 'mesh-concept',
    name: 'Mesh Concept',
    playType: 'pass',
    situations: ['first_down', 'medium_yardage'],
    routes: [
      { position: 'WR1', routeId: 'cross' },
      { position: 'WR2', routeId: 'cross' },
      { position: 'WR3', routeId: 'flat' },
    ],
    riskLevel: 'low',
    baseExpectedGain: 6,
    description: 'Two receivers cross underneath, creating natural picks',
    tags: ['zone-beater', 'high-percentage', 'rhythm'],
    skillWeights: { catching: 0.5, speed: 0.3, athleticism: 0.2 },
  },
  {
    id: 'quick-game',
    name: 'Quick Game Package',
    playType: 'pass',
    situations: ['first_down', 'short_yardage', 'must_pass'],
    routes: [
      { position: 'WR1', routeId: 'slant' },
      { position: 'WR2', routeId: 'quick-out' },
      { position: 'WR3', routeId: 'hitch' },
    ],
    riskLevel: 'low',
    baseExpectedGain: 4,
    description: 'Quick 3-step drop, get the ball out fast',
    tags: ['quick-release', 'safe', '7-second-friendly'],
    skillWeights: { catching: 0.6, speed: 0.2, athleticism: 0.2 },
  },
  {
    id: 'power-sweep',
    name: 'Power Sweep',
    playType: 'run',
    situations: ['first_down', 'short_yardage'],
    routes: [
      { position: 'RB', routeId: 'swing' },
    ],
    riskLevel: 'low',
    baseExpectedGain: 4,
    description: 'RB takes handoff and sweeps outside',
    tags: ['run', 'ground-game', 'clock-control'],
    skillWeights: { speed: 0.5, athleticism: 0.4, catching: 0.1 },
  },

  // ========== SHORT YARDAGE (2nd & short, 3rd & short) ==========
  {
    id: 'slant-flat',
    name: 'Slant-Flat Combo',
    playType: 'pass',
    situations: ['short_yardage', 'must_pass', 'goal_line'],
    routes: [
      { position: 'WR1', routeId: 'slant' },
      { position: 'WR2', routeId: 'flat' },
      { position: 'WR3', routeId: 'hitch' },
    ],
    riskLevel: 'low',
    baseExpectedGain: 5,
    description: 'High-low read with slant and flat',
    tags: ['quick', 'high-percentage', 'man-beater'],
    skillWeights: { catching: 0.5, speed: 0.3, athleticism: 0.2 },
  },
  {
    id: 'qb-sneak-fake',
    name: 'QB Fake Sneak',
    playType: 'trick',
    situations: ['short_yardage', 'goal_line'],
    routes: [
      { position: 'WR1', routeId: 'go' },
      { position: 'WR2', routeId: 'slant' },
    ],
    riskLevel: 'medium',
    baseExpectedGain: 3,
    description: 'Fake run look, quick pass to open receiver',
    tags: ['misdirection', 'aggressive'],
    skillWeights: { catching: 0.4, speed: 0.4, athleticism: 0.2 },
  },

  // ========== MEDIUM YARDAGE (2nd & 5-7, 3rd & 4-7) ==========
  {
    id: 'curl-flat',
    name: 'Curl-Flat Concept',
    playType: 'pass',
    situations: ['medium_yardage', 'red_zone'],
    routes: [
      { position: 'WR1', routeId: 'curl' },
      { position: 'WR2', routeId: 'flat' },
      { position: 'WR3', routeId: 'in' },
    ],
    riskLevel: 'low',
    baseExpectedGain: 7,
    description: 'Curl route with flat underneath for hi-lo read',
    tags: ['zone-beater', 'safe-throw', 'first-down-getter'],
    skillWeights: { catching: 0.5, speed: 0.3, athleticism: 0.2 },
  },
  {
    id: 'dig-concept',
    name: 'Dig Concept',
    playType: 'pass',
    situations: ['medium_yardage', 'long_yardage'],
    routes: [
      { position: 'WR1', routeId: 'in' },
      { position: 'WR2', routeId: 'post' },
      { position: 'WR3', routeId: 'drag' },
    ],
    riskLevel: 'medium',
    baseExpectedGain: 12,
    description: 'Deep dig route with underneath clear-out',
    tags: ['chunk-play', 'middle-of-field'],
    skillWeights: { speed: 0.4, catching: 0.4, athleticism: 0.2 },
  },
  {
    id: 'out-breaking',
    name: 'Out-Breaking Routes',
    playType: 'pass',
    situations: ['medium_yardage', 'two_minute'],
    routes: [
      { position: 'WR1', routeId: 'out' },
      { position: 'WR2', routeId: 'comeback' },
      { position: 'WR3', routeId: 'quick-out' },
    ],
    riskLevel: 'medium',
    baseExpectedGain: 10,
    description: 'Out routes to stop the clock',
    tags: ['sideline', 'clock-stop', 'two-minute'],
    skillWeights: { speed: 0.4, catching: 0.4, athleticism: 0.2 },
  },

  // ========== LONG YARDAGE (3rd & 8+, must-have plays) ==========
  {
    id: 'four-verticals',
    name: 'Four Verticals',
    playType: 'pass',
    situations: ['long_yardage', 'comeback'],
    routes: [
      { position: 'WR1', routeId: 'go' },
      { position: 'WR2', routeId: 'seam' },
      { position: 'WR3', routeId: 'go' },
    ],
    riskLevel: 'high',
    baseExpectedGain: 20,
    description: 'All receivers run deep - stretch the defense',
    tags: ['home-run', 'aggressive', 'deep-shot'],
    skillWeights: { speed: 0.6, catching: 0.3, athleticism: 0.1 },
  },
  {
    id: 'post-corner',
    name: 'Post-Corner',
    playType: 'pass',
    situations: ['long_yardage', 'red_zone'],
    routes: [
      { position: 'WR1', routeId: 'post' },
      { position: 'WR2', routeId: 'corner' },
      { position: 'WR3', routeId: 'drag' },
    ],
    riskLevel: 'high',
    baseExpectedGain: 18,
    description: 'Deep combination to stress the safeties',
    tags: ['deep', 'touchdown-threat'],
    skillWeights: { speed: 0.5, catching: 0.3, athleticism: 0.2 },
  },
  {
    id: 'all-curls',
    name: 'All Curls',
    playType: 'pass',
    situations: ['long_yardage', 'must_pass'],
    routes: [
      { position: 'WR1', routeId: 'curl' },
      { position: 'WR2', routeId: 'curl' },
      { position: 'WR3', routeId: 'comeback' },
    ],
    riskLevel: 'medium',
    baseExpectedGain: 10,
    description: 'Multiple curl routes find the soft spot in zone',
    tags: ['zone-beater', 'reliable'],
    skillWeights: { catching: 0.5, speed: 0.3, athleticism: 0.2 },
  },

  // ========== RED ZONE (inside 10 yards) ==========
  {
    id: 'fade-concept',
    name: 'Fade Package',
    playType: 'pass',
    situations: ['red_zone', 'goal_line', 'must_pass'],
    routes: [
      { position: 'WR1', routeId: 'go' },
      { position: 'WR2', routeId: 'slant' },
      { position: 'WR3', routeId: 'flat' },
    ],
    riskLevel: 'high',
    baseExpectedGain: 8,
    description: 'Fade to the corner of the end zone',
    tags: ['touchdown', 'red-zone-special'],
    skillWeights: { catching: 0.5, speed: 0.3, athleticism: 0.2 },
  },
  {
    id: 'bunch-formation',
    name: 'Bunch Formation',
    playType: 'pass',
    situations: ['red_zone', 'must_pass', 'goal_line'],
    routes: [
      { position: 'WR1', routeId: 'corner' },
      { position: 'WR2', routeId: 'flat' },
      { position: 'WR3', routeId: 'in' },
    ],
    riskLevel: 'medium',
    baseExpectedGain: 6,
    description: 'Bunch set creates picks and confusion',
    tags: ['man-beater', 'pick-play'],
    skillWeights: { catching: 0.5, athleticism: 0.3, speed: 0.2 },
  },

  // ========== TRICK PLAYS ==========
  {
    id: 'double-reverse',
    name: 'Double Reverse Pass',
    playType: 'trick',
    situations: ['first_down', 'comeback'],
    routes: [
      { position: 'WR1', routeId: 'go' },
      { position: 'WR2', routeId: 'wheel' },
    ],
    riskLevel: 'high',
    baseExpectedGain: 25,
    description: 'Double reverse with option to throw deep',
    tags: ['trick', 'home-run', 'surprise'],
    skillWeights: { athleticism: 0.5, speed: 0.3, catching: 0.2 },
  },
  {
    id: 'center-throwback',
    name: 'Center Throwback',
    playType: 'trick',
    situations: ['first_down', 'red_zone'],
    routes: [
      { position: 'C', routeId: 'drag' },
      { position: 'WR1', routeId: 'go' },
    ],
    riskLevel: 'high',
    baseExpectedGain: 10,
    description: 'Center releases and catches throwback',
    tags: ['trick', 'surprise', 'center-eligible'],
    skillWeights: { catching: 0.6, athleticism: 0.3, speed: 0.1 },
  },

  // ========== TWO-MINUTE / COMEBACK PLAYS ==========
  {
    id: 'hurry-up-slants',
    name: 'Hurry-Up Slants',
    playType: 'pass',
    situations: ['two_minute', 'comeback'],
    routes: [
      { position: 'WR1', routeId: 'slant' },
      { position: 'WR2', routeId: 'slant' },
      { position: 'WR3', routeId: 'hitch' },
    ],
    riskLevel: 'low',
    baseExpectedGain: 8,
    description: 'Quick slants to move chains fast',
    tags: ['hurry-up', 'no-huddle', 'tempo'],
    skillWeights: { catching: 0.5, speed: 0.3, athleticism: 0.2 },
  },
  {
    id: 'sideline-special',
    name: 'Sideline Special',
    playType: 'pass',
    situations: ['two_minute', 'long_yardage'],
    routes: [
      { position: 'WR1', routeId: 'out' },
      { position: 'WR2', routeId: 'corner' },
      { position: 'WR3', routeId: 'comeback' },
    ],
    riskLevel: 'medium',
    baseExpectedGain: 15,
    description: 'All routes break to sideline to stop clock',
    tags: ['clock-management', 'sideline'],
    skillWeights: { speed: 0.4, catching: 0.4, athleticism: 0.2 },
  },
];

// ============================================
// SUGGESTION ENGINE
// ============================================

export function generatePlaySuggestions(
  situation: GameSituation,
  availablePlayers: PlayerForSuggestion[],
  maxSuggestions: number = 5
): PlaySuggestion[] {
  const situationTypes = getSituationType(situation);
  const zone = getFieldZone(situation.fieldPosition);
  const distCat = getDistanceCategory(situation.distance);
  
  // Score each play template
  const scoredPlays = PLAY_TEMPLATES.map(template => {
    let score = 0;
    const reasons: string[] = [];
    
    // Situation matching (most important)
    const matchingSituations = template.situations.filter(s => situationTypes.includes(s));
    score += matchingSituations.length * 25;
    if (matchingSituations.length > 0) {
      reasons.push(`Fits ${matchingSituations.join(', ')} situation`);
    }
    
    // CRITICAL: No-run zone enforcement
    if (zone === 'no_run_zone' && template.playType === 'run') {
      score = -100; // Disqualify runs in no-run zone
      reasons.push('⚠️ Cannot run in no-run zone');
    }
    
    // Down-specific logic
    if (situation.down === 1) {
      // 1st down: Any play is good, slight preference for balanced
      if (template.riskLevel === 'low') score += 10;
      reasons.push('1st down - establishing play');
    } else if (situation.down === 2) {
      // 2nd down logic
      if (distCat === 'short' && template.playType === 'run') {
        score += 15;
        reasons.push('2nd & short - run to convert');
      } else if (distCat === 'long' && template.playType === 'pass') {
        score += 15;
        reasons.push('2nd & long - need chunk play');
      }
    } else if (situation.down === 3) {
      // 3rd down - must convert
      if (distCat === 'short') {
        if (template.baseExpectedGain >= situation.distance) {
          score += 20;
          reasons.push('3rd & short - high conversion chance');
        }
      } else if (distCat === 'long' || distCat === 'very_long') {
        // Need a big play
        if (template.baseExpectedGain >= situation.distance * 0.8) {
          score += 15;
        }
        if (template.playType === 'pass') {
          score += 10;
          reasons.push('3rd & long - must pass to convert');
        }
      }
    } else if (situation.down === 4) {
      // 4th down - go for it only if manageable
      if (situation.distance <= 3) {
        score += 10;
        reasons.push('4th & short - go for it');
      } else {
        score -= 20; // Risky
        reasons.push('Consider punt on 4th & long');
      }
    }
    
    // Risk adjustment based on game state
    const scoreDiff = situation.ourScore - situation.opponentScore;
    if (scoreDiff > 6 && situation.half === 2) {
      // Protecting lead
      if (template.riskLevel === 'low') {
        score += 10;
        reasons.push('Protect lead - conservative play');
      } else if (template.riskLevel === 'high') {
        score -= 10;
      }
    } else if (scoreDiff < -6 && situation.half === 2) {
      // Need to catch up
      if (template.riskLevel === 'high') {
        score += 10;
        reasons.push('Must score - aggressive play');
      }
    }
    
    // Player skill matching
    const bestPlayers = findBestPlayersForPlay(template, availablePlayers);
    if (bestPlayers.length > 0) {
      const avgSkill = bestPlayers.reduce((sum, p) => sum + p.matchScore, 0) / bestPlayers.length;
      score += avgSkill * 10;
      reasons.push(`Strong player matchup (${bestPlayers[0].player.name})`);
    }
    
    return {
      template,
      score,
      reasons,
      bestPlayers,
    };
  });
  
  // Sort by score and take top suggestions
  scoredPlays.sort((a, b) => b.score - a.score);
  
  return scoredPlays.slice(0, maxSuggestions).map((scored, index) => {
    const template = scored.template;
    const route = ROUTE_LIBRARY.find(r => r.id === template.routes[0]?.routeId);
    
    return {
      id: `${template.id}-${index}`,
      name: template.name,
      playType: template.playType,
      confidence: Math.max(0, Math.min(100, 50 + scored.score)),
      reasoning: scored.reasons.join('. '),
      situationMatch: template.situations.filter(s => situationTypes.includes(s)),
      recommendedRoutes: template.routes.map(r => {
        const routeData = ROUTE_LIBRARY.find(rt => rt.id === r.routeId);
        return {
          position: r.position,
          routeName: routeData?.name || r.routeId,
          routeId: r.routeId,
        };
      }),
      playerRecommendations: scored.bestPlayers.slice(0, 3).map(bp => ({
        position: bp.position,
        playerId: bp.player.id,
        playerName: bp.player.name,
        whyThisPlayer: bp.reason,
      })),
      riskLevel: template.riskLevel,
      expectedGain: template.baseExpectedGain,
      tags: template.tags,
    };
  });
}

interface PlayerMatch {
  player: PlayerForSuggestion;
  position: string;
  matchScore: number;
  reason: string;
}

function findBestPlayersForPlay(
  template: PlayTemplate,
  players: PlayerForSuggestion[]
): PlayerMatch[] {
  const availablePlayers = players.filter(p => p.availability);
  const matches: PlayerMatch[] = [];
  
  for (const route of template.routes) {
    // Find best player for this route based on skill weights
    const scoredPlayers = availablePlayers.map(player => {
      let score = 0;
      const reasons: string[] = [];
      
      if (template.skillWeights.speed) {
        score += player.speed * template.skillWeights.speed;
        if (player.speed >= 7) reasons.push('fast');
      }
      if (template.skillWeights.catching) {
        score += player.catching * template.skillWeights.catching;
        if (player.catching >= 7) reasons.push('sure hands');
      }
      if (template.skillWeights.athleticism) {
        score += player.athleticism * template.skillWeights.athleticism;
        if (player.athleticism >= 7) reasons.push('athletic');
      }
      
      // Bonus for starters
      if (player.stringAssignment === 1) {
        score += 1;
        reasons.push('starter');
      }
      
      return {
        player,
        position: route.position,
        matchScore: score,
        reason: reasons.join(', ') || 'solid option',
      };
    });
    
    scoredPlayers.sort((a, b) => b.matchScore - a.matchScore);
    if (scoredPlayers[0]) {
      matches.push(scoredPlayers[0]);
    }
  }
  
  return matches;
}

// ============================================
// REAL-TIME SITUATION ANALYZER
// ============================================

export interface SituationAnalysis {
  currentSituation: SituationType[];
  runPassRatio: { run: number; pass: number };
  recommendedStyle: 'conservative' | 'balanced' | 'aggressive';
  keyInsight: string;
  mustPassZone: boolean;
  urgency: 'low' | 'medium' | 'high' | 'critical';
}

export function analyzeSituation(situation: GameSituation): SituationAnalysis {
  const types = getSituationType(situation);
  const zone = getFieldZone(situation.fieldPosition);
  const distCat = getDistanceCategory(situation.distance);
  const scoreDiff = situation.ourScore - situation.opponentScore;
  
  // Calculate run/pass ratio suggestion
  let runRatio = 50;
  let passRatio = 50;
  
  // Zone adjustments
  if (zone === 'no_run_zone') {
    runRatio = 0;
    passRatio = 100;
  } else if (zone === 'red_zone') {
    runRatio = 30;
    passRatio = 70;
  }
  
  // Down adjustments
  if (situation.down === 3 && distCat !== 'short') {
    runRatio = 20;
    passRatio = 80;
  }
  
  // Distance adjustments
  if (distCat === 'short') {
    runRatio += 20;
    passRatio -= 20;
  } else if (distCat === 'long' || distCat === 'very_long') {
    runRatio -= 20;
    passRatio += 20;
  }
  
  // Clamp values
  runRatio = Math.max(0, Math.min(100, runRatio));
  passRatio = 100 - runRatio;
  
  // Determine style
  let style: 'conservative' | 'balanced' | 'aggressive' = 'balanced';
  if (scoreDiff > 6 && situation.half === 2) {
    style = 'conservative';
  } else if (scoreDiff < -6 && situation.half === 2) {
    style = 'aggressive';
  }
  
  // Determine urgency
  let urgency: 'low' | 'medium' | 'high' | 'critical' = 'low';
  if (situation.down === 4) {
    urgency = 'critical';
  } else if (situation.down === 3 && distCat !== 'short') {
    urgency = 'high';
  } else if (types.includes('two_minute')) {
    urgency = 'high';
  } else if (situation.down >= 2) {
    urgency = 'medium';
  }
  
  // Generate insight
  let insight = '';
  if (zone === 'no_run_zone') {
    insight = '⚠️ NO-RUN ZONE: Must pass. Quick slants and fades are high-percentage.';
  } else if (situation.down === 3 && distCat === 'very_long') {
    insight = `3rd & ${situation.distance}: Screen or draw to get manageable 4th down, or take a shot.`;
  } else if (situation.down === 3 && distCat === 'short') {
    insight = `3rd & ${situation.distance}: High-percentage slant or quick out. Just need ${situation.distance} yards.`;
  } else if (situation.down === 1) {
    insight = 'First down: Establish rhythm. Mix run/pass to keep defense guessing.';
  } else if (situation.down === 2 && distCat === 'short') {
    insight = `2nd & ${situation.distance}: Run is safe here. One good run converts.`;
  } else if (situation.down === 2 && distCat === 'long') {
    insight = `2nd & ${situation.distance}: Need a chunk play. Dig or crossing routes.`;
  }
  
  return {
    currentSituation: types,
    runPassRatio: { run: runRatio, pass: passRatio },
    recommendedStyle: style,
    keyInsight: insight,
    mustPassZone: zone === 'no_run_zone',
    urgency,
  };
}

// Get all play templates (for manual browsing)
export function getAllPlayTemplates() {
  return PLAY_TEMPLATES;
}

// Get routes for a play template
export function getRoutesForPlay(playId: string) {
  const template = PLAY_TEMPLATES.find(p => p.id === playId);
  if (!template) return [];
  
  return template.routes.map(r => {
    const routeData = ROUTE_LIBRARY.find(rt => rt.id === r.routeId);
    return {
      position: r.position,
      route: routeData,
    };
  });
}
