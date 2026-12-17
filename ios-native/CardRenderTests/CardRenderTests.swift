// Renders every long-press card category through the shipping NotificationViewController code on
// the iOS simulator (2026-10-28). Fails on: a crash, a card that never sizes itself, a header that
// is missing or pushed off-screen, a card with no content under the header, or a required action
// (Approve / +10% / custom amount / Mark reviewed / Mark sent ...) that is not on the card.
// CARD_SNAPSHOT_DIR (xcodebuild passes TEST_RUNNER_CARD_SNAPSHOT_DIR) receives one PNG per category.
import UIKit
import XCTest
@testable import NotificationContent

final class CardRenderTests: XCTestCase {
    /// Texts that must be visible on the card for these categories (the owner's 2026-10-28 list).
    private let required: [String: [String]] = [
        "_none": [],   // add "<category or fixture id>": ["text that must be visible", ...] for every card whose actions must never go missing
        // Coach Moments parent reminder (2026-11-10): plain body + in-card buttons through cc.signals.
        "coach.moment.parent_reminder": ["Remind the snack family", "Mark done", "Snooze 1 hour", "Open"],
        // Message moment (2026-11-10 polish): Send primary, Preview + Save draft + Open secondary.
        "coach.moment.uplift": ["Send", "Preview", "Save draft", "Open", "MESSAGE TO PLAYERS AND PARENTS"],
    ]

    /// Fixture ids are category ids, or "<category>.<shape>" with an explicit "category" (coach.moment shapes).
    private func loadFixtures() throws -> [String: [String: Any]] {
        let url = try XCTUnwrap(Bundle.module.url(forResource: "payloads", withExtension: "json", subdirectory: "Fixtures"))
        let root = try XCTUnwrap(JSONSerialization.jsonObject(with: Data(contentsOf: url)) as? [String: Any])
        return try XCTUnwrap(root["fixtures"] as? [String: [String: Any]])
    }

    func testEveryCategoryRendersRealContent() throws {
        let fixtures = try loadFixtures()
        XCTAssertGreaterThanOrEqual(fixtures.count, 4, "one fixture per card category")
        let outDir = ProcessInfo.processInfo.environment["CARD_SNAPSHOT_DIR"].map { URL(fileURLWithPath: $0) }
        if let dir = outDir { try FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true) }

        for (id, fixture) in fixtures.sorted(by: { $0.key < $1.key }) {
            let category = fixture["category"] as? String ?? id
            let vc = NotificationViewController()
            vc.overrideUserInterfaceStyle = .dark
            vc.view.frame = CGRect(x: 0, y: 0, width: 393, height: 39)   // the host's initial 0.1 ratio
            let title = fixture["title"] as? String ?? ""
            vc.render(category: category, title: title, subtitle: fixture["subtitle"] as? String ?? "",
                      body: fixture["body"] as? String ?? "", userInfo: ["cc": fixture["cc"] ?? [:]])
            vc.view.setNeedsLayout()
            vc.view.layoutIfNeeded()
            let height = vc.preferredContentSize.height
            XCTAssertGreaterThanOrEqual(height, 96, "\(id): the card sized itself (\(height))")
            vc.view.frame.size.height = max(height, 96)   // the host applies preferredContentSize
            vc.view.layoutIfNeeded()

            let texts = visibleTexts(in: vc.view, root: vc.view)
            let card = ((fixture["cc"] as? [String: Any])?["media"] as? [String: Any])?["card"] as? [String: Any]
            let header = (card?["company"] as? String) ?? title
            let headerLabel = labels(in: vc.view).first { $0.text == header }
            let headerY = headerLabel.map { $0.convert($0.bounds, to: vc.view).minY } ?? .infinity
            XCTAssertLessThan(headerY, 120, "\(id): header '\(header)' at the top of the card; saw \(texts.prefix(6))")
            XCTAssertGreaterThanOrEqual(texts.count, 3, "\(id): content under the header; saw \(texts)")
            for needle in required[id] ?? required[category] ?? [] {
                XCTAssertTrue(texts.contains { $0.contains(needle) }, "\(id): '\(needle)' on the card; saw \(texts)")
            }
            // Coach Moments form (cc.rich.form): every chip, both scale ends, the text boxes and Save
            // are on the card, and the card opens tall enough to use (owner order 2026-11-10).
            let rich = (fixture["cc"] as? [String: Any])?["rich"] as? [String: Any]
            if let form = rich?["form"] as? [String: Any] {
                XCTAssertGreaterThan(height, 300, "\(id): a form card opens big (\(height))")
                assertFormControls(form, texts: texts, in: vc.view, id: id)
            }
            // 2026-11-03: presence is not enough. The snapshot of the shipped card showed every
            // `.label` text drawn dark-on-dark (invisible) while this test passed. Render the card and
            // require bright text pixels where the header title and the build footer are.
            let snapshot = UIGraphicsImageRenderer(bounds: vc.view.bounds).image { ctx in vc.view.layer.render(in: ctx.cgContext) }
            if let headerLabel = headerLabel {
                let lit = brightPixels(in: headerLabel.convert(headerLabel.bounds, to: vc.view), of: snapshot)
                XCTAssertGreaterThan(lit, 30, "\(category): header '\(header)' is drawn visibly (\(lit) bright px)")
            }
            if let footer = labels(in: vc.view).first(where: { $0.text?.hasSuffix(category) == true }) {
                // A long Coach Moments form (24-player MVP grid) is taller than the card and scrolls inside
                // it (2026-11-10): scroll to the footer the way a coach would, then check it is drawn.
                var shot = snapshot
                if footer.convert(footer.bounds, to: vc.view).maxY > vc.view.bounds.height,
                   let scroller = firstView(of: UIScrollView.self, in: vc.view) {
                    let bottom = max(0, scroller.contentSize.height - scroller.bounds.height)
                    scroller.setContentOffset(CGPoint(x: 0, y: bottom), animated: false)
                    vc.view.layoutIfNeeded()
                    shot = UIGraphicsImageRenderer(bounds: vc.view.bounds).image { ctx in vc.view.layer.render(in: ctx.cgContext) }
                }
                let lit = brightPixels(in: footer.convert(footer.bounds, to: vc.view), of: shot)
                XCTAssertGreaterThan(lit, 10, "\(category): build footer is drawn visibly (\(lit) bright px)")
            } else {
                XCTFail("\(category): build footer missing")
            }
            if category == "cc.budget.red_alert" {
                XCTAssertNotNil(firstView(of: UITextField.self, in: vc.view), "custom amount field")
            }
            if let dir = outDir {
                let image = UIGraphicsImageRenderer(bounds: vc.view.bounds).image { ctx in
                    UIColor.black.setFill()
                    ctx.fill(vc.view.bounds)
                    vc.view.layer.render(in: ctx.cgContext)
                }
                try image.pngData()?.write(to: dir.appendingPathComponent("\(id).png"))
            }
        }
    }

    private func assertFormControls(_ form: [String: Any], texts: [String], in view: UIView, id: String) {
        let buttonTitles = buttons(in: view).compactMap { $0.configuration?.title }
        for field in form["fields"] as? [[String: Any]] ?? [] {
            let fieldId = field["id"] as? String ?? "?"
            switch field["type"] as? String {
            case "pick", "multi":
                for option in field["options"] as? [[String: Any]] ?? [] {
                    let title = option["t"] as? String ?? ""
                    XCTAssertTrue(buttonTitles.contains(title), "\(id).\(fieldId): chip '\(title)'")
                }
                if field["type"] as? String == "multi" {
                    XCTAssertTrue(texts.contains("0 of \((field["max"] as? Int) ?? 3) picked"), "\(id).\(fieldId): counter; saw \(texts)")
                }
            case "scale":
                for end in [field["min"] as? Int ?? 0, field["max"] as? Int ?? 10] {
                    XCTAssertTrue(buttonTitles.contains(String(end)), "\(id).\(fieldId): scale button \(end)")
                }
            case "text":
                let boxes = textViews(in: view).filter { $0.isEditable }
                XCTAssertFalse(boxes.isEmpty, "\(id).\(fieldId): editable text box")
                XCTAssertTrue(boxes.allSatisfy { $0.bounds.height >= 88 }, "\(id).\(fieldId): text box >= 88 pt")
                if let prefill = field["prefill"] as? String {
                    XCTAssertTrue(boxes.contains { $0.text == prefill }, "\(id).\(fieldId): prefill in the box")
                }
            default:
                break
            }
        }
        let save = (form["submit"] as? [String: Any])?["t"] as? String ?? "Save"
        XCTAssertTrue(buttonTitles.contains(save), "\(id): '\(save)' button; saw \(buttonTitles)")
        XCTAssertTrue(buttons(in: view).filter { $0.configuration?.title != nil }.allSatisfy { $0.bounds.height >= 44 },
                      "\(id): every button is a >= 44 pt tap target")
    }

    /// Save validates required fields locally (no network), a pick chip selects one, and a multi
    /// field stops at its max with the "n of max picked" counter.
    func testCoachMomentFormValidatesAndSelects() throws {
        let fixtures = try loadFixtures()
        let mvp = try XCTUnwrap(fixtures["coach.moment.mvp"])
        let vc = card(category: "coach.moment", title: mvp["title"] as? String ?? "", body: mvp["body"] as? String ?? "",
                      userInfo: ["cc": mvp["cc"] ?? [:]])
        let save = try XCTUnwrap(buttons(in: vc.view).first { $0.configuration?.title == "Save" })
        save.sendActions(for: .primaryActionTriggered)
        XCTAssertTrue(labels(in: vc.view).contains { ($0.text ?? "").contains("\u{201C}MVP\u{201D}") },
                      "required pick blocks Save with a clear message")
        let ava = try XCTUnwrap(buttons(in: vc.view).first { $0.configuration?.title == "#2 Ava R." })
        let mia = try XCTUnwrap(buttons(in: vc.view).first { $0.configuration?.title == "#3 Mia K." })
        ava.sendActions(for: .primaryActionTriggered)
        XCTAssertTrue(ava.isSelected, "tapped chip is selected")
        mia.sendActions(for: .primaryActionTriggered)
        XCTAssertTrue(mia.isSelected && !ava.isSelected, "pick is single-select")

        let practice = try XCTUnwrap(fixtures["coach.moment.practice_rating"])
        let pvc = card(category: "coach.moment", title: practice["title"] as? String ?? "", body: "",
                       userInfo: ["cc": practice["cc"] ?? [:]])
        let all = buttons(in: pvc.view)
        let drills = ["Layup lines", "3-man weave", "Shell D", "Free throws"].compactMap { name in
            all.first { $0.configuration?.title == name }   // first occurrence: the "Top 3 drills" field
        }
        XCTAssertEqual(drills.count, 4)
        drills.forEach { $0.sendActions(for: .primaryActionTriggered) }
        XCTAssertEqual(drills.filter { $0.isSelected }.count, 3, "multi stops at max 3")
        XCTAssertTrue(labels(in: pvc.view).contains { $0.text == "3 of 3 picked" }, "counter shows 3 of 3 picked")
    }

    /// Older builds' category ids still draw the same form when the server sends cc.rich.form.
    func testLegacyCategoriesRenderTheForm() throws {
        let mvp = try XCTUnwrap(loadFixtures()["coach.moment.mvp"])
        for category in ["cc.actionable", "coach.practice", "coach.game_plan", "coach.lineup"] {
            let vc = card(category: category, title: "MVP", body: "Pick one", userInfo: ["cc": mvp["cc"] ?? [:]])
            let titles = buttons(in: vc.view).compactMap { $0.configuration?.title }
            XCTAssertTrue(titles.contains("Save") && titles.contains("#25 Wren U."), "\(category): form drawn; saw \(titles.prefix(8))")
            XCTAssertGreaterThan(vc.preferredContentSize.height, 300, "\(category): form card opens big")
        }
    }

    // MARK: card polish (owner order 2026-11-10): every state, through the shipping code, fake network only

    private func fixtureCard(_ key: String) throws -> NotificationViewController {
        let fx = try XCTUnwrap(loadFixtures()[key])
        return card(category: fx["category"] as? String ?? key, title: fx["title"] as? String ?? "",
                    body: fx["body"] as? String ?? "", userInfo: ["cc": fx["cc"] ?? [:]])
    }

    private func button(_ title: String, in view: UIView) -> UIButton? {
        buttons(in: view).first { $0.configuration?.title == title && !$0.isHidden }
    }

    /// Lets queued main-thread work (the fake network's answer) run, then re-fits the card like the host.
    private func settle(_ vc: NotificationViewController, _ seconds: TimeInterval = 0.4) {
        RunLoop.main.run(until: Date().addingTimeInterval(seconds))
        vc.view.layoutIfNeeded()
        vc.view.frame.size.height = max(vc.preferredContentSize.height, 96)
        vc.view.layoutIfNeeded()
    }

    private func snapshot(_ vc: NotificationViewController, _ name: String) throws {
        guard let dir = ProcessInfo.processInfo.environment["CARD_SNAPSHOT_DIR"].map({ URL(fileURLWithPath: $0) }) else { return }
        try FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
        let image = UIGraphicsImageRenderer(bounds: vc.view.bounds).image { ctx in
            UIColor.black.setFill()
            ctx.fill(vc.view.bounds)
            vc.view.layer.render(in: ctx.cgContext)
        }
        try image.pngData()?.write(to: dir.appendingPathComponent("\(name).png"))
    }

    /// Fake network: answers each signed call by its op (the fixture links end in /<op>?...). nil = never answers.
    private func answer(_ replies: [String: (Int, [String: Any])]) {
        NotificationViewController.transport = { request, done in
            let path = request.url?.path ?? ""
            guard let op = replies.keys.first(where: { path.hasSuffix("/\($0)") }), let reply = replies[op] else { return }
            done(reply.0, try? JSONSerialization.data(withJSONObject: reply.1))
        }
    }

    func testPolishMessageCardStates() throws {
        defer { NotificationViewController.transport = nil }
        answer([:])   // nothing answers: the loading state stays on screen
        let vc = try fixtureCard("coach.moment.uplift")
        for title in ["Send", "Preview", "Save draft", "Open"] {
            XCTAssertNotNil(button(title, in: vc.view), "'\(title)' on the message card")
        }
        let send = try XCTUnwrap(button("Send", in: vc.view) as? CardButton)
        XCTAssertEqual(send.style, .primary)
        XCTAssertEqual((button("Preview", in: vc.view) as? CardButton)?.style, .secondary)
        XCTAssertTrue(buttons(in: vc.view).compactMap { $0 as? CardButton }.allSatisfy { (44...52).contains($0.bounds.height) },
                      "every action button is 44-52 pt tall")
        let more = try XCTUnwrap(buttons(in: vc.view).first { $0.accessibilityIdentifier == "cc.card.more" })
        XCTAssertTrue(more.showsMenuAsPrimaryAction && more.bounds.width >= 44 && more.bounds.height >= 44, "••• is a 44 pt menu button")
        XCTAssertEqual(more.menu?.children.map { $0.title },
                       ["Share", "Copy text", "Save draft", "Export image", "Open in CoachCompass"])
        XCTAssertTrue(vc.cardText().contains("So proud of the effort"), "Copy text / Share carry the coach's message")
        XCTAssertNotNil(vc.cardImage(), "Export renders the card to an image")
        try snapshot(vc, "polish-message-default")

        let shared = try fixtureCard("coach.moment.uplift")
        shared.shareCard()   // no window in this test: the in-card fallback (text copied + info toast)
        settle(shared)
        XCTAssertTrue(labels(in: shared.view).contains { ($0.text ?? "").contains("text is copied") }, "share fallback toast")
        try snapshot(shared, "polish-share-fallback")

        send.sendActions(for: .primaryActionTriggered)
        settle(vc)
        XCTAssertEqual(send.phase, .loading)
        XCTAssertEqual(send.configuration?.title, "Sending…")
        XCTAssertTrue(send.configuration?.showsActivityIndicator == true, "spinner while sending")
        try snapshot(vc, "polish-message-sending")
    }

    func testPolishMessagePreviewSuccessAndFailure() throws {
        defer { NotificationViewController.transport = nil }
        let footer = "CoachCompass. A CoachCompass product, powered by EngineWare.\nUnsubscribe from this team's emails: https://coachcompass.engineware.ai/unsubscribe/preview"
        answer(["preview": (200, ["ok": true, "message": "Preview: goes to 14 parent emails and 6 app notifications.",
                                  "preview": ["subject": "A note from the coach | CoachCompass test",
                                              "push_title": "CoachCompass test: a note from the coach",
                                              "body": "So proud of the effort and teamwork everyone showed today against Test Rivals. Thank you, players and parents, and see you at the next practice!",
                                              "footer": footer, "to": "14 parent emails and 6 app notifications",
                                              "recipients": 20]]),
                "send": (200, ["ok": true, "short": "Sent to 20 people", "recipients": 20,
                               "message": "Sent: 14 parent emails and 6 app notifications."])])
        let vc = try fixtureCard("coach.moment.uplift")
        try XCTUnwrap(button("Preview", in: vc.view)).sendActions(for: .primaryActionTriggered)
        settle(vc)
        let texts = visibleTexts(in: vc.view, root: vc.view)
        for needle in ["PREVIEW · WHAT FAMILIES GET", "14 parent emails and 6 app notifications",
                       "Subject: A note from the coach | CoachCompass test", "A note from the coach", "powered by EngineWare"] {
            XCTAssertTrue(texts.contains { $0.contains(needle) }, "preview shows '\(needle)'; saw \(texts)")
        }
        XCTAssertNotNil(button("Hide preview", in: vc.view), "Preview toggles to Hide preview")
        try snapshot(vc, "polish-message-preview")

        let send = try XCTUnwrap(button("Send", in: vc.view) as? CardButton)
        send.sendActions(for: .primaryActionTriggered)
        settle(vc)
        XCTAssertEqual(send.phase, .success)
        XCTAssertEqual(send.configuration?.title, "Sent to 20 people")
        XCTAssertTrue(labels(in: vc.view).contains { $0.text == "Sent: 14 parent emails and 6 app notifications." }, "toast + done panel")
        XCTAssertNil(button("Preview", in: vc.view) ?? button("Hide preview", in: vc.view), "other actions fold away after Send")
        try snapshot(vc, "polish-message-sent")

        answer(["send": (200, ["ok": false, "message": "Didn't send: no message got through. Tap Send to retry."])])
        let failed = try fixtureCard("coach.moment.uplift")
        let retry = try XCTUnwrap(button("Send", in: failed.view) as? CardButton)
        retry.sendActions(for: .primaryActionTriggered)
        settle(failed)
        XCTAssertEqual(retry.phase, .failure)
        XCTAssertEqual(retry.configuration?.title, "Didn't send - tap to retry")
        XCTAssertTrue(retry.isUserInteractionEnabled, "a failed Send can be tapped again")
        XCTAssertTrue(labels(in: failed.view).contains { ($0.text ?? "").contains("no message got through") }, "failure reason shown")
        try snapshot(failed, "polish-message-failed")
    }

    func testPolishMvpScaleAndButtonSuccess() throws {
        defer { NotificationViewController.transport = nil }
        answer(["answer": (200, ["ok": true, "message": "Saved: Ava R. is Game MVP."]),
                "done": (200, ["ok": true, "message": "Done."])])
        let mvp = try fixtureCard("coach.moment.mvp")
        try XCTUnwrap(button("#2 Ava R.", in: mvp.view)).sendActions(for: .primaryActionTriggered)
        let save = try XCTUnwrap(button("Save", in: mvp.view) as? CardButton)
        save.sendActions(for: .primaryActionTriggered)
        settle(mvp)
        XCTAssertEqual(save.phase, .success)
        XCTAssertEqual(save.configuration?.title, "MVP saved: #2 Ava R.")
        XCTAssertTrue(labels(in: mvp.view).contains { $0.text == "Saved: Ava R. is Game MVP." }, "server sentence in the toast")
        XCTAssertNotNil(firstView(of: UIView.self, in: mvp.view, id: "cc.card.done"), "the form collapses to the done panel")
        XCTAssertFalse(visibleTexts(in: mvp.view, root: mvp.view).contains("#3 Mia K."), "the player grid is folded away")
        try snapshot(mvp, "polish-mvp-saved")

        answer(["answer": (200, ["ok": true, "message": "Saved: effort 8/10, focus 8/10."])])
        let effort = try fixtureCard("coach.moment.effort")
        let effortSave = try XCTUnwrap(button("Save", in: effort.view) as? CardButton)
        for chip in buttons(in: effort.view) where chip.configuration?.title == "8" { chip.sendActions(for: .primaryActionTriggered) }
        effortSave.sendActions(for: .primaryActionTriggered)
        settle(effort)
        XCTAssertEqual(effortSave.phase, .success, "a 0-10 scale Save confirms")
        XCTAssertEqual(effortSave.configuration?.title, "Saved: 8/10 · 8/10")
        try snapshot(effort, "polish-scale-saved")

        answer(["done": (200, ["ok": true, "message": "Done."])])

        let reminder = try fixtureCard("coach.moment.parent_reminder")
        let done = try XCTUnwrap(button("Mark done", in: reminder.view) as? CardButton)
        XCTAssertEqual(done.style, .primary)
        done.sendActions(for: .primaryActionTriggered)
        settle(reminder)
        XCTAssertEqual(done.phase, .success)
        XCTAssertEqual(done.configuration?.title, "Marked done")
        try snapshot(reminder, "polish-button-done")
    }

    private func buttons(in view: UIView) -> [UIButton] {
        let own: [UIButton] = (view as? UIButton).map { [$0] } ?? []
        return own + view.subviews.flatMap { buttons(in: $0) }
    }

    private func textViews(in view: UIView) -> [UITextView] {
        let own: [UITextView] = (view as? UITextView).map { [$0] } ?? []
        return own + view.subviews.flatMap { textViews(in: $0) }
    }

    /// Renders one payload the way the host sizes a card and returns the laid-out controller.
    private func card(category: String, title: String, body: String, userInfo: [AnyHashable: Any]) -> NotificationViewController {
        let vc = NotificationViewController()
        vc.overrideUserInterfaceStyle = .dark
        vc.view.frame = CGRect(x: 0, y: 0, width: 393, height: 39)
        vc.render(category: category, title: title, subtitle: "", body: body, userInfo: userInfo)
        vc.view.layoutIfNeeded()
        vc.view.frame.size.height = max(vc.preferredContentSize.height, 96)
        vc.view.layoutIfNeeded()
        return vc
    }

    /// Owner order 2026-11-04: an unknown category or a thin payload still shows the alert text, visibly.
    func testThinOrUnknownPushIsNeverBlank() {
        let vc = card(category: "unknown.category", title: "Plain title", body: "Plain body", userInfo: [:])
        let texts = visibleTexts(in: vc.view, root: vc.view)
        XCTAssertTrue(texts.contains("Plain title"), "title on the card; saw \(texts)")
        XCTAssertTrue(texts.contains("Plain body"), "body on the card; saw \(texts)")
        let snapshot = UIGraphicsImageRenderer(bounds: vc.view.bounds).image { ctx in vc.view.layer.render(in: ctx.cgContext) }
        let body = labels(in: vc.view).first { $0.text == "Plain body" }
        XCTAssertGreaterThan(body.map { brightPixels(in: $0.convert($0.bounds, to: vc.view), of: snapshot) } ?? 0, 30, "body drawn visibly")

        let empty = card(category: "unknown.category", title: "", body: "", userInfo: [:])
        let emptyTexts = visibleTexts(in: empty.view, root: empty.view)
        XCTAssertTrue(emptyTexts.contains { $0.hasPrefix("Open ") }, "an empty push says what to do; saw \(emptyTexts)")
    }

    /// EW_OWNER_UPDATE draws the app, the build and the three lists, from top-level keys or under cc.
    func testOwnerUpdateCardShowsAppBuildAndLists() {
        let keys: [AnyHashable: Any] = ["app": "Sample App", "build": 48, "added": ["New thing"], "changed": ["Other thing"], "fixed": ["Blank card"]]
        var nested: [String: Any] = [:]
        for (k, v) in keys { nested["\(k)"] = v }
        for info in [keys, ["cc": nested] as [AnyHashable: Any]] {
            let vc = card(category: "EW_OWNER_UPDATE", title: "Sample App update", body: "Build 48 is ready", userInfo: info)
            let texts = visibleTexts(in: vc.view, root: vc.view)
            for needle in ["Sample App · build 48", "ADDED", "New thing", "CHANGED", "Other thing", "FIXED", "Blank card"] {
                XCTAssertTrue(texts.contains { $0.contains(needle) }, "'\(needle)' on the card; saw \(texts)")
            }
        }
    }

    /// Non-empty texts of shown, laid-out labels, buttons and text views (scrolled content included).
    private func visibleTexts(in view: UIView, root: UIView) -> [String] {
        if view.isHidden || view.alpha < 0.05 { return [] }
        var out: [String] = []
        if view.bounds.width > 0 && view.bounds.height > 0 {
            if let label = view as? UILabel, let t = label.text, !t.isEmpty { out.append(t) }
            if let button = view as? UIButton, let t = button.configuration?.title ?? button.title(for: .normal), !t.isEmpty { out.append(t) }
            if let text = view as? UITextView, !text.text.isEmpty { out.append(text.text) }
        }
        for sub in view.subviews { out += visibleTexts(in: sub, root: root) }
        return out
    }

    /// Pixels in `rect` (points) whose luminance is above 0.55: light text on the dark card.
    private func brightPixels(in rect: CGRect, of image: UIImage) -> Int {
        guard let cg = image.cgImage, rect.width > 0, rect.height > 0 else { return 0 }
        let scale = image.scale
        let px = CGRect(x: rect.minX * scale, y: rect.minY * scale, width: rect.width * scale, height: rect.height * scale)
            .integral.intersection(CGRect(x: 0, y: 0, width: cg.width, height: cg.height))
        guard !px.isEmpty, let crop = cg.cropping(to: px) else { return 0 }
        let w = crop.width, h = crop.height
        var bytes = [UInt8](repeating: 0, count: w * h * 4)
        guard let ctx = CGContext(data: &bytes, width: w, height: h, bitsPerComponent: 8, bytesPerRow: w * 4,
                                  space: CGColorSpaceCreateDeviceRGB(),
                                  bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue) else { return 0 }
        ctx.draw(crop, in: CGRect(x: 0, y: 0, width: w, height: h))
        var lit = 0
        for i in stride(from: 0, to: bytes.count, by: 4) {
            let lum = (0.2126 * Double(bytes[i]) + 0.7152 * Double(bytes[i + 1]) + 0.0722 * Double(bytes[i + 2])) / 255
            if lum > 0.55 { lit += 1 }
        }
        return lit
    }

    private func labels(in view: UIView) -> [UILabel] {
        let own: [UILabel] = (view as? UILabel).map { [$0] } ?? []
        return own + view.subviews.flatMap { labels(in: $0) }
    }

    private func firstView<T: UIView>(of type: T.Type, in view: UIView, id: String) -> T? {
        if let hit = view as? T, hit.accessibilityIdentifier == id, !hit.isHidden { return hit }
        for sub in view.subviews { if let hit = firstView(of: type, in: sub, id: id) { return hit } }
        return nil
    }

    private func firstView<T: UIView>(of type: T.Type, in view: UIView) -> T? {
        if let hit = view as? T { return hit }
        for sub in view.subviews { if let hit = firstView(of: type, in: sub) { return hit } }
        return nil
    }
}
