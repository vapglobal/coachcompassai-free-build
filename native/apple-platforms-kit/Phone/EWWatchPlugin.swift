// EngineWare Apple platforms kit - iPhone side: Capacitor plugin "EWWatch" over WatchConnectivity.
// JS: registerPlugin('EWWatch') -> updateContext({json}), status(), addListener('watchAction', ...).
// Kit 1.3.0: reply({id, ok, message}) answers a live tap once the app handled it.
// Registered by EWBridgeViewController (setup/watch_setup.rb points Main.storyboard at it). Vendored copy.
import Capacitor
import Foundation
import WatchConnectivity

@objc(EWWatchPlugin)
public class EWWatchPlugin: CAPPlugin, CAPBridgedPlugin, WCSessionDelegate {
    public let identifier = "EWWatchPlugin"
    public let jsName = "EWWatch"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "status", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "updateContext", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "reply", returnType: CAPPluginReturnPromise),
    ]

    /// Kit 1.3.0: live taps wait here (by envelope id) until the web app says it handled them. Main queue only.
    private var pendingReplies: [String: ([String: Any]) -> Void] = [:]
    /// The watch gives up on a reply after a few seconds; answer before it does.
    private static let replyTimeout: TimeInterval = 3

    override public func load() {
        guard WCSession.isSupported() else { return }
        WCSession.default.delegate = self
        WCSession.default.activate()
    }

    @objc func status(_ call: CAPPluginCall) {
        guard WCSession.isSupported() else {
            call.resolve(["supported": false, "paired": false, "installed": false, "reachable": false])
            return
        }
        let s = WCSession.default
        call.resolve([
            "supported": true,
            "activated": s.activationState == .activated,
            "paired": s.isPaired,
            "installed": s.isWatchAppInstalled,
            "reachable": s.isReachable,
        ])
    }

    /// Latest context wins (updateApplicationContext); also sent instantly when the watch is reachable.
    @objc func updateContext(_ call: CAPPluginCall) {
        guard let json = call.getString("json") else {
            call.reject("json is required")
            return
        }
        guard WCSession.isSupported(), WCSession.default.activationState == .activated else {
            call.resolve(["delivered": false, "reason": "watch session not active"])
            return
        }
        let s = WCSession.default
        guard s.isPaired, s.isWatchAppInstalled else {
            call.resolve(["delivered": false, "reason": "no watch app"])
            return
        }
        do {
            try s.updateApplicationContext(["ctx": json])
        } catch {
            call.reject("watch context not sent: \(error.localizedDescription)")
            return
        }
        if s.isReachable {
            s.sendMessage(["ctx": json], replyHandler: nil, errorHandler: nil)
        }
        call.resolve(["delivered": true, "reachable": s.isReachable])
    }

    // MARK: WCSessionDelegate

    public func session(_ session: WCSession, activationDidCompleteWith activationState: WCSessionActivationState, error: Error?) {}
    public func sessionDidBecomeInactive(_ session: WCSession) {}
    public func sessionDidDeactivate(_ session: WCSession) { session.activate() }

    public func sessionReachabilityDidChange(_ session: WCSession) {
        let reachable = session.isReachable
        DispatchQueue.main.async { self.notifyListeners("watchReachability", data: ["reachable": reachable]) }
    }

    /// Kit 1.3.0: answer the watch only once the app handled the tap (JS calls reply), or say it was not confirmed.
    public func session(_ session: WCSession, didReceiveMessage message: [String: Any], replyHandler: @escaping ([String: Any]) -> Void) {
        guard let json = message["action"] as? String, let id = Self.envelopeId(json) else {
            replyHandler(["ok": false, "message": "Not understood"])
            return
        }
        DispatchQueue.main.async {
            self.pendingReplies[id] = replyHandler
            self.notifyListeners("watchAction", data: ["json": json], retainUntilConsumed: true)
            DispatchQueue.main.asyncAfter(deadline: .now() + Self.replyTimeout) {
                if let waiting = self.pendingReplies.removeValue(forKey: id) {
                    waiting(["ok": false, "message": "Not confirmed. Open the app on your iPhone."])
                }
            }
        }
    }

    /// JS: reply({id, ok, message}) after handling a watch tap. Unknown or late ids are ignored.
    @objc func reply(_ call: CAPPluginCall) {
        let id = call.getString("id") ?? ""
        let ok = call.getBool("ok") ?? true
        let text = call.getString("message") ?? (ok ? "Done" : "Not done")
        DispatchQueue.main.async {
            let waiting = self.pendingReplies.removeValue(forKey: id)
            waiting?(["ok": ok, "message": String(text.prefix(80))])
            call.resolve(["delivered": waiting != nil])
        }
    }

    private static func envelopeId(_ json: String) -> String? {
        guard let data = json.data(using: .utf8),
              let obj = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
              let id = obj["id"] as? String, !id.isEmpty else { return nil }
        return id
    }

    public func session(_ session: WCSession, didReceiveMessage message: [String: Any]) {
        emit(message)
    }

    public func session(_ session: WCSession, didReceiveUserInfo userInfo: [String: Any]) {
        emit(userInfo)
    }

    private func emit(_ message: [String: Any]) {
        guard let json = message["action"] as? String else { return }
        // retainUntilConsumed: an action that wakes the app before the web layer listens is not lost.
        DispatchQueue.main.async { self.notifyListeners("watchAction", data: ["json": json], retainUntilConsumed: true) }
    }
}
