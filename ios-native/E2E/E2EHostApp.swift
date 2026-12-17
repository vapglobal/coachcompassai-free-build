// Empty host app for the long-press UI test (ios-native/E2E, 2026-11-10). The test drives SpringBoard
// and the real CoachCompass build; this target exists only because Xcode needs a host for a UI test.
import SwiftUI

@main
struct E2EHostApp: App {
    var body: some Scene { WindowGroup { Text("CoachCompass push e2e host") } }
}
