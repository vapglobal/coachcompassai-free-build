// Registers one UNNotificationCategory per CoachCompass push type (2026-10-02).
//
// Source of truth: the backend push catalog (hand-kept manifest mirroring mycdb.career.notify.apns (coach.* categories are built inline there)).
// notification_categories.json is exported from it by
// myc scripts/career/export_push_categories.py and bundled into the App target
// by fastlane/ios_push_setup.rb, which also inserts the register() call into
// the regenerated AppDelegate. Never hand-edit the JSON.
//
// iOS shows a category's actions on long-press. Without registration every
// push rendered with no custom actions — the bug this fixes.
//
// 2026-10-08: this is the ONLY registration. fastlane/ios_push_setup.rb replaces the
// stamp-ios-push.mjs registerCoachCompassNotificationActions() call with register(), and the
// manifest carries the generic ids the stamp used to register with the same action ids.
import Foundation
import UserNotifications

enum CCNotificationCategories {
    private struct Manifest: Decodable { let categories: [Category] }
    private struct Category: Decodable {
        let id: String
        let actions: [Action]
        let hiddenPreviewsBodyPlaceholder: String?
        let options: [String]?
    }
    private struct Action: Decodable {
        let id: String
        let title: String
        let icon: String?
        let options: [String]?
        let textInput: TextInput?
    }
    private struct TextInput: Decodable {
        let button: String
        let placeholder: String
    }

    static func register() {
        guard let url = Bundle.main.url(forResource: "notification_categories", withExtension: "json"),
              let data = try? Data(contentsOf: url),
              let manifest = try? JSONDecoder().decode(Manifest.self, from: data) else {
            NSLog("[CCNotificationCategories] manifest missing or unreadable")
            return
        }
        var categories = Set(manifest.categories.map(makeCategory))
        // Kit category on every app: the owner's release note (no buttons; the card carries the content).
        categories.insert(UNNotificationCategory(identifier: "EW_OWNER_UPDATE", actions: [], intentIdentifiers: [], options: []))
        // Merge with anything a plugin registered so neither side is clobbered.
        let center = UNUserNotificationCenter.current()
        center.getNotificationCategories { existing in
            let ours = Set(categories.map(\.identifier))
            center.setNotificationCategories(existing.filter { !ours.contains($0.identifier) }.union(categories))
        }
    }

    private static func makeCategory(_ c: Category) -> UNNotificationCategory {
        let actions = c.actions.map(makeAction)
        var options: UNNotificationCategoryOptions = []
        if c.options?.contains("customDismissAction") == true { options.insert(.customDismissAction) }
        if let placeholder = c.hiddenPreviewsBodyPlaceholder {
            return UNNotificationCategory(identifier: c.id, actions: actions, intentIdentifiers: [],
                                          hiddenPreviewsBodyPlaceholder: placeholder, options: options)
        }
        return UNNotificationCategory(identifier: c.id, actions: actions, intentIdentifiers: [], options: options)
    }

    private static func makeAction(_ a: Action) -> UNNotificationAction {
        var options: UNNotificationActionOptions = []
        let flags = Set(a.options ?? [])
        if flags.contains("foreground") { options.insert(.foreground) }
        if flags.contains("destructive") { options.insert(.destructive) }
        if flags.contains("authenticationRequired") { options.insert(.authenticationRequired) }
        // 2026-10-08: reply / request-changes actions take typed text on the lock screen.
        if let input = a.textInput {
            if #available(iOS 15.0, *), let icon = a.icon {
                return UNTextInputNotificationAction(identifier: a.id, title: a.title, options: options,
                                                     icon: UNNotificationActionIcon(systemImageName: icon),
                                                     textInputButtonTitle: input.button,
                                                     textInputPlaceholder: input.placeholder)
            }
            return UNTextInputNotificationAction(identifier: a.id, title: a.title, options: options,
                                                 textInputButtonTitle: input.button,
                                                 textInputPlaceholder: input.placeholder)
        }
        if #available(iOS 15.0, *), let icon = a.icon {
            return UNNotificationAction(identifier: a.id, title: a.title, options: options,
                                        icon: UNNotificationActionIcon(systemImageName: icon))
        }
        return UNNotificationAction(identifier: a.id, title: a.title, options: options)
    }
}
