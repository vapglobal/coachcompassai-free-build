import XCTest
@testable import EWWatchCore

final class EWWatchCoreTests: XCTestCase {
    let config = """
    {"schema": 1, "title": "CoachCompass", "accent": "#F2B33D", "link_host": "coachcompass.engineware.ai",
     "actions": [{"id": "log.gain", "label": "Gain", "icon": "arrow.up",
                  "input": {"label": "Yards", "min": 1, "max": 50, "start": 5}},
                 {"id": "log.td", "label": "TD", "haptic": "success"}],
     "timer": {"enabled": true, "presets_seconds": [25, 40], "warn_seconds": 10}}
    """

    func testConfigDecodesAndValidates() throws {
        let c = try WatchConfig.decode(Data(config.utf8))
        XCTAssertEqual(c.actions.count, 2)
        XCTAssertEqual(c.timer?.presetsSeconds, [25, 40])
        XCTAssertEqual(c.problems(), [])
    }

    func testConfigProblems() throws {
        var c = try WatchConfig.decode(Data(config.utf8))
        c.accent = "orange"
        c.actions.append(c.actions[0])
        c.timer?.presetsSeconds = [0]
        let p = c.problems()
        XCTAssertTrue(p.contains("accent must be #RRGGBB"))
        XCTAssertTrue(p.contains("duplicate action id log.gain"))
        XCTAssertTrue(p.contains("timer presets must be 1..3600 s"))
    }

    func testContextAlertsAndDisabled() {
        let a = WatchContext.decode(json: #"{"v":1,"alerts":[{"id":"r1","text":"No blitz","severity":"must"}],"disabled":["undo"]}"#)
        let b = WatchContext.decode(json: #"{"v":1,"alerts":[{"id":"r1","text":"No blitz"},{"id":"r2","text":"PAT"}]}"#)
        XCTAssertNotNil(a)
        XCTAssertEqual(a?.newAlerts(since: nil).map(\.id), ["r1"])
        XCTAssertEqual(b?.newAlerts(since: a).map(\.id), ["r2"])
        XCTAssertTrue(a!.isDisabled("undo"))
        XCTAssertNil(WatchContext.decode(json: #"{"v":2}"#))
        XCTAssertNil(WatchContext.decode(json: "not json"))
    }

    func testEnvelopeRoundTrip() {
        let e = WatchActionEnvelope(action: "log.gain", value: 7, id: "x", at: Date(timeIntervalSince1970: 10))
        XCTAssertEqual(WatchActionEnvelope.decode(json: e.json()), e)
    }

    func testDelivery() {
        XCTAssertEqual(WatchRouting.delivery(queue: nil, reachable: true), .live)
        XCTAssertEqual(WatchRouting.delivery(queue: nil, reachable: false), .unavailable)
        XCTAssertEqual(WatchRouting.delivery(queue: true, reachable: false), .queued)
    }

    func testNotificationRouteOnlyOwnHostHttps() {
        let info: [AnyHashable: Any] = ["cc": ["signals": [
            "snooze": "https://coachcompass.engineware.ai/s/abc",
            "evil": "https://example.com/s/abc",
            "plain": "http://coachcompass.engineware.ai/s/abc",
        ]]]
        let host = "coachcompass.engineware.ai"
        let ok = ["snooze", "evil", "plain", "missing"]
        XCTAssertEqual(WatchRouting.notificationRoute(actionId: "snooze", userInfo: info, linkHost: host, allowed: ok),
                       .signedLink(URL(string: "https://coachcompass.engineware.ai/s/abc")!))
        XCTAssertEqual(WatchRouting.notificationRoute(actionId: "evil", userInfo: info, linkHost: host, allowed: ok), .forward)
        XCTAssertEqual(WatchRouting.notificationRoute(actionId: "plain", userInfo: info, linkHost: host, allowed: ok), .forward)
        XCTAssertEqual(WatchRouting.notificationRoute(actionId: "missing", userInfo: info, linkHost: host, allowed: ok), .forward)
        XCTAssertEqual(WatchRouting.notificationRoute(actionId: "snooze", userInfo: info, linkHost: nil, allowed: ok), .forward)
        // Not allow-listed (e.g. a preview-first approve): always the phone.
        XCTAssertEqual(WatchRouting.notificationRoute(actionId: "snooze", userInfo: info, linkHost: host), .forward)
        XCTAssertEqual(WatchRouting.notificationRoute(actionId: "snooze", userInfo: info, linkHost: host, allowed: ["done"]), .forward)
    }

    func testOlderContextNeverWins() {
        let newer = WatchContext.decode(json: #"{"v":1,"updated":20}"#)
        let older = WatchContext.decode(json: #"{"v":1,"updated":10}"#)
        XCTAssertTrue(older!.isOlder(than: newer))
        XCTAssertFalse(newer!.isOlder(than: older))
        XCTAssertFalse(older!.isOlder(than: nil))
    }

    func testTimerCue() {
        XCTAssertEqual(WatchRouting.timerCue(remaining: 10, warnSeconds: 10), .warn)
        XCTAssertEqual(WatchRouting.timerCue(remaining: 9, warnSeconds: 10), .none)
        XCTAssertEqual(WatchRouting.timerCue(remaining: 0, warnSeconds: 10), .done)
    }

    // MARK: kit 1.3.0 - modules, live-only actions, lock, honest replies

    let moduleConfig = """
    {"schema": 1, "title": "CoachCompass",
     "actions": [{"id": "log.td", "label": "TD", "live": true},
                 {"id": "nav.gameday", "label": "Open Game Day"},
                 {"id": "nav.roster", "label": "Roster"}],
     "modules": [{"id": "team", "label": "Team", "actions": ["nav.roster"]},
                 {"id": "gameday", "label": "Game Day", "lockable": true, "timer": true,
                  "actions": ["log.td", "nav.gameday", "nav.gone"]}],
     "timer": {"enabled": true, "presets_seconds": [25]}}
    """

    func testModulesResolveAndValidate() throws {
        let c = try WatchConfig.decode(Data(moduleConfig.utf8))
        XCTAssertTrue(c.hasModules)
        XCTAssertEqual(c.resolvedModules().map(\.id), ["team", "gameday"])
        let game = c.resolvedModules()[1]
        XCTAssertEqual(c.actions(in: game).map(\.id), ["log.td", "nav.gameday"])
        XCTAssertEqual(c.problems(), ["module gameday names unknown action nav.gone"])
    }

    func testNoModulesIsOneImplicitModule() throws {
        let c = try WatchConfig.decode(Data(config.utf8))
        XCTAssertFalse(c.hasModules)
        let only = c.resolvedModules()
        XCTAssertEqual(only.count, 1)
        XCTAssertEqual(c.actions(in: only[0]).map(\.id), ["log.gain", "log.td"])
        XCTAssertEqual(only[0].timer, true)
    }

    func testLiveActionNeedsLiveModule() throws {
        let c = try WatchConfig.decode(Data(moduleConfig.utf8))
        let td = c.actions[0], open = c.actions[1]
        let idle = WatchContext.decode(json: #"{"v":1}"#)!.moduleView("gameday", implicit: false)
        XCTAssertFalse(idle.allows(td))
        XCTAssertTrue(idle.allows(open))
        let live = WatchContext.decode(json: #"{"v":1,"modules":{"gameday":{"active":true,"disabled":["nav.gameday"]}}}"#)!
            .moduleView("gameday", implicit: false)
        XCTAssertTrue(live.allows(td))
        XCTAssertFalse(live.allows(open))
        // An app without modules keeps the 1.2 meaning of the top-level fields.
        let legacy = WatchContext.decode(json: #"{"v":1,"active":true,"headline":"1st & 10","disabled":["log.td"]}"#)!
            .moduleView("main", implicit: true)
        XCTAssertEqual(legacy.headline, "1st & 10")
        XCTAssertFalse(legacy.allows(td))
    }

    func testLockOnlyLockableModulesAndLiveFirst() throws {
        let mods = try WatchConfig.decode(Data(moduleConfig.utf8)).resolvedModules()
        XCTAssertEqual(WatchLock.resolve("gameday", in: mods)?.id, "gameday")
        XCTAssertNil(WatchLock.resolve("team", in: mods))
        XCTAssertNil(WatchLock.resolve("gone", in: mods))
        XCTAssertNil(WatchLock.resolve(nil, in: mods))
        let ctx = WatchContext.decode(json: #"{"v":1,"modules":{"gameday":{"active":true}}}"#)
        XCTAssertEqual(WatchLock.menuOrder(mods, context: ctx).map(\.id), ["gameday", "team"])
        XCTAssertEqual(WatchLock.menuOrder(mods, context: nil).map(\.id), ["team", "gameday"])
    }

    func testReply() {
        XCTAssertEqual(WatchReply.from(["ok": true, "message": "Sent"]), WatchReply(ok: true, message: "Sent"))
        XCTAssertEqual(WatchReply.from(["message": "Sent"]).ok, true)
        XCTAssertEqual(WatchReply.from(["ok": false]), WatchReply(ok: false, message: "Not done"))
        XCTAssertEqual(WatchReply.from([:]), WatchReply(ok: true, message: "Done"))
    }

    // MARK: complications (kit 1.4.0)

    let faceConfig = """
    {"schema": 1, "title": "CoachCompass",
     "actions": [{"id": "log.gain", "label": "Gain", "input": {"label": "Yards", "min": 1, "max": 50, "start": 5}},
                 {"id": "nav.roster", "label": "Roster"}],
     "modules": [{"id": "team", "label": "Team", "actions": ["nav.roster"]},
                 {"id": "gameday", "label": "Game Day", "lockable": true, "actions": ["log.gain"]}],
     "complications": {"signal": {"module": "gameday", "tile": "score"},
                       "quick_record": {"label": "Log play", "module": "gameday", "action": "log.gain"}}}
    """

    func testComplicationConfigValidates() throws {
        var c = try WatchConfig.decode(Data(faceConfig.utf8))
        XCTAssertEqual(c.problems(), [])
        XCTAssertEqual(try WatchConfig.decode(Data(config.utf8)).complicationProblems(), [])
        c.complications?.signal?.module = "gone"
        c.complications?.quickRecord?.action = "nav.roster"
        XCTAssertEqual(c.problems(), ["complications.signal names unknown module gone",
                                      "complications.quick_record names unknown action nav.roster"])
        c.complications = WatchComplicationsSpec(signal: nil, quickRecord: nil)
        XCTAssertEqual(c.problems(), ["complications needs signal or quick_record"])
    }

    func testSnapshotOnlyFromDeclaredSignal() throws {
        let c = try WatchConfig.decode(Data(faceConfig.utf8))
        let now = Date(timeIntervalSince1970: 1_000_000)
        let live = WatchContext.decode(json: """
        {"v":1,"modules":{"gameday":{"active":true,"headline":"Home 21 - 14 Away","sub":"3rd and 4",
          "tiles":[{"key":"down","label":"Down","value":"3rd"},{"key":"score","label":"Score","value":"21-14"}]},
          "team":{"active":true,"headline":"Roster secret"}}}
        """)
        let snap = WatchComplicationSnapshot.make(config: c, context: live, now: now)
        XCTAssertEqual(snap?.active, true)
        XCTAssertEqual(snap?.value, "21-14")
        XCTAssertEqual(snap?.label, "Score")
        XCTAssertEqual(snap?.headline, "Home 21 - 14 Away")
        XCTAssertEqual(WatchComplicationSnapshot.decode(json: snap!.json()), snap)
        XCTAssertFalse(snap!.json().contains("Roster secret"))
        // Not live, nothing sent yet: the face falls back to its icon.
        let idle = WatchContext.decode(json: #"{"v":1,"modules":{"gameday":{"active":false,"headline":"Old"}}}"#)
        XCTAssertEqual(WatchComplicationSnapshot.make(config: c, context: idle, now: now)?.active, false)
        XCTAssertNil(WatchComplicationSnapshot.make(config: c, context: idle, now: now)?.headline)
        XCTAssertEqual(WatchComplicationSnapshot.make(config: c, context: nil, now: now)?.active, false)
        // No signal declared: nothing is ever stored for the face.
        var launcher = c
        launcher.complications?.signal = nil
        XCTAssertNil(WatchComplicationSnapshot.make(config: launcher, context: live, now: now))
        XCTAssertNil(WatchComplicationSnapshot.make(config: try WatchConfig.decode(Data(config.utf8)), context: live, now: now))
    }

    func testSnapshotGoesStaleAndClips() throws {
        let c = try WatchConfig.decode(Data(faceConfig.utf8))
        let now = Date(timeIntervalSince1970: 1_000_000)
        let long = String(repeating: "x", count: 200)
        let ctx = WatchContext.decode(json: #"{"v":1,"modules":{"gameday":{"active":true,"headline":"\#(long)"}}}"#)
        let snap = WatchComplicationSnapshot.make(config: c, context: ctx, now: now)!
        XCTAssertEqual(snap.headline?.count, 40)
        XCTAssertTrue(snap.isFresh(at: now.addingTimeInterval(60), for: c))
        XCTAssertFalse(snap.isFresh(at: now.addingTimeInterval(WatchComplicationSnapshot.staleAfter + 1), for: c))
        XCTAssertNil(WatchComplicationSnapshot.decode(json: #"{"v":2,"source":"gameday|score","updated":1,"active":true}"#))
        XCTAssertNil(WatchComplicationSnapshot.decode(json: #"{"v":1,"updated":1,"active":true}"#))
    }

    func testStoredValueNeverOutlivesAChangedSignal() throws {
        let c = try WatchConfig.decode(Data(faceConfig.utf8))
        let now = Date(timeIntervalSince1970: 1_000_000)
        let ctx = WatchContext.decode(json: #"{"v":1,"modules":{"gameday":{"active":true,"headline":"Home 21"}}}"#)
        let stored = WatchComplicationSnapshot.make(config: c, context: ctx, now: now)!
        XCTAssertEqual(stored.source, "gameday|score")
        // An app update points the signal at another module or tile, or drops it: the old value is not shown.
        var moved = c
        moved.complications?.signal?.module = "team"
        XCTAssertFalse(stored.isFresh(at: now, for: moved))
        var retiled = c
        retiled.complications?.signal?.tile = "down"
        XCTAssertFalse(stored.isFresh(at: now, for: retiled))
        var dropped = c
        dropped.complications?.signal = nil
        XCTAssertFalse(stored.isFresh(at: now, for: dropped))
        XCTAssertTrue(stored.isFresh(at: now, for: c))
        // No module named: the signal is the first module. Reordering the modules changes the source, so a value
        // stored from the old first module is not shown for the new one.
        var first = c
        first.complications?.signal = WatchSignalSpec(module: nil, tile: "score", icon: nil)
        XCTAssertEqual(WatchComplicationSnapshot.sourceKey(first), "team|score")
        let fromTeam = WatchComplicationSnapshot(source: "team|score", updated: now.timeIntervalSince1970, active: true,
                                                 value: "7")
        XCTAssertTrue(fromTeam.isFresh(at: now, for: first))
        var reordered = first
        reordered.modules = Array((first.modules ?? []).reversed())
        XCTAssertEqual(WatchComplicationSnapshot.sourceKey(reordered), "gameday|score")
        XCTAssertFalse(fromTeam.isFresh(at: now, for: reordered))
    }

    func testPagesAndRecordFallBackToNow() throws {
        let c = try WatchConfig.decode(Data(faceConfig.utf8))
        let game = c.resolvedModules()[1]
        XCTAssertEqual(c.pages(in: game), ["now", "actions"])
        let timed = WatchModuleSpec(id: "t", label: "T", timer: true, cards: true)
        XCTAssertEqual(c.pages(in: timed), ["now", "cards"])
        // A record module without actions has no actions page: the tap lands on Now, never on a missing tab.
        var empty = c
        empty.modules = [WatchModuleSpec(id: "bare", label: "Bare")]
        empty.complications = WatchComplicationsSpec(signal: nil, quickRecord: WatchQuickRecordSpec(module: "bare"))
        XCTAssertEqual(WatchDeepLink.resolve(WatchDeepLink.recordURL, config: empty), WatchRoute(module: "bare", page: "now"))
        // An app whose wrist only has cards (approve, reply): record lands on the cards page.
        var cardsOnly = c
        cardsOnly.modules = [WatchModuleSpec(id: "inbox", label: "Inbox", cards: true)]
        cardsOnly.complications = WatchComplicationsSpec(signal: nil, quickRecord: WatchQuickRecordSpec(label: "Cards"))
        XCTAssertEqual(WatchDeepLink.resolve(WatchDeepLink.recordURL, config: cardsOnly), WatchRoute(module: "inbox", page: "cards"))
    }

    func testDeepLinksResolveFromConfigOnly() throws {
        let c = try WatchConfig.decode(Data(faceConfig.utf8))
        XCTAssertEqual(WatchDeepLink.resolve(WatchDeepLink.signalURL, config: c), WatchRoute(module: "gameday", page: "now"))
        XCTAssertEqual(WatchDeepLink.resolve(WatchDeepLink.recordURL, config: c),
                       WatchRoute(module: "gameday", page: "actions", action: "log.gain"))
        XCTAssertNil(WatchDeepLink.resolve(URL(string: "ewwatch://module/team")!, config: c))
        XCTAssertNil(WatchDeepLink.resolve(URL(string: "https://signal")!, config: c))
        // No complications block: the links still land on the first module, never outside the app's own modules.
        let plain = try WatchConfig.decode(Data(config.utf8))
        XCTAssertEqual(WatchDeepLink.resolve(WatchDeepLink.recordURL, config: plain), WatchRoute(module: "main", page: "actions"))
        var gone = c
        gone.complications?.signal?.module = "gone"
        XCTAssertNil(WatchDeepLink.resolve(WatchDeepLink.signalURL, config: gone))
    }
}
