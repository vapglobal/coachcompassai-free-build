export type PlayType = 'offense' | 'defense';
export type PlayCategory = 'passing' | 'running' | 'trick' | 'goal_line' | 'custom';
export type PlayResult = 'touchdown' | 'first_down' | 'gain' | 'no_gain' | 'loss' | 'turnover' | 'incomplete';

export interface FieldPosition {
  position: string;
  x: number; // 0-100 percentage of field width
  y: number; // 0-100 percentage of field length
  playerId?: string;
  playerName?: string;
  jerseyNumber?: number;
}

export interface RoutePoint {
  x: number;
  y: number;
}

export interface PlayerRoute {
  player: string;
  route: RoutePoint[];
  color: string;
  /** Draw the line dotted (a jog back, a pass, an optional path). */
  dashed?: boolean;
}

export interface Formation {
  id: string;
  name: string;
  play_type: PlayType;
  positions: FieldPosition[];
  description?: string;
  is_preset: boolean;
  created_by?: string;
  created_at: string;
  updated_at: string;
}

export interface Play {
  id: string;
  name: string;
  play_type: PlayType;
  category: PlayCategory;
  formation_id?: string;
  routes: PlayerRoute[];
  description?: string;
  notes?: string;
  is_preset: boolean;
  created_by?: string;
  created_at: string;
  updated_at: string;
}

export interface Game {
  id: string;
  game_date: string;
  opponent_name: string;
  opponent_color?: string;
  location?: string;
  our_score: number;
  opponent_score: number;
  half: number;
  quarter?: number;
  notes?: string;
  is_active: boolean;
  created_by?: string;
  created_at: string;
  updated_at: string;
}

export interface PlayExecution {
  id: string;
  game_id: string;
  play_id?: string;
  lineup: Record<string, string>;
  result?: PlayResult;
  yards_gained?: number;
  half: number;
  down?: number;
  notes?: string;
  created_at: string;
}

export interface WhiteboardSession {
  id: string;
  game_id?: string;
  name?: string;
  field_state: FieldState;
  play_id?: string;
  created_by?: string;
  created_at: string;
  updated_at: string;
}

export interface FieldState {
  positions: FieldPosition[];
  routes: PlayerRoute[];
  playType: PlayType;
  formationId?: string;
  playId?: string;
  drawings?: DrawingPath[];
}

export interface DrawingPath {
  id: string;
  points: RoutePoint[];
  color: string;
  width: number;
}

// Field constants for 5v5 flag football (25x70 yards)
export const FIELD_CONFIG = {
  width: 25, // yards
  length: 70, // yards total
  endZone: 10, // yards each
  playingField: 50, // yards
  midfield: 25, // yards from each goal line
  noRunZone: 5, // yards before end zone
  rushLine: 7, // yards from LOS
};

export const POSITION_COLORS: Record<string, string> = {
  // Offense
  C: '#FF1493',
  QB: '#FFD700',
  RB: '#00FF00',
  WR1: '#00BFFF',
  WR2: '#FF6B6B',
  WR3: '#9B59B6',
  // Defense
  Rusher: '#FF4444',
  LB: '#44FF44',
  LB1: '#44FF44',
  LB2: '#66FF66',
  Safety: '#4444FF',
  CB1: '#FF44FF',
  CB2: '#FF66FF',
};

export const OFFENSIVE_POSITIONS = ['C', 'QB', 'RB', 'WR1', 'WR2', 'WR3'];
export const DEFENSIVE_POSITIONS = ['Rusher', 'LB', 'LB1', 'LB2', 'Safety', 'CB1', 'CB2'];
