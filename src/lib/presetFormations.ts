import { FieldPosition, PlayType } from '@/types/playbook';

export interface PresetFormation {
  id: string;
  name: string;
  playType: PlayType;
  positions: FieldPosition[];
  description: string;
}

// SVG viewBox is 0 0 100 140
// Midfield / LOS is at y=70
// Offense lines up BELOW the LOS (higher y values), Defense ABOVE (lower y values)

export const PRESET_FORMATIONS: PresetFormation[] = [
  // ─── OFFENSE ────────────────────────────────────
  {
    id: 'off-spread',
    name: 'Spread',
    playType: 'offense',
    description: '3 WR wide, RB behind QB',
    positions: [
      { position: 'C',   x: 50, y: 75 },
      { position: 'QB',  x: 50, y: 82 },
      { position: 'RB',  x: 50, y: 90 },
      { position: 'WR1', x: 10, y: 73 },
      { position: 'WR2', x: 90, y: 73 },
      { position: 'WR3', x: 25, y: 73 },
    ],
  },
  {
    id: 'off-trips-right',
    name: 'Trips Right',
    playType: 'offense',
    description: '3 WR stacked right',
    positions: [
      { position: 'C',   x: 50, y: 75 },
      { position: 'QB',  x: 50, y: 82 },
      { position: 'RB',  x: 40, y: 90 },
      { position: 'WR1', x: 75, y: 73 },
      { position: 'WR2', x: 85, y: 73 },
      { position: 'WR3', x: 90, y: 75 },
    ],
  },
  {
    id: 'off-trips-left',
    name: 'Trips Left',
    playType: 'offense',
    description: '3 WR stacked left',
    positions: [
      { position: 'C',   x: 50, y: 75 },
      { position: 'QB',  x: 50, y: 82 },
      { position: 'RB',  x: 60, y: 90 },
      { position: 'WR1', x: 25, y: 73 },
      { position: 'WR2', x: 15, y: 73 },
      { position: 'WR3', x: 10, y: 75 },
    ],
  },
  {
    id: 'off-shotgun',
    name: 'Shotgun',
    playType: 'offense',
    description: 'QB deep, 2 WR each side',
    positions: [
      { position: 'C',   x: 50, y: 75 },
      { position: 'QB',  x: 50, y: 88 },
      { position: 'RB',  x: 38, y: 86 },
      { position: 'WR1', x: 10, y: 73 },
      { position: 'WR2', x: 90, y: 73 },
      { position: 'WR3', x: 75, y: 73 },
    ],
  },
  {
    id: 'off-bunch-right',
    name: 'Bunch Right',
    playType: 'offense',
    description: '3 WR clustered right for rub routes',
    positions: [
      { position: 'C',   x: 50, y: 75 },
      { position: 'QB',  x: 50, y: 82 },
      { position: 'RB',  x: 50, y: 90 },
      { position: 'WR1', x: 72, y: 73 },
      { position: 'WR2', x: 78, y: 77 },
      { position: 'WR3', x: 78, y: 69 },
    ],
  },
  {
    id: 'off-empty',
    name: 'Empty Backfield',
    playType: 'offense',
    description: 'No RB, all receivers out wide',
    positions: [
      { position: 'C',   x: 50, y: 75 },
      { position: 'QB',  x: 50, y: 82 },
      { position: 'RB',  x: 30, y: 73 },
      { position: 'WR1', x: 10, y: 73 },
      { position: 'WR2', x: 90, y: 73 },
      { position: 'WR3', x: 70, y: 73 },
    ],
  },
  {
    id: 'off-goal-line',
    name: 'Goal Line',
    playType: 'offense',
    description: 'Tight formation for short yardage',
    positions: [
      { position: 'C',   x: 50, y: 75 },
      { position: 'QB',  x: 50, y: 80 },
      { position: 'RB',  x: 50, y: 86 },
      { position: 'WR1', x: 35, y: 74 },
      { position: 'WR2', x: 65, y: 74 },
      { position: 'WR3', x: 20, y: 73 },
    ],
  },

  // ─── DEFENSE ────────────────────────────────────
  {
    id: 'def-base',
    name: 'Base Cover 2',
    playType: 'defense',
    description: 'Standard zone with 2 deep safeties',
    positions: [
      { position: 'Rusher', x: 50, y: 67 },
      { position: 'LB',     x: 50, y: 58 },
      { position: 'Safety', x: 50, y: 45 },
      { position: 'CB1',    x: 15, y: 60 },
      { position: 'CB2',    x: 85, y: 60 },
      { position: 'CB3',    x: 30, y: 50 },
    ],
  },
  {
    id: 'def-man',
    name: 'Man Coverage',
    playType: 'defense',
    description: 'CBs lined up on receivers',
    positions: [
      { position: 'Rusher', x: 50, y: 67 },
      { position: 'LB',     x: 40, y: 58 },
      { position: 'Safety', x: 50, y: 42 },
      { position: 'CB1',    x: 12, y: 65 },
      { position: 'CB2',    x: 88, y: 65 },
      { position: 'CB3',    x: 25, y: 65 },
    ],
  },
  {
    id: 'def-blitz',
    name: 'Blitz',
    playType: 'defense',
    description: 'Aggressive rush with LB',
    positions: [
      { position: 'Rusher', x: 45, y: 68 },
      { position: 'LB',     x: 55, y: 68 },
      { position: 'Safety', x: 50, y: 48 },
      { position: 'CB1',    x: 15, y: 62 },
      { position: 'CB2',    x: 85, y: 62 },
      { position: 'CB3',    x: 50, y: 55 },
    ],
  },
  {
    id: 'def-prevent',
    name: 'Prevent / Cover 3',
    playType: 'defense',
    description: 'Deep coverage, give up short',
    positions: [
      { position: 'Rusher', x: 50, y: 67 },
      { position: 'LB',     x: 50, y: 55 },
      { position: 'Safety', x: 50, y: 35 },
      { position: 'CB1',    x: 20, y: 40 },
      { position: 'CB2',    x: 80, y: 40 },
      { position: 'CB3',    x: 35, y: 50 },
    ],
  },
];
