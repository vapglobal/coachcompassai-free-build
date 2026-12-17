// EngineWare Apple platforms kit - watch side of the WatchConnectivity bridge. Vendored; never edit a copy.
import Foundation
import SwiftUI
import UserNotifications
import WatchConnectivity
import WatchKit
import WidgetKit

/// Kit 1.4.0: a page a complication tap asks the visible module to show.
struct WatchPageRequest: Equatable {
    let module: String
    let page: String
    let action: String?
    let seq: Int
}

final class WatchStore: NSObject, ObservableObject, WCSessionDelegate {
    static let shared = WatchStore()

    @Published private(set) var config: WatchConfig
    @Published private(set) var context: WatchContext?
    @Published private(set) var reachable = false
    @Published var status: String?
    @Published var banner: WatchAlert?
    /// Kit 1.3.0: the module the wrist is locked to (opens straight into it until unlocked). Kept across launches.
    @Published private(set) var lockedId: String?
    /// Kit 1.4.0: where a tap on a watch face complication lands (a module opened over the menu).
    @Published var route: WatchRoute?
    @Published private(set) var pageRequest: WatchPageRequest?

    private let cacheKey = "ew.watch.context"
    private let lockKey = "ew.watch.locked"

    override init() {
        config = WatchStore.loadConfig()
        super.init()
        if let cached = UserDefaults.standard.string(forKey: cacheKey) {
            context = WatchContext.decode(json: cached)
        }
        lockedId = UserDefaults.standard.string(forKey: lockKey)
    }

    // MARK: modules (kit 1.3.0)

    var modules: [WatchModuleSpec] { config.resolvedModules() }

    var lockedModule: WatchModuleSpec? { WatchLock.resolve(lockedId, in: modules) }

    /// What a module shows now; nil before the iPhone has sent anything.
    func moduleContext(_ module: WatchModuleSpec) -> WatchModuleContext? {
        context?.moduleView(module.id, implicit: !config.hasModules)
    }

    func lock(_ module: WatchModuleSpec) {
        guard module.lockable == true else { return }
        lockedId = module.id
        route = nil
        UserDefaults.standard.set(module.id, forKey: lockKey)
        status = "Locked to \(module.label)"
        Haptics.play("success")
    }

    func unlock() {
        lockedId = nil
        UserDefaults.standard.removeObject(forKey: lockKey)
        status = nil
        Haptics.play("click")
    }

    // MARK: complications (kit 1.4.0)

    /// A tap on the face. Locked: the wrist never leaves the locked module, only its own page opens.
    func open(_ url: URL) {
        guard let target = WatchDeepLink.resolve(url, config: config) else { return }
        if let locked = lockedModule {
            if target.module == locked.id {
                requestPage(target)
            } else {
                status = "Locked to \(locked.label)"
            }
            return
        }
        if modules.count == 1 {
            requestPage(target)
        } else {
            route = target
        }
    }

    private var requestSeq = 0

    private func requestPage(_ target: WatchRoute) {
        requestSeq += 1
        pageRequest = WatchPageRequest(module: target.module, page: target.page, action: target.action, seq: requestSeq)
    }

    /// The visible module took the request: it never replays on a later, ordinary navigation.
    func consume(_ request: WatchPageRequest) {
        if pageRequest == request { pageRequest = nil }
    }

    /// The number-input action a complication asked for, when the module can take it right now.
    func directSpec(_ actionId: String?, in module: WatchModuleSpec) -> WatchActionSpec? {
        guard let id = actionId,
              let spec = config.actions(in: module).first(where: { $0.id == id }),
              spec.input != nil,
              (moduleContext(module) ?? WatchModuleContext()).allows(spec) else { return nil }
        return spec
    }

    /// Writes the few strings the face may show (or removes them) and asks WidgetKit to redraw.
    private func publishComplication() {
        guard config.complications != nil else { return }
        let json = WatchComplicationSnapshot.make(config: config, context: context)?.json()
        // A failed write removes what was stored, so the face falls back to its icon; the watch app is not affected.
        WatchSharedStore.write(json)
        WidgetCenter.shared.reloadAllTimelines()
    }

    static func loadConfig() -> WatchConfig {
        if let url = Bundle.main.url(forResource: "watch_config", withExtension: "json"),
           let data = try? Data(contentsOf: url),
           let cfg = try? WatchConfig.decode(data) {
            return cfg
        }
        let fallback = #"{"schema":1,"title":"","actions":[]}"#
        return try! WatchConfig.decode(Data(fallback.utf8))
    }

    var accent: Color { Color(hex: config.accent) ?? .orange }

    func activate() {
        guard WCSession.isSupported() else { return }
        let session = WCSession.default
        session.delegate = self
        session.activate()
    }

    // MARK: sending

    func send(_ spec: WatchActionSpec, value: Double? = nil) {
        sendEnvelope(WatchActionEnvelope(action: spec.id, value: value), queue: spec.queue, haptic: spec.haptic)
    }

    func choose(card: WatchCard, choice: WatchChoice) {
        sendEnvelope(WatchActionEnvelope(action: "card.choice", card: card.id, choice: choice.id), queue: true, haptic: "success")
    }

    func sendEnvelope(_ envelope: WatchActionEnvelope, queue: Bool?, haptic: String? = nil) {
        let session = WCSession.default
        let isReachable = WCSession.isSupported() && session.activationState == .activated && session.isReachable
        let payload: [String: Any] = ["action": envelope.json()]
        switch WatchRouting.delivery(queue: queue, reachable: isReachable) {
        case .live:
            session.sendMessage(payload, replyHandler: { reply in
                // Kit 1.3.0: the phone answers only after the app handled the tap (or says why it could not).
                let answer = WatchReply.from(reply)
                DispatchQueue.main.async {
                    if !answer.ok && queue == true {
                        // Nothing on the phone took it yet: queue it; the app applies it once (ids are deduped).
                        session.transferUserInfo(payload)
                        self.status = "Queued for your iPhone"
                        Haptics.play("click")
                        return
                    }
                    self.status = answer.message
                    Haptics.play(answer.ok ? (haptic ?? "click") : "failure")
                }
            }, errorHandler: { _ in
                DispatchQueue.main.async {
                    if queue == true {
                        session.transferUserInfo(payload)
                        self.status = "Queued for your iPhone"
                    } else {
                        self.status = "Not sent: iPhone not reachable"
                        Haptics.play("failure")
                    }
                }
            })
        case .queued:
            session.transferUserInfo(payload)
            status = "Queued for your iPhone"
            Haptics.play("click")
        case .unavailable:
            status = "iPhone not reachable. Open \(config.title) on your iPhone."
            Haptics.play("failure")
        }
    }

    // MARK: receiving

    private func apply(_ json: String) {
        guard let next = WatchContext.decode(json: json), !next.isOlder(than: context) else { return }
        let fresh = next.newAlerts(since: context)
        context = next
        UserDefaults.standard.set(json, forKey: cacheKey)
        publishComplication()
        if let alert = fresh.first(where: { $0.isMust }) ?? fresh.first {
            banner = alert
            Haptics.play(alert.isMust ? "notification" : "click")
        }
    }

    func session(_ session: WCSession, activationDidCompleteWith activationState: WCSessionActivationState, error: Error?) {
        let ctx = session.receivedApplicationContext["ctx"] as? String
        let isReachable = session.isReachable
        DispatchQueue.main.async {
            self.reachable = isReachable
            if let ctx = ctx { self.apply(ctx) }
        }
    }

    func sessionReachabilityDidChange(_ session: WCSession) {
        let isReachable = session.isReachable
        DispatchQueue.main.async { self.reachable = isReachable }
    }

    func session(_ session: WCSession, didReceiveApplicationContext applicationContext: [String: Any]) {
        guard let ctx = applicationContext["ctx"] as? String else { return }
        DispatchQueue.main.async { self.apply(ctx) }
    }

    func session(_ session: WCSession, didReceiveMessage message: [String: Any]) {
        guard let ctx = message["ctx"] as? String else { return }
        DispatchQueue.main.async { self.apply(ctx) }
    }
}

enum Haptics {
    static func play(_ name: String) {
        let map: [String: WKHapticType] = [
            "success": .success, "failure": .failure, "notification": .notification, "click": .click,
            "start": .start, "stop": .stop, "up": .directionUp, "down": .directionDown, "retry": .retry,
        ]
        WKInterfaceDevice.current().play(map[name] ?? .click)
    }
}

extension Color {
    init?(hex: String?) {
        guard let hex = hex, hex.count == 7, hex.hasPrefix("#"), let v = UInt32(hex.dropFirst(), radix: 16) else { return nil }
        self.init(red: Double((v >> 16) & 0xFF) / 255, green: Double((v >> 8) & 0xFF) / 255, blue: Double(v & 0xFF) / 255)
    }
}
