/**
 * Common agility ladder patterns (speed-ladder footwork used from youth practice to
 * combine prep). One entry per distinct pattern; the catalog dedupes by name on merge.
 */
import type { ExtraDrillSpec, LevelId } from '@/lib/drillCatalogTypes';

type Spec = [id: string, name: string, level: LevelId, pattern: string, cue: string];

const PATTERNS: Spec[] = [
  ['one-in', 'Ladder One-In Run', 'beginner', 'Run forward with one foot landing in each square.', 'Quick, light steps on the balls of the feet'],
  ['two-in', 'Ladder Two-In Run', 'beginner', 'Run forward with both feet landing in each square.', 'Pump the arms, knees up'],
  ['lateral-one-in', 'Lateral One-In', 'beginner', 'Face sideways and step one foot into each square moving along the ladder.', 'Stay low, hips square'],
  ['lateral-two-in', 'Lateral Two-In Shuffle', 'beginner', 'Face sideways and put both feet in each square before moving on.', 'Lead foot, trail foot, keep rhythm'],
  ['icky-shuffle', 'Icky Shuffle', 'developing', 'In, in, out: step both feet in a square then the outside foot out, alternating sides.', 'Say "in-in-out" out loud'],
  ['reverse-icky', 'Reverse Icky Shuffle', 'advanced', 'Run the icky shuffle pattern moving backwards.', 'Peek over the shoulder, short steps'],
  ['in-in-out-out', 'In-In-Out-Out', 'beginner', 'Facing forward: both feet in, then both feet out to the sides of the next square.', 'Feet wide on the out'],
  ['lateral-in-out', 'Lateral In-In-Out-Out', 'developing', 'Facing the ladder side-on: step in-in, then back out-out, travel sideways.', 'Chest up, quick ground contact'],
  ['hopscotch', 'Ladder Hopscotch', 'beginner', 'Jump both feet out beside a square, then one foot into the next square.', 'Soft landings'],
  ['single-leg-hop', 'Single-Leg Hops', 'developing', 'Hop on one foot into every square, then switch legs on the way back.', 'Knee over toes on landing'],
  ['two-foot-hop', 'Two-Foot Bunny Hops', 'beginner', 'Jump with feet together into each square.', 'Arms swing forward'],
  ['lateral-two-foot-hop', 'Lateral Two-Foot Hops', 'beginner', 'Jump sideways with feet together through every square.', 'Stay tall, small jumps'],
  ['ali-shuffle', 'Ali Shuffle', 'developing', 'Straddle the ladder and scissor one foot in, one foot out, moving forward.', 'Fast feet, quiet upper body'],
  ['carioca', 'Ladder Carioca', 'developing', 'Move sideways crossing the back foot in front then behind through the squares.', 'Rotate hips, keep shoulders square'],
  ['crossover', 'Crossover Step', 'developing', 'Moving sideways, cross the trail foot over into each square.', 'Drive the crossover knee'],
  ['scissors', 'Ladder Scissors', 'developing', 'Standing side-on, switch feet in and out of each square in a scissor motion.', 'Bounce on the balls of the feet'],
  ['slalom', 'Slalom Hops', 'developing', 'Jump feet-together diagonally from one side of the ladder to the other.', 'Land and go, no pauses'],
  ['zig-zag', 'Zig-Zag Hops', 'developing', 'Jump into a square, out to one side, into the next square, out to the other side.', 'Eyes up the ladder'],
  ['backward-one-in', 'Backward One-In', 'developing', 'Backpedal with one foot in each square.', 'Weight over the toes, not the heels'],
  ['backward-two-in', 'Backward Two-In', 'developing', 'Backpedal with both feet in each square.', 'Short, quick steps'],
  ['cross-behind', 'Lateral Cross-Behind', 'advanced', 'Move sideways crossing the trail foot behind into each square.', 'Hips open, stay balanced'],
  ['spin-hops', '180 Spin Hops', 'advanced', 'Jump into each square turning 180 degrees every jump.', 'Spot the ladder on each landing'],
  ['skier', 'Skier Jumps', 'developing', 'Feet together, jump side to side over the ladder rail moving forward.', 'Knees soft, quick rebound'],
  ['high-knees', 'Ladder High Knees', 'beginner', 'Drive knees to hip height, one foot per square.', 'Tall posture'],
  ['butt-kicks', 'Ladder Butt Kicks', 'beginner', 'Kick heels to the seat, one foot per square.', 'Quick heels, short steps'],
  ['snake', 'Snake Jumps', 'developing', 'Jump with feet together, turning hips left then right into each square.', 'Twist the hips, not the shoulders'],
  ['double-in-out', 'Double In-Out', 'advanced', 'Two quick steps in, two quick steps out, every square.', 'Count four beats per square'],
  ['skip', 'Ladder Skips', 'beginner', 'Skip through, one skip per square.', 'Opposite arm and leg'],
  ['lateral-high-knees', 'Lateral High Knees', 'developing', 'Side-on, high knees with both feet in each square.', 'Lift, do not reach'],
  ['jumping-jacks', 'Jumping Jack Ladder', 'beginner', 'Jump feet together in a square, feet apart outside the next.', 'Arms move with the feet'],
  ['two-up-one-back', 'Two Up, One Back', 'advanced', 'Hop forward two squares and back one, all the way down.', 'Control the backward hop'],
  ['diagonal-hops', 'Diagonal Single-Leg Hops', 'advanced', 'Hop on one foot diagonally across the ladder, square to square.', 'Hold each landing for a beat to start'],
  ['pogo', 'Pogo Hops', 'beginner', 'Stiff-ankle bounces, two per square.', 'Springy ankles, little knee bend'],
  ['single-leg-lateral', 'Single-Leg Lateral Hops', 'advanced', 'Hop sideways on one foot through every square, then switch legs.', 'Stay over the hopping foot'],
  ['in-out-sprint', 'In-Out Then Sprint', 'developing', 'Run in-in-out-out, then sprint 10 yards out of the ladder.', 'Explode out of the last square'],
  ['crossover-sprint', 'Crossover Then Break', 'advanced', 'Crossover step down the ladder, then break forward on the coach\'s call.', 'React to the voice'],
  ['centipede', 'Centipede Steps', 'beginner', 'Tiny steps: as many touches as possible in each square.', 'Fast over far'],
  ['side-straddle', 'Side Straddle Hops', 'beginner', 'Feet on each side of the ladder, jump in together then out.', 'Rhythm before speed'],
];

/** Kept separate so tests can count the source list. */
export const LADDER_PATTERN_COUNT = PATTERNS.length;

export const LADDER_DRILLS: ExtraDrillSpec[] = PATTERNS.map(([id, name, level, pattern, cue]) => ({
  id: `ladder-${id}`,
  name,
  sport: 'all',
  skill: 'agility',
  ageBand: 'all',
  level,
  minutes: 5,
  reps: '3 to 4 trips down the ladder, walk back to rest',
  goal: 'Faster, lighter feet and better body control.',
  explanation: pattern,
  equipment: ['agility ladder', 'cones'],
  steps: [
    'Lay the agility ladder flat with a cone at each end; players line up at the start.',
    pattern,
    'Next player starts when the one ahead reaches the third square.',
    'Walk back along the side of the ladder and rejoin the line.',
  ],
  coachingPoints: [cue, 'Clean feet first, then add speed', 'If a player steps on the rungs, slow them down'],
  captions: [name, pattern.length <= 55 ? pattern : `${pattern.slice(0, 51).replace(/\s\S*$/, '')}...`, cue.slice(0, 55)],
}));
