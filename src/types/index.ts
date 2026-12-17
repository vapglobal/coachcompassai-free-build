export type AppRole = 'head_coach' | 'co_head_coach' | 'assistant_coach' | 'temp_coach' | 'stat_keeper' | 'parent_helper' | 'parent' | 'volunteer' | 'athlete';

export const ROLE_LABELS: Record<AppRole, string> = {
  head_coach: 'Head Coach',
  co_head_coach: 'Co-Head Coach',
  assistant_coach: 'Assistant Coach',
  temp_coach: 'Temp Coach',
  stat_keeper: 'Stat Keeper',
  parent_helper: 'Parent Helper',
  parent: 'Parent',
  volunteer: 'Volunteer / Team Parent',
  athlete: 'Athlete',
};

export const ROLE_DESCRIPTIONS: Record<AppRole, string> = {
  head_coach: 'Full admin access - manage roster, settings, and all features',
  co_head_coach: 'Full admin access - equal to Head Coach, can manage everything',
  assistant_coach: 'Coaching access - lineups, whiteboard, game management',
  temp_coach: 'Temporary coaching access for guest coaches',
  stat_keeper: 'Game day stat tracking access',
  parent_helper: 'Limited helper - stat tracking during games',
  parent: 'View only - see roster and game updates',
  volunteer: 'Team parent or volunteer - helps with game day, snacks and scorebook',
  athlete: 'Player login - view only: schedule, plays and own profile',
};

// Roles that have admin privileges
export const ADMIN_ROLES: AppRole[] = ['head_coach', 'co_head_coach'];

// Roles that have coaching privileges
export const COACH_ROLES: AppRole[] = ['head_coach', 'co_head_coach', 'assistant_coach', 'temp_coach'];

export interface Player {
  id: string;
  name: string;
  last_name: string | null;
  jersey_number: number;
  birthday: string | null;
  grade: string | null;
  school: string | null;
  captain_history: boolean;
  availability: boolean;
  string_assignment: number; // 1=starter, 2=rotation, 3=development
  headshot_url: string | null;
  reference_photo_url: string | null;
  bio?: string | null;
  context_notes?: string | null;
  created_at: string;
  updated_at: string;
}

export type StrategyType = 'development' | 'balanced' | 'aggressive';

export interface LineupProfile {
  id: string;
  name: string;
  description: string | null;
  strategy_type: StrategyType;
  is_default: boolean;
  config: {
    prioritize_fairness?: boolean;
    use_strings?: boolean;
    balance_age?: boolean;
    balance_skill?: boolean;
    prioritize_horse_score?: boolean;
  };
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface PlayerContact {
  id: string;
  player_id: string;
  contact_order: number;
  contact_name: string;
  relationship: string | null;
  email: string | null;
  phone: string | null;
  created_at: string;
  updated_at: string;
}

export interface PlayerAttributes {
  id: string;
  player_id: string;
  speed: number;
  catching: number;
  listening: number;
  leadership: number;
  defense: number;
  athleticism: number;
  attitude: number;
  throwing: number;
  coach_notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface PlayerWithAttributes extends Player {
  attributes?: PlayerAttributes;
  contacts?: PlayerContact[];
  composite_score?: number;
  horse_score?: number;
  calculated_age?: number;
}

export interface GameStat {
  id: string;
  player_id: string;
  game_date: string;
  metric_type: MetricType;
  value: number;
  recorded_by: string | null;
  created_at: string;
}

export type MetricType = 'td' | 'interception' | 'flag_pull' | 'big_run' | 'big_catch' | 'leadership_moment';

export interface UserRole {
  id: string;
  user_id: string;
  role: AppRole;
  name: string;
  created_at: string;
}

export type GameMode = 'development' | 'red_alert';

export const STRING_LABELS: Record<number, { label: string; short: string; color: string }> = {
  1: { label: '1st String', short: '1st', color: 'success' },
  2: { label: '2nd String', short: '2nd', color: 'warning' },
  3: { label: '3rd String', short: '3rd', color: 'muted' },
};

export type Position = 
  | 'QB' | 'Center' | 'RB' | 'X' | 'Y'
  | 'Mike' | 'Will' | 'CB1' | 'CB2' | 'FS';

export interface LineupSlot {
  position: Position;
  player?: PlayerWithAttributes;
}

export interface HalfLineup {
  offense: LineupSlot[];
  defense: LineupSlot[];
}

export interface GameLineup {
  firstHalf: HalfLineup;
  secondHalf: HalfLineup;
  captain?: PlayerWithAttributes;
}

export interface PlayerAttributeHistory {
  id: string;
  player_id: string;
  recorded_at: string;
  recorded_by: string | null;
  speed: number;
  catching: number;
  listening: number;
  leadership: number;
  defense: number;
  athleticism: number;
  attitude: number;
  throwing: number;
  notes: string | null;
  created_at: string;
}

export type AwardType = 'captain' | 'mvp' | 'custom';

export interface PlayerAward {
  id: string;
  player_id: string;
  award_type: AwardType;
  award_name: string;
  game_id: string | null;
  season: string | null;
  awarded_at: string;
  awarded_by: string | null;
  notes: string | null;
  created_at: string;
}

export const OFFENSIVE_POSITIONS: Position[] = ['Center', 'QB', 'RB', 'X', 'Y'];
export const DEFENSIVE_POSITIONS: Position[] = ['Mike', 'Will', 'CB1', 'CB2', 'FS'];

export const POSITION_LABELS: Record<Position, string> = {
  Center: 'Center',
  QB: 'Quarterback',
  RB: 'Running Back',
  X: 'X Receiver',
  Y: 'Y Receiver',
  Mike: 'Mike (MLB)',
  Will: 'Will (WLB)',
  CB1: 'Cornerback 1',
  CB2: 'Cornerback 2',
  FS: 'Free Safety',
};

// Kid-friendly labels (no technical jargon)
export const POSITION_LABELS_SIMPLE: Record<Position, string> = {
  Center: 'Center',
  QB: 'Quarterback',
  RB: 'Running Back',
  X: 'Wide Receiver 1',
  Y: 'Wide Receiver 2',
  Mike: 'Middle Linebacker',
  Will: 'Outside Linebacker',
  CB1: 'Cornerback 1',
  CB2: 'Cornerback 2',
  FS: 'Safety',
};

export const METRIC_LABELS: Record<MetricType, { label: string; icon: string; color: string }> = {
  td: { label: 'Touchdown', icon: '🏈', color: 'success' },
  interception: { label: 'Interception', icon: '🙌', color: 'primary' },
  flag_pull: { label: 'Flag Pull', icon: '🚩', color: 'success' },
  big_run: { label: 'Big Run', icon: '💨', color: 'warning' },
  big_catch: { label: 'Big Catch', icon: '🎯', color: 'warning' },
  leadership_moment: { label: 'Leadership', icon: '⭐', color: 'primary' },
};

export const SKILL_ATTRIBUTES = [
  { key: 'speed', label: 'Speed', shortLabel: 'SPD', description: 'Quickness and acceleration' },
  { key: 'catching', label: 'Catching', shortLabel: 'CTH', description: 'Hands and ball security' },
  { key: 'throwing', label: 'Throwing', shortLabel: 'THR', description: 'Arm accuracy and distance' },
  { key: 'listening', label: 'Listening', shortLabel: 'LSN', description: 'Coachability and focus' },
  { key: 'leadership', label: 'Leadership', shortLabel: 'LDR', description: 'Team influence and communication' },
  { key: 'defense', label: 'Defense', shortLabel: 'DEF', description: 'Flag pulling and coverage' },
  { key: 'athleticism', label: 'Athleticism', shortLabel: 'ATH', description: 'Overall physical ability' },
  { key: 'attitude', label: 'Attitude', shortLabel: 'ATT', description: 'Effort and sportsmanship' },
] as const;

export type SkillKey = typeof SKILL_ATTRIBUTES[number]['key'];