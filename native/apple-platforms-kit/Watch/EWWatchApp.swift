// EngineWare Apple platforms kit - watch app entry, notifications and timer. Vendored; never edit a copy.
import Foundation
import SwiftUI
import UserNotifications
import WatchKit

@main
struct EWWatchApp: App {
    @WKApplicationDelegateAdaptor(EWWatchDelegate.self) var delegate
    @StateObject private var store = WatchStore.shared
    @StateObject private var timer = WatchTimer.shared

    var body: some Scene {
        WindowGroup {
            RootView()
                .environmentObject(store)
                .environmentObject(timer)
                .tint(store.accent)
        }
    }
}

final class EWWatchDelegate: NSObject, WKApplicationDelegate, UNUserNotificationCenterDelegate {
    func applicationDidFinishLaunching() {
        WatchStore.shared.activate()
        let center = UNUserNotificationCenter.current()
        center.delegate = self
        center.setNotificationCategories(NotificationCategories.load())
        center.requestAuthorization(options: [.alert, .sound]) { _, _ in }
    }

    // Timer notifications stay silent while the app is open (the timer view already tapped the wrist).
    func userNotificationCenter(_ center: UNUserNotificationCenter, willPresent notification: UNNotification,
                                withCompletionHandler completionHandler: @escaping (UNNotificationPresentationOptions) -> Void) {
        if notification.request.identifier.hasPrefix(WatchTimer.notificationPrefix) {
            completionHandler([])
        } else {
            completionHandler([.banner, .sound])
        }
    }

    func userNotificationCenter(_ center: UNUserNotificationCenter, didReceive response: UNNotificationResponse,
                                withCompletionHandler completionHandler: @escaping () -> Void) {
        let request = response.notification.request
        let info = request.content.userInfo
        let actionId = response.actionIdentifier
        if request.identifier.hasPrefix(WatchTimer.notificationPrefix) || actionId == UNNotificationDismissActionIdentifier {
            completionHandler()
            return
        }
        let linkHost = WatchStore.shared.config.linkHost
        let allowed = WatchStore.shared.config.backgroundSignals
        let clickURL = (info["cc"] as? [String: Any])?["click_url"] as? String
        if actionId != UNNotificationDefaultActionIdentifier,
           case .signedLink(let url) = WatchRouting.notificationRoute(actionId: actionId, userInfo: info, linkHost: linkHost, allowed: allowed) {
            var req = URLRequest(url: url)
            req.timeoutInterval = 8
            URLSession.shared.dataTask(with: req) { _, resp, _ in
                let ok = ((resp as? HTTPURLResponse)?.statusCode ?? 0) < 300 && resp != nil
                DispatchQueue.main.async {
                    WatchStore.shared.status = ok ? "Done" : "That did not go through. Try again on your iPhone."
                    Haptics.play(ok ? "success" : "failure")
                    completionHandler()
                }
            }.resume()
            return
        }
        let envelope = WatchActionEnvelope(action: "notification", card: request.content.categoryIdentifier,
                                           choice: actionId == UNNotificationDefaultActionIdentifier ? "open" : actionId,
                                           url: clickURL)
        DispatchQueue.main.async {
            WatchStore.shared.sendEnvelope(envelope, queue: true)
            completionHandler()
        }
    }
}

/// Registers the app's push categories (the same notification_categories.json the iPhone app ships) on the watch.
enum NotificationCategories {
    static func load() -> Set<UNNotificationCategory> {
        guard let url = Bundle.main.url(forResource: "notification_categories", withExtension: "json"),
              let data = try? Data(contentsOf: url),
              let root = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
              let categories = root["categories"] as? [[String: Any]] else { return [] }
        var out = Set<UNNotificationCategory>()
        for c in categories {
            guard let id = c["id"] as? String else { continue }
            let actions: [UNNotificationAction] = ((c["actions"] as? [[String: Any]]) ?? []).compactMap { a in
                guard let aid = a["id"] as? String, let title = a["title"] as? String else { return nil }
                var options: UNNotificationActionOptions = []
                for o in (a["options"] as? [String]) ?? [] {
                    switch o {
                    case "foreground": options.insert(.foreground)
                    case "destructive": options.insert(.destructive)
                    case "authenticationRequired": options.insert(.authenticationRequired)
                    default: break
                    }
                }
                return UNNotificationAction(identifier: aid, title: title, options: options)
            }
            out.insert(UNNotificationCategory(identifier: id, actions: actions, intentIdentifiers: [], options: []))
        }
        return out
    }
}

/// Stand-alone timer (play clock, quarters, drills). Counts from an end date so it is right after the wrist
/// drops; local notifications tap the wrist at the warning and at zero even when the app is suspended.
final class WatchTimer: ObservableObject {
    static let shared = WatchTimer()
    static let notificationPrefix = "ew.watch.timer."

    @Published private(set) var endDate: Date?
    @Published private(set) var preset: Int = 0
    private var ticker: Timer?
    private var lastCue = -1

    var running: Bool { endDate != nil }

    func remaining(at now: Date = Date()) -> Int {
        guard let end = endDate else { return preset }
        return max(0, Int(ceil(end.timeIntervalSince(now))))
    }

    func start(_ seconds: Int, warn: Int?) {
        stop()
        preset = seconds
        let end = Date().addingTimeInterval(TimeInterval(seconds))
        endDate = end
        Haptics.play("start")
        schedule(at: end, id: "done", body: "Time")
        if let w = warn, w > 0, w < seconds {
            schedule(at: end.addingTimeInterval(TimeInterval(-w)), id: "warn", body: "\(w) seconds left")
        }
        ticker = Timer.scheduledTimer(withTimeInterval: 0.25, repeats: true) { [weak self] _ in self?.tick(warn: warn) }
    }

    func stop() {
        ticker?.invalidate()
        ticker = nil
        endDate = nil
        lastCue = -1
        UNUserNotificationCenter.current().removePendingNotificationRequests(withIdentifiers: [
            Self.notificationPrefix + "done", Self.notificationPrefix + "warn",
        ])
    }

    private func tick(warn: Int?) {
        let left = remaining()
        guard left != lastCue else { return }
        lastCue = left
        switch WatchRouting.timerCue(remaining: left, warnSeconds: warn) {
        case .warn: Haptics.play("notification")
        case .done:
            Haptics.play("stop")
            stop()
        case .none: break
        }
    }

    private func schedule(at date: Date, id: String, body: String) {
        let content = UNMutableNotificationContent()
        content.title = WatchStore.shared.config.title
        content.body = body
        content.sound = .default
        let interval = max(1, date.timeIntervalSinceNow)
        let trigger = UNTimeIntervalNotificationTrigger(timeInterval: interval, repeats: false)
        UNUserNotificationCenter.current().add(UNNotificationRequest(identifier: Self.notificationPrefix + id, content: content, trigger: trigger))
    }
}
