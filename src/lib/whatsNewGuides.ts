/**
 * The guide behind each feature update, shown at /help/<slug>.
 *
 * The Help page first asks the help service for the guide (the same approved guides the assistant answers
 * from). These copies ship with the app so a guide always opens, even offline or before the service has it.
 * Each is under 150 words with numbered steps. The same text lives in
 * docs/implementations/whats-new-help-articles/ ready to be approved for the help service.
 */
import { FEATURE_UPDATES, featureUpdatesNewestFirst, type FeatureUpdate } from '@/data/featureUpdates';
import type { Article, ArticleCard } from '@/lib/supportApi';

interface GuideText { category: string; summary: string; body: string }

const GUIDES: Record<string, GuideText> = {
  'search-from-the-top-bar': {
    category: 'Getting around',
    summary: 'Find drills, practice plans, players, plays and pages from any screen.',
    body: [
      'Search is in the top bar on every page.',
      '',
      '1. Tap the **magnifying glass** at the top of the screen. On a keyboard, press **Ctrl K** (or **Cmd K** on a Mac).',
      '2. Type a few letters. Results appear as you type.',
      '3. Use the tabs to narrow the list: **Drills**, **Practice plans**, **Skills**, **Players**, **Playbook** or **Pages**. Each tab shows how many results it has.',
      '4. Tap a result to open it. A practice plan opens ready to edit.',
      '',
      'Search looks through your team\'s players and playbook, the drill library, your saved practice plans and the pages of the app.',
    ].join('\n'),
  },
  'drills-and-practice-plans-page': {
    category: 'Practice',
    summary: 'Drills and practice plans have their own page, one tap from the menu.',
    body: [
      'Drills and practice plans share one page.',
      '',
      '1. Open **Drills** from the top bar, or **Drills & practice plans** in the menu on a phone.',
      '2. Pick a drill from the library (on a phone, tap **Library** first). It appears on the board.',
      '3. Press **play** under the board to watch the drill run. Tap the speed to change it.',
      '4. Tap **Practice plans** to start a plan or open a saved one.',
      '5. Add drills, put them in order and set the minutes for each.',
      '6. Tap **Save plan**, or **Print practice plan** for a sheet to bring to the field.',
      '',
      'To draw your own drill, see [Draw on the drill board](/help/drill-board-tools).',
    ].join('\n'),
  },
  'drill-board-tools': {
    category: 'Practice',
    summary: 'Connect cones into a path, sketch with a pen, add a yard grid and go full screen.',
    body: [
      'Open **Drills**. The tools sit in the row above the board.',
      '',
      '1. Tap **Add** to place equipment: cones, flat disc cones, stand-up bags, sleds, yard markers and more.',
      '2. Tap **Path**, tap a player, then tap cones or turf in order. The line connects them. Tap **Path** again when done.',
      '3. With a path selected, tap the **dotted line** button to make it dotted.',
      '4. Tap the **pen** to sketch freehand with a finger.',
      '5. Open **View** to switch between **Fit the drill** and **Whole field**, and to turn on a numbered grid every 5 or 10 yards.',
      '6. Tap **Full screen** on the board to hide everything else.',
      '7. Open **More**, then **Save as...** to keep your drill.',
    ].join('\n'),
  },
  'invite-and-share-with-a-qr-code': {
    category: 'Team',
    summary: 'Let coaches and families join your team by scanning a code, or send them the link.',
    body: [
      '1. Tap your **account menu** (top right) and choose **Invite and share**. On a phone it is also at the bottom of the menu.',
      '2. Choose **Invite to my team** to bring someone onto your team, or **Share the app** to recommend CoachCompass.',
      '3. Hold up the **QR code** and have them scan it with their phone camera.',
      '4. Or tap **Copy link** or **Share** to send it by text or email.',
      '5. Open the menu beside Share to **Save QR image**, or **Print QR** on the web.',
      '',
      'People who join your team pick how they are part of it, and you approve each one on the **Members** page. See [Invite coaches and parents](/help/invite-coaches-and-parents).',
    ].join('\n'),
  },
  'face-id-sign-in-and-quick-unlock': {
    category: 'Account',
    summary: 'Open the iPhone app with Face ID or Touch ID instead of typing your password.',
    body: [
      'This is in the iPhone app. Your password is never saved on the phone.',
      '',
      '1. Open **Settings**, then the **Account** tab.',
      '2. Turn on **Face ID sign-in and quick unlock** (it says Touch ID on phones that use it).',
      '3. Under **Lock the app after it has been closed for**, choose **Immediately**, **1 minute**, **5 minutes** or **15 minutes**. Choose **Off** to use Face ID for signing in only.',
      '4. Next time you open the app, look at your phone to get in.',
      '',
      'Your phone\'s passcode also unlocks the app. To stop using it, turn the switch off; the saved sign-in is removed from the phone.',
    ].join('\n'),
  },
  'record-benchmark-results': {
    category: 'Players',
    summary: 'Record timed tests for any players, with your own tests and as many rounds as you like.',
    body: [
      '1. Open **Benchmarks** and tap **Record results**.',
      '2. Under **Players**, pick one or more players. You can search the list.',
      '3. Pick one **test**. Search the list, or tap the sort line to change its order.',
      '4. For a test that is not listed, add your own: give it a name and tap **Add test**.',
      '5. Type each player\'s result. Tap **+** beside a player for another round, or **Round for everyone** to add one to every row.',
      '6. Tap **Save**.',
      '',
      'Nothing is required. Skip any player or round and come back later to record another test.',
    ].join('\n'),
  },
};

const wordCount = (text: string): number => text.replace(/[*_`#[\]()]/g, ' ').split(/\s+/).filter(Boolean).length;

function toArticle(update: FeatureUpdate): Article | null {
  const g = GUIDES[update.helpSlug];
  if (!g) return null;
  return {
    slug: update.helpSlug, title: update.title, category: g.category, summary: g.summary,
    updated: update.date, version: update.version, verified_sha: '', body_md: g.body,
  };
}

/** The guide that ships with the app for this slug, or null when the slug is not a feature-update guide. */
export function featureGuide(slug: string | null | undefined): Article | null {
  const update = FEATURE_UPDATES.find((u) => u.helpSlug === slug);
  return update ? toArticle(update) : null;
}

/** Cards for the "New features" list on the Help page, newest first. */
export function featureGuideCards(): ArticleCard[] {
  return featureUpdatesNewestFirst()
    .map(toArticle)
    .filter((a): a is Article => a !== null)
    .map(({ slug, title, category, summary, updated, version }) => ({ slug, title, category, summary, updated, version }));
}

export const guideWordCount = (slug: string): number => wordCount(GUIDES[slug]?.body ?? '');
export const guideSlugs = (): string[] => Object.keys(GUIDES);
