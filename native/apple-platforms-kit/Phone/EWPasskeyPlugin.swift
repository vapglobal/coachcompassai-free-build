// EngineWare Apple platforms kit - iPhone side: Capacitor plugin "EWPasskey" (passkeys through ASAuthorization).
// JS: web/ewPasskey.ts -> isAvailable(), create({json}), get({json}); json is the WebAuthn options JSON from the
// tenant's auth backend and the result is the WebAuthn response JSON the backend verifies.
// Needs the Associated Domains entitlement webcredentials:<relying party host> and the matching
// /.well-known/apple-app-site-association on that host (both stamped and checked by the global pipeline).
// Biometric checks are done by iOS; this code never sees biometric data, only the signed result.
// NOT YET WIRED: setup does not add this file to the App target and EWBridgeViewController does not register it
// until the pipeline turns passkeys on for an app. Vendored copy; never edit.
import AuthenticationServices
import Capacitor
import Foundation
import UIKit

@objc(EWPasskeyPlugin)
public class EWPasskeyPlugin: CAPPlugin, CAPBridgedPlugin, ASAuthorizationControllerDelegate,
    ASAuthorizationControllerPresentationContextProviding {
    public let identifier = "EWPasskeyPlugin"
    public let jsName = "EWPasskey"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "isAvailable", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "create", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "get", returnType: CAPPluginReturnPromise),
    ]

    private var pending: CAPPluginCall?

    @objc func isAvailable(_ call: CAPPluginCall) {
        if #available(iOS 16.0, *) { call.resolve(["available": true]) } else { call.resolve(["available": false]) }
    }

    @objc func create(_ call: CAPPluginCall) {
        guard #available(iOS 16.0, *) else { return call.reject("passkeys need iOS 16", "unsupported") }
        guard let o = Self.object(call.getString("json")),
              let rp = (o["rp"] as? [String: Any])?["id"] as? String,
              let user = o["user"] as? [String: Any],
              let userId = Self.b64u(user["id"] as? String),
              let name = user["name"] as? String,
              let challenge = Self.b64u(o["challenge"] as? String) else {
            return call.reject("bad passkey options", "failed")
        }
        guard begin(call) else { return }
        let provider = ASAuthorizationPlatformPublicKeyCredentialProvider(relyingPartyIdentifier: rp)
        let request = provider.createCredentialRegistrationRequest(challenge: challenge, name: name, userID: userId)
        request.userVerificationPreference = .required
        if let display = user["displayName"] as? String { request.displayName = display }
        run(request)
    }

    @objc func get(_ call: CAPPluginCall) {
        guard #available(iOS 16.0, *) else { return call.reject("passkeys need iOS 16", "unsupported") }
        guard let o = Self.object(call.getString("json")),
              let rp = o["rpId"] as? String,
              let challenge = Self.b64u(o["challenge"] as? String) else {
            return call.reject("bad passkey options", "failed")
        }
        guard begin(call) else { return }
        let provider = ASAuthorizationPlatformPublicKeyCredentialProvider(relyingPartyIdentifier: rp)
        let request = provider.createCredentialAssertionRequest(challenge: challenge)
        request.userVerificationPreference = .required
        let allow = (o["allowCredentials"] as? [[String: Any]] ?? []).compactMap { Self.b64u($0["id"] as? String) }
        if !allow.isEmpty {
            request.allowedCredentials = allow.map { ASAuthorizationPlatformPublicKeyCredentialDescriptor(credentialID: $0) }
        }
        run(request)
    }

    // MARK: - ASAuthorization

    private func begin(_ call: CAPPluginCall) -> Bool {
        if pending != nil {
            call.reject("a passkey prompt is already open", "failed")
            return false
        }
        pending = call
        return true
    }

    private func run(_ request: ASAuthorizationRequest) {
        DispatchQueue.main.async {
            let controller = ASAuthorizationController(authorizationRequests: [request])
            controller.delegate = self
            controller.presentationContextProvider = self
            controller.performRequests()
        }
    }

    public func presentationAnchor(for controller: ASAuthorizationController) -> ASPresentationAnchor {
        return bridge?.viewController?.view.window ?? ASPresentationAnchor()
    }

    public func authorizationController(controller: ASAuthorizationController,
                                        didCompleteWithAuthorization authorization: ASAuthorization) {
        guard let call = pending else { return }
        pending = nil
        guard #available(iOS 16.0, *) else { return call.reject("passkeys need iOS 16", "unsupported") }
        var out: [String: Any] = ["type": "public-key", "authenticatorAttachment": "platform", "clientExtensionResults": [String: Any]()]
        if let c = authorization.credential as? ASAuthorizationPlatformPublicKeyCredentialRegistration {
            guard let attestation = c.rawAttestationObject else { return call.reject("no attestation object", "failed") }
            let id = Self.enc(c.credentialID)
            out["id"] = id
            out["rawId"] = id
            out["response"] = [
                "clientDataJSON": Self.enc(c.rawClientDataJSON),
                "attestationObject": Self.enc(attestation),
                "transports": ["internal", "hybrid"],
            ]
        } else if let c = authorization.credential as? ASAuthorizationPlatformPublicKeyCredentialAssertion {
            let id = Self.enc(c.credentialID)
            out["id"] = id
            out["rawId"] = id
            var response: [String: Any] = [
                "clientDataJSON": Self.enc(c.rawClientDataJSON),
                "authenticatorData": Self.enc(c.rawAuthenticatorData),
                "signature": Self.enc(c.signature),
            ]
            if !c.userID.isEmpty { response["userHandle"] = Self.enc(c.userID) }
            out["response"] = response
        } else {
            return call.reject("unexpected credential type", "failed")
        }
        guard let data = try? JSONSerialization.data(withJSONObject: out),
              let json = String(data: data, encoding: .utf8) else {
            return call.reject("could not encode the passkey response", "failed")
        }
        call.resolve(["json": json])
    }

    public func authorizationController(controller: ASAuthorizationController, didCompleteWithError error: Error) {
        guard let call = pending else { return }
        pending = nil
        let code = (error as? ASAuthorizationError)?.code
        if code == .canceled {
            call.reject("cancelled", "cancelled")
        } else if code == .notHandled || code == .invalidResponse {
            // Usually a missing or mismatched Associated Domains entitlement / site association file.
            call.reject(error.localizedDescription, "wrong_host")
        } else {
            call.reject(error.localizedDescription, "failed")
        }
    }

    // MARK: - helpers

    private static func object(_ json: String?) -> [String: Any]? {
        guard let d = json?.data(using: .utf8) else { return nil }
        return (try? JSONSerialization.jsonObject(with: d)) as? [String: Any]
    }

    private static func b64u(_ s: String?) -> Data? {
        guard var t = s?.replacingOccurrences(of: "-", with: "+").replacingOccurrences(of: "_", with: "/") else { return nil }
        while t.count % 4 != 0 { t.append("=") }
        return Data(base64Encoded: t)
    }

    private static func enc(_ d: Data) -> String {
        return d.base64EncodedString().replacingOccurrences(of: "+", with: "-")
            .replacingOccurrences(of: "/", with: "_").replacingOccurrences(of: "=", with: "")
    }
}
