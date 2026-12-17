// End-to-end long-press proof (2026-11-10). Runs on a booted iPhone simulator against the real
// CoachCompass build made by fastlane/ios_push_setup.rb (storyboard, Info.plist, PlugIns embed), so it
// exercises how iOS actually loads NotificationContent.appex, which CardRenderTests never did.
//
// Handshake with .github/workflows/ios-push-e2e.yml through E2E_DIR (a host path the simulator can
// write): the test writes `ready` once CoachCompass has launched and the phone is on the home screen;
// the workflow then runs `xcrun simctl push` and writes `pushed`. The test long-presses the banner (or
// the row in Notification Center) and saves screenshots plus the SpringBoard element tree.
import XCTest

final class LongPressCardUITests: XCTestCase {
    private let env = ProcessInfo.processInfo.environment
    private lazy var out = env["E2E_DIR"] ?? NSTemporaryDirectory()
    private lazy var needle = env["E2E_NEEDLE"] ?? "MVP"
    private let springboard = XCUIApplication(bundleIdentifier: "com.apple.springboard")

    func testLongPressShowsCustomCard() throws {
        continueAfterFailure = true
        let app = XCUIApplication(bundleIdentifier: env["E2E_BUNDLE"] ?? "ai.coachcompass.app")
        app.launch()                                 // registers the categories (CCNotificationCategories)
        sleep(10)
        allowNotificationsIfAsked()
        shot("01-app-launched")
        XCUIDevice.shared.press(.home)
        sleep(2)
        touch("ready")
        XCTAssertTrue(waitForFile("pushed", timeout: 150), "workflow never wrote `pushed`")
        sleep(1)
        shot("02-after-push")

        var target = notification(timeout: 12)
        if target == nil {                           // banner gone: open Notification Center
            let top = springboard.coordinate(withNormalizedOffset: CGVector(dx: 0.3, dy: 0.005))
            top.press(forDuration: 0.1, thenDragTo: springboard.coordinate(withNormalizedOffset: CGVector(dx: 0.3, dy: 0.7)))
            sleep(2)
            shot("03-notification-center")
            target = notification(timeout: 10)
        }
        dumpTree("tree-before-press")
        guard let cell = target else {
            XCTFail("no notification containing \"\(needle)\" on SpringBoard")
            return
        }
        cell.press(forDuration: 1.6)
        for i in 1...4 {                             // the card grows after didReceive; keep a few frames
            sleep(2)
            shot("04-expanded-\(i)")
        }
        dumpTree("tree-expanded")
        let footer = springboard.descendants(matching: .any)
            .matching(NSPredicate(format: "label CONTAINS[c] %@", "coach.moment")).firstMatch
        XCTAssertTrue(footer.exists, "custom card footer (v... · coach.moment) not on screen")
        exerciseCardControls()
        // Scroll inside the card so the player grid and Save are captured too.
        springboard.swipeUp()
        sleep(2)
        shot("05-expanded-scrolled")
    }

    /// Card polish proof (2026-11-10) inside the real notification host: open the ••• menu, run Copy text,
    /// Share and Export image, then Preview and Send. The fixture's signed links are fake, so Send can only
    /// fail (red state); nothing is delivered. Every step is written to e2e-results.txt with what was seen.
    private func exerciseCardControls() {
        note("card expanded")
        let menuSteps: [(item: String, shot: String)] = [("Copy text", "07-copy-text"), ("Share", "08-share"),
                                                         ("Export image", "09-export-image")]
        for (index, step) in menuSteps.enumerated() {
            guard tap("More actions", identifier: "cc.card.more") else {
                note("••• button not found")
                break
            }
            sleep(2)
            if index == 0 {
                shot("06-menu-open")
                dumpTree("tree-menu")
            }
            let hit = tap(step.item, identifier: nil)
            note("menu item \(step.item): \(hit ? "tapped" : "NOT FOUND")")
            sleep(2)
            shot(step.shot)
            // Run 42950571997: the system share sheet opens inside the card. Its own "Copy" completes the share
            // and closes the sheet, so the next step can reach the card again.
            let sheetCopy = springboard.descendants(matching: .any).matching(NSPredicate(format: "label == 'Copy'")).firstMatch
            if index > 0, sheetCopy.exists {
                note("\(step.item): system share sheet shown in the card")
                dumpTree("tree-\(step.shot)")
                sheetCopy.tap()
                sleep(2)
                shot(step.shot + "-after")
                continue
            }
            let sheet = springboard.descendants(matching: .any)
                .matching(NSPredicate(format: "label == 'Close' OR label == 'Cancel' OR identifier == 'Close'")).firstMatch
            if sheet.exists {
                note("\(step.item): a sheet with Close/Cancel is on screen")
                dumpTree("tree-\(step.shot)")
                sheet.tap()
                sleep(1)
            }
            let toast = springboard.descendants(matching: .any)
                .matching(NSPredicate(format: "label CONTAINS[c] 'copied'")).firstMatch
            note("\(step.item): copied toast \(toast.exists ? "visible" : "not visible")")
            sleep(2)
        }
        note("Preview: \(tap("Preview", identifier: "cc.card.preview.button") ? "tapped" : "NOT FOUND")")
        sleep(5)
        shot("10-preview")
        dumpTree("tree-preview")
        note("Send: \(tap("Send", identifier: "cc.card.send") ? "tapped" : "NOT FOUND")")
        sleep(6)
        shot("11-send-result")
        dumpTree("tree-send")
    }

    @discardableResult
    private func tap(_ label: String, identifier: String?) -> Bool {
        let predicate = identifier.map { NSPredicate(format: "identifier == %@ OR label == %@", $0, label) }
            ?? NSPredicate(format: "label == %@", label)
        let element = springboard.descendants(matching: .any).matching(predicate).firstMatch
        guard element.waitForExistence(timeout: 4) else { return false }
        if element.isHittable {
            element.tap()
        } else {
            element.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5)).tap()
        }
        return true
    }

    private func note(_ line: String) {
        let path = (out as NSString).appendingPathComponent("e2e-results.txt")
        let text = line + "\n"
        if let handle = FileHandle(forWritingAtPath: path) {
            handle.seekToEndOfFile()
            handle.write(Data(text.utf8))
            handle.closeFile()
        } else {
            try? text.write(toFile: path, atomically: true, encoding: .utf8)
        }
    }

    private func notification(timeout: TimeInterval) -> XCUIElement? {
        let match = springboard.descendants(matching: .any)
            .matching(NSPredicate(format: "label CONTAINS[c] %@", needle)).firstMatch
        return match.waitForExistence(timeout: timeout) ? match : nil
    }

    private func allowNotificationsIfAsked() {
        for label in ["Allow", "Allow Notifications"] {
            let button = springboard.alerts.buttons[label]
            if button.waitForExistence(timeout: 2) { button.tap(); sleep(1) }
        }
    }

    private func shot(_ name: String) {
        let png = XCUIScreen.main.screenshot().pngRepresentation
        let attachment = XCTAttachment(data: png, uniformTypeIdentifier: "public.png")
        attachment.name = name
        attachment.lifetime = .keepAlways
        add(attachment)
        try? png.write(to: URL(fileURLWithPath: out).appendingPathComponent("\(name).png"))
    }

    private func dumpTree(_ name: String) {
        try? springboard.debugDescription.write(toFile: (out as NSString).appendingPathComponent("\(name).txt"),
                                                atomically: true, encoding: .utf8)
    }

    private func touch(_ name: String) {
        FileManager.default.createFile(atPath: (out as NSString).appendingPathComponent(name), contents: Data())
    }

    private func waitForFile(_ name: String, timeout: TimeInterval) -> Bool {
        let path = (out as NSString).appendingPathComponent(name)
        let end = Date().addingTimeInterval(timeout)
        while Date() < end {
            if FileManager.default.fileExists(atPath: path) { return true }
            usleep(500_000)
        }
        return false
    }
}
