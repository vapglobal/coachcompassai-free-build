// EngineWare Apple platforms kit - the one value the watch app shares with its complication extension (kit 1.4.0).
// A keychain item in a shared access group: both targets carry the keychain-access-groups entitlement written by
// setup/watch_setup.rb, so no App Group has to be created on the developer portal. Vendored; never edit a copy.
import Foundation
import Security

enum WatchSharedStore {
    private static let service = "ew.watch.complication"
    private static let account = "snapshot"

    /// "<TeamPrefix>.<watch bundle>.shared", expanded into Info.plist at build time. nil when it did not expand:
    /// then nothing is shared and the complications stay launchers.
    static var group: String? {
        guard let g = Bundle.main.object(forInfoDictionaryKey: "EWKeychainGroup") as? String,
              !g.isEmpty, !g.hasPrefix("$("), !g.hasPrefix(".") else { return nil }
        return g
    }

    private static func base() -> [String: Any]? {
        guard let g = group else { return nil }
        return [kSecClass as String: kSecClassGenericPassword,
                kSecAttrService as String: service,
                kSecAttrAccount as String: account,
                kSecAttrAccessGroup as String: g]
    }

    /// nil removes the stored value.
    @discardableResult
    static func write(_ json: String?) -> Bool {
        guard let query = base() else { return false }
        guard let data = json?.data(using: .utf8) else {
            let status = SecItemDelete(query as CFDictionary)
            return status == errSecSuccess || status == errSecItemNotFound
        }
        // Update in place so the face never reads a gap; add only when nothing is stored yet.
        let updated = SecItemUpdate(query as CFDictionary, [kSecValueData as String: data] as CFDictionary)
        if updated == errSecSuccess { return true }
        guard updated == errSecItemNotFound else {
            // Could not replace it: remove it, so the face falls back to its icon instead of keeping an old value.
            SecItemDelete(query as CFDictionary)
            return false
        }
        var add = query
        add[kSecValueData as String] = data
        // Readable after the watch's first unlock (also while it is locked later); never leaves this watch.
        add[kSecAttrAccessible as String] = kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly
        return SecItemAdd(add as CFDictionary, nil) == errSecSuccess
    }

    static func read() -> String? {
        guard var query = base() else { return nil }
        query[kSecReturnData as String] = true
        query[kSecMatchLimit as String] = kSecMatchLimitOne
        var out: CFTypeRef?
        guard SecItemCopyMatching(query as CFDictionary, &out) == errSecSuccess, let data = out as? Data else { return nil }
        return String(data: data, encoding: .utf8)
    }
}
