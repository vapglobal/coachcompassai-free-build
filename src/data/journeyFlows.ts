import { Users, UserPlus, Timer, Dumbbell, Trophy, LineChart, ClipboardList, Megaphone } from 'lucide-react';
import type { FlowStep } from '@/components/flow/FlowDiagram';

export const SEASON_FLOW: FlowStep[] = [
  { title: 'Create the team', detail: 'Pick the sport, colors and league.', icon: Users },
  { title: 'Add players', detail: 'One at a time, Quick Add, or CSV import.', icon: UserPlus },
  { title: 'Starting benchmarks', detail: 'Sprints, agility, strength, jumps and skills. Guided at first practice.', icon: Timer },
  { title: 'Drills that fit', detail: 'Drills matched to each level, plus your own.', icon: Dumbbell },
  { title: 'Game day', detail: 'Lineups, rotations and live play calls.', icon: Trophy },
  { title: 'Progress report', detail: 'Retest and chart every player against day one.', icon: LineChart },
];

export const BENCHMARK_FLOW: FlowStep[] = [
  { title: 'Set up stations', detail: 'Cones for sprints and shuttle, a weight ladder, a jump wall.', icon: ClipboardList },
  { title: 'Time and measure', detail: 'Enter each result, or tap N/A or Not yet.', icon: Timer },
  { title: 'Reminders', detail: 'Tests marked "Not yet" stay on the dashboard until they are done.', icon: Megaphone },
  { title: 'Retest and chart', detail: 'Compare the first result with the latest on the player profile.', icon: LineChart },
];
