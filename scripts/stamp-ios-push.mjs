import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const marker = '// CoachCompass push bridge';
const bridge = `
    ${marker}
    func application(_ application: UIApplication, didRegisterForRemoteNotificationsWithDeviceToken deviceToken: Data) {
        NotificationCenter.default.post(name: .capacitorDidRegisterForRemoteNotifications, object: deviceToken)
    }

    func application(_ application: UIApplication, didFailToRegisterForRemoteNotificationsWithError error: Error) {
        NotificationCenter.default.post(name: .capacitorDidFailToRegisterForRemoteNotifications, object: error)
    }

    private func registerCoachCompassNotificationActions() {
        let open = UNNotificationAction(identifier: "open_target", title: "Open CoachCompass", options: [.foreground])
        let viewLineup = UNNotificationAction(identifier: "view_lineup", title: "View Lineup", options: [.foreground])
        let dismiss = UNNotificationAction(identifier: "dismiss", title: "Dismiss", options: [.destructive])
        let snooze = UNNotificationAction(identifier: "snooze", title: "Snooze", options: [])
        let category = UNNotificationCategory(identifier: "cc.actionable", actions: [open, viewLineup, snooze, dismiss], intentIdentifiers: [], options: [])

        let approveLineup = UNNotificationAction(identifier: "approve_lineup", title: "Approve Lineup", options: [.foreground])
        let editRotation = UNNotificationAction(identifier: "edit_rotation", title: "Adjust Rotation", options: [.foreground])
        let lineupCategory = UNNotificationCategory(identifier: "coach.lineup", actions: [approveLineup, editRotation, snooze, dismiss], intentIdentifiers: [], options: [])

        let startGame = UNNotificationAction(identifier: "start_game", title: "Start Game Tracker", options: [.foreground])
        let whiteboard = UNNotificationAction(identifier: "whiteboard", title: "Open Whiteboard", options: [.foreground])
        let gameCategory = UNNotificationCategory(identifier: "coach.game_plan", actions: [startGame, whiteboard, snooze, dismiss], intentIdentifiers: [], options: [])

        let startPractice = UNNotificationAction(identifier: "start_practice", title: "Start Practice", options: [.foreground])
        let drills = UNNotificationAction(identifier: "drills", title: "View Drills", options: [.foreground])
        let practiceCategory = UNNotificationCategory(identifier: "coach.practice", actions: [startPractice, drills, snooze, dismiss], intentIdentifiers: [], options: [])

        let center = UNUserNotificationCenter.current()
        center.getNotificationCategories { existing in
            center.setNotificationCategories(existing.union([category, lineupCategory, gameCategory, practiceCategory]))
        }
    }
`;

export function stampIOSPush(source) {
  if (source.includes(marker)) {
    return source;
  }
  if (!/class AppDelegate\s*:\s*UIResponder,\s*UIApplicationDelegate/.test(source)) {
    throw new Error('Unsupported AppDelegate template');
  }
  const launch = /(func application\([^)]*didFinishLaunchingWithOptions[\s\S]*?\{)([\s\S]*?)(return true)/;
  if (!launch.test(source)) throw new Error('Launch callback not found');
  let result = source.replace(launch, '$1$2registerCoachCompassNotificationActions()\n        $3');
  if (!result.includes('import UserNotifications')) {
    result = result.replace('import UIKit', 'import UIKit\nimport UserNotifications');
  }
  const end = result.lastIndexOf('}');
  if (end < 0) throw new Error('AppDelegate closing brace not found');
  return `${result.slice(0, end)}${bridge}\n${result.slice(end)}`;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const path = process.argv[2] || 'ios/App/App/AppDelegate.swift';
  writeFileSync(path, stampIOSPush(readFileSync(path, 'utf8')));
  console.log('Verified native push token callbacks and action registration.');
}
