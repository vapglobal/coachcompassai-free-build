// EngineWare Apple platforms kit - watch core (pure Foundation, shared by the watch app and `swift test`).
// One copy lives in the EngineWare platform kit (native/apple-platforms-kit); apps vendor it byte-identical
// (python -m mycdb.appstore.apple_platforms_kit --app <slug> --check). Never edit a vendored copy.
import Foundation

public let ewWatchKitVersion = "1.4.0"

// MARK: - Config (app-owned watch_config.json)

public struct WatchNumberInput: Codable, Equatable {
    public var label: String
    public var min: Double
    public var max: Double
    public var start: Double
    public var step: Double?
    public var unit: String?
}

public struct WatchActionSpec: Codable, Equatable, Identifiable {
    public var id: String
    public var label: String
    public var icon: String?
    public var haptic: String?
    /// true: queue with transferUserInfo when the phone is not reachable. false (default): live only.
    public var queue: Bool?
    public var confirm: Bool?
    public var input: WatchNumberInput?
    public var role: String?
    /// true: only usable while its module is live on the iPhone (game state). Default: usable whenever the
    /// iPhone is reachable (open a screen, start a timer).
    public var live: Bool?
}

public struct WatchTimerSpec: Codable, Equatable {
    public var enabled: Bool
    public var presetsSeconds: [Int]
    public var warnSeconds: Int?
    enum CodingKeys: String, CodingKey {
        case enabled
        case presetsSeconds = "presets_seconds"
        case warnSeconds = "warn_seconds"
    }
}

public struct WatchCardsSpec: Codable, Equatable {
    public var enabled: Bool
    public var title: String?
}

/// One screen group on the wrist (kit 1.3.0). The watch opens on the module menu; a lockable module (Game Day)
/// can be locked so the watch opens straight into it until unlocked.
public struct WatchModuleSpec: Codable, Equatable, Identifiable {
    public var id: String
    public var label: String
    public var icon: String?
    /// Action ids from the config's top-level actions, in the order shown.
    public var actions: [String]?
    public var lockable: Bool?
    public var timer: Bool?
    public var cards: Bool?
    public var emptyText: String?

    enum CodingKeys: String, CodingKey {
        case id, label, icon, actions, lockable, timer, cards
        case emptyText = "empty_text"
    }

    public init(id: String, label: String, icon: String? = nil, actions: [String]? = nil, lockable: Bool? = nil,
                timer: Bool? = nil, cards: Bool? = nil, emptyText: String? = nil) {
        self.id = id
        self.label = label
        self.icon = icon
        self.actions = actions
        self.lockable = lockable
        self.timer = timer
        self.cards = cards
        self.emptyText = emptyText
    }
}

public struct WatchConfig: Codable, Equatable {
    public var schema: Int
    public var title: String
    public var accent: String?
    public var linkHost: String?
    public var actions: [WatchActionSpec]
    public var timer: WatchTimerSpec?
    public var cards: WatchCardsSpec?
    public var emptyText: String?
    /// Notification action ids the watch may run itself through the push's signed link (GET, no preview).
    /// Anything not listed (foreground, preview, confirm, reply) is forwarded to the iPhone. Default: none.
    public var backgroundSignals: [String]?
    /// Kit 1.3.0: screen groups. Absent or empty: one implicit module with every action (the 1.2 layout).
    public var modules: [WatchModuleSpec]?
    /// Kit 1.4.0: watch face complications. Absent: the app ships no complication extension.
    public var complications: WatchComplicationsSpec?

    enum CodingKeys: String, CodingKey {
        case schema, title, accent, actions, timer, cards, modules, complications
        case linkHost = "link_host"
        case emptyText = "empty_text"
        case backgroundSignals = "background_signals"
    }

    /// True when the app declared its own modules (the wrist shows a module menu when there is more than one).
    public var hasModules: Bool { !(modules ?? []).isEmpty }

    /// The modules the wrist shows. Without declared modules: one module named after the app, holding every action.
    public func resolvedModules() -> [WatchModuleSpec] {
        if let mods = modules, !mods.isEmpty { return mods }
        return [WatchModuleSpec(id: "main", label: title, actions: actions.map(\.id), lockable: false,
                                timer: timer?.enabled, cards: cards?.enabled, emptyText: emptyText)]
    }

    /// The action specs a module shows, in its order; unknown ids are skipped.
    public func actions(in module: WatchModuleSpec) -> [WatchActionSpec] {
        var byId: [String: WatchActionSpec] = [:]
        for a in actions where byId[a.id] == nil { byId[a.id] = a }
        return (module.actions ?? []).compactMap { byId[$0] }
    }

    public static func decode(_ data: Data) throws -> WatchConfig {
        try JSONDecoder().decode(WatchConfig.self, from: data)
    }

    /// Same rules as mycdb.appstore.apple_platforms_kit.config_problems (kept in lockstep by tests).
    public func problems() -> [String] {
        var out: [String] = []
        if schema != 1 { out.append("schema must be 1") }
        if title.trimmingCharacters(in: .whitespaces).isEmpty { out.append("title is empty") }
        if let accent = accent, !WatchConfig.isHex(accent) { out.append("accent must be #RRGGBB") }
        if actions.count > (hasModules ? 48 : 12) { out.append(hasModules ? "at most 48 actions" : "at most 12 actions") }
        var seen = Set<String>()
        for a in actions {
            if a.id.isEmpty || a.label.isEmpty { out.append("action needs id and label") }
            if !seen.insert(a.id).inserted { out.append("duplicate action id \(a.id)") }
            if let i = a.input, !(i.min <= i.start && i.start <= i.max) { out.append("action \(a.id) input start outside min..max") }
        }
        if let mods = modules {
            if mods.count > 12 { out.append("at most 12 modules") }
            var ids = Set<String>()
            for m in mods {
                if m.id.isEmpty || m.label.isEmpty { out.append("module needs id and label") }
                if !ids.insert(m.id).inserted { out.append("duplicate module id \(m.id)") }
                let list = m.actions ?? []
                if list.count > 12 { out.append("module \(m.id) has more than 12 actions") }
                for aid in list where !seen.contains(aid) { out.append("module \(m.id) names unknown action \(aid)") }
            }
        }
        if let t = timer, t.enabled {
            if t.presetsSeconds.isEmpty { out.append("timer needs presets") }
            if t.presetsSeconds.contains(where: { $0 < 1 || $0 > 3600 }) { out.append("timer presets must be 1..3600 s") }
        }
        return out + complicationProblems()
    }

    static func isHex(_ s: String) -> Bool {
        s.count == 7 && s.hasPrefix("#") && s.dropFirst().allSatisfy { $0.isHexDigit }
    }
}

// MARK: - Context (phone -> watch, latest wins)

public struct WatchTile: Codable, Equatable, Identifiable {
    public var key: String
    public var label: String
    public var value: String
    public var id: String { key }
}

public struct WatchAlert: Codable, Equatable, Identifiable {
    public var id: String
    public var text: String
    public var severity: String?
    public var isMust: Bool { severity == "must" }
}

public struct WatchChoice: Codable, Equatable, Identifiable {
    public var id: String
    public var label: String
    public var destructive: Bool?
}

public struct WatchCard: Codable, Equatable, Identifiable {
    public var id: String
    public var title: String
    public var body: String?
    public var choices: [WatchChoice]
}

/// What one module shows right now (kit 1.3.0). Same fields as the top-level context, per module.
public struct WatchModuleContext: Codable, Equatable {
    public var active: Bool?
    public var headline: String?
    public var sub: String?
    public var tiles: [WatchTile]?
    public var disabled: [String]?

    public init(active: Bool? = nil, headline: String? = nil, sub: String? = nil, tiles: [WatchTile]? = nil,
                disabled: [String]? = nil) {
        self.active = active
        self.headline = headline
        self.sub = sub
        self.tiles = tiles
        self.disabled = disabled
    }

    /// An action is tappable unless the app disabled it, and a live-only action also needs its module live.
    public func allows(_ spec: WatchActionSpec) -> Bool {
        if (disabled ?? []).contains(spec.id) { return false }
        if spec.live == true { return active == true }
        return true
    }
}

public struct WatchContext: Codable, Equatable {
    public var v: Int
    public var updated: Double?
    public var active: Bool?
    public var headline: String?
    public var sub: String?
    public var tiles: [WatchTile]?
    public var alerts: [WatchAlert]?
    public var cards: [WatchCard]?
    /// Action ids the app cannot take right now (drawn dimmed, never sent).
    public var disabled: [String]?
    /// Kit 1.3.0: per-module state, keyed by module id.
    public var modules: [String: WatchModuleContext]?

    public init(v: Int = 1) { self.v = v }

    /// The state one module shows. An app without declared modules uses the top-level fields; a declared module
    /// the phone has not described is not live.
    public func moduleView(_ moduleId: String, implicit: Bool) -> WatchModuleContext {
        if let m = modules?[moduleId] { return m }
        if implicit { return WatchModuleContext(active: active, headline: headline, sub: sub, tiles: tiles, disabled: disabled) }
        return WatchModuleContext(active: false)
    }

    public static func decode(json: String) -> WatchContext? {
        guard let data = json.data(using: .utf8),
              let ctx = try? JSONDecoder().decode(WatchContext.self, from: data),
              ctx.v == 1 else { return nil }
        return ctx
    }

    /// Alerts that were not in the previous context: the ones that tap the wrist.
    public func newAlerts(since previous: WatchContext?) -> [WatchAlert] {
        let old = Set((previous?.alerts ?? []).map(\.id))
        return (alerts ?? []).filter { !old.contains($0.id) }
    }

    public func isDisabled(_ actionId: String) -> Bool { (disabled ?? []).contains(actionId) }

    /// WatchConnectivity may deliver an older application context after a newer message: never go back in time.
    public func isOlder(than current: WatchContext?) -> Bool {
        guard let mine = updated, let theirs = current?.updated else { return false }
        return mine < theirs
    }
}

// MARK: - Action envelope (watch -> phone)

public struct WatchActionEnvelope: Codable, Equatable {
    public var v: Int = 1
    public var id: String
    public var action: String
    public var value: Double?
    public var card: String?
    public var choice: String?
    /// For forwarded notification actions: the push's cc.click_url, so the phone opens the exact record.
    public var url: String?
    public var at: Double

    public init(action: String, value: Double? = nil, card: String? = nil, choice: String? = nil,
                url: String? = nil, id: String = UUID().uuidString, at: Date = Date()) {
        self.id = id
        self.action = action
        self.value = value
        self.card = card
        self.choice = choice
        self.url = url
        self.at = at.timeIntervalSince1970
    }

    public func json() -> String {
        let data = (try? JSONEncoder().encode(self)) ?? Data()
        return String(data: data, encoding: .utf8) ?? "{}"
    }

    public static func decode(json: String) -> WatchActionEnvelope? {
        guard let data = json.data(using: .utf8) else { return nil }
        return try? JSONDecoder().decode(WatchActionEnvelope.self, from: data)
    }
}

// MARK: - Phone reply (kit 1.3.0)

/// The iPhone answers a live tap with ok and a message once the app has actually handled it (or could not).
/// A reply without "ok" comes from a 1.1/1.2 phone plugin and counts as done.
public struct WatchReply: Equatable {
    public var ok: Bool
    public var message: String

    public init(ok: Bool, message: String) {
        self.ok = ok
        self.message = message
    }

    public static func from(_ reply: [String: Any]) -> WatchReply {
        let ok = (reply["ok"] as? Bool) ?? true
        let text = (reply["message"] as? String).flatMap { $0.isEmpty ? nil : $0 }
        return WatchReply(ok: ok, message: text ?? (ok ? "Done" : "Not done"))
    }
}

// MARK: - Module lock (kit 1.3.0)

public enum WatchLock {
    /// The module the wrist is locked to, if the stored id still names a lockable module.
    public static func resolve(_ lockedId: String?, in modules: [WatchModuleSpec]) -> WatchModuleSpec? {
        guard let id = lockedId else { return nil }
        return modules.first { $0.id == id && $0.lockable == true }
    }

    /// Menu order: live modules first, then the app's order.
    public static func menuOrder(_ modules: [WatchModuleSpec], context: WatchContext?) -> [WatchModuleSpec] {
        let live = Set(modules.filter { context?.modules?[$0.id]?.active == true }.map(\.id))
        return modules.filter { live.contains($0.id) } + modules.filter { !live.contains($0.id) }
    }
}

// MARK: - Routing rules

public enum WatchDelivery: Equatable {
    case live, queued, unavailable
}

public enum WatchRouting {
    /// Live actions (game state) must never arrive late; queued ones (approvals, notes) may.
    public static func delivery(queue: Bool?, reachable: Bool) -> WatchDelivery {
        if reachable { return .live }
        return (queue ?? false) ? .queued : .unavailable
    }

    public enum NotificationRoute: Equatable {
        case signedLink(URL)
        case forward
    }

    /// A notification action runs its signed link from the watch only when the app allow-listed the action as a
    /// background signal AND the link is https on the app's own link host. Everything else goes to the phone.
    public static func notificationRoute(actionId: String, userInfo: [AnyHashable: Any], linkHost: String?,
                                         allowed: [String]? = nil) -> NotificationRoute {
        guard (allowed ?? []).contains(actionId),
              let host = linkHost, !host.isEmpty,
              let cc = userInfo["cc"] as? [String: Any],
              let signals = cc["signals"] as? [String: Any],
              let raw = signals[actionId] as? String,
              let url = URL(string: raw),
              url.scheme == "https",
              url.host?.lowercased() == host.lowercased() else { return .forward }
        return .signedLink(url)
    }

    /// Timer: seconds left -> what the wrist should do this tick.
    public enum TimerCue: Equatable { case none, warn, done }

    public static func timerCue(remaining: Int, warnSeconds: Int?) -> TimerCue {
        if remaining <= 0 { return .done }
        if let w = warnSeconds, w > 0, remaining == w { return .warn }
        return .none
    }
}
