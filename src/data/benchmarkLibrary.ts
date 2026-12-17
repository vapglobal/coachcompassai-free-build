// Benchmark test + drill library. Tests mirror standard combine / showcase
// batteries, scaled for youth. Every entry cites a public source.
export type Sport = 'flag_football' | 'basketball' | 'baseball' | 'soccer' | 'lacrosse';
export type Level = 'beginner' | 'developing' | 'advanced';
export type TestCategory = 'speed' | 'agility' | 'strength' | 'power' | 'fitness' | 'skill';

export interface BenchmarkTest {
  key: string;
  name: string;
  category: TestCategory;
  sports: Sport[] | 'all';
  unit: string;
  lowerIsBetter: boolean;
  level: Level;
  core?: boolean; // part of the mandatory first-practice battery
  equipment: string;
  setup: string;
  howToScore: string;
  source: { label: string; url: string };
}

const NFL = { label: 'NFL Combine workouts', url: 'https://www.nfl.com/combine/workouts/' };
const NBA = { label: 'NBA Draft Combine measurements', url: 'https://www.nba.com/stats/draft/combine-strength-agility' };
const PG = { label: 'Perfect Game showcase metrics', url: 'https://www.perfectgame.org/' };
const USS = { label: 'US Youth Soccer coaching resources', url: 'https://www.usyouthsoccer.org/' };
const USL = { label: 'USA Lacrosse coaching education', url: 'https://www.usalacrosse.com/coaches' };
const YOYO = { label: 'Yo-Yo intermittent recovery test (Bangsbo)', url: 'https://en.wikipedia.org/wiki/Yo-yo_intermittent_test' };

export const BENCHMARK_TESTS: BenchmarkTest[] = [
  { key: 'sprint_10yd', name: '10-yard sprint', category: 'speed', sports: 'all', unit: 's', lowerIsBetter: true, level: 'beginner', core: true,
    equipment: 'Cones, stopwatch', setup: 'Two cones 10 yards apart. Player starts in a 2-point stance behind the first cone.',
    howToScore: 'Start the watch on first movement, stop when the chest crosses the far cone. Best of 2 tries.', source: NFL },
  { key: 'sprint_20yd', name: '20-yard sprint', category: 'speed', sports: 'all', unit: 's', lowerIsBetter: true, level: 'beginner',
    equipment: 'Cones, stopwatch', setup: 'Two cones 20 yards apart on flat grass or turf. Player starts in a 2-point stance behind the first cone.',
    howToScore: 'Start the watch on first movement, stop when the chest crosses the far cone. Best of 2, rest 90 seconds between tries.', source: NFL },
  { key: 'sprint_40yd', name: '40-yard dash', category: 'speed', sports: 'all', unit: 's', lowerIsBetter: true, level: 'beginner', core: true,
    equipment: 'Cones, stopwatch', setup: 'Cones at 0 and 40 yards on flat grass or turf.',
    howToScore: 'Hand-timed, best of 2. Rest 2 minutes between tries.', source: NFL },
  { key: 'shuttle_5105', name: '5-10-5 pro shuttle', category: 'agility', sports: 'all', unit: 's', lowerIsBetter: true, level: 'developing', core: true,
    equipment: '3 cones 5 yards apart, stopwatch', setup: 'Straddle the middle cone. Sprint 5 yd right, touch line, 10 yd left, touch line, 5 yd back through middle.',
    howToScore: 'Time from first move to crossing the middle. Best of 2 (one each direction).', source: NFL },
  { key: 'three_cone', name: '3-cone (L) drill', category: 'agility', sports: 'all', unit: 's', lowerIsBetter: true, level: 'advanced',
    equipment: '3 cones in an L, 5 yards apart', setup: 'Run to cone 2 and back, then around cone 2, weave cone 3, and return.',
    howToScore: 'Best of 2 tries.', source: NFL },
  { key: 'dot_drill', name: 'Dot drill (5 patterns)', category: 'agility', sports: 'all', unit: 's', lowerIsBetter: true, level: 'beginner',
    equipment: 'Tape or chalk: 5 dots like a dice "5" in a 2×3 ft box', setup: 'Two feet, one foot, alternating patterns, 6 reps each.',
    howToScore: 'Total time for the whole sequence.', source: { label: 'Dot drill (NASM agility)', url: 'https://blog.nasm.org/agility-training-drills' } },
  { key: 'lift_ladder', name: 'Strength ladder (kettlebells or buckets)', category: 'strength', sports: 'all', unit: 'lb', lowerIsBetter: false, level: 'beginner', core: true,
    equipment: 'A row of the same object at rising weights (kettlebells, or buckets of sand/water)', setup: 'Line objects light to heavy. Player deadlifts each with a flat back, stopping when form breaks.',
    howToScore: 'Record the heaviest weight lifted cleanly to standing.', source: { label: 'NSCA youth resistance training position', url: 'https://www.nsca.com/education/articles/nsca-coach/youth-resistance-training/' } },
  { key: 'pushups_60', name: 'Push-ups in 60 seconds', category: 'strength', sports: 'all', unit: 'reps', lowerIsBetter: false, level: 'beginner',
    equipment: 'Stopwatch', setup: 'Chest to a fist-height target, full lockout.', howToScore: 'Count clean reps in 60 s.',
    source: { label: 'Presidential Youth Fitness Program', url: 'https://www.pyfp.org/' } },
  { key: 'plank_hold', name: 'Plank hold', category: 'strength', sports: 'all', unit: 's', lowerIsBetter: false, level: 'beginner',
    equipment: 'Stopwatch', setup: 'Forearm plank, straight line ears to ankles.', howToScore: 'Stop when hips sag or rise.',
    source: { label: 'Presidential Youth Fitness Program', url: 'https://www.pyfp.org/' } },
  { key: 'vertical_jump', name: 'Vertical jump', category: 'power', sports: 'all', unit: 'in', lowerIsBetter: false, level: 'beginner', core: true,
    equipment: 'Wall + chalk or tape measure', setup: 'Mark standing reach, then jump from two feet and touch as high as possible.',
    howToScore: 'Jump mark minus standing reach. Best of 3.', source: NFL },
  { key: 'broad_jump', name: 'Standing broad jump', category: 'power', sports: 'all', unit: 'in', lowerIsBetter: false, level: 'beginner', core: true,
    equipment: 'Tape measure', setup: 'Toes behind a line, two-foot takeoff and landing.', howToScore: 'Line to the back of the nearest heel. Best of 3.', source: NFL },
  { key: 'beep_test', name: 'Beep / Yo-Yo IR1 test', category: 'fitness', sports: 'all', unit: 'level', lowerIsBetter: false, level: 'advanced',
    equipment: '20 m lane, beep audio', setup: 'Shuttle 20 m out and back on each beep; beeps speed up.', howToScore: 'Last level completed.', source: YOYO },
  { key: 'throw_distance', name: 'Throw for distance', category: 'skill', sports: ['flag_football', 'baseball', 'lacrosse'], unit: 'yd', lowerIsBetter: false, level: 'beginner', core: true,
    equipment: 'Football (or tennis ball for younger players), tape measure', setup: 'Throw from a line with a crow-hop allowed.',
    howToScore: 'Distance to first landing spot. Best of 3.', source: PG },
  { key: 'catches_10', name: 'Catches out of 10', category: 'skill', sports: ['flag_football', 'baseball', 'lacrosse'], unit: '/10', lowerIsBetter: false, level: 'beginner', core: true,
    equipment: 'Ball, cone at a fixed 10 yards', setup: 'Coach throws 10 balls from the same spot at chest height.', howToScore: 'Clean catches out of 10.', source: NFL },
  { key: 'target_hits', name: 'Targets hit out of 10', category: 'skill', sports: ['flag_football', 'baseball', 'lacrosse', 'soccer'], unit: '/10', lowerIsBetter: false, level: 'developing',
    equipment: 'Big and small targets (bucket, cone, hoop) at near and far distances', setup: '5 throws/kicks at near target, 5 at far.', howToScore: 'Hits out of 10.', source: PG },
  { key: 'free_throws', name: 'Free throws out of 10', category: 'skill', sports: ['basketball'], unit: '/10', lowerIsBetter: false, level: 'beginner', core: true,
    equipment: 'Hoop, ball', setup: 'Adjust distance for age (youth line if available).', howToScore: 'Makes out of 10.', source: NBA },
  { key: 'lane_agility', name: 'Lane agility drill', category: 'agility', sports: ['basketball'], unit: 's', lowerIsBetter: true, level: 'developing',
    equipment: 'Lane lines, 4 cones', setup: 'Sprint, slide, backpedal, slide around the key.', howToScore: 'Best of 2.', source: NBA },
  { key: 'home_to_first', name: 'Home to first', category: 'speed', sports: ['baseball'], unit: 's', lowerIsBetter: true, level: 'beginner', core: true,
    equipment: 'Bases, stopwatch', setup: 'From swing finish to touching first base.', howToScore: 'Best of 2.', source: PG },
  { key: 'dribble_slalom', name: 'Dribble slalom', category: 'skill', sports: ['soccer', 'basketball'], unit: 's', lowerIsBetter: true, level: 'beginner', core: true,
    equipment: '6 cones 2 yards apart', setup: 'Dribble in and out of cones and back.', howToScore: 'Time; add 1 s per missed cone.', source: USS },
  { key: 'pass_accuracy', name: 'Passing accuracy out of 10', category: 'skill', sports: ['soccer', 'lacrosse'], unit: '/10', lowerIsBetter: false, level: 'developing',
    equipment: 'Two-cone gate 10 yards away', setup: '5 passes each foot / side.', howToScore: 'Passes through the gate.', source: USS },
  { key: 'ground_balls', name: 'Ground balls out of 10', category: 'skill', sports: ['lacrosse'], unit: '/10', lowerIsBetter: false, level: 'beginner', core: true,
    equipment: 'Stick, balls', setup: 'Coach rolls 10 balls; scoop on the run.', howToScore: 'Clean pickups out of 10.', source: USL },
];

export function testsForSport(sport?: string | null): BenchmarkTest[] {
  const s = (sport || 'flag_football') as Sport;
  return BENCHMARK_TESTS.filter(t => t.sports === 'all' || t.sports.includes(s));
}
export function coreTestsForSport(sport?: string | null) {
  return testsForSport(sport).filter(t => t.core);
}

export interface Drill {
  key: string;
  title: string;
  sports: Sport[] | 'all';
  level: Level;
  focus: string;
  howTo: string;
  source: { label: string; url: string };
}

export const DRILL_LIBRARY: Drill[] = [
  { key: 'color_cone', title: 'Color-cone reaction', sports: 'all', level: 'beginner', focus: 'Reaction, first step',
    howTo: 'Scatter 4 colored cones 5 yards away. Coach calls a color; player sprints to touch it and back.', source: { label: 'NASM agility drills', url: 'https://blog.nasm.org/agility-training-drills' } },
  { key: 'mirror', title: 'Mirror drill', sports: 'all', level: 'beginner', focus: 'Lateral agility, defense',
    howTo: 'Partners face each other in a 5-yard lane; one leads, the other mirrors for 10 s.', source: USS },
  { key: 'w_drill', title: 'W cone drill', sports: 'all', level: 'developing', focus: 'Change of direction',
    howTo: '5 cones in a W; sprint forward, backpedal diagonal through each point.', source: NFL },
  { key: 'gauntlet', title: 'Gauntlet catching', sports: ['flag_football'], level: 'developing', focus: 'Catching on the move',
    howTo: 'Receiver runs a straight line while 4–5 passers throw in sequence.', source: NFL },
  { key: 'flag_pull_box', title: 'Flag-pull box', sports: ['flag_football'], level: 'beginner', focus: 'Defense, flag pulling',
    howTo: 'Ball carrier tries to cross a 5×5 box; defender pulls a flag.', source: { label: 'NFL FLAG coaching', url: 'https://nflflag.com/coaches' } },
  { key: 'mikan', title: 'Mikan drill', sports: ['basketball'], level: 'beginner', focus: 'Finishing at the rim',
    howTo: 'Alternate right/left layups under the basket without dribbling, 30 s.', source: NBA },
  { key: 'rondo', title: 'Rondo 4v1', sports: ['soccer'], level: 'developing', focus: 'Passing under pressure',
    howTo: '4 around a 10×10 square keep possession from 1 defender.', source: USS },
  { key: 'long_toss', title: 'Long-toss progression', sports: ['baseball'], level: 'developing', focus: 'Arm strength',
    howTo: 'Start at 30 ft, back up 10 ft every 5 throws while keeping good form.', source: PG },
  { key: 'wall_ball', title: 'Wall ball', sports: ['lacrosse'], level: 'beginner', focus: 'Stick skills',
    howTo: '25 right, 25 left, 25 quick-stick throws against a wall.', source: USL },
];

export function drillsFor(sport?: string | null, level?: Level | 'all') {
  const s = (sport || 'flag_football') as Sport;
  return DRILL_LIBRARY.filter(d => (d.sports === 'all' || d.sports.includes(s)) && (!level || level === 'all' || d.level === level));
}
