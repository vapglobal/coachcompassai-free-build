/**
 * Seed drill library: 23 original drills written for CoachCompass. The ideas
 * (ladder footwork, shuttles, route stems, gauntlets, pursuit angles ...) are
 * common coaching practice; the wording and the board layouts are our own.
 *
 * Board scale: viewBox 100 x 140, 2 units = 1 yard, forward = up the screen.
 */
import type { AgeBand, Drill, DrillCategory, DrillObject, DrillPlayer, DrillPath, EquipmentType } from '@/lib/drills';

type Pt = [number, number];
type ObjSpec = [EquipmentType, number, number, { rotation?: number; label?: string }?];

interface PlayerSpec {
  id: string;
  at: Pt;
  role?: string;
  /** Points after the start spot. No `run` means the player stands in place. */
  run?: Pt[];
}

interface Meta {
  id: string;
  name: string;
  category: DrillCategory;
  ageBand: AgeBand;
  minutes: number;
  extraGear?: string[];
  setup: string[];
  coachingPoints: string[];
}

function build(meta: Meta, objs: ObjSpec[], specs: PlayerSpec[]): Drill {
  const counts: Partial<Record<EquipmentType, number>> = {};
  const objects: DrillObject[] = objs.map(([type, x, y, extra]) => {
    counts[type] = (counts[type] ?? 0) + 1;
    return { id: `${type}-${counts[type]}`, type, x, y, ...extra };
  });
  const players: DrillPlayer[] = specs.map((s) => ({ id: s.id, x: s.at[0], y: s.at[1], role: s.role }));
  const paths: DrillPath[] = specs
    .filter((s) => s.run && s.run.length > 0)
    .map((s) => ({
      player: s.id,
      points: [s.at, ...(s.run as Pt[])].map(([x, y]) => ({ x, y })),
    }));
  return { ...meta, objects, players, paths };
}

export const SEED_DRILLS: Drill[] = [
  // ------------------------------------------------------------ agility / footwork
  build(
    {
      id: 'agility-ladder-in-in-out-out',
      name: 'Ladder: In-In-Out-Out',
      category: 'agility',
      ageBand: '5-7',
      minutes: 8,
      setup: [
        'Lay one agility ladder flat on the turf with the long side pointing up the field.',
        'Put a cone 2 yards past each end of the ladder: one to start, one to finish.',
        'Players line up behind the start cone, one at a time, with a gap of one full ladder between turns.',
        'Each player steps both feet into a square, then both feet out to the sides, then moves to the next square.',
      ],
      coachingPoints: [
        'Quick, light feet: touch only the floor inside the square, never the rope.',
        'Eyes up, not on the feet. Pump the arms like a sprinter.',
        'Slow and clean first; add speed only when nobody is clipping the rungs.',
      ],
    },
    [['ladder', 50, 52], ['cone', 50, 72], ['cone', 50, 34]],
    [
      { id: 'A', at: [50, 68], role: 'Working through the ladder', run: [[50, 62], [46, 58], [54, 55], [46, 51], [54, 48], [50, 44], [50, 36], [60, 34], [60, 70]] },
      { id: 'B', at: [58, 76], role: 'Next in line' },
    ],
  ),
  build(
    {
      id: 'agility-ladder-icky-shuffle',
      name: 'Ladder: Icky Shuffle',
      category: 'agility',
      ageBand: '8-10',
      minutes: 8,
      setup: [
        'Lay the ladder up the field and stand beside the first square, outside the ladder.',
        'Step the inside foot into the square, then the outside foot into the next square, then the first foot out and past.',
        'Zig-zag from the left side to the right side as you move up the ladder.',
        'Jog back along the outside to the end of the line.',
      ],
      coachingPoints: [
        'Stay low with a slight forward lean; keep the hips facing up the field.',
        'Rhythm is in, in, out: say it out loud to find the beat.',
        'Short steps that land on the balls of the feet, no heel strikes.',
      ],
    },
    [['ladder', 50, 52], ['cone', 40, 72], ['cone', 62, 36]],
    [
      { id: 'A', at: [40, 68], role: 'Zig-zagging up the ladder', run: [[46, 62], [54, 58], [46, 54], [54, 50], [46, 46], [54, 42], [62, 38], [66, 66]] },
      { id: 'B', at: [34, 76], role: 'Next in line' },
    ],
  ),
  build(
    {
      id: 'agility-5-10-5-shuttle',
      name: '5-10-5 Pro Shuttle',
      category: 'agility',
      ageBand: '8-10',
      minutes: 10,
      extraGear: ['stopwatch'],
      setup: [
        'Set three cones in a straight line across the field, 5 yards apart.',
        'The player starts straddling the middle cone, one hand on the turf.',
        'On go, sprint 5 yards to the right cone, touch the line, sprint 10 yards to the left cone, touch the line.',
        'Finish by sprinting back through the middle cone. Time each run.',
      ],
      coachingPoints: [
        'Plant the outside foot and push off it, do not just stop and turn.',
        'Stay low through both turns; the hips drop before the hand touches.',
        'Run through the finish line, do not ease up at the middle cone.',
      ],
    },
    [['cone', 40, 90], ['cone', 50, 90], ['cone', 60, 90], ['coach', 50, 108]],
    [
      { id: 'A', at: [50, 92], role: 'Running the shuttle', run: [[60, 92], [40, 92], [50, 92]] },
      { id: 'B', at: [36, 108], role: 'Next in line' },
    ],
  ),
  build(
    {
      id: 'agility-3-cone-l',
      name: '3-Cone L Drill',
      category: 'agility',
      ageBand: '11-14',
      minutes: 10,
      extraGear: ['stopwatch'],
      setup: [
        'Set three cones in an L: cone A at the start, cone B 5 yards straight ahead, cone C 5 yards to the right of B.',
        'Sprint from A to B, touch the line, and sprint back to A.',
        'Turn and sprint to B again, then weave around the outside of C and back around the inside of B.',
        'Finish by sprinting through A. Rest 30 seconds between reps.',
      ],
      coachingPoints: [
        'Drop the hips and sink your weight before every touch; do not reach with the back.',
        'Keep the shoulders tipped toward the inside of each cone to stay tight on the turn.',
        'Accelerate out of the last turn, do not coast to the finish.',
      ],
    },
    [['cone', 40, 100], ['cone', 40, 90], ['cone', 50, 90], ['coach', 24, 96]],
    [
      { id: 'A', at: [38, 102], role: 'Running the L', run: [[38, 89], [38, 101], [40, 92], [48, 93], [53, 90], [50, 86], [44, 86], [38, 86], [35, 91], [36, 100]] },
    ],
  ),
  build(
    {
      id: 'agility-5-dot',
      name: '5-Dot Pattern',
      category: 'agility',
      ageBand: 'all',
      minutes: 6,
      setup: [
        'Place five spot markers like the five on a die: four corners about 1 yard apart and one in the middle.',
        'Players stand on the bottom-left spot facing forward.',
        'Hop or run through the spots in order: bottom-left, bottom-right, center, top-left, top-right, center, bottom-left.',
        'Younger players use two-foot hops; older players use single-leg hops or quick steps.',
      ],
      coachingPoints: [
        'Land softly on the balls of the feet and push straight off again.',
        'Keep the chest up and the knees slightly bent through every landing.',
        'Count the time for five clean rounds, then try to beat it with the same clean form.',
      ],
    },
    [['dot', 44, 98], ['dot', 56, 98], ['dot', 50, 92], ['dot', 44, 86], ['dot', 56, 86]],
    [
      { id: 'A', at: [44, 98], role: 'Hopping the pattern', run: [[56, 98], [50, 92], [44, 86], [56, 86], [50, 92], [44, 98]] },
    ],
  ),
  build(
    {
      id: 'agility-t-drill',
      name: 'T-Drill',
      category: 'agility',
      ageBand: '8-10',
      minutes: 10,
      extraGear: ['stopwatch'],
      setup: [
        'Set four cones in a T: one at the start, one 10 yards ahead, and one 5 yards to each side of that second cone.',
        'Sprint from the start cone to the top of the T and touch the cone.',
        'Shuffle sideways to the left cone and touch it, shuffle across to the right cone and touch it, shuffle back to the middle.',
        'Backpedal to the start cone. Rest 20 seconds between turns.',
      ],
      coachingPoints: [
        'Do not cross the feet on the shuffles; push off the trailing foot.',
        'Keep the chest facing forward the whole way, even on the backpedal.',
        'Touch the cone with the near hand and stay low, no standing up between cones.',
      ],
    },
    [['cone', 50, 104], ['cone', 50, 84], ['cone', 40, 84], ['cone', 60, 84]],
    [
      { id: 'A', at: [50, 106], role: 'Running the T', run: [[50, 85], [41, 85], [59, 85], [50, 85], [50, 106]] },
      { id: 'B', at: [38, 108], role: 'Next in line' },
    ],
  ),
  build(
    {
      id: 'agility-box-drill',
      name: 'Box Drill',
      category: 'agility',
      ageBand: '8-10',
      minutes: 8,
      extraGear: ['stopwatch'],
      setup: [
        'Mark a square with four cones, 4 yards on each side.',
        'Start in the bottom-left corner. Sprint forward to the top-left cone.',
        'Shuffle to the top-right cone, backpedal to the bottom-right cone, shuffle back to the start.',
        'Switch direction on the next rep so both sides get practice.',
      ],
      coachingPoints: [
        'Each corner is a hard stop: plant, drop the hips, then explode.',
        'Shuffle and backpedal with the shoulders square to the cones ahead.',
        'Look at the next cone, not at the ground.',
      ],
    },
    [['cone', 42, 82], ['cone', 58, 82], ['cone', 58, 98], ['cone', 42, 98], ['coach', 28, 90]],
    [
      { id: 'A', at: [44, 96], role: 'Running the box', run: [[44, 84], [56, 84], [56, 96], [44, 96]] },
    ],
  ),
  build(
    {
      id: 'agility-mini-hurdle-high-knees',
      name: 'Mini-Hurdle High Knees',
      category: 'agility',
      ageBand: '5-7',
      minutes: 6,
      setup: [
        'Line up five mini hurdles 1 yard apart across the lane, with a cone at the far end.',
        'Players jog through the hurdles lifting each knee over the bar.',
        'Run around the cone and jog back along the outside of the line.',
        'Repeat with quick two-foot hops through the same lane.',
      ],
      coachingPoints: [
        'Knees up, toes pulled up toward the shin, feet land under the hips.',
        'Swing the opposite arm with each knee, elbows at 90 degrees.',
        'Small hurdles, big form: lower the bars for the youngest players.',
      ],
    },
    [['hurdle', 50, 92], ['hurdle', 50, 84], ['hurdle', 50, 76], ['hurdle', 50, 68], ['hurdle', 50, 60], ['cone', 50, 50]],
    [
      { id: 'A', at: [50, 102], role: 'Stepping over the hurdles', run: [[50, 56], [58, 52], [58, 100]] },
    ],
  ),
  build(
    {
      id: 'agility-reaction-spots',
      name: 'Reaction Spots',
      category: 'agility',
      ageBand: 'all',
      minutes: 6,
      setup: [
        'Place four spot markers in a rectangle around a fifth spot in the middle, 3 yards from the center.',
        'The player stands on the middle spot, facing the coach at the top of the box.',
        'The coach points at a corner or calls a spot; the player sprints or shuffles to touch it and returns to the middle.',
        'Call six to eight spots per round with no set order.',
      ],
      coachingPoints: [
        'Always return to a ready stance in the middle before the next call.',
        'First step is the biggest: push off the foot farthest from the target.',
        'Vary the calls and the pauses so the player has to react, not memorize.',
      ],
    },
    [['dot', 50, 98], ['dot', 36, 86], ['dot', 64, 86], ['dot', 36, 110], ['dot', 64, 110], ['coach', 50, 72]],
    [
      { id: 'A', at: [50, 98], role: 'Reacting to the calls', run: [[36, 86], [50, 98], [64, 110], [50, 98], [64, 86], [50, 98], [36, 110], [50, 98]] },
    ],
  ),
  build(
    {
      id: 'agility-cone-weave',
      name: 'Cone Weave',
      category: 'agility',
      ageBand: '5-7',
      minutes: 6,
      setup: [
        'Set five cones in a straight line, 2 yards apart.',
        'Players weave in and out, passing each cone on alternating sides.',
        'At the last cone, turn and sprint straight back to the start in the open lane.',
        'Carry a ball in the outside hand for an extra challenge.',
      ],
      coachingPoints: [
        'Lean the whole body into each turn; the inside shoulder dips toward the cone.',
        'Plant the outside foot on every cut and push the other way.',
        'Do not slow down in the weave: smooth is fast.',
      ],
    },
    [['cone', 50, 98], ['cone', 50, 90], ['cone', 50, 82], ['cone', 50, 74], ['cone', 50, 66]],
    [
      { id: 'A', at: [50, 108], role: 'Weaving through the cones', run: [[43, 98], [57, 90], [43, 82], [57, 74], [43, 66], [50, 58], [62, 60], [62, 106]] },
    ],
  ),

  // ------------------------------------------------------------------ route running
  build(
    {
      id: 'route-cone-route-tree',
      name: 'Cone Route Tree',
      category: 'route-running',
      ageBand: '8-10',
      minutes: 15,
      setup: [
        'Use cones as the break points: a hitch cone at 5 yards, a post cone at 10 yards, and an out cone at 7 yards.',
        'Receivers line up in three lanes; the quarterback stands 5 yards behind them.',
        'On the snap count each receiver runs to his or her cone, makes the cut, and finishes the route.',
        'Rotate lanes every few reps so everyone runs each route.',
      ],
      coachingPoints: [
        'Run full speed to the cone; the cut happens at the cone, not before it.',
        'Plant the outside foot, snap the head around, and show the quarterback the numbers.',
        'Catch with the hands away from the body, then tuck and turn upfield.',
      ],
    },
    [['cone', 20, 94], ['cone', 50, 94], ['cone', 80, 98], ['flag', 62, 76], ['ball', 44, 128]],
    [
      { id: 'WR1', at: [20, 112], role: 'Hitch', run: [[20, 94], [20, 99]] },
      { id: 'WR2', at: [50, 112], role: 'Post', run: [[50, 94], [62, 76]] },
      { id: 'WR3', at: [80, 112], role: 'Out', run: [[80, 98], [92, 98]] },
      { id: 'QB', at: [50, 128], role: 'Throws to the cut' },
    ],
  ),
  build(
    {
      id: 'route-stem-and-break',
      name: 'Stem and Break',
      category: 'route-running',
      ageBand: '11-14',
      minutes: 12,
      setup: [
        'Place a stem cone 9 yards up the field and a break cone 3 yards inside of it.',
        'A defender trails the receiver from 2 yards behind.',
        'The receiver drives hard up the stem, sells the vertical with the eyes and shoulders, then breaks to the flag.',
        'The quarterback throws on the break. Switch roles after five reps.',
      ],
      coachingPoints: [
        'The stem is the sales pitch: attack the defender, do not drift to the side early.',
        'Lower the hips for the break, plant the outside foot, and drive off it.',
        'Finish the route through the flag; do not stop at the catch.',
      ],
    },
    [['cone', 30, 118], ['cone', 30, 96], ['cone', 46, 88], ['flag', 58, 84], ['ball', 44, 132]],
    [
      { id: 'WR', at: [30, 116], role: 'Runs the stem and break', run: [[30, 98], [33, 94], [46, 88], [58, 84]] },
      { id: 'DB', at: [36, 104], role: 'Trail defender', run: [[36, 98], [44, 92], [54, 88]] },
      { id: 'QB', at: [50, 132], role: 'Throws on the break' },
    ],
  ),

  // ---------------------------------------------------------------------- catching
  build(
    {
      id: 'catching-gauntlet',
      name: 'Gauntlet Catching',
      category: 'catching',
      ageBand: '8-10',
      minutes: 10,
      setup: [
        'Station three coaches or players with balls down the lane, alternating sides, about 6 yards apart.',
        'The catcher starts at one end and runs a straight line through the lane.',
        'Each thrower delivers a ball in turn; the catcher catches, tucks it away, and hands it off or drops it to the side.',
        'Count clean catches out of three and keep a running score for the group.',
      ],
      coachingPoints: [
        'Hands up and thumbs together for chest-high balls; pinkies together for low ones.',
        'Look the ball into the hands before turning to run.',
        'Keep running: the catch happens on the move.',
      ],
    },
    [['coach', 36, 76], ['coach', 64, 88], ['coach', 36, 100], ['ball', 40, 76], ['ball', 60, 88], ['ball', 40, 100], ['cone', 50, 130], ['cone', 50, 62]],
    [
      { id: 'A', at: [50, 126], role: 'Runs the lane catching', run: [[50, 66]] },
      { id: 'B', at: [58, 130], role: 'Next in line' },
    ],
  ),
  build(
    {
      id: 'catching-over-the-shoulder',
      name: 'Over-the-Shoulder Catch',
      category: 'catching',
      ageBand: '11-14',
      minutes: 10,
      setup: [
        'The receiver starts 8 yards behind the quarterback and sprints straight up the sideline.',
        'Mark the look-back point with a cone about 12 yards down the field.',
        'The quarterback lofts the ball to the landing flag, 20 yards from the start.',
        'The receiver looks back at the cone, finds the ball, and catches it over the shoulder in stride.',
      ],
      coachingPoints: [
        'Keep running at full speed; slowing down is how deep balls get dropped.',
        'Turn the head, not the whole body, and find the ball early.',
        'Reach out and catch it with two hands in front of the shoulder.',
      ],
    },
    [['cone', 40, 96], ['flag', 40, 70], ['ball', 46, 132]],
    [
      { id: 'WR', at: [40, 118], role: 'Runs the go route', run: [[40, 96], [40, 74]] },
      { id: 'QB', at: [52, 130], role: 'Lofts the throw' },
    ],
  ),
  build(
    {
      id: 'catching-partner-shuffle-toss',
      name: 'Partner Shuffle Toss',
      category: 'catching',
      ageBand: '5-7',
      minutes: 6,
      setup: [
        'Mark a lane 20 yards long with cones and pair players up, 3 yards apart.',
        'Partners shuffle sideways together down the lane, tossing the ball back and forth.',
        'Switch to the second lane to shuffle back with the other hand leading.',
        'Add a second ball once a pair completes a lap with no drops.',
      ],
      coachingPoints: [
        'Soft hands: let the ball arrive, then pull it into the chest.',
        'Toss to the partner\'s chest so every throw is easy to catch.',
        'Never cross the feet, shuffle with the chest facing your partner.',
      ],
    },
    [['cone', 20, 86], ['cone', 80, 86], ['cone', 20, 104], ['cone', 80, 104], ['ball', 28, 95]],
    [
      { id: 'A', at: [24, 100], role: 'Shuffles and tosses', run: [[68, 100]] },
      { id: 'B', at: [32, 90], role: 'Shuffles and tosses', run: [[76, 90]] },
    ],
  ),

  // ------------------------------------------------------------------ flag pulling
  build(
    {
      id: 'flags-mirror-and-pull',
      name: 'Mirror and Pull',
      category: 'flag-pulling',
      ageBand: '8-10',
      minutes: 10,
      setup: [
        'Mark a box 10 yards wide and 8 yards deep with four cones.',
        'The ball carrier starts at one end and the defender faces them from the other.',
        'The carrier shuffles and cuts side to side; the defender mirrors the movement and closes the gap.',
        'On the whistle, the defender pulls a flag. Reset and swap roles.',
      ],
      coachingPoints: [
        'Chop the feet and stay square to the carrier; do not lunge.',
        'Watch the belt buckle, not the eyes or the ball: it cannot fake you.',
        'Go for the flag with the near hand, then pull it down and away from the hip.',
      ],
    },
    [['cone', 30, 78], ['cone', 70, 78], ['cone', 30, 104], ['cone', 70, 104], ['flag', 50, 74]],
    [
      { id: 'A', at: [50, 82], role: 'Ball carrier', run: [[40, 84], [58, 86], [46, 90]] },
      { id: 'D', at: [50, 100], role: 'Mirrors and pulls', run: [[40, 98], [58, 96], [46, 92]] },
    ],
  ),
  build(
    {
      id: 'flags-angle-pursuit',
      name: 'Angle Pursuit',
      category: 'flag-pulling',
      ageBand: '11-14',
      minutes: 10,
      setup: [
        'Mark a lane with sideline cones 40 yards long and a goal-line flag at the far end.',
        'The ball carrier runs straight up the lane; the chaser starts 10 yards behind and across the lane.',
        'The chaser takes an inside angle toward where the carrier will be, not where the carrier is.',
        'The chaser finishes by pulling the flag. Rotate roles after each rep.',
      ],
      coachingPoints: [
        'Run to the spot where your paths cross, not to the carrier\'s back.',
        'Slow down in the last three steps so you can control the pull.',
        'Keep the carrier between you and the sideline so you steer them out of space.',
      ],
    },
    [['cone', 14, 110], ['cone', 14, 60], ['cone', 86, 110], ['cone', 86, 60], ['flag', 34, 50]],
    [
      { id: 'R', at: [30, 112], role: 'Ball carrier', run: [[32, 88], [34, 56]] },
      { id: 'D', at: [70, 100], role: 'Chaser, takes the angle', run: [[52, 78], [35, 60]] },
    ],
  ),

  // --------------------------------------------------------------------------- QB
  build(
    {
      id: 'qb-three-step-drop',
      name: '3-Step Drop and Throw',
      category: 'qb',
      ageBand: '11-14',
      minutes: 10,
      setup: [
        'Mark the drop spot with a cone 5 yards behind the starting spot and set a target flag 20 yards ahead.',
        'A receiver runs a short hitch to the flag side.',
        'On the snap count the quarterback takes three quick steps back, plants, and throws on rhythm.',
        'Reset the receiver and run it again from the other hash.',
      ],
      coachingPoints: [
        'Take short, quick steps and keep the ball at the chest, ready to throw.',
        'Plant the back foot, step toward the target, and finish the throw with the arm across the body.',
        'Throw the ball when the receiver turns, not after.',
      ],
    },
    [['cone', 50, 112], ['flag', 66, 80], ['ball', 44, 100], ['coach', 36, 106]],
    [
      { id: 'QB', at: [50, 100], role: 'Drops and throws', run: [[50, 112]] },
      { id: 'WR', at: [66, 98], role: 'Hitch route', run: [[66, 80], [62, 84]] },
    ],
  ),
  build(
    {
      id: 'qb-rollout-throw',
      name: 'Rollout Throw',
      category: 'qb',
      ageBand: '11-14',
      minutes: 10,
      setup: [
        'Mark the rollout path with a cone 8 yards to the throwing side of the starting spot.',
        'A receiver releases to the sideline and breaks toward the flag.',
        'The quarterback rolls out, squares the shoulders, and throws while on the move.',
        'Repeat in both directions so the quarterback learns to roll to the weak side as well.',
      ],
      coachingPoints: [
        'Eyes downfield as soon as you leave the starting spot.',
        'Square the shoulders to the target before the throw, even when moving.',
        'If the receiver is covered, throw it away or tuck and run; never force it.',
      ],
    },
    [['cone', 80, 100], ['flag', 74, 66], ['ball', 44, 100]],
    [
      { id: 'QB', at: [50, 100], role: 'Rolls out and throws', run: [[58, 106], [72, 106], [80, 100]] },
      { id: 'WR', at: [88, 100], role: 'Sideline route', run: [[88, 80], [74, 66]] },
    ],
  ),

  // ------------------------------------------------------------------------ defense
  build(
    {
      id: 'defense-backpedal-break',
      name: 'Backpedal and Break',
      category: 'defense',
      ageBand: '11-14',
      minutes: 8,
      setup: [
        'The defender faces the coach 12 yards away. Cones mark the backpedal depth and two break targets.',
        'Backpedal 5 yards to the depth cone, staying low and balanced.',
        'The coach points left or right; the defender plants and breaks on that angle to the target cone.',
        'Catch the ball the coach rolls or tosses, then jog back to the line.',
      ],
      coachingPoints: [
        'Stay low in the backpedal with the weight on the front of the feet.',
        'Plant the foot on the side you are breaking toward and drive off it.',
        'Break on the coach\'s hips and shoulders, not on the pointing hand.',
      ],
    },
    [['cone', 50, 108], ['cone', 64, 96], ['cone', 36, 96], ['coach', 50, 72], ['ball', 56, 72]],
    [
      { id: 'DB', at: [50, 96], role: 'Backpedals then breaks', run: [[50, 107], [63, 97]] },
    ],
  ),
  build(
    {
      id: 'defense-zone-drop',
      name: 'Zone Drop to Cone',
      category: 'defense',
      ageBand: '8-10',
      minutes: 10,
      setup: [
        'Mark three zone spots with cones: a hook in the middle and a flat on each side.',
        'Three defenders start on a line 6 yards upfield of the drop spots.',
        'On the snap, each defender drops to a cone while turning the shoulders to follow the quarterback.',
        'The coach throws to one of the zones; the nearest defender breaks to the ball.',
      ],
      coachingPoints: [
        'Drop to your spot first, then look for the ball and the nearest receiver.',
        'Keep your eyes on the quarterback; the throw tells you where to go.',
        'Communicate: call out "ball" or "I got it" as the throw is released.',
      ],
    },
    [['cone', 38, 88], ['cone', 12, 90], ['cone', 88, 90], ['coach', 50, 126], ['ball', 56, 126]],
    [
      { id: 'LB', at: [50, 104], role: 'Hook', run: [[46, 96], [38, 90]] },
      { id: 'CB1', at: [18, 104], role: 'Left flat', run: [[14, 98], [12, 92]] },
      { id: 'CB2', at: [82, 104], role: 'Right flat', run: [[86, 98], [88, 92]] },
    ],
  ),

  // --------------------------------------------------------------- warm-up / conditioning
  build(
    {
      id: 'warmup-relay-race',
      name: 'Relay Race',
      category: 'warmup',
      ageBand: 'all',
      minutes: 8,
      setup: [
        'Split the group into two teams and line each team up behind a start cone.',
        'Place a turn cone 24 yards up the field in front of each team.',
        'The first runner sprints to the turn cone, goes around it, and sprints back to tag the next runner.',
        'First team to finish with everyone back in line wins. Change the movement (skip, shuffle, backpedal) each round.',
      ],
      coachingPoints: [
        'Turn tight around the cone and use the outside arm to push off.',
        'Tag with a clear hand slap so the next runner is ready before leaving.',
        'Cheer for your team: loud encouragement counts toward the win.',
      ],
    },
    [['cone', 30, 114], ['cone', 70, 114], ['cone', 30, 66], ['cone', 70, 66]],
    [
      { id: 'A1', at: [28, 112], role: 'Team A runner', run: [[28, 68], [33, 66], [33, 112]] },
      { id: 'A2', at: [30, 122], role: 'Team A, waiting' },
      { id: 'B1', at: [68, 112], role: 'Team B runner', run: [[68, 68], [73, 66], [73, 112]] },
      { id: 'B2', at: [70, 122], role: 'Team B, waiting' },
    ],
  ),
  build(
    {
      id: 'warmup-sharks-and-minnows',
      name: 'Sharks and Minnows',
      category: 'warmup',
      ageBand: '5-7',
      minutes: 8,
      extraGear: ['whistle'],
      setup: [
        'Mark a rectangle with four corner cones, about 20 yards by 30 yards.',
        'One or two players are sharks in the middle, each wearing a belt with flags; the rest are minnows on one end line, also wearing flags.',
        'On the whistle, minnows run to the other end line while sharks try to pull their flags.',
        'A minnow whose flag is pulled becomes a shark. Play until one minnow is left.',
      ],
      coachingPoints: [
        'Minnows: dodge, fake, and change speeds; do not run in a straight line.',
        'Sharks: stay low and aim at the flag, not the arms.',
        'Everyone hands any pulled flag back right away so the game keeps moving.',
      ],
    },
    [['cone', 12, 48], ['cone', 88, 48], ['cone', 12, 112], ['cone', 88, 112]],
    [
      { id: 'S', at: [50, 80], role: 'Shark', run: [[40, 72], [56, 66], [48, 58]] },
      { id: 'M1', at: [24, 108], role: 'Minnow', run: [[24, 54]] },
      { id: 'M2', at: [42, 108], role: 'Minnow', run: [[46, 54]] },
      { id: 'M3', at: [58, 108], role: 'Minnow', run: [[52, 58]] },
      { id: 'M4', at: [76, 108], role: 'Minnow', run: [[76, 54]] },
    ],
  ),
];

export function getSeedDrill(id: string): Drill | undefined {
  return SEED_DRILLS.find((d) => d.id === id);
}
