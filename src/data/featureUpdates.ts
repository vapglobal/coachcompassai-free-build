/**
 * Every "What's new" update a member can see, in one typed list. Adding an entry here is all it takes for the
 * update to appear as a card, in the notifications list, on the What's new page, as a guide and as a
 * lock-screen notification payload.
 *
 * Copy rules (checked by src/test/whatsNewRegistry.test.ts):
 *   - title: 6 words or fewer, plain words, no exclamation marks
 *   - benefit: one sentence, what the coach gets
 *   - howTo: 2 or 3 short lines, each starting with a plain verb
 *   - nothing about how the product is made, no product-team names, no release numbers
 *   - only say what the app really does today
 */

/** coach: head, co-head, assistant and temp coaches. parent: every other signed-in member. */
export type UpdateAudience = 'coach' | 'parent' | 'everyone';

/** app: only inside the iPhone app (the feature does not exist in a browser). */
export type UpdatePlatform = 'all' | 'app';

export interface TourStep {
  /** data-testid of the element to point at. A step whose element is not on screen is skipped. */
  target: string;
  /** One line. */
  tip: string;
}

export interface SocialPost {
  /** Short enough for X once the link and hashtags are added (checked by the tests). */
  text: string;
  hashtags: string[];
}

export interface FeatureUpdate {
  /** Stable, lowercase, hyphenated. Used in storage, links and analytics; never change it after release. */
  id: string;
  /** Day it reached members, YYYY-MM-DD. */
  date: string;
  /** App version it shipped in. */
  version: string;
  audience: UpdateAudience;
  platform: UpdatePlatform;
  title: string;
  benefit: string;
  howTo: string[];
  /** Where "Show me" goes. Must be a route in App.tsx. */
  route: string;
  /** Guide at /help/<helpSlug>. */
  helpSlug: string;
  tour?: TourStep[];
  social: SocialPost;
  /** Symbol shown on the lock-screen card. */
  pushIcon: string;
}

export const FEATURE_UPDATES: FeatureUpdate[] = [
  {
    id: 'top-bar-search',
    date: '2026-11-11',
    version: '2.4.3',
    audience: 'coach',
    platform: 'all',
    title: 'Search everything from the top bar',
    benefit: 'Find a drill, a practice plan, a player or a play from any screen without hunting through menus.',
    howTo: [
      'Tap the magnifying glass at the top of any page.',
      'Type a few letters, then use the tabs to narrow the results.',
      'Tap a result to go straight to it.',
    ],
    route: '/',
    helpSlug: 'search-from-the-top-bar',
    tour: [
      { target: 'global-search-button', tip: 'Search lives here on every page. Tap it and start typing.' },
    ],
    social: {
      text: 'New in CoachCompass: one search for everything. Drills, practice plans, players and plays, from any screen.',
      hashtags: ['#YouthSports', '#CoachingTools', '#FlagFootball'],
    },
    pushIcon: 'magnifyingglass',
  },
  {
    id: 'drills-and-practice-plans',
    date: '2026-11-11',
    version: '2.4.3',
    audience: 'coach',
    platform: 'all',
    title: 'Drills and practice plans, one page',
    benefit: 'Drills and practice plans now have their own page, so planning a practice starts in one tap.',
    howTo: [
      'Open Drills from the menu.',
      'Pick a drill to see it on the board and press play to watch it run.',
      'Tap Practice plans to put drills in order, set the minutes, then save or print.',
    ],
    route: '/drills',
    helpSlug: 'drills-and-practice-plans-page',
    tour: [
      { target: 'drill-title', tip: 'The drill you picked shows here. Open the library to choose another.' },
      { target: 'drill-animate-bar', tip: 'Press play to watch the drill run, and change the speed.' },
      { target: 'drills-open-plans', tip: 'Practice plans: put drills in order, set the minutes, save or print.' },
    ],
    social: {
      text: 'Plan practice in one place: pick drills, watch them run on the board, set the minutes and print.',
      hashtags: ['#PracticePlan', '#YouthCoach'],
    },
    pushIcon: 'figure.run',
  },
  {
    id: 'drill-board-upgrades',
    date: '2026-11-11',
    version: '2.4.3',
    audience: 'coach',
    platform: 'all',
    title: 'A sharper drill board',
    benefit: 'Draw a drill the way you would on a clipboard: connect cones, sketch with a pen and see real yards.',
    howTo: [
      'Tap Path, tap a player, then tap cones in order to connect them.',
      'Use the pen to sketch freehand, or make a path a dotted line.',
      'Open View for the whole field or a numbered yard grid, and go full screen to teach from it.',
    ],
    route: '/drills',
    helpSlug: 'drill-board-tools',
    tour: [
      { target: 'path-toggle', tip: 'Path: tap a player, then tap cones in order. The line connects them.' },
      { target: 'pen-toggle', tip: 'Pen: drag a finger on the turf to sketch freehand.' },
      { target: 'dashed-toggle', tip: 'Turn the selected path into a dotted line.' },
      { target: 'view-menu', tip: 'View: whole field, a numbered yard grid and marker size.' },
      { target: 'board-fullscreen', tip: 'Full screen hides everything but the board.' },
    ],
    social: {
      text: 'A sharper drill board: connect cones into a path, sketch with a pen and add a yard grid.',
      hashtags: ['#CoachingDrills', '#YouthFootball'],
    },
    pushIcon: 'pencil.and.outline',
  },
  {
    id: 'invite-with-qr',
    date: '2026-11-11',
    version: '2.4.3',
    audience: 'everyone',
    platform: 'all',
    title: 'Invite with a QR code',
    benefit: 'Bring coaches and families onto your team by letting them scan a code with their phone camera.',
    howTo: [
      'Open your account menu and choose Invite and share.',
      'Hold up the code for people to scan, or tap Copy link or Share.',
      'Approve each person on the Members page when they ask to join.',
    ],
    route: '/',
    helpSlug: 'invite-and-share-with-a-qr-code',
    tour: [
      { target: 'account-menu', tip: 'Open this menu and choose Invite and share to show your code.' },
    ],
    social: {
      text: 'One scan and they are on the team. Show your QR code at practice and families join from their phone.',
      hashtags: ['#TeamParents', '#YouthSports'],
    },
    pushIcon: 'qrcode',
  },
  {
    id: 'face-id-sign-in',
    date: '2026-11-11',
    version: '2.4.3',
    audience: 'everyone',
    platform: 'app',
    title: 'Face ID sign-in and quick unlock',
    benefit: 'Open the iPhone app with a glance instead of typing your password on the sideline.',
    howTo: [
      'In the iPhone app, open Settings, then Account.',
      'Turn on Face ID sign-in and quick unlock.',
      'Choose how soon the app locks after you close it, or leave the lock off.',
    ],
    route: '/settings?tab=account',
    helpSlug: 'face-id-sign-in-and-quick-unlock',
    tour: [
      { target: 'biometric-toggle', tip: 'Turn this on to open the app with a glance.' },
      { target: 'biometric-settings', tip: 'Choose how soon the app locks after you close it.' },
    ],
    social: {
      text: 'Sideline-ready: open CoachCompass on iPhone with Face ID. No password to type with a whistle in your hand.',
      hashtags: ['#CoachLife', '#YouthSports', '#GameDay'],
    },
    pushIcon: 'faceid',
  },
  {
    id: 'benchmark-recorder',
    date: '2026-11-11',
    version: '2.4.3',
    audience: 'coach',
    platform: 'all',
    title: 'Record benchmarks your way',
    benefit: 'Time any players on any test, add your own tests and record as many rounds as you like.',
    howTo: [
      'Open Benchmarks and tap Record results.',
      'Pick the players and one test, or add a test of your own.',
      'Type each result, tap + for another round, then save.',
    ],
    route: '/benchmarks',
    helpSlug: 'record-benchmark-results',
    tour: [
      { target: 'record-benchmarks', tip: 'Tap Record results, pick players and a test, then type the times.' },
    ],
    social: {
      text: 'Testing day, simplified: any players, any test or your own, and as many rounds as you like.',
      hashtags: ['#PlayerDevelopment', '#YouthSports'],
    },
    pushIcon: 'stopwatch.fill',
  },
];

/** Newest first; updates from the same day keep the order they have in the list above. */
export function featureUpdatesNewestFirst(list: FeatureUpdate[] = FEATURE_UPDATES): FeatureUpdate[] {
  return list
    .map((u, i) => ({ u, i }))
    .sort((a, b) => (a.u.date < b.u.date ? 1 : a.u.date > b.u.date ? -1 : a.i - b.i))
    .map((x) => x.u);
}

export function getFeatureUpdate(id: string | null | undefined): FeatureUpdate | undefined {
  return id ? FEATURE_UPDATES.find((u) => u.id === id) : undefined;
}
