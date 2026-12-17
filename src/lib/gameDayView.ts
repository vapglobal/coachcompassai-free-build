// Live Game Day has two screens on a phone.
//  - 'coach': for the coach running the game in the sun with one thumb. The field as large as it can be, one
//    End play bar with the countdown in it, one short row of actions, the voice recorder. Nothing to scroll.
//  - 'stats': for whoever keeps the statistics (an assistant, a parent). The result buttons, the score and
//    downs, the rotation, the history and the league rules are all out.
// The coach view is the default. The choice is remembered on the device.
export type GameDayView = 'coach' | 'stats';

const KEY = 'coachcompass:gameday-view:v1';

export function readGameDayView(): GameDayView {
  try { return localStorage.getItem(KEY) === 'stats' ? 'stats' : 'coach'; } catch { return 'coach'; }
}

export function saveGameDayView(v: GameDayView): void {
  try { localStorage.setItem(KEY, v); } catch { /* not remembered: the coach view opens next time */ }
}
