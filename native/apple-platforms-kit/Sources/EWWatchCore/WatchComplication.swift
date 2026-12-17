// EngineWare Apple platforms kit - watch face complications, pure rules (kit 1.4.0). Shared by the watch app,
// the WidgetKit extension and `swift test`. Vendored; never edit a copy.
import Foundation

// MARK: - Config (watch_config.json "complications")

/// The top signal the face shows: one module's headline and one of its tiles.
public struct WatchSignalSpec: Codable, Equatable {
    /// Module whose state feeds the face. Default: the first module.
    public var module: String?
    /// Tile key shown as the short value. Default: the module's first tile.
    public var tile: String?
    public var icon: String?
}

/// The quick-record complication: one tap on the face opens the watch app straight into recording.
public struct WatchQuickRecordSpec: Codable, Equatable {
    public var label: String?
    public var icon: String?
    /// Module that records. Default: the first module.
    public var module: String?
    /// Optional action opened directly (an action with a number input opens on its crown entry).
    public var action: String?
}

/// Absent: the app ships no complication extension. `signal` absent: nothing from the phone ever reaches the face
/// (the complications are launchers only).
public struct WatchComplicationsSpec: Codable, Equatable {
    public var signal: WatchSignalSpec?
    public var quickRecord: WatchQuickRecordSpec?

    enum CodingKeys: String, CodingKey {
        case signal
        case quickRecord = "quick_record"
    }
}

// MARK: - Snapshot (watch app -> complication extension)

/// The few short strings the face may show. Built only from the context the iPhone already sanitised.
public struct WatchComplicationSnapshot: Codable, Equatable {
    public var v: Int
    /// The signal this was built from ("module|tile"). The face shows a stored value only while the app's
    /// config still declares the same signal, so a value never outlives a change of module or tile.
    public var source: String
    public var updated: Double
    public var active: Bool
    public var value: String?
    public var label: String?
    public var headline: String?
    public var sub: String?

    /// A face must not show an old score as if it were live: after this the complication falls back to its icon.
    public static let staleAfter: TimeInterval = 3 * 3600

    public init(source: String, updated: Double, active: Bool, value: String? = nil, label: String? = nil,
                headline: String? = nil, sub: String? = nil) {
        self.v = 1
        self.source = source
        self.updated = updated
        self.active = active
        self.value = value
        self.label = label
        self.headline = headline
        self.sub = sub
    }

    /// nil when the app declared no signal: then nothing is stored for the face at all.
    public static func make(config: WatchConfig, context: WatchContext?, now: Date = Date()) -> WatchComplicationSnapshot? {
        guard let signal = config.complications?.signal, let source = sourceKey(config) else { return nil }
        let stamp = now.timeIntervalSince1970
        let modules = config.resolvedModules()
        guard let context = context,
              let module = modules.first(where: { $0.id == signal.module }) ?? (signal.module == nil ? modules.first : nil)
        else { return WatchComplicationSnapshot(source: source, updated: stamp, active: false) }
        let view = context.moduleView(module.id, implicit: !config.hasModules)
        let tiles = view.tiles ?? []
        let tile = tiles.first(where: { $0.key == signal.tile }) ?? (signal.tile == nil ? tiles.first : nil)
        let live = view.active != false && (view.headline != nil || tile != nil)
        guard live else { return WatchComplicationSnapshot(source: source, updated: stamp, active: false) }
        return WatchComplicationSnapshot(source: source, updated: stamp, active: true, value: clip(tile?.value, 12),
                                         label: clip(tile?.label, 16), headline: clip(view.headline, 40),
                                         sub: clip(view.sub, 60))
    }

    /// Identity of the declared signal: the module that really feeds it (named, or the first one) and the tile.
    /// nil when the app declares none.
    public static func sourceKey(_ config: WatchConfig) -> String? {
        guard let signal = config.complications?.signal else { return nil }
        let module = signal.module ?? config.resolvedModules().first?.id ?? ""
        return "\(module)|\(signal.tile ?? "")"
    }

    /// Showable now: live, not stale, and built from the signal this config declares.
    public func isFresh(at now: Date = Date(), for config: WatchConfig) -> Bool {
        active && source == WatchComplicationSnapshot.sourceKey(config)
            && now.timeIntervalSince1970 - updated < WatchComplicationSnapshot.staleAfter
            && now.timeIntervalSince1970 >= updated - 300
    }

    public func json() -> String {
        let data = (try? JSONEncoder().encode(self)) ?? Data()
        return String(data: data, encoding: .utf8) ?? "{}"
    }

    public static func decode(json: String) -> WatchComplicationSnapshot? {
        guard let data = json.data(using: .utf8),
              let snap = try? JSONDecoder().decode(WatchComplicationSnapshot.self, from: data),
              snap.v == 1 else { return nil }
        return snap
    }

    static func clip(_ s: String?, _ max: Int) -> String? {
        guard let s = s?.trimmingCharacters(in: .whitespacesAndNewlines), !s.isEmpty else { return nil }
        return s.count > max ? String(s.prefix(max)) : s
    }
}

// MARK: - Deep links (complication tap -> watch app)

/// Where a tap on the face lands inside the watch app.
public struct WatchRoute: Equatable, Identifiable {
    public var module: String
    /// "now", "actions", "cards" or "timer".
    public var page: String
    public var action: String?
    public var id: String { "\(module)|\(page)|\(action ?? "")" }

    public init(module: String, page: String, action: String? = nil) {
        self.module = module
        self.page = page
        self.action = action
    }
}

public extension WatchConfig {
    /// The pages a module shows, in order. A complication can only land on one of these.
    func pages(in module: WatchModuleSpec) -> [String] {
        var out = ["now"]
        if !actions(in: module).isEmpty { out.append("actions") }
        if module.cards == true { out.append("cards") }
        if module.timer == true, timer?.enabled == true { out.append("timer") }
        return out
    }
}

public enum WatchDeepLink {
    public static let scheme = "ewwatch"
    public static let signalURL = URL(string: "ewwatch://signal")!
    public static let recordURL = URL(string: "ewwatch://record")!

    /// The link carries no ids: the app resolves it from its own config, so a stale or forged link can only
    /// open a module the app really has.
    public static func resolve(_ url: URL, config: WatchConfig) -> WatchRoute? {
        guard url.scheme == scheme else { return nil }
        let modules = config.resolvedModules()
        func module(_ wanted: String?) -> WatchModuleSpec? {
            if let wanted = wanted { return modules.first { $0.id == wanted } }
            return modules.first
        }
        switch url.host {
        case "signal":
            guard let m = module(config.complications?.signal?.module) else { return nil }
            return WatchRoute(module: m.id, page: "now")
        case "record":
            let spec = config.complications?.quickRecord
            guard let m = module(spec?.module) else { return nil }
            let action = spec?.action.flatMap { id in config.actions(in: m).first { $0.id == id }?.id }
            // Record lands where the wrist acts: the actions grid, else the cards (approve, reply), else Now.
            let pages = config.pages(in: m)
            let page = pages.contains("actions") ? "actions" : (pages.contains("cards") ? "cards" : "now")
            return WatchRoute(module: m.id, page: page, action: action)
        default:
            return nil
        }
    }
}

public extension WatchConfig {
    /// Same rules as mycdb.appstore.apple_platforms_kit.config_problems (kept in lockstep by tests).
    func complicationProblems() -> [String] {
        guard let c = complications else { return [] }
        var out: [String] = []
        if c.signal == nil && c.quickRecord == nil { out.append("complications needs signal or quick_record") }
        let ids = Set(resolvedModules().map(\.id))
        if let m = c.signal?.module, !ids.contains(m) { out.append("complications.signal names unknown module \(m)") }
        if let m = c.quickRecord?.module, !ids.contains(m) { out.append("complications.quick_record names unknown module \(m)") }
        if let a = c.quickRecord?.action {
            let mods = resolvedModules()
            let module = mods.first { $0.id == c.quickRecord?.module } ?? (c.quickRecord?.module == nil ? mods.first : nil)
            let known = module.map { m in actions(in: m).contains { spec in spec.id == a } } ?? false
            if !known {
                out.append("complications.quick_record names unknown action \(a)")
            }
        }
        return out
    }
}
