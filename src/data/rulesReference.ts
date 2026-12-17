// Structured rulebook data for quick in-game reference
// Based on Marin Heat Girls On Fire 5v5 Flag Football Rulebook (public/docs/MARIN_HEAT_GIRLS_ON_FIRE_RULEBOOK.pdf)

export interface RuleSection {
  id: string;
  title: string;
  icon: string;
  items: RuleItem[];
}

export interface RuleItem {
  id: string;
  term: string;
  definition: string;
  tags?: string[];
}

export interface Penalty {
  id: string;
  name: string;
  yards: number;
  team: 'offense' | 'defense';
  additionalEffect?: string;
  isSpotFoul?: boolean;
}

export interface QuickFact {
  id: string;
  category: string;
  fact: string;
  icon?: string;
}

// Field dimensions and key numbers
export const FIELD_FACTS = {
  fieldWidth: 25, // yards
  fieldLength: 70, // yards total
  endZoneDepth: 10, // yards each
  playingField: 50, // yards
  noRunZone: 5, // yards before end zone
  rushLine: 7, // yards from LOS
  playersOnField: 5,
  maxRoster: 12,
  minRoster: 5,
  halfLength: 12, // minutes
  halftime: 2, // minutes
  playClock: 20, // seconds
  passClock: 7, // seconds
  timeoutsPerHalf: 1,
  coachesOnSideline: 3,
};

export const SCORING = {
  touchdown: 6,
  pat1Point: { yards: 5, passOnly: true },
  pat2Point: { yards: 10, runOrPass: true },
  safety: 2,
  defenseReturnOnPAT: 2,
  safetyOnPAT: 1,
};

// Definitions - Quick reference terms
export const DEFINITIONS: RuleSection = {
  id: 'definitions',
  title: 'Key Definitions',
  icon: 'BookOpen',
  items: [
    { id: 'los', term: 'Line of Scrimmage (LOS)', definition: 'Imaginary line through the ball across the field width', tags: ['basic'] },
    { id: 'rush-line', term: 'Rush Line', definition: '7 yards from LOS into defensive side - blitzer must start behind this', tags: ['defense', 'blitz'] },
    { id: 'no-run-zone', term: 'No-Run Zone', definition: '5 yards before end zone - must pass, no runs allowed', tags: ['offense', 'red-zone'] },
    { id: 'blitzer', term: 'Blitzer', definition: 'Defender 7+ yards from LOS who raises hand to rush QB. Must rush straight and immediately after snap.', tags: ['defense', 'blitz'] },
    { id: 'rusher', term: 'Rusher', definition: 'Any defender who legally crosses LOS (allowed after handoff)', tags: ['defense'] },
    { id: 'flag-guarding', term: 'Flag Guarding', definition: 'Illegal blocking of flags with stiff arm, lowering head/elbow, or covering with jersey', tags: ['penalty', 'offense'] },
    { id: 'charging', term: 'Charging', definition: 'Ball-carrier illegally running at defender - lowering head or initiating contact', tags: ['penalty', 'offense'] },
    { id: 'shielding', term: 'Shielding', definition: 'Moving to obstruct opponent without contact. Standing still is NOT shielding (right of place).', tags: ['penalty'] },
    { id: 'right-of-place', term: 'Right of Place', definition: 'Stationary player has priority - vertical movements for catch/throw don\'t lose this', tags: ['contact'] },
    { id: 'right-of-way', term: 'Right of Way', definition: 'Moving player in established direction has priority (except vs right of place)', tags: ['contact'] },
  ],
};

// Offensive positions and rules
export const OFFENSE_RULES: RuleSection = {
  id: 'offense',
  title: 'Offense Rules',
  icon: 'Users',
  items: [
    { id: 'off-positions', term: '5 Offensive Positions', definition: 'Center, Quarterback, 3 Receivers/Backs', tags: ['formation'] },
    { id: 'center', term: 'Center', definition: 'Snaps ball, becomes eligible receiver after snap. Cannot receive handoff (no center sneak)', tags: ['position'] },
    { id: 'qb', term: 'Quarterback', definition: 'Receives snap. CANNOT run directly - must handoff first, then can receive handoff/pass back', tags: ['position', 'important'] },
    { id: 'handoffs', term: 'Handoffs', definition: 'Only behind LOS. Multiple handoffs allowed. Any player with ball can throw if behind LOS', tags: ['plays'] },
    { id: 'motion', term: 'Motion', definition: 'One player at a time, 1 yard behind and parallel to LOS. No motion toward LOS', tags: ['formation'] },
    { id: 'snap', term: 'Legal Snap', definition: 'Must go between legs (or side snap) to player in backfield, not on line', tags: ['basic'] },
    { id: 'pass-clock', term: '7-Second Clock', definition: 'QB must pass or handoff within 7 seconds or play is dead (incomplete pass)', tags: ['clock', 'important'] },
    { id: 'shovel', term: 'Shovel Pass', definition: 'Legal behind LOS, must be received beyond LOS', tags: ['plays'] },
  ],
};

// Defensive rules
export const DEFENSE_RULES: RuleSection = {
  id: 'defense',
  title: 'Defense Rules',
  icon: 'Shield',
  items: [
    { id: 'blitz-rules', term: 'Blitzing', definition: 'Must be 7+ yards behind LOS, raise hand to declare. Only 1 blitz per possession. Rush must be immediate and straight to QB', tags: ['blitz', 'important'] },
    { id: 'after-handoff', term: 'After Handoff', definition: 'All defenders may cross LOS once ball is handed off', tags: ['rush'] },
    { id: 'flag-pull', term: 'Legal Flag Pull', definition: 'Must be on ball carrier in possession. Cannot dive through, tackle, or hold runner', tags: ['basic'] },
    { id: 'stripping', term: 'No Stripping', definition: 'Cannot attempt to strip or pull ball from carrier\'s possession', tags: ['penalty'] },
    { id: 'roughing', term: 'Roughing Passer', definition: 'No contact with QB when attempting to block pass', tags: ['penalty', 'important'] },
    { id: 'interceptions', term: 'Interceptions', definition: 'Returnable! Only possession change that doesn\'t start at 5-yard line', tags: ['turnover', 'important'] },
  ],
};

// Clock and game flow
export const GAME_FLOW: RuleSection = {
  id: 'gameflow',
  title: 'Game Flow',
  icon: 'Clock',
  items: [
    { id: 'halves', term: 'Game Length', definition: 'Two 12-minute halves, 2-minute halftime, running clock', tags: ['clock'] },
    { id: 'play-clock', term: 'Play Clock', definition: '20 seconds to snap after ball spotted. One warning then penalty', tags: ['clock'] },
    { id: 'timeouts', term: 'Timeouts', definition: '1 timeout per half (30 seconds each)', tags: ['clock'] },
    { id: 'first-down', term: 'First Down', definition: 'Cross midfield = new set of 4 downs. Only one first down opportunity per possession', tags: ['basic'] },
    { id: 'possession', term: 'Possession Start', definition: 'All possessions start at own 5-yard line (except interception returns)', tags: ['basic'] },
    { id: 'punt', term: 'Punt', definition: 'Declare on 4th down - ball placed at opponent\'s 5-yard line', tags: ['special'] },
    { id: 'overtime', term: 'Overtime', definition: 'Alternate plays from 5-yard (1pt) or 10-yard (2pt) line. No timeouts', tags: ['special'] },
  ],
};

// Scoring quick reference
export const SCORING_RULES: RuleSection = {
  id: 'scoring',
  title: 'Scoring',
  icon: 'Trophy',
  items: [
    { id: 'td', term: 'Touchdown', definition: '6 points', tags: ['score'] },
    { id: 'pat1', term: 'PAT - 1 Point', definition: 'From 5-yard line. PASS ONLY (no-run zone)', tags: ['score', 'important'] },
    { id: 'pat2', term: 'PAT - 2 Points', definition: 'From 10-yard line. Run or pass allowed', tags: ['score'] },
    { id: 'safety', term: 'Safety', definition: '2 points - ball carrier down in own end zone', tags: ['score'] },
    { id: 'def-pat', term: 'Defense TD on PAT', definition: '2 points for defense if they return interception', tags: ['score', 'special'] },
  ],
};

// All penalties organized
export const DEFENSIVE_PENALTIES: Penalty[] = [
  { id: 'def-pi', name: 'Pass Interference', yards: 10, team: 'defense', additionalEffect: 'Automatic 1st down' },
  { id: 'def-rough', name: 'Unnecessary Roughness', yards: 10, team: 'defense', additionalEffect: 'Automatic 1st down' },
  { id: 'def-unsport', name: 'Unsportsmanlike Conduct', yards: 10, team: 'defense', additionalEffect: 'Automatic 1st down' },
  { id: 'roughing-passer', name: 'Roughing the Passer', yards: 5, team: 'defense', additionalEffect: 'Automatic 1st down' },
  { id: 'def-offsides', name: 'Offsides', yards: 5, team: 'defense' },
  { id: 'illegal-rush', name: 'Illegal Rush', yards: 5, team: 'defense', additionalEffect: 'Automatic 1st down' },
  { id: 'illegal-signal', name: 'Illegal Blitzer Signal', yards: 5, team: 'defense' },
  { id: 'def-holding', name: 'Holding', yards: 0, team: 'defense', additionalEffect: 'Automatic 1st down', isSpotFoul: true },
  { id: 'stripping', name: 'Stripping', yards: 10, team: 'defense', additionalEffect: 'Automatic 1st down', isSpotFoul: true },
  { id: 'illegal-flag-pull', name: 'Illegal Flag Pull', yards: 5, team: 'defense', isSpotFoul: true },
  { id: 'def-taunting', name: 'Taunting', yards: 5, team: 'defense', additionalEffect: 'Automatic 1st down' },
];

export const OFFENSIVE_PENALTIES: Penalty[] = [
  { id: 'off-rough', name: 'Unnecessary Roughness', yards: 10, team: 'offense', additionalEffect: 'Loss of down' },
  { id: 'off-unsport', name: 'Unsportsmanlike Conduct', yards: 10, team: 'offense', additionalEffect: 'Loss of down' },
  { id: 'off-pi', name: 'Pass Interference', yards: 10, team: 'offense', additionalEffect: 'Loss of down' },
  { id: 'screening', name: 'Screening/Blocking', yards: 10, team: 'offense', additionalEffect: 'Loss of down', isSpotFoul: true },
  { id: 'charging', name: 'Charging', yards: 10, team: 'offense', additionalEffect: 'Loss of down', isSpotFoul: true },
  { id: 'flag-guard', name: 'Flag Guarding', yards: 5, team: 'offense', additionalEffect: 'Loss of down', isSpotFoul: true },
  { id: 'off-offsides', name: 'Offsides / False Start', yards: 5, team: 'offense' },
  { id: 'delay', name: 'Delay of Game', yards: 5, team: 'offense' },
  { id: 'illegal-pass', name: 'Illegal Forward Pass', yards: 5, team: 'offense', additionalEffect: 'Loss of down' },
  { id: 'illegal-motion', name: 'Illegal Motion', yards: 5, team: 'offense', additionalEffect: 'Loss of down' },
  { id: 'impeding', name: 'Impeding the Blitzer', yards: 5, team: 'offense', additionalEffect: 'Loss of down' },
  { id: 'center-sneak', name: 'Center Sneak', yards: 5, team: 'offense', additionalEffect: 'Loss of down' },
  { id: 'backward-pass', name: 'Backwards Pass', yards: 5, team: 'offense', additionalEffect: 'Loss of down' },
  { id: 'off-taunting', name: 'Taunting', yards: 5, team: 'offense', additionalEffect: 'Loss of down' },
];

// Quick facts for sidebar/drawer
export const QUICK_FACTS: QuickFact[] = [
  { id: 'qf1', category: 'Clock', fact: '7 seconds to pass or handoff', icon: 'Timer' },
  { id: 'qf2', category: 'Clock', fact: '20 seconds play clock', icon: 'Timer' },
  { id: 'qf3', category: 'Defense', fact: 'Blitzer: 7 yards back, raise hand', icon: 'Hand' },
  { id: 'qf4', category: 'Defense', fact: 'Only 1 blitz per possession', icon: 'AlertCircle' },
  { id: 'qf5', category: 'Offense', fact: 'QB cannot run directly', icon: 'XCircle' },
  { id: 'qf6', category: 'Offense', fact: 'No center sneak allowed', icon: 'XCircle' },
  { id: 'qf7', category: 'Red Zone', fact: '5 yards to goal = PASS ONLY', icon: 'AlertTriangle' },
  { id: 'qf8', category: 'Scoring', fact: '1pt PAT = 5 yards, pass only', icon: 'Target' },
  { id: 'qf9', category: 'Scoring', fact: '2pt PAT = 10 yards, run OK', icon: 'Target' },
  { id: 'qf10', category: 'Special', fact: 'Interceptions are returnable', icon: 'ArrowRight' },
];

// All sections for iteration
export const ALL_RULE_SECTIONS: RuleSection[] = [
  DEFINITIONS,
  OFFENSE_RULES,
  DEFENSE_RULES,
  GAME_FLOW,
  SCORING_RULES,
];

// Search helper - find rules by keyword
export function searchRules(query: string): RuleItem[] {
  const lowerQuery = query.toLowerCase();
  const results: RuleItem[] = [];
  
  ALL_RULE_SECTIONS.forEach(section => {
    section.items.forEach(item => {
      if (
        item.term.toLowerCase().includes(lowerQuery) ||
        item.definition.toLowerCase().includes(lowerQuery) ||
        item.tags?.some(tag => tag.includes(lowerQuery))
      ) {
        results.push(item);
      }
    });
  });
  
  return results;
}

// Search penalties
export function searchPenalties(query: string): Penalty[] {
  const lowerQuery = query.toLowerCase();
  return [...DEFENSIVE_PENALTIES, ...OFFENSIVE_PENALTIES].filter(
    p => p.name.toLowerCase().includes(lowerQuery)
  );
}
