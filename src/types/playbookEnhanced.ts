// Enhanced playbook types for anchored routes, QB actions, and exchange types

import { RoutePoint, FieldPosition } from './playbook';

// QB Dropback types
export type QBDropback = 
  | '3-step' 
  | '5-step' 
  | '7-step' 
  | 'bootleg-left' 
  | 'bootleg-right' 
  | 'rollout-left' 
  | 'rollout-right'
  | 'shotgun-set'
  | 'sprint-out-left'
  | 'sprint-out-right';

// Exchange/handoff types
export type ExchangeType = 
  | 'handoff' 
  | 'pass' 
  | 'toss' 
  | 'pitch' 
  | 'double-reverse' 
  | 'jet-sweep'
  | 'screen-pass'
  | 'shovel-pass';

// Route anchored to a specific player/position
export interface AnchoredRoute {
  id: string;
  positionId: string; // Links to position slot (QB, WR1, RB, etc.)
  playerId?: string;  // Optional specific player
  routeTemplateId?: string; // From route library
  routeType: 'receiving' | 'blocking' | 'qb-action' | 'exchange';
  points: RoutePoint[];
  color: string;
  label?: string;
  isPrimary?: boolean; // Primary target read
  readOrder?: number; // 1, 2, 3 for read progressions
}

// QB Action path (dropback + potential scramble)
export interface QBAction {
  dropback: QBDropback;
  dropbackPoints: RoutePoint[];
  scrambleOption?: RoutePoint[];
  throwingMotion?: 'quick' | 'normal' | 'deep';
}

// Ball exchange between players
export interface BallExchange {
  type: ExchangeType;
  fromPositionId: string;
  toPositionId: string;
  timing: number; // 0-1 normalized timing in animation
  handoffPoint?: RoutePoint;
  requiresMotion?: boolean; // Jet sweep, etc.
}

// Enhanced play with anchored routes
export interface EnhancedPlay {
  id: string;
  name: string;
  description?: string;
  formationId: string;
  playType: 'offense' | 'defense';
  category: 'passing' | 'running' | 'trick' | 'goal_line' | 'custom';
  
  // Anchored routes for each position
  routes: AnchoredRoute[];
  
  // QB specific action
  qbAction?: QBAction;
  
  // Ball exchanges (handoffs, pitches, etc.)
  exchanges?: BallExchange[];
  
  // Play metadata
  isPreset: boolean;
  isCustom: boolean;
  tags?: string[];
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

// Whiteboard settings
export interface WhiteboardSettings {
  autoStartAnimation: boolean;
  defaultAnimationSpeed: number; // 0.25 - 2.0
  showRouteLabels: boolean;
  showReadProgression: boolean;
  highlightPrimaryTarget: boolean;
  loopAnimation: boolean;
  shotClockDuration: number; // seconds
}

// Default whiteboard settings
export const DEFAULT_WHITEBOARD_SETTINGS: WhiteboardSettings = {
  autoStartAnimation: false, // Changed default to NOT auto-start
  defaultAnimationSpeed: 1.0,
  showRouteLabels: true,
  showReadProgression: true,
  highlightPrimaryTarget: true,
  loopAnimation: true,
  shotClockDuration: 25,
};

// QB Dropback paths (relative to starting position)
export const QB_DROPBACK_PATHS: Record<QBDropback, RoutePoint[]> = {
  '3-step': [
    { x: 0, y: 0 },
    { x: 0, y: 3 },
    { x: 0, y: 5 },
  ],
  '5-step': [
    { x: 0, y: 0 },
    { x: 0, y: 3 },
    { x: 0, y: 6 },
    { x: 0, y: 8 },
  ],
  '7-step': [
    { x: 0, y: 0 },
    { x: 0, y: 3 },
    { x: 0, y: 6 },
    { x: 0, y: 9 },
    { x: 0, y: 11 },
  ],
  'bootleg-left': [
    { x: 0, y: 0 },
    { x: -5, y: 2 },
    { x: -12, y: 4 },
    { x: -18, y: 3 },
  ],
  'bootleg-right': [
    { x: 0, y: 0 },
    { x: 5, y: 2 },
    { x: 12, y: 4 },
    { x: 18, y: 3 },
  ],
  'rollout-left': [
    { x: 0, y: 0 },
    { x: -8, y: 0 },
    { x: -15, y: -2 },
  ],
  'rollout-right': [
    { x: 0, y: 0 },
    { x: 8, y: 0 },
    { x: 15, y: -2 },
  ],
  'shotgun-set': [
    { x: 0, y: 0 },
    { x: 0, y: 1 },
  ],
  'sprint-out-left': [
    { x: 0, y: 0 },
    { x: -10, y: -3 },
    { x: -20, y: -5 },
  ],
  'sprint-out-right': [
    { x: 0, y: 0 },
    { x: 10, y: -3 },
    { x: 20, y: -5 },
  ],
};

// Exchange animation configurations
export const EXCHANGE_CONFIGS: Record<ExchangeType, { 
  duration: number; 
  description: string;
  icon: string;
}> = {
  'handoff': { 
    duration: 0.2, 
    description: 'Standard handoff to RB',
    icon: '🤝'
  },
  'pass': { 
    duration: 0.1, 
    description: 'Forward pass to receiver',
    icon: '🏈'
  },
  'toss': { 
    duration: 0.15, 
    description: 'Lateral toss to runner',
    icon: '↗️'
  },
  'pitch': { 
    duration: 0.15, 
    description: 'Option pitch to trailing back',
    icon: '↘️'
  },
  'double-reverse': { 
    duration: 0.4, 
    description: 'Multiple handoffs in reverse motion',
    icon: '🔄'
  },
  'jet-sweep': { 
    duration: 0.2, 
    description: 'Motion receiver takes handoff',
    icon: '✈️'
  },
  'screen-pass': { 
    duration: 0.15, 
    description: 'Quick pass behind LOS',
    icon: '📺'
  },
  'shovel-pass': { 
    duration: 0.1, 
    description: 'Short underhand pass',
    icon: '🥄'
  },
};

// Helper to translate QB dropback to absolute coordinates
export function translateQBDropback(
  dropback: QBDropback,
  qbPosition: { x: number; y: number }
): RoutePoint[] {
  const relativePath = QB_DROPBACK_PATHS[dropback];
  return relativePath.map(p => ({
    x: qbPosition.x + p.x,
    y: qbPosition.y + p.y,
  }));
}

// Generate anchored route from position
export function createAnchoredRoute(
  positionId: string,
  routePoints: RoutePoint[],
  options: Partial<AnchoredRoute> = {}
): AnchoredRoute {
  return {
    id: crypto.randomUUID(),
    positionId,
    routeType: 'receiving',
    points: routePoints,
    color: options.color || '#00BFFF',
    ...options,
  };
}
