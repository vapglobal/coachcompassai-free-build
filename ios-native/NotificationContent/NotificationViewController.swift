// CoachCompass long-press card: Notification Content Extension (2026-10-08).
//
// 2026-10-21 23:00 PT owner order: UNIVERSAL. Every push type (the manifest's cardCategories = every
// registered category) opens this full-screen rich card, like Mail / Gmail rich content:
//
//   ┌──────────────────────────────────────────────┐
//   │ [logo]  RESOURCES                        (!) │   header: logo / type icon, label, title
//   │         OpenAI short - 3 blocked             │
//   │  [Blocked 3] [Planned 4] [Remaining $1.20]   │   key numbers   cc.rich.kpis
//   │  ✦ Why: headroom $1.20 covers 1 of 4 …       │   the reason    cc.rich.reason
//   │  ┌ Resume │ Letter ┐                         │   document preview (signed cc.rich.docs[].url,
//   │  │ Quarterly summary · first lines …  (scrolls) │  │   fetched here: the tailored resume / letter)
//   │  └ Open full resume ›                        │
//   │  LINKS  Budget ›  Blocked applications ›     │   cc.actions foreground buttons, exact pages
//   │  [ Open budget ] [Raise cap +10%] [ +25% ]   │   cc.rich.buttons: execute IN PLACE through the
//   │  [ Switch provider ] [ Pause drip ]          │   signed links in cc.signals
//   └──────────────────────────────────────────────┘
//
// Execution rules (nothing here fills or submits an employer form, nothing sends outreach):
// * a plain background button (Snooze, Later, Mark reviewed, Skip …) calls its signed
//   https://coachcompass.engineware.ai link here, with haptics, and never opens the app;
// * a decision that needs the owner's confirmation (rich button `confirm` / `preview`: Approve
//   package, Proceed anyway, the red alert's Raise cap +10% / +25%, Switch provider, Pause drip)
//   first shows the exact effect (`preview` asks the server: before -> after, nothing changes), then
//   swaps the action menu for "Confirm: …" with .authenticationRequired. Only that unlocked tap
//   runs the link (preview links get confirm=1). The server writes the audit row.
// * links open the exact page in the app through the app's URL scheme
//   (ai.coachcompass.app://open?path=…); the big Open button is the default action (cc.click_url).
//
// Category-specific blocks from earlier builds stay: the one-tap ready-to-submit card (toggles),
// the outstanding-work queue, the job / receipt KPI chips (card["match"], card["odds"],
// card["receipt"]) with the people row, and the 2026-10-21 referral-ask step-through:
//   1 Verify contact    name, title, how the owner knows them, the role it is for
//   2 Edit message      the draft in an editable text view
//   3 Send it yourself  Copy puts the edited text on the clipboard; the "Copy & open" action
//                       (send_outreach) copies it again and forwards to the app, which opens the
//                       owner's OWN channel (LinkedIn profile / Mail / Messages). Nothing is sent.
//   4 Mark sent         signed background link (cc.signals.mark_outreach_sent) with the edited text.
import UIKit
import UserNotifications
import UserNotificationsUI

final class NotificationViewController: UIViewController, UNNotificationContentExtension {
    private let scroll = UIScrollView()
    private let stack = UIStackView()
    private var cc: [String: Any] = [:]
    private var category = ""
    private var toggles = Set<String>()
    private let impact = UIImpactFeedbackGenerator(style: .medium)
    private let notice = UINotificationFeedbackGenerator()
    private var draftView: UITextView?
    private var outreachChannel = "linkedin"
    private weak var statusLabel: UILabel?
    private var originalActions: [UNNotificationAction] = []
    /// The decision waiting for the owner's unlocked Confirm tap: (action id, title, preview-type,
    /// the typed amount for "Raise by amount").
    private var pending: (id: String, title: String, preview: Bool, amount: String?)?
    private weak var confirmPanel: UIView?
    private var docs: [[String: Any]] = []
    private weak var docTitle: UILabel?
    private weak var docText: UITextView?
    private weak var docOpen: UIButton?
    private var docOpenURL: URL?
    /// Coach Moments in-card form (cc.rich.form, 2026-11-10): the fields in order, the answers so far
    /// (pick: String, multi: [String], scale: Int), the chips per field, the text boxes and counters.
    private var formFields: [[String: Any]] = []
    private var formAnswers: [String: Any] = [:]
    private var formChips: [String: [(value: String, button: UIButton)]] = [:]
    private var formTexts: [String: UITextView] = [:]
    private var formCounters: [String: UILabel] = [:]
    private var formSubmit: CardButton?
    private var formSignal = "answer"
    /// Card polish (owner order 2026-11-10): glossy action buttons with loading / success / failure states,
    /// the message card's Send + inline Preview, the ••• menu, a toast strip and a done summary.
    private var formSubmitTitle = "Save"
    private var formMessage: (field: String, send: String, preview: String, to: String)?
    private var formViews: [UIView] = []
    private var formOptionTitles: [String: [String: String]] = [:]
    private weak var sendButton: CardButton?
    private weak var previewButton: CardButton?
    private weak var openButton: CardButton?
    private var actionButtons: [CardButton] = []
    private var actionRows: [UIStackView] = []
    private weak var previewPanel: UIView?
    private weak var donePanel: UIView?
    private weak var toastView: UIView?
    private weak var moreButton: UIButton?
    private var cardTitle = ""
    private var cardSubtitle = ""
    private var cardBody = ""
    private var cardAccent = UIColor.systemPink
    /// Test seam: CardRenderTests answers the signed calls without a network, so the loading, success and
    /// failure states are drawn by this exact code. nil in the shipped card (URLSession).
    static var transport: ((URLRequest, @escaping (Int, Data?) -> Void) -> Void)?

    enum ToastKind { case success, failure, warning, info }

    private static let confirmId = "cc_confirm"
    private static let cancelId = "cc_cancel"
    /// Owner release note, the same on every EngineWare app (docs/architecture/APNS_RICH_PUSH_KIT_2026-11-03.md).
    private static let ownerUpdateCategory = "EW_OWNER_UPDATE"
    private static let jobCategories: Set<String> = [
    ]

    override func viewDidLoad() {
        super.viewDidLoad()
        NSLog("[CCCard] viewDidLoad")
        // 2026-11-03: fixed dark palette (see CardColor) and no automatic safe-area insets inside the host.
        overrideUserInterfaceStyle = .dark
        view.backgroundColor = CardColor.background
        scroll.contentInsetAdjustmentBehavior = .never
        scroll.translatesAutoresizingMaskIntoConstraints = false
        scroll.alwaysBounceVertical = false
        view.addSubview(scroll)
        stack.axis = .vertical
        stack.spacing = 10
        stack.alignment = .fill
        stack.translatesAutoresizingMaskIntoConstraints = false
        scroll.addSubview(stack)
        NSLayoutConstraint.activate([
            scroll.leadingAnchor.constraint(equalTo: view.leadingAnchor),
            scroll.trailingAnchor.constraint(equalTo: view.trailingAnchor),
            scroll.topAnchor.constraint(equalTo: view.topAnchor),
            scroll.bottomAnchor.constraint(equalTo: view.bottomAnchor),
            stack.leadingAnchor.constraint(equalTo: scroll.contentLayoutGuide.leadingAnchor, constant: 16),
            stack.trailingAnchor.constraint(equalTo: scroll.contentLayoutGuide.trailingAnchor, constant: -16),
            stack.topAnchor.constraint(equalTo: scroll.contentLayoutGuide.topAnchor, constant: 14),
            stack.bottomAnchor.constraint(equalTo: scroll.contentLayoutGuide.bottomAnchor, constant: -14),
            stack.widthAnchor.constraint(equalTo: scroll.frameLayoutGuide.widthAnchor, constant: -32),
        ])
        impact.prepare()
        // Visible before didReceive runs: if the owner ever sees only this line, the host loaded the
        // card but never delivered the notification to it.
        addText("CoachCompass · loading this notification…", style: .subheadline, color: CardColor.muted)
    }

    override func viewDidLayoutSubviews() {
        super.viewDidLayoutSubviews()
        fitToContent()
    }

    /// Asks the host for the card's real height. Called after every layout pass and right after
    /// ``render(category:title:subtitle:body:userInfo:)``, so the card never waits on a later layout
    /// to leave its initial size.
    private func fitToContent() {
        let width = view.bounds.width > 64 ? view.bounds.width : UIScreen.main.bounds.width - 16
        let fitted = stack.systemLayoutSizeFitting(CGSize(width: width - 32, height: UIView.layoutFittingCompressedSize.height),
                                                   withHorizontalFittingPriority: .required,
                                                   verticalFittingPriority: .fittingSizeLevel).height + 28
        // Full-screen card (owner 2026-10-21): grow with the content up to ~the whole screen; longer
        // content (a resume preview) scrolls inside the card.
        let screen = UIScreen.main.bounds.height
        // Floor is small on purpose: a short push gets a short card, never a tall empty panel.
        let targetH = min(max(fitted, 96), screen * 0.9)
        if abs(preferredContentSize.height - targetH) > 1 {
            preferredContentSize = CGSize(width: width, height: targetH)
        }
    }

    // MARK: render

    func didReceive(_ notification: UNNotification) {
        let content = notification.request.content
        NSLog("[CCCard] didReceive category=%@", content.categoryIdentifier)
        if #available(iOS 12.0, *), originalActions.isEmpty {
            originalActions = extensionContext?.notificationActions ?? []
        }
        render(category: content.categoryIdentifier, title: content.title, subtitle: content.subtitle,
               body: content.body, userInfo: content.userInfo)
        view.layoutIfNeeded()
        fitToContent()
    }

    /// Draws the whole card from the push's own fields. Split from ``didReceive(_:)`` so the CI
    /// simulator test (ios-native/CardRenderTests) renders every category's fixture through this
    /// exact code and fails the TestFlight run on a crash or an empty card (2026-10-28: the owner
    /// saw a blank card on every push and the old contract only string-matched this file).
    func render(category: String, title rawTitle: String, subtitle rawSubtitle: String, body: String,
                userInfo: [AnyHashable: Any]) {
        self.category = category
        cc = userInfo["cc"] as? [String: Any] ?? [:]
        loadViewIfNeeded()
        stack.arrangedSubviews.forEach { $0.removeFromSuperview() }
        statusLabel = nil
        formFields = []
        formAnswers = [:]
        formChips = [:]
        formTexts = [:]
        formCounters = [:]
        formSubmit = nil
        formSubmitTitle = "Save"
        formMessage = nil
        formViews = []
        formOptionTitles = [:]
        actionButtons = []
        actionRows = []
        toastView?.removeFromSuperview()
        let content = (title: rawTitle, subtitle: rawSubtitle, body: body)
        let media = cc["media"] as? [String: Any] ?? [:]
        let card = media["card"] as? [String: Any] ?? [:]
        let rich = cc["rich"] as? [String: Any] ?? [:]
        let accent = UIColor(ccHex: media["accent"] as? String) ?? .systemBlue
        let icon = media["icon"] as? String ?? "bell.fill"

        let label = (media["label"] as? String ?? "CoachCompass").uppercased()
        let title = (card["company"] as? String) ?? (content.title.isEmpty ? "CoachCompass" : content.title)
        let subtitle = (card["role"] as? String) ?? (content.subtitle.isEmpty ? nil : content.subtitle)
        cardTitle = title
        cardSubtitle = subtitle ?? ""
        cardBody = content.body
        cardAccent = accent
        let more = makeMoreButton()
        moreButton = more
        let header = HeaderView(label: label, title: title, subtitle: subtitle, accent: accent, icon: icon, accessory: more)
        stack.addArrangedSubview(header)
        header.loadLogo(media["logo_url"] as? String)

        if category == Self.ownerUpdateCategory {
            renderOwnerUpdate(userInfo: userInfo, body: content.body, accent: accent)
            addBuildFooter(category: category)
            more.menu = UIMenu(title: "", children: overflowItems())
            view.setNeedsLayout()
            return
        }
        if category == "cc.network.outreach_draft", let outreach = cc["outreach"] as? [String: Any] {
            renderOutreach(outreach, accent: accent)
            addBuildFooter(category: category)
            more.menu = UIMenu(title: "", children: overflowItems())
            view.setNeedsLayout()
            return
        }
        let jobLike = Self.jobCategories.contains(category) && (card["company"] != nil || card["fit"] != nil
            || card["match"] != nil || card["role"] != nil)
        if category == "cc.queue.outstanding" {
            renderQueue(card: card, lines: media["lines"] as? [String] ?? [], body: content.body)
        } else if jobLike {
            renderJob(card: card, accent: accent)
        } else {
            if let lines = cc["lines"] as? [String: Any], !lines.isEmpty {
                renderDecisionLines(lines, accent: accent)   // budget decision: the body IS the State line
            } else {
                addText(content.body, style: .body, color: CardColor.text)
            }
            let kpis = (rich["kpis"] as? [[Any]] ?? []).compactMap { pair -> String? in
                guard pair.count == 2 else { return nil }
                return "\(pair[0]) \(pair[1])"
            }
            if !kpis.isEmpty { stack.addArrangedSubview(ChipGrid(chips: kpis, accent: accent)) }
            for line in media["lines"] as? [String] ?? [] where line != content.body {
                addRow(symbol: "circle.fill", text: line, small: true)
            }
        }
        if !(jobLike && card["why"] != nil), let reason = rich["reason"] as? String, !reason.isEmpty {
            addRow(symbol: "sparkles", text: "Why: " + reason, lines: 6)
        }
        renderDocs(rich["docs"] as? [[String: Any]] ?? [], accent: accent)
        // Never blank (owner order 2026-11-04): a thin or unknown push still shows its alert text.
        if stack.arrangedSubviews.count < 2 {
            addText(content.body.isEmpty ? "Open CoachCompass to see this notification." : content.body,
                    style: .body, color: CardColor.text)
        }
        // Coach Moments (coach.moment, and any older category id that carries cc.rich.form): answer in
        // place. The form sits above the action buttons; its own status line sits under Save.
        if let form = rich["form"] as? [String: Any], !(form["fields"] as? [[String: Any]] ?? []).isEmpty {
            renderForm(form, accent: accent)
        }
        renderButtons(rich: rich, accent: accent)
        if statusLabel == nil {
            let status = UILabel()
            status.font = UIFont.preferredFont(forTextStyle: .footnote).withWeight(.semibold)
            status.textColor = accent
            status.numberOfLines = 0
            status.isHidden = true
            stack.addArrangedSubview(status)
            statusLabel = status
        }
        addBuildFooter(category: category)
        more.menu = UIMenu(title: "", children: overflowItems())
        view.setNeedsLayout()
    }

    /// EW_OWNER_UPDATE: which app, which build, and what was added, changed and fixed. The lists come
    /// from the custom keys app, build, added[], changed[], fixed[] (top level or under cc).
    private func renderOwnerUpdate(userInfo: [AnyHashable: Any], body: String, accent: UIColor) {
        func field(_ key: String) -> Any? { userInfo[key] ?? cc[key] }
        let app = field("app") as? String ?? "CoachCompass"
        let build = field("build").map { "\($0)" } ?? ""
        addRow(symbol: "app.badge.fill", text: build.isEmpty ? app : "\(app) · build \(build)", lines: 2)
        addText(body, style: .body, color: CardColor.text)
        for (key, title) in [("added", "ADDED"), ("changed", "CHANGED"), ("fixed", "FIXED")] {
            let items = (field(key) as? [Any] ?? []).map { "\($0)" }.filter { !$0.isEmpty }
            if items.isEmpty { continue }
            stack.addArrangedSubview(sectionLabel(title, accent: accent))
            for item in items { addRow(symbol: "circle.fill", text: item, lines: 4, small: true) }
        }
    }

    /// Small footer with the build and push type, so a screenshot of any card says exactly which
    /// binary and category drew it (2026-11-03 blank-card investigation).
    private func addBuildFooter(category: String) {
        let info = Bundle.main.infoDictionary ?? [:]
        let version = info["CFBundleShortVersionString"] as? String ?? "?"
        let build = info["CFBundleVersion"] as? String ?? "?"
        addText("v\(version) (\(build)) · \(category)", style: .caption2, color: CardColor.muted)
    }

    /// Budget decision push (owner order 2026-11-03, cc.budget.decision / cc.budget.confirmed): the
    /// owner's five lines from `cc.lines`, labelled and in his order. The buttons under them
    /// (rich.buttons through cc.signals, preview then unlocked Confirm) are line six; the big
    /// "Open decision" button lands on the same decision page (cc.click_url), never the home screen.
    private static let decisionLines: [(key: String, label: String, symbol: String)] = [
        ("state", "STATE", "exclamationmark.octagon.fill"),
        ("config", "CONFIG", "slider.horizontal.3"),
        ("ask", "ASK", "questionmark.circle.fill"),
        ("required", "REQUIRED", "arrow.left.arrow.right"),
        ("impact", "IMPACT", "chart.line.uptrend.xyaxis"),
    ]

    private func renderDecisionLines(_ lines: [String: Any], accent: UIColor) {
        for item in Self.decisionLines {
            guard let text = lines[item.key] as? String, !text.isEmpty else { continue }
            stack.addArrangedSubview(sectionLabel(item.label, accent: accent))
            addRow(symbol: item.symbol, text: text, lines: 5, small: item.key != "ask")
        }
    }

    private func renderJob(card: [String: Any], accent: UIColor) {
        var chips: [String] = []
        if let fit = card["fit"] as? NSNumber { chips.append("Fit \(fit.intValue)") }
        // 2026-10-21 receipt KPIs: match (the resume sent vs the posting), network strength with its
        // top percentile, and the stored interview odds. A KPI the backend did not store is absent.
        if let match = card["match"] as? NSNumber { chips.append("Match \(match.intValue)") }
        if let ats = card["ats"] as? NSNumber { chips.append("ATS \(ats.intValue)") }
        if let net = card["network"] as? NSNumber {
            var chip = "Network \(net.intValue)"
            if card["people"] == nil, let top = card["network_pct"] as? NSNumber { chip += " · top \(top.intValue)%" }
            chips.append(chip)
        }
        if let odds = card["odds"] as? NSNumber { chips.append("Odds \(odds.intValue)%") }
        if !chips.isEmpty { stack.addArrangedSubview(ChipGrid(chips: chips, accent: accent)) }
        if let receipt = card["receipt"] as? String { addRow(symbol: "checkmark.seal.fill", text: receipt, lines: 2) }
        if let email = card["email"] as? String { addRow(symbol: "envelope", text: email) }
        // 2026-10-10: the people the owner knows there, with faces (initials when no verified photo).
        let people = card["people"] as? [[String: Any]] ?? []
        if !people.isEmpty {
            var caption = card["connections"] as? String ?? ""
            if let top = card["network_pct"] as? NSNumber {
                let suffix = caption.isEmpty ? "Top \(top.intValue)% network" : " · top \(top.intValue)%"
                caption += suffix
            }
            stack.addArrangedSubview(PeopleRow(caption: caption, people: people, accent: accent))
        }
        if let loc = card["location"] as? String { addRow(symbol: "mappin.and.ellipse", text: loc) }
        if let pay = card["salary"] as? String { addRow(symbol: "dollarsign.circle", text: pay) }
        if let why = card["why"] as? String { addRow(symbol: "sparkles", text: "Why: " + why, lines: people.isEmpty ? 4 : 3) }
        if people.isEmpty, let about = card["about"] as? String { addRow(symbol: "building.2", text: about, lines: 2) }
        if let questions = card["questions"] as? String { addRow(symbol: "questionmark.circle.fill", text: questions) }
        if category == "cc.ready_submit" {
            let caption = UILabel()
            caption.text = "If not interested, also:"
            caption.font = .preferredFont(forTextStyle: .caption1)
            caption.textColor = CardColor.muted
            stack.addArrangedSubview(caption)
            stack.addArrangedSubview(toggleRow(title: "Skip this company", option: "company"))
            stack.addArrangedSubview(toggleRow(title: "Fewer roles like this", option: "similar"))
        }
    }

    private func renderQueue(card: [String: Any], lines: [String], body: String) {
        let forms = (card["forms"] as? NSNumber)?.intValue ?? 0
        let words = (card["need_words"] as? NSNumber)?.intValue ?? 0
        let drafts = (card["referral_drafts"] as? NSNumber)?.intValue ?? 0
        if forms > 0 { addRow(symbol: "paperplane.fill", text: "\(forms) form\(forms == 1 ? "" : "s") ready to submit") }
        if words > 0 { addRow(symbol: "questionmark.circle.fill", text: "\(words) need an answer from you") }
        if drafts > 0 { addRow(symbol: "person.2.fill", text: "\(drafts) referral draft\(drafts == 1 ? "" : "s") to send") }
        if forms + words + drafts == 0 { lines.forEach { addRow(symbol: "tray.fill", text: $0) } }
        if let next = card["next"] as? String { addRow(symbol: "arrow.forward.circle", text: "Next: " + next, lines: 2) }
        if lines.isEmpty && forms + drafts == 0 { addText(body, style: .body, color: CardColor.text) }
    }

    // MARK: document preview (tailored resume / letter)

    private func renderDocs(_ list: [[String: Any]], accent: UIColor) {
        docs = list.filter { signedCareerURL($0["url"] as? String) != nil }
        guard !docs.isEmpty else { return }
        stack.addArrangedSubview(sectionLabel("DOCUMENT", accent: accent))
        if docs.count > 1 {
            let tabs = UISegmentedControl(items: docs.map { ($0["t"] as? String) ?? "Document" })
            tabs.selectedSegmentIndex = 0
            tabs.addAction(UIAction { [weak self, weak tabs] _ in
                guard let self = self, let tabs = tabs else { return }
                UISelectionFeedbackGenerator().selectionChanged()
                self.loadDoc(at: tabs.selectedSegmentIndex)
            }, for: .valueChanged)
            stack.addArrangedSubview(tabs)
        }
        let title = UILabel()
        title.font = UIFont.preferredFont(forTextStyle: .subheadline).withWeight(.semibold)
        title.numberOfLines = 2
        title.textColor = CardColor.text
        title.text = "Loading…"
        stack.addArrangedSubview(title)
        docTitle = title
        let text = UITextView()
        text.isEditable = false
        text.isScrollEnabled = true
        text.font = .preferredFont(forTextStyle: .footnote)
        text.textColor = CardColor.text
        text.backgroundColor = CardColor.panel
        text.layer.cornerRadius = 10
        text.textContainerInset = UIEdgeInsets(top: 8, left: 6, bottom: 8, right: 6)
        text.heightAnchor.constraint(equalToConstant: 240).isActive = true
        stack.addArrangedSubview(text)
        docText = text
        let open = UIButton(configuration: .plain(), primaryAction: UIAction { [weak self] _ in
            guard let self = self, let url = self.docOpenURL else { return }
            self.impact.impactOccurred()
            self.openInApp(url)
        })
        open.contentHorizontalAlignment = .leading
        open.isHidden = true
        open.heightAnchor.constraint(greaterThanOrEqualToConstant: 44).isActive = true
        stack.addArrangedSubview(open)
        docOpen = open
        loadDoc(at: 0)
    }

    /// Fetches the signed preview (coachcompass.engineware.ai only): {title, text, open_url}.
    private func loadDoc(at index: Int) {
        guard index < docs.count, let url = signedCareerURL(docs[index]["url"] as? String) else { return }
        let name = (docs[index]["t"] as? String) ?? "document"
        docTitle?.text = "Loading \(name.lowercased())…"
        docText?.text = ""
        docOpen?.isHidden = true
        var request = URLRequest(url: url)
        request.timeoutInterval = 8
        URLSession.shared.dataTask(with: request) { [weak self] data, response, _ in
            let code = (response as? HTTPURLResponse)?.statusCode ?? 0
            let json = data.flatMap { try? JSONSerialization.jsonObject(with: $0) as? [String: Any] } ?? [:]
            DispatchQueue.main.async {
                guard let self = self else { return }
                if code == 200, let text = json["text"] as? String {
                    self.docTitle?.text = (json["title"] as? String) ?? name
                    self.docText?.text = text
                    if let raw = json["open_url"] as? String, let open = URL(string: raw) {
                        self.docOpenURL = open
                        self.docOpen?.setTitle("Open full \(name.lowercased()) ›", for: .normal)
                        self.docOpen?.isHidden = false
                    }
                } else {
                    self.docTitle?.text = code == 404 ? "No \(name.lowercased()) attached yet." : "Preview unavailable right now."
                }
                self.view.setNeedsLayout()
            }
        }.resume()
    }

    // MARK: opening the app
    //
    // 2026-10-28: the card no longer lists in-card LINKS. iOS does not honour
    // NSExtensionContext.open(_:) from a notification content extension, so every link silently
    // fell back to the push's default page ("sometimes the right screen, sometimes not"). The
    // exact pages are the foreground actions in the menu right under the card: each one forwards
    // its action id and the app routes it to that action's own record URL (src/lib/pushRouting.ts).

    /// Opens a coachcompass.engineware.ai page inside the app (URL scheme); anything else, or a failed open,
    /// falls back to the default action, which opens the push's own page (cc.click_url).
    private func openInApp(_ url: URL) {
        guard url.host?.lowercased() == "coachcompass.engineware.ai" || url.host?.lowercased() == "www.coachcompass.engineware.ai" else {
            extensionContext?.performNotificationDefaultAction()
            return
        }
        var path = url.path.isEmpty ? "/" : url.path
        if let query = url.query, !query.isEmpty { path += "?" + query }
        var parts = URLComponents()
        parts.scheme = "ai.coachcompass.app"
        parts.host = "open"
        parts.queryItems = [URLQueryItem(name: "path", value: path)]
        guard let deep = parts.url else { extensionContext?.performNotificationDefaultAction(); return }
        extensionContext?.open(deep) { [weak self] ok in
            if !ok { DispatchQueue.main.async { self?.extensionContext?.performNotificationDefaultAction() } }
        }
    }

    // MARK: referral-ask step-through

    private func renderOutreach(_ o: [String: Any], accent: UIColor) {
        let name = (o["name"] as? String) ?? "Your contact"
        outreachChannel = (o["channel"] as? String) ?? "linkedin"

        stack.addArrangedSubview(stepLabel("1  VERIFY CONTACT", accent: accent))
        var who = name
        if let title = o["title"] as? String, !title.isEmpty { who += " · " + title }
        addRow(symbol: "person.crop.circle.fill", text: who, lines: 2)
        if let rel = o["relationship"] as? String, !rel.isEmpty { addRow(symbol: "link", text: rel, lines: 2, small: true) }
        if let role = o["role"] as? String, !role.isEmpty { addRow(symbol: "briefcase", text: "For: " + role, lines: 2, small: true) }
        if (o["vip"] as? Bool) == true { addRow(symbol: "star.fill", text: "VIP: always asked by hand", small: true) }
        if let st = o["status"] as? String, !st.isEmpty {
            addRow(symbol: "clock", text: "Already " + st.replacingOccurrences(of: "_", with: " "), small: true)
        }

        stack.addArrangedSubview(stepLabel("2  EDIT MESSAGE", accent: accent))
        let editor = UITextView()
        editor.text = (o["body"] as? String) ?? ""
        editor.font = .preferredFont(forTextStyle: .callout)
        editor.textColor = CardColor.text
        editor.isEditable = true
        editor.isScrollEnabled = true
        editor.backgroundColor = CardColor.panel
        editor.layer.cornerRadius = 10
        editor.textContainerInset = UIEdgeInsets(top: 8, left: 6, bottom: 8, right: 6)
        editor.accessibilityLabel = "Message to \(name)"
        editor.heightAnchor.constraint(equalToConstant: 170).isActive = true
        stack.addArrangedSubview(editor)
        draftView = editor

        let channelName = ["email": "Mail", "text": "Messages", "whatsapp": "WhatsApp"][outreachChannel] ?? "LinkedIn"
        stack.addArrangedSubview(stepLabel("3  SEND IT YOURSELF", accent: accent))
        let hint = UILabel()
        hint.text = "Copy & open (below) copies this text and opens \(channelName). Paste and send it yourself; CoachCompass never sends it."
        hint.font = .preferredFont(forTextStyle: .caption1)
        hint.textColor = CardColor.muted
        hint.numberOfLines = 0
        stack.addArrangedSubview(hint)

        let row = UIStackView()
        row.axis = .horizontal
        row.spacing = 8
        row.distribution = .fillEqually
        row.addArrangedSubview(button("Copy", filled: true, accent: accent) { [weak self] in self?.copyDraft() })
        if signalURL("mark_outreach_sent") != nil {
            row.addArrangedSubview(button("Mark sent", filled: false, accent: accent) { [weak self] in
                guard let self = self else { return }
                self.runSignal("mark_outreach_sent", text: self.draftView?.text) { ok, _ in
                    self.showStatus(ok ? "Recorded as sent" : "Not recorded. Use the Network tab.")
                    if ok {
                        DispatchQueue.main.asyncAfter(deadline: .now() + 0.8) {
                            self.extensionContext?.dismissNotificationContentExtension()
                        }
                    }
                }
            })
        }
        row.addArrangedSubview(button("Network", filled: false, accent: accent) { [weak self] in
            self?.impact.impactOccurred()
            self?.extensionContext?.performNotificationDefaultAction()   // this job's Network tab
        })
        stack.addArrangedSubview(row)
        let status = UILabel()
        status.font = UIFont.preferredFont(forTextStyle: .footnote).withWeight(.semibold)
        status.textColor = accent
        status.numberOfLines = 0
        status.isHidden = true
        stack.addArrangedSubview(status)
        statusLabel = status
    }

    /// The edited message on the clipboard (the owner pastes it into his own channel).
    private func copyDraft() {
        let text = (draftView?.text ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
        guard !text.isEmpty else { notice.notificationOccurred(.warning); return }
        UIPasteboard.general.string = text
        notice.notificationOccurred(.success)
        showStatus("Copied. Paste it into your message.")
    }

    private func showStatus(_ text: String, failure: Bool = false) {
        if failure {
            statusLabel?.textColor = UIColor(red: 1, green: 0.56, blue: 0.56, alpha: 1)
        } else {
            statusLabel?.textColor = cardAccent
        }
        statusLabel?.text = text
        statusLabel?.isHidden = false
        view.setNeedsLayout()
    }

    private func stepLabel(_ text: String, accent: UIColor) -> UILabel {
        let label = UILabel()
        label.text = text
        label.font = .systemFont(ofSize: 12, weight: .heavy)
        label.textColor = accent
        return label
    }

    private func sectionLabel(_ text: String, accent: UIColor) -> UILabel { stepLabel(text, accent: accent) }

    // MARK: Coach Moments form (answer in place, never opens the app)
    //
    // cc.rich.form = {"fields": [...], "submit": {"t": "Save", "signal": "answer"}}. Field types:
    //   pick   one player / option: a 2- or 3-column grid of >= 44 pt chips, the picked one filled
    //   multi  up to `max` options ("2 of 3 picked")
    //   scale  min...max number buttons (0-10 is two rows of six)
    //   text   a multiline box (>= 88 pt), `prefill` / `placeholder`
    // Save POSTs {"answers": {"<field id>": value}} to the signed cc.signals[submit.signal] link
    // (coachcompass.engineware.ai only, 8 s), shows the server's message, and on success locks the
    // form and closes the card.

    private func addFormView(_ view: UIView) {
        stack.addArrangedSubview(view)
        formViews.append(view)
    }

    private func renderForm(_ form: [String: Any], accent: UIColor) {
        formFields = form["fields"] as? [[String: Any]] ?? []
        let submit = form["submit"] as? [String: Any] ?? [:]
        formSignal = (submit["signal"] as? String) ?? "answer"
        formSubmitTitle = (submit["t"] as? String) ?? "Save"
        // A message moment (cc.rich.form.message): Send delivers the text field to the team, Preview shows it first.
        if let message = form["message"] as? [String: Any], let field = message["field"] as? String, !field.isEmpty {
            formMessage = (field: field, send: (message["send"] as? String) ?? "send",
                           preview: (message["preview"] as? String) ?? "preview",
                           to: (message["to"] as? String) ?? "the team")
        }
        for field in formFields {
            guard let id = field["id"] as? String, !id.isEmpty, let type = field["type"] as? String else { continue }
            let label = (field["label"] as? String) ?? ""
            let required = (field["required"] as? Bool) == true
            switch type {
            case "pick", "multi":
                let options = (field["options"] as? [[String: Any]] ?? []).compactMap { option -> (String, String)? in
                    guard let value = option["v"].map({ "\($0)" }), !value.isEmpty else { return nil }
                    return (value, (option["t"] as? String) ?? value)
                }
                guard !options.isEmpty else { continue }
                let multi = type == "multi"
                let limit = max((field["max"] as? NSNumber)?.intValue ?? 3, 1)
                var titles: [String: String] = [:]
                for option in options { titles[option.0] = option.1 }
                formOptionTitles[id] = titles
                addFormView(formHeading(label, required: required, counterFor: multi ? id : nil,
                                        limit: limit, accent: accent))
                let longest = options.map { $0.1.count }.max() ?? 0
                let chips: [(value: String, button: UIButton)] = options.map { option in
                    (value: option.0, button: chip(option.1, accent: accent) { [weak self] tapped in
                        self?.tapChip(field: id, value: option.0, button: tapped, multi: multi, limit: limit)
                    })
                }
                formChips[id] = chips
                addFormView(chipGrid(chips.map { $0.button }, columns: longest <= 12 ? 3 : 2))
            case "scale":
                let low = (field["min"] as? NSNumber)?.intValue ?? 0
                let high = (field["max"] as? NSNumber)?.intValue ?? 10
                guard high >= low, high - low <= 20 else { continue }
                addFormView(formHeading(label, required: required, counterFor: nil, limit: 0, accent: accent))
                let chips: [(value: String, button: UIButton)] = (low...high).map { n in
                    (value: String(n), button: chip(String(n), accent: accent) { [weak self] tapped in
                        self?.tapChip(field: id, value: String(n), button: tapped, multi: false, limit: 1)
                    })
                }
                formChips[id] = chips
                addFormView(chipGrid(chips.map { $0.button }, columns: 6))
            case "text":
                addFormView(formHeading(label, required: required, counterFor: nil, limit: 0, accent: accent))
                let box = PlaceholderTextView(placeholder: (field["placeholder"] as? String) ?? "Type here")
                box.text = (field["prefill"] as? String) ?? ""
                box.font = .preferredFont(forTextStyle: .callout)
                box.textColor = CardColor.text
                box.tintColor = accent
                box.isEditable = true
                box.isScrollEnabled = true
                box.backgroundColor = CardColor.panel
                box.layer.cornerRadius = 10
                box.textContainerInset = UIEdgeInsets(top: 8, left: 6, bottom: 8, right: 6)
                box.accessibilityLabel = label.isEmpty ? "Reply" : label
                box.inputAccessoryView = keyboardBar(for: box)
                box.layer.borderWidth = 1
                box.layer.borderColor = UIColor(white: 1, alpha: 0.10).cgColor
                box.heightAnchor.constraint(equalToConstant: formMessage?.field == id ? 128 : 96).isActive = true
                addFormView(box)
                formTexts[id] = box
            default:
                continue   // a field type this build does not know: the app still asks it
            }
        }
        // Save / Send / Preview are drawn with the card's other actions in renderButtons.
    }

    /// "MVP · REQUIRED" with, for a multi field, "0 of 3 picked" on the right.
    private func formHeading(_ text: String, required: Bool, counterFor id: String?, limit: Int, accent: UIColor) -> UIView {
        let title = sectionLabel(text.uppercased() + (required ? " · REQUIRED" : ""), accent: accent)
        title.numberOfLines = 2
        guard let id = id else { return title }
        let counter = UILabel()
        counter.text = "0 of \(limit) picked"
        counter.font = UIFont.preferredFont(forTextStyle: .caption1).withWeight(.semibold)
        counter.textColor = CardColor.muted
        counter.setContentHuggingPriority(.required, for: .horizontal)
        counter.setContentCompressionResistancePriority(.required, for: .horizontal)
        formCounters[id] = counter
        let row = UIStackView(arrangedSubviews: [title, counter])
        row.axis = .horizontal
        row.alignment = .firstBaseline
        row.spacing = 8
        return row
    }

    private func tapChip(field id: String, value: String, button tapped: UIButton, multi: Bool, limit: Int) {
        let chips = formChips[id] ?? []
        if multi {
            var picked = formAnswers[id] as? [String] ?? []
            if let at = picked.firstIndex(of: value) {
                picked.remove(at: at)
                tapped.isSelected = false
            } else {
                guard picked.count < limit else {
                    notice.notificationOccurred(.warning)
                    showToast("Pick up to \(limit). Tap one to unpick it first.", kind: .warning)
                    return
                }
                picked.append(value)
                tapped.isSelected = true
            }
            formAnswers[id] = picked
            formCounters[id]?.text = "\(picked.count) of \(limit) picked"
        } else {
            for chip in chips { chip.button.isSelected = chip.button === tapped }
            formAnswers[id] = value
        }
        UISelectionFeedbackGenerator().selectionChanged()
    }

    /// The answers in the server's shape, or the first required field still empty.
    private func collectAnswers() -> (answers: [String: Any], missing: String?) {
        var answers: [String: Any] = [:]
        var missing: String?
        for field in formFields {
            guard let id = field["id"] as? String, let type = field["type"] as? String else { continue }
            switch type {
            case "pick":
                if let value = formAnswers[id] as? String { answers[id] = value }
            case "multi":
                if let values = formAnswers[id] as? [String], !values.isEmpty { answers[id] = values }
            case "scale":
                if let value = formAnswers[id] as? String, let n = Int(value) { answers[id] = n }
            case "text":
                let text = (formTexts[id]?.text ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
                if !text.isEmpty { answers[id] = text }
            default:
                continue
            }
            let known = formChips[id] != nil || formTexts[id] != nil
            if missing == nil, known, (field["required"] as? Bool) == true, answers[id] == nil {
                let label = (field["label"] as? String) ?? ""
                let verb = type == "text" ? "Type an answer for" : "Pick an answer for"
                missing = label.isEmpty ? "Answer every required question first." : "\(verb) \u{201C}\(label)\u{201D} first."
            }
        }
        return (answers, missing)
    }

    /// Save (or Save draft): spinner while the signed call runs, then green with a check and the short summary
    /// ("MVP saved: #2 Ava R."), a toast with the server's sentence and the form collapsed to a done panel.
    /// On failure: red "Didn't save - tap to retry" and the server's reason.
    func submitForm() {
        formTexts.values.forEach { $0.resignFirstResponder() }
        guard formSubmit?.phase != .loading, formSubmit?.phase != .success else { return }
        let result = collectAnswers()
        if let missing = result.missing {
            notice.notificationOccurred(.warning)
            showStatus(missing)
            showToast(missing, kind: .warning)
            formSubmit?.shake()
            return
        }
        guard signalURL(formSignal) != nil else {
            notice.notificationOccurred(.warning)
            showStatus("This card cannot save here. Open CoachCompass to answer.")
            showToast("This card cannot save here. Open CoachCompass to answer.", kind: .warning)
            return
        }
        let button = formSubmit
        let summary = saveSummary()
        statusLabel?.isHidden = true
        button?.setPhase(.loading, title: "Saving…")
        NSLog("[CCCard] save start")
        runSignal(formSignal, text: nil, body: ["answers": result.answers]) { [weak self] ok, json in
            guard let self = self else { return }
            let success = ok && ((json["ok"] as? Bool) ?? true)
            let message = json["message"] as? String
            NSLog("[CCCard] save done ok=%d", success ? 1 : 0)
            guard success else {
                let why = message ?? "Not saved. Check your connection and tap Save again."
                button?.setPhase(.failure, title: "Didn't save - tap to retry")
                self.showToast(why, kind: .failure)
                self.showStatus(why, failure: true)
                return
            }
            button?.setPhase(.success, title: summary)
            self.showToast(message ?? summary, kind: .success)
            self.finishForm(title: summary, detail: message, winner: button)
        }
    }

    /// The short success text for the Save button, from what the coach picked.
    private func saveSummary() -> String {
        if formMessage != nil { return "Draft saved" }
        var scales: [String] = []
        for field in formFields {
            guard let id = field["id"] as? String, let type = field["type"] as? String else { continue }
            let label = (field["label"] as? String) ?? ""
            if type == "pick", let value = formAnswers[id] as? String {
                let picked = formOptionTitles[id]?[value] ?? value
                let name = label.uppercased().contains("MVP") ? "MVP" : label
                return name.isEmpty ? "Saved: \(picked)" : "\(name) saved: \(picked)"
            }
            if type == "scale", let value = formAnswers[id] as? String {
                let high = (field["max"] as? NSNumber)?.intValue ?? 10
                scales.append("\(value)/\(high)")
            }
        }
        if scales.count == 1 { return "Rated \(scales[0])" }
        if !scales.isEmpty { return "Saved: " + scales.joined(separator: " · ") }
        for field in formFields where (field["type"] as? String) == "multi" {
            if let id = field["id"] as? String, let picked = formAnswers[id] as? [String], !picked.isEmpty {
                return "Saved: \(picked.count) checked"
            }
        }
        return "Saved"
    }

    /// After a successful Save or Send: lock the inputs, collapse the form into a green done panel, hide the
    /// other actions (Open stays) and close the card a moment later.
    private func finishForm(title: String, detail: String?, winner: CardButton?) {
        statusLabel?.isHidden = true
        for chips in formChips.values { chips.forEach { $0.button.isEnabled = false } }
        for box in formTexts.values { box.isEditable = false }
        let anchor = formViews.first(where: { $0.superview != nil })
        previewPanel?.removeFromSuperview()
        formViews.forEach { $0.isHidden = true }
        donePanel?.removeFromSuperview()
        let panel = DonePanel(title: title, detail: detail == title ? nil : detail)
        if let anchor = anchor, let at = stack.arrangedSubviews.firstIndex(of: anchor) {
            stack.insertArrangedSubview(panel, at: at)
        } else {
            stack.insertArrangedSubview(panel, at: min(1, stack.arrangedSubviews.count))
        }
        donePanel = panel
        for button in actionButtons where button !== winner && button !== openButton {
            button.isHidden = true
        }
        for row in actionRows { row.isHidden = row.arrangedSubviews.allSatisfy { $0.isHidden } }
        view.setNeedsLayout()
        DispatchQueue.main.asyncAfter(deadline: .now() + 2.4) { [weak self] in
            self?.extensionContext?.dismissNotificationContentExtension()
        }
    }

    /// A selectable chip: filled with the accent when selected, the panel colour otherwise.
    private func chip(_ title: String, accent: UIColor, action: @escaping (UIButton) -> Void) -> UIButton {
        var config = UIButton.Configuration.filled()
        config.title = title
        config.cornerStyle = .large
        config.titleLineBreakMode = .byTruncatingTail
        config.contentInsets = NSDirectionalEdgeInsets(top: 10, leading: 6, bottom: 10, trailing: 6)
        config.titleTextAttributesTransformer = UIConfigurationTextAttributesTransformer { incoming in
            var outgoing = incoming
            outgoing.font = UIFont.systemFont(ofSize: 15, weight: .semibold)
            return outgoing
        }
        config.baseBackgroundColor = CardColor.panel
        config.baseForegroundColor = CardColor.text
        let chip = UIButton(configuration: config)
        config.imagePadding = 3
        config.preferredSymbolConfigurationForImage = UIImage.SymbolConfiguration(pointSize: 10, weight: .heavy)
        config.background.strokeColor = UIColor(white: 1, alpha: 0.08)
        config.background.strokeWidth = 1
        chip.configuration = config
        // Picked: accent fill, a check mark and a bright edge, so the choice reads at a glance (2026-11-10).
        chip.configurationUpdateHandler = { button in
            guard var updated = button.configuration else { return }
            updated.baseBackgroundColor = button.isSelected ? accent : CardColor.panel
            updated.baseForegroundColor = button.isSelected ? .white : CardColor.text
            updated.image = button.isSelected ? UIImage(systemName: "checkmark") : nil
            updated.background.strokeColor = button.isSelected ? UIColor(white: 1, alpha: 0.45) : UIColor(white: 1, alpha: 0.08)
            button.configuration = updated
        }
        chip.addAction(UIAction { [weak chip] _ in
            guard let chip = chip else { return }
            action(chip)
        }, for: .primaryActionTriggered)
        chip.accessibilityLabel = title
        chip.heightAnchor.constraint(greaterThanOrEqualToConstant: 44).isActive = true   // tap target
        return chip
    }

    /// Rows of `columns` equal-width chips; the last row is padded so every chip keeps the same width.
    private func chipGrid(_ buttons: [UIButton], columns: Int) -> UIView {
        let grid = UIStackView()
        grid.axis = .vertical
        grid.spacing = 6
        var index = 0
        while index < buttons.count {
            var cells: [UIView] = buttons[index..<min(index + columns, buttons.count)].map { $0 as UIView }
            while cells.count < columns { cells.append(UIView()) }
            let row = UIStackView(arrangedSubviews: cells)
            row.axis = .horizontal
            row.spacing = 6
            row.distribution = .fillEqually
            grid.addArrangedSubview(row)
            index += columns
        }
        return grid
    }

    /// "Done" above the keyboard, so the owner can get back to the chips and Save.
    private func keyboardBar(for box: UITextView) -> UIView {
        let bar = UIToolbar(frame: CGRect(x: 0, y: 0, width: 320, height: 44))
        bar.barStyle = .black
        bar.items = [
            UIBarButtonItem.flexibleSpace(),
            UIBarButtonItem(systemItem: .done, primaryAction: UIAction { [weak box] _ in box?.resignFirstResponder() }),
        ]
        bar.sizeToFit()
        return bar
    }

    // MARK: buttons (execute in place)

    /// The action area (owner order 2026-11-10): one glossy primary action full width (Save, Send, Mark done,
    /// or Open when nothing else is primary), then the secondary glass buttons two per row. Save + Open alone
    /// share one row. Every button is 48 pt tall with a 10 pt gap.
    private func renderButtons(rich: [String: Any], accent: UIColor) {
        var primary: [CardButton] = []
        var secondary: [CardButton] = []
        if !formFields.isEmpty {
            if let message = formMessage, signalURL(message.send) != nil {
                let send = CardButton(title: "Send", symbol: "paperplane.fill", style: .primary, accent: accent) { [weak self] _ in
                    self?.sendMessage()
                }
                send.accessibilityIdentifier = "cc.card.send"
                sendButton = send
                primary.append(send)
                let preview = CardButton(title: "Preview", symbol: "eye", style: .secondary, accent: accent) { [weak self] _ in
                    self?.togglePreview()
                }
                preview.accessibilityIdentifier = "cc.card.preview.button"
                previewButton = preview
                secondary.append(preview)
                let save = CardButton(title: formSubmitTitle, symbol: "square.and.arrow.down", style: .secondary,
                                      accent: accent) { [weak self] _ in self?.submitForm() }
                formSubmit = save
                secondary.append(save)
            } else {
                let save = CardButton(title: formSubmitTitle, symbol: "checkmark", style: .primary, accent: accent) { [weak self] _ in
                    self?.submitForm()
                }
                save.accessibilityIdentifier = "cc.card.save"
                formSubmit = save
                primary.append(save)
            }
        }
        var specs: [[String: Any]] = []
        for spec in rich["buttons"] as? [[String: Any]] ?? [] {
            if let id = spec["id"] as? String, signalURL(id) != nil { specs.append(spec) }
        }
        if specs.isEmpty {
            // builds of the backend before the universal card: the shipped in-card extras
            let legacy: [(String, String)] = category == "cc.pipeline.receipt"
                ? [("mark_reviewed", "Mark reviewed")]
                : [("snooze_tonight", "Tonight"), ("snooze_tomorrow", "Tomorrow")]
            for (id, title) in legacy where signalURL(id) != nil {
                specs.append(["id": id, "t": title])
            }
        }
        var inputs: [[String: Any]] = []
        for spec in specs {
            guard let id = spec["id"] as? String else { continue }
            if spec["input"] is [String: Any] { inputs.append(spec); continue }
            let title = (spec["t"] as? String) ?? id
            let destructive = (spec["style"] as? String) == "destructive"
            let preview = (spec["preview"] as? Bool) == true
            let needsConfirm = preview || spec["confirm"] != nil
            let style: CardButton.Style = destructive ? .destructive : ((primary.isEmpty && !needsConfirm) ? .primary : .secondary)
            let item = CardButton(title: title, symbol: (spec["icon"] as? String) ?? CardButton.symbol(for: title, id: id),
                                  style: style, accent: destructive ? UIColor.systemRed : accent) { [weak self] tapped in
                guard let self = self else { return }
                if needsConfirm {
                    self.startConfirm(id: id, title: title, preview: preview, text: spec["confirm"] as? String,
                                      auth: (spec["auth"] as? Bool) == true || preview, accent: accent)
                    return
                }
                self.execute(id, title: title, confirmed: false, button: tapped)
            }
            if style == .primary { primary.append(item) } else { secondary.append(item) }
        }
        let open = CardButton(title: "Open", symbol: "arrow.up.forward.app", style: primary.isEmpty ? .primary : .secondary,
                              accent: accent) { [weak self] _ in self?.openApp() }
        open.accessibilityIdentifier = "cc.card.open"
        openButton = open
        if open.style == .primary { primary.append(open) } else { secondary.append(open) }
        actionButtons = primary + secondary
        var rows: [[CardButton]] = []
        if primary.count == 1 && secondary.count == 1 {
            rows = [primary + secondary]
        } else {
            rows = primary.map { [$0] }
            var index = 0
            while index < secondary.count {
                rows.append(Array(secondary[index..<min(index + 2, secondary.count)]))
                index += 2
            }
        }
        let block = UIStackView()
        block.axis = .vertical
        block.spacing = 10
        for items in rows {
            let row = UIStackView(arrangedSubviews: items)
            row.axis = .horizontal
            row.spacing = 10
            row.distribution = .fillEqually
            block.addArrangedSubview(row)
            actionRows.append(row)
        }
        if let last = stack.arrangedSubviews.last { stack.setCustomSpacing(16, after: last) }
        stack.addArrangedSubview(block)
        for spec in inputs { stack.addArrangedSubview(amountRow(spec, accent: accent)) }
    }

    /// "Raise by amount" (2026-10-28 owner order): type $5 or 15%, Preview asks the server for the
    /// exact before -> after (nothing changes), then the unlocked Confirm applies that amount.
    private func amountRow(_ spec: [String: Any], accent: UIColor) -> UIView {
        let id = spec["id"] as? String ?? ""
        let title = (spec["t"] as? String) ?? "Raise by amount"
        let input = spec["input"] as? [String: Any] ?? [:]
        let field = UITextField()
        field.placeholder = (input["placeholder"] as? String) ?? "$5 or 15%"
        field.borderStyle = .roundedRect
        field.keyboardType = .numbersAndPunctuation
        field.returnKeyType = .done
        field.font = .preferredFont(forTextStyle: .body)
        field.textColor = CardColor.text
        field.backgroundColor = CardColor.panel
        field.accessibilityLabel = title
        field.heightAnchor.constraint(greaterThanOrEqualToConstant: 44).isActive = true
        let preview = button((input["button"] as? String) ?? "Preview", filled: false, accent: accent) { [weak self, weak field] in
            guard let self = self else { return }
            let amount = (field?.text ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
            field?.resignFirstResponder()
            guard !amount.isEmpty else { self.notice.notificationOccurred(.warning); self.showStatus("Type an amount like $5 or 15%."); return }
            self.startConfirm(id: id, title: "\(title) \(amount)", preview: true, text: nil, auth: true,
                              accent: accent, amount: amount)
        }
        let row = UIStackView(arrangedSubviews: [field, preview])
        row.axis = .horizontal
        row.spacing = 8
        row.distribution = .fillProportionally
        preview.setContentHuggingPriority(.required, for: .horizontal)
        let label = sectionLabel(title.uppercased(), accent: accent)
        let column = UIStackView(arrangedSubviews: [label, row])
        column.axis = .vertical
        column.spacing = 6
        return column
    }

    /// Step 1 of an owner-confirmed decision: show its effect (from the server for preview-type
    /// links: the exact before -> after, nothing changes) and swap the action menu for Confirm.
    private func startConfirm(id: String, title: String, preview: Bool, text: String?, auth: Bool, accent: UIColor,
                              amount: String? = nil) {
        impact.impactOccurred()
        confirmPanel?.removeFromSuperview()
        let panel = UIStackView()
        panel.axis = .vertical
        panel.spacing = 6
        panel.isLayoutMarginsRelativeArrangement = true
        panel.layoutMargins = UIEdgeInsets(top: 10, left: 12, bottom: 10, right: 12)
        panel.backgroundColor = accent.withAlphaComponent(0.10)
        panel.layer.cornerRadius = 12
        let head = UILabel()
        head.text = "CONFIRM · " + title.uppercased()
        head.font = .systemFont(ofSize: 12, weight: .heavy)
        head.textColor = accent
        let body = UILabel()
        body.numberOfLines = 0
        body.font = .preferredFont(forTextStyle: .subheadline)
        body.textColor = CardColor.text
        body.text = preview ? "Checking what this changes…" : (text ?? "\(title)?")
        let hint = UILabel()
        hint.numberOfLines = 0
        hint.font = .preferredFont(forTextStyle: .caption1)
        hint.textColor = CardColor.muted
        panel.addArrangedSubview(head)
        panel.addArrangedSubview(body)
        panel.addArrangedSubview(hint)
        let cancel = button("Cancel", filled: false, accent: CardColor.muted) { [weak self] in self?.cancelConfirm() }
        let row = UIStackView(arrangedSubviews: [cancel])
        row.axis = .horizontal
        row.spacing = 8
        row.distribution = .fillEqually
        panel.addArrangedSubview(row)
        if let status = statusLabel, let at = stack.arrangedSubviews.firstIndex(of: status) {
            stack.insertArrangedSubview(panel, at: at)
        } else {
            stack.addArrangedSubview(panel)
        }
        confirmPanel = panel
        pending = (id, title, preview, amount)
        view.setNeedsLayout()

        let arm: (Bool) -> Void = { [weak self] applicable in
            guard let self = self else { return }
            guard applicable else { hint.text = "Nothing to confirm."; return }
            if auth, #available(iOS 12.0, *) {
                // The decision itself runs only from this unlocked system action.
                hint.text = "Tap \"Confirm: \(title)\" below. iPhone asks for Face ID first."
                self.extensionContext?.notificationActions = [
                    UNNotificationAction(identifier: Self.confirmId, title: "Confirm: \(title)",
                                         options: [.authenticationRequired]),
                    UNNotificationAction(identifier: Self.cancelId, title: "Cancel", options: []),
                ]
            } else {
                row.addArrangedSubview(self.button("Confirm", filled: true, accent: accent) { [weak self] in
                    self?.execute(id, title: title, confirmed: true)
                })
            }
        }
        guard preview else { arm(true); return }
        runSignal(id, text: amount, confirm: false) { [weak self] ok, json in
            let applicable = ok && (json["applicable"] as? Bool ?? false)
            body.text = (json["preview"] as? String) ?? (json["message"] as? String)
                ?? (ok ? "No preview available." : "Could not reach CoachCompass. Try the budget page.")
            arm(applicable)
            self?.view.setNeedsLayout()
        }
    }

    private func cancelConfirm() {
        pending = nil
        confirmPanel?.removeFromSuperview()
        if #available(iOS 12.0, *) { extensionContext?.notificationActions = originalActions }
        view.setNeedsLayout()
    }

    /// Runs one signed action in place and reports the server's message.
    private func execute(_ id: String, title: String, confirmed: Bool, button: CardButton? = nil,
                         done: (() -> Void)? = nil) {
        let preview = pending?.id == id && pending?.preview == true
        let amount = pending?.id == id ? pending?.amount : nil
        button?.setPhase(.loading, title: CardButton.progressTitle(for: id))
        runSignal(id, text: amount, confirm: confirmed && preview) { [weak self] ok, json in
            guard let self = self else { return }
            let success = ok && ((json["ok"] as? Bool) ?? true)
            let message = (json["message"] as? String) ?? ((json["result"] as? [String: Any])?["message"] as? String)
            let text = message ?? (success ? "\(title): done." : "\(title) did not go through. Open the app to retry.")
            self.showToast(text, kind: success ? .success : .failure)
            if success {
                button?.setPhase(.success, title: (json["short"] as? String) ?? CardButton.doneTitle(for: id, title: title))
            } else {
                button?.setPhase(.failure, title: "Didn't go through - tap to retry")
            }
            if button == nil || !success { self.showStatus(text, failure: !success) }
            if confirmed { self.cancelConfirm() }
            if success && !confirmed && done == nil {
                DispatchQueue.main.asyncAfter(deadline: .now() + 1.8) {
                    self.extensionContext?.dismissNotificationContentExtension()
                }
            }
            done?()
        }
    }

    // MARK: actions

    func didReceive(_ response: UNNotificationResponse,
                    completionHandler completion: @escaping (UNNotificationContentExtensionResponseOption) -> Void) {
        let id = response.actionIdentifier
        if id == Self.confirmId, let p = pending {
            execute(p.id, title: p.title, confirmed: true) {
                DispatchQueue.main.asyncAfter(deadline: .now() + 1.4) { completion(.dismiss) }
            }
            return
        }
        if id == Self.cancelId {
            cancelConfirm()
            completion(.doNotDismiss)
            return
        }
        if id == "open" {
            // coach.moment "Open CoachCompass": the one foreground action, always handled by the app.
            impact.impactOccurred()
            completion(.dismissAndForwardAction)
            return
        }
        if id == "send_outreach" {
            // Copy the edited text, then let the app open the owner's own channel (never a send).
            copyDraft()
            completion(.dismissAndForwardAction)
            return
        }
        if id == "mark_outreach_sent", signalURL(id) != nil {
            runSignal(id, text: draftView?.text) { [weak self] ok, json in
                guard let self = self else { completion(.dismiss); return }
                self.confirmSystemAction(ok: ok, json: json, fallback: "Recorded as sent.", completion: completion)
            }
            return
        }
        // Preview-first decisions picked from the action menu (red alert fixes): show the exact
        // effect in the card and wait for the unlocked Confirm.
        let spec = (cc["rich"] as? [String: Any])?["buttons"] as? [[String: Any]] ?? []
        if let s = spec.first(where: { ($0["id"] as? String) == id }), (s["preview"] as? Bool) == true, signalURL(id) != nil {
            let accent = UIColor(ccHex: (cc["media"] as? [String: Any])?["accent"] as? String) ?? .systemBlue
            let typed = (response as? UNTextInputNotificationResponse)?.userText
                .trimmingCharacters(in: .whitespacesAndNewlines)
            let title = (s["t"] as? String) ?? id
            startConfirm(id: id, title: typed.map { "\(title) \($0)" } ?? title, preview: true, text: nil, auth: true,
                         accent: accent, amount: typed)
            completion(.doNotDismiss)
            return
        }
        guard signalURL(id) != nil else {
            impact.impactOccurred()
            completion(.dismissAndForwardAction)   // Open form, More…, default tap: the app handles it
            return
        }
        let text = (response as? UNTextInputNotificationResponse)?.userText
        let fallback = id == "reply" ? "Reply saved." : (id == "snooze" ? "Snoozed. We'll remind you in an hour." : "Done.")
        runSignal(id, text: text) { [weak self] ok, json in
            guard let self = self else { completion(.dismiss); return }
            self.confirmSystemAction(ok: ok, json: json, fallback: fallback, completion: completion)
        }
    }

    /// A system action under the card (Reply, Snooze, Mark done) also confirms in the card: a toast with the
    /// server's sentence, then the card closes 1.4 s later so the coach sees it.
    private func confirmSystemAction(ok: Bool, json: [String: Any], fallback: String,
                                     completion: @escaping (UNNotificationContentExtensionResponseOption) -> Void) {
        let success = ok && ((json["ok"] as? Bool) ?? true)
        let message = (json["message"] as? String) ?? (success ? fallback : "That did not go through. Open CoachCompass to retry.")
        showToast(message, kind: success ? .success : .failure)
        DispatchQueue.main.asyncAfter(deadline: .now() + 1.4) { completion(.dismiss) }
    }

    private func signalURL(_ id: String) -> URL? {
        guard let signals = cc["signals"] as? [String: Any] else { return nil }
        return signedCareerURL(signals[id] as? String)
    }

    /// Only https://coachcompass.engineware.ai links are ever called from the card.
    private func signedCareerURL(_ raw: String?) -> URL? {
        guard let raw = raw, let url = URL(string: raw), url.scheme == "https",
              url.host?.lowercased() == "coachcompass.engineware.ai" else { return nil }
        return url
    }

    /// Calls the signed link in the background (8 s cap) with haptic feedback. ``confirm`` adds
    /// confirm=1 (preview-first links apply only with it). The JSON answer goes to ``done``.
    private func runSignal(_ id: String, text: String?, confirm: Bool = false, body: [String: Any]? = nil,
                           done: @escaping (Bool, [String: Any]) -> Void) {
        guard var url = signalURL(id) else { done(false, [:]); return }
        impact.impactOccurred()
        var extraItems: [URLQueryItem] = []
        if id == "not_interested", !toggles.isEmpty {
            extraItems.append(URLQueryItem(name: "o", value: toggles.sorted().joined(separator: ",")))
        }
        if confirm { extraItems.append(URLQueryItem(name: "confirm", value: "1")) }
        if !extraItems.isEmpty, var parts = URLComponents(url: url, resolvingAgainstBaseURL: false) {
            parts.queryItems = (parts.queryItems ?? []) + extraItems
            url = parts.url ?? url
        }
        var request = URLRequest(url: url)
        request.timeoutInterval = 8
        if confirm { request.httpMethod = "POST" }
        if let body = body, JSONSerialization.isValidJSONObject(body) {
            // Coach Moments form: {"answers": {...}} as JSON.
            request.httpMethod = "POST"
            request.setValue("application/json", forHTTPHeaderField: "Content-Type")
            request.httpBody = try? JSONSerialization.data(withJSONObject: body)
        } else if let text = text?.trimmingCharacters(in: .whitespacesAndNewlines), !text.isEmpty {
            request.httpMethod = "POST"
            request.setValue("application/json", forHTTPHeaderField: "Content-Type")
            request.httpBody = try? JSONSerialization.data(withJSONObject: ["text": text])
        }
        let finish: (Int, Data?) -> Void = { [weak self] code, data in
            let ok = (200..<300).contains(code)
            var json = data.flatMap { try? JSONSerialization.jsonObject(with: $0) as? [String: Any] } ?? [:]
            if !ok, json["message"] == nil, let detail = json["detail"] as? String { json["message"] = detail }
            if ok, (json["ok"] as? Bool) == false { json["applicable"] = false }
            let success = ok && ((json["ok"] as? Bool) ?? true)
            DispatchQueue.main.async {
                self?.notice.notificationOccurred(success ? .success : .error)
                done(ok, json)
            }
        }
        if let transport = Self.transport {
            transport(request, finish)
            return
        }
        URLSession.shared.dataTask(with: request) { data, response, _ in
            finish((response as? HTTPURLResponse)?.statusCode ?? 0, data)
        }.resume()
    }

    // MARK: building blocks

    private func addRow(symbol: String, text: String, lines: Int = 1, small: Bool = false) {
        stack.addArrangedSubview(IconRow(symbol: symbol, text: text, lines: lines, small: small))
    }

    private func addText(_ text: String, style: UIFont.TextStyle, color: UIColor) {
        guard !text.isEmpty else { return }
        let label = UILabel()
        label.text = text
        label.numberOfLines = 0
        label.font = .preferredFont(forTextStyle: style)
        label.textColor = color
        stack.addArrangedSubview(label)
    }

    private func toggleRow(title: String, option: String) -> UIView {
        let label = UILabel()
        label.text = title
        label.font = .preferredFont(forTextStyle: .subheadline)
        label.textColor = CardColor.text
        let toggle = UISwitch()
        toggle.addAction(UIAction { [weak self, weak toggle] _ in
            guard let self = self, let toggle = toggle else { return }
            if toggle.isOn { self.toggles.insert(option) } else { self.toggles.remove(option) }
            UISelectionFeedbackGenerator().selectionChanged()
        }, for: .valueChanged)
        let row = UIStackView(arrangedSubviews: [label, toggle])
        row.axis = .horizontal
        row.alignment = .center
        row.spacing = 8
        return row
    }

    private func button(_ title: String, filled: Bool, accent: UIColor, action: @escaping () -> Void) -> UIButton {
        CardButton(title: title, symbol: CardButton.symbol(for: title), style: filled ? .primary : .secondary,
                   accent: accent) { _ in action() }
    }

    // MARK: message card: Send and Preview (2026-11-10)

    private func messageText() -> String {
        guard let message = formMessage else { return "" }
        return (formTexts[message.field]?.text ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
    }

    /// Send: the signed `send` link delivers the text through CoachCompass team messages (server: comms.py,
    /// one send per card, plan limits, parents by email, players by app push only). The button turns green with
    /// the server's own count ("Sent to 14 parents") only when the server says it was handed to email or APNs.
    func sendMessage() {
        guard let message = formMessage, let send = sendButton, send.phase != .loading, send.phase != .success else { return }
        formTexts.values.forEach { $0.resignFirstResponder() }
        let text = messageText()
        guard !text.isEmpty else {
            notice.notificationOccurred(.warning)
            showToast("Type a message first.", kind: .warning)
            send.shake()
            return
        }
        statusLabel?.isHidden = true
        send.setPhase(.loading, title: "Sending…")
        NSLog("[CCCard] send start")
        runSignal(message.send, text: text) { [weak self] ok, json in
            guard let self = self else { return }
            let success = ok && ((json["ok"] as? Bool) ?? true)
            let detail = json["message"] as? String
            NSLog("[CCCard] send done ok=%d", success ? 1 : 0)
            guard success else {
                let why = detail ?? "Didn't send. Check your connection and tap Send again."
                send.setPhase(.failure, title: "Didn't send - tap to retry")
                self.showToast(why, kind: .failure)
                self.showStatus(why, failure: true)
                return
            }
            let short = (json["short"] as? String) ?? "Sent"
            send.setPhase(.success, title: short)
            self.showToast(detail ?? short, kind: .success)
            self.finishForm(title: short, detail: detail, winner: send)
        }
    }

    /// Preview: expands in the card with exactly what families get (who, the app notification, the email with
    /// subject, body and the CoachCompass footer). The server answers who and the subject; offline, the card
    /// says the count is checked on Send instead of guessing.
    func togglePreview() {
        if let panel = previewPanel {
            panel.removeFromSuperview()
            previewPanel = nil
            previewButton?.reset(title: "Preview", symbol: "eye")
            view.setNeedsLayout()
            return
        }
        guard let message = formMessage else { return }
        let text = messageText()
        guard !text.isEmpty else {
            notice.notificationOccurred(.warning)
            showToast("Type a message first.", kind: .warning)
            return
        }
        let accent = previewButton?.accentColor ?? UIColor.systemPink
        let show: ([String: Any]?, String?) -> Void = { [weak self] preview, note in
            guard let self = self else { return }
            self.previewPanel?.removeFromSuperview()
            let panel = MessagePreviewView(team: self.cardSubtitle, text: text, preview: preview, note: note, accent: accent)
            if let box = self.formTexts[message.field], let at = self.stack.arrangedSubviews.firstIndex(of: box) {
                self.stack.insertArrangedSubview(panel, at: at + 1)
            } else {
                self.stack.addArrangedSubview(panel)
            }
            self.previewPanel = panel
            self.previewButton?.reset(title: "Hide preview", symbol: "eye.slash")
            self.view.setNeedsLayout()
        }
        guard signalURL(message.preview) != nil else {
            show(nil, "Who gets it is checked when you tap Send.")
            return
        }
        previewButton?.setPhase(.loading, title: "Loading…")
        runSignal(message.preview, text: text) { ok, json in
            if ok, (json["ok"] as? Bool) ?? true, let preview = json["preview"] as? [String: Any] {
                show(preview, nil)
            } else {
                let why = json["message"] as? String
                show(nil, why.map { "Recipient count unavailable: \($0)" }
                    ?? "Recipient count unavailable right now. It is checked again when you tap Send.")
            }
        }
    }

    // MARK: the ••• menu: Share, Copy text, Save, Export image, Open in CoachCompass (2026-11-10)
    //
    // Copy text and Save always run inside the card. Share and Export try the system share sheet from the card;
    // when the notification host does not show it, they fall back in place (text or card image on the
    // clipboard, with a toast that says so). Open in CoachCompass opens the push's own page in the app.

    private func makeMoreButton() -> UIButton {
        var config = UIButton.Configuration.filled()
        config.image = UIImage(systemName: "ellipsis", withConfiguration: UIImage.SymbolConfiguration(pointSize: 15, weight: .bold))
        config.baseBackgroundColor = UIColor(white: 1, alpha: 0.10)
        config.baseForegroundColor = CardColor.text
        config.cornerStyle = .capsule
        config.contentInsets = .zero
        config.background.strokeColor = UIColor(white: 1, alpha: 0.16)
        config.background.strokeWidth = 1
        let more = UIButton(configuration: config)
        more.showsMenuAsPrimaryAction = true
        more.accessibilityLabel = "More actions"
        more.accessibilityIdentifier = "cc.card.more"
        more.translatesAutoresizingMaskIntoConstraints = false
        more.setContentHuggingPriority(.required, for: .horizontal)
        more.setContentCompressionResistancePriority(.required, for: .horizontal)
        NSLayoutConstraint.activate([
            more.widthAnchor.constraint(equalToConstant: 44),
            more.heightAnchor.constraint(equalToConstant: 44),
        ])
        more.addAction(UIAction { [weak self] _ in
            NSLog("[CCCard] menu opened")
            self?.impact.impactOccurred(intensity: 0.6)
        }, for: .menuActionTriggered)
        return more
    }

    /// The ••• items, in order. Save appears only on a card with a form.
    func overflowItems() -> [UIAction] {
        var items: [UIAction] = [
            UIAction(title: "Share", image: UIImage(systemName: "square.and.arrow.up")) { [weak self] _ in self?.shareCard() },
            UIAction(title: "Copy text", image: UIImage(systemName: "doc.on.doc")) { [weak self] _ in self?.copyCardText() },
        ]
        if !formFields.isEmpty {
            items.append(UIAction(title: formSubmitTitle, image: UIImage(systemName: "checkmark.circle")) { [weak self] _ in
                self?.submitForm()
            })
        }
        items.append(UIAction(title: "Export image", image: UIImage(systemName: "photo.on.rectangle")) { [weak self] _ in
            self?.exportCard()
        })
        items.append(UIAction(title: "Open in CoachCompass", image: UIImage(systemName: "arrow.up.forward.app")) { [weak self] _ in
            self?.openApp()
        })
        return items
    }

    /// Plain text of the card: title, team, body, the coach's message and the link to the page.
    func cardText() -> String {
        var lines = [cardTitle]
        if !cardSubtitle.isEmpty { lines.append(cardSubtitle) }
        if !cardBody.isEmpty { lines.append(cardBody) }
        let message = messageText()
        if !message.isEmpty { lines += ["", message] }
        if let raw = cc["click_url"] as? String, raw.hasPrefix("https://") { lines += ["", "Open in CoachCompass: \(raw)"] }
        return lines.joined(separator: "\n")
    }

    func copyCardText() {
        UIPasteboard.general.string = cardText()
        notice.notificationOccurred(.success)
        NSLog("[CCCard] copy text")
        showToast("Copied. Paste it into Messages, Mail or Notes.", kind: .success, symbol: "doc.on.doc.fill")
    }

    func shareCard() {
        impact.impactOccurred()
        let text = cardText()
        presentShare([text]) { [weak self] in
            UIPasteboard.general.string = text
            self?.notice.notificationOccurred(.success)
            self?.showToast("Sharing opens from the app. The text is copied: paste it into Messages or Mail.",
                            kind: .info, symbol: "doc.on.doc.fill")
        }
    }

    func exportCard() {
        impact.impactOccurred()
        guard let image = cardImage() else {
            showToast("Could not export this card.", kind: .failure)
            return
        }
        presentShare([image]) { [weak self] in
            UIPasteboard.general.image = image
            self?.notice.notificationOccurred(.success)
            self?.showToast("Card image copied. Paste it into Messages, Mail or Notes.", kind: .success, symbol: "photo.fill")
        }
    }

    /// The card as a picture (everything in the scroll, not just what fits on screen).
    func cardImage() -> UIImage? {
        view.layoutIfNeeded()
        let size = CGSize(width: max(view.bounds.width, 320), height: stack.frame.maxY + 14)
        guard size.height > 40 else { return nil }
        let origin = stack.frame.origin
        let content = stack
        return UIGraphicsImageRenderer(size: size).image { ctx in
            CardColor.background.setFill()
            ctx.fill(CGRect(origin: .zero, size: size))
            ctx.cgContext.translateBy(x: origin.x, y: origin.y)
            content.layer.render(in: ctx.cgContext)
        }
    }

    /// Presents the system share sheet from the card; if the notification host does not show it within
    /// 0.7 s (or the card is not on screen), runs `fallback` in place instead.
    private func presentShare(_ items: [Any], fallback: @escaping () -> Void) {
        guard view.window != nil, presentedViewController == nil else {
            NSLog("[CCCard] share fallback (no window)")
            fallback()
            return
        }
        let sheet = UIActivityViewController(activityItems: items, applicationActivities: nil)
        let anchor: UIView = moreButton ?? view
        sheet.popoverPresentationController?.sourceView = anchor
        // Simulator run 42950571997: the sheet does show inside the notification host, but its window was not
        // yet attached at 0.7 s, so the old check also ran the fallback. Trust the presentation completion.
        var presented = false
        present(sheet, animated: true) { presented = true }
        DispatchQueue.main.asyncAfter(deadline: .now() + 1.5) { [weak sheet] in
            let shown = presented || sheet?.presentingViewController != nil
            NSLog("[CCCard] share sheet shown=%d", shown ? 1 : 0)
            if !shown { fallback() }
        }
    }

    func openApp() {
        impact.impactOccurred()
        NSLog("[CCCard] open app")
        extensionContext?.performNotificationDefaultAction()
    }

    // MARK: toast strip

    /// A small strip at the top of the card: green with a check for success, red for failure, amber for a
    /// fix-it hint. It slides in, stays 2.8 s and fades.
    func showToast(_ text: String, kind: ToastKind, symbol: String? = nil) {
        toastView?.removeFromSuperview()
        let toast = ToastView(text: text, kind: kind, symbol: symbol)
        toast.translatesAutoresizingMaskIntoConstraints = false
        view.addSubview(toast)
        NSLayoutConstraint.activate([
            toast.topAnchor.constraint(equalTo: view.topAnchor, constant: 10),
            toast.centerXAnchor.constraint(equalTo: view.centerXAnchor),
            toast.leadingAnchor.constraint(greaterThanOrEqualTo: view.leadingAnchor, constant: 12),
            toast.trailingAnchor.constraint(lessThanOrEqualTo: view.trailingAnchor, constant: -12),
        ])
        toastView = toast
        toast.alpha = 0
        toast.transform = CGAffineTransform(translationX: 0, y: -10)
        UIView.animate(withDuration: 0.3, delay: 0, usingSpringWithDamping: 0.8, initialSpringVelocity: 0.6,
                       options: [.beginFromCurrentState, .allowUserInteraction], animations: {
            toast.alpha = 1
            toast.transform = .identity
        }, completion: nil)
        DispatchQueue.main.asyncAfter(deadline: .now() + 2.8) { [weak toast] in
            UIView.animate(withDuration: 0.3, animations: { toast?.alpha = 0 }, completion: { _ in toast?.removeFromSuperview() })
        }
    }
}

// MARK: - views

private final class HeaderView: UIView {
    private let logo = UIImageView()

    init(label: String, title: String, subtitle: String?, accent: UIColor, icon: String, accessory: UIView? = nil) {
        super.init(frame: .zero)
        logo.contentMode = .scaleAspectFit
        logo.layer.cornerRadius = 12
        logo.clipsToBounds = true
        logo.backgroundColor = accent
        logo.tintColor = .white
        logo.image = UIImage(systemName: icon, withConfiguration: UIImage.SymbolConfiguration(pointSize: 24, weight: .semibold))
        logo.translatesAutoresizingMaskIntoConstraints = false

        let kicker = UILabel()
        kicker.text = label
        kicker.font = .systemFont(ofSize: 12, weight: .heavy)
        kicker.textColor = accent
        let name = UILabel()
        name.text = title
        name.font = .preferredFont(forTextStyle: .title2).withWeight(.bold)
        name.numberOfLines = 2
        name.textColor = CardColor.text
        let texts = UIStackView(arrangedSubviews: [kicker, name])
        texts.axis = .vertical
        texts.spacing = 2
        if let subtitle = subtitle, !subtitle.isEmpty {
            let role = UILabel()
            role.text = subtitle
            role.font = .preferredFont(forTextStyle: .subheadline)
            role.textColor = CardColor.muted
            role.numberOfLines = 3
            texts.addArrangedSubview(role)
        }
        // The big icon tile stays top-left; the ••• menu sits top-right (2026-11-10).
        let parts: [UIView] = [logo, texts] + (accessory.map { [$0] } ?? [])
        let row = UIStackView(arrangedSubviews: parts)
        row.axis = .horizontal
        row.alignment = .top
        row.spacing = 12
        row.translatesAutoresizingMaskIntoConstraints = false
        addSubview(row)
        NSLayoutConstraint.activate([
            logo.widthAnchor.constraint(equalToConstant: 56),
            logo.heightAnchor.constraint(equalToConstant: 56),
            row.leadingAnchor.constraint(equalTo: leadingAnchor),
            row.trailingAnchor.constraint(equalTo: trailingAnchor),
            row.topAnchor.constraint(equalTo: topAnchor),
            row.bottomAnchor.constraint(equalTo: bottomAnchor),
        ])
    }

    required init?(coder: NSCoder) { fatalError("init(coder:) is not used") }

    /// The verified logo (public https URL from the backend's logo cache); the type icon stays on failure.
    func loadLogo(_ raw: String?) {
        guard let raw = raw, let url = URL(string: raw), url.scheme == "https" else { return }
        var request = URLRequest(url: url)
        request.timeoutInterval = 6
        URLSession.shared.dataTask(with: request) { [weak self] data, response, _ in
            let ok = (response as? HTTPURLResponse).map { (200..<300).contains($0.statusCode) } ?? false
            guard ok, let data = data, let image = UIImage(data: data) else { return }
            DispatchQueue.main.async {
                self?.logo.backgroundColor = UIColor(white: 0.96, alpha: 1)
                self?.logo.image = image
            }
        }.resume()
    }
}

/// The Coach Moments reply box: a UITextView with a grey placeholder until the owner types.
private final class PlaceholderTextView: UITextView {
    private let placeholderLabel = UILabel()

    init(placeholder: String) {
        super.init(frame: .zero, textContainer: nil)
        placeholderLabel.text = placeholder
        placeholderLabel.font = .preferredFont(forTextStyle: .callout)
        placeholderLabel.textColor = CardColor.muted
        placeholderLabel.numberOfLines = 0
        placeholderLabel.isUserInteractionEnabled = false
        placeholderLabel.translatesAutoresizingMaskIntoConstraints = false
        addSubview(placeholderLabel)
        NSLayoutConstraint.activate([
            placeholderLabel.leadingAnchor.constraint(equalTo: frameLayoutGuide.leadingAnchor, constant: 11),
            placeholderLabel.trailingAnchor.constraint(equalTo: frameLayoutGuide.trailingAnchor, constant: -11),
            placeholderLabel.topAnchor.constraint(equalTo: frameLayoutGuide.topAnchor, constant: 8),
        ])
        NotificationCenter.default.addObserver(self, selector: #selector(refreshPlaceholder),
                                               name: UITextView.textDidChangeNotification, object: self)
    }

    required init?(coder: NSCoder) { fatalError("init(coder:) is not used") }

    override var text: String! {
        didSet { refreshPlaceholder() }
    }

    @objc private func refreshPlaceholder() {
        placeholderLabel.isHidden = !(text ?? "").isEmpty
    }
}

private final class IconRow: UIView {
    init(symbol: String, text: String, lines: Int, small: Bool) {
        super.init(frame: .zero)
        let icon = UIImageView(image: UIImage(systemName: symbol))
        icon.tintColor = CardColor.muted
        icon.contentMode = .scaleAspectFit
        icon.translatesAutoresizingMaskIntoConstraints = false
        let label = UILabel()
        label.text = text
        label.numberOfLines = lines
        label.font = .preferredFont(forTextStyle: small ? .footnote : .subheadline)
        label.textColor = CardColor.text
        let row = UIStackView(arrangedSubviews: [icon, label])
        row.axis = .horizontal
        row.alignment = .firstBaseline
        row.spacing = 8
        row.translatesAutoresizingMaskIntoConstraints = false
        addSubview(row)
        NSLayoutConstraint.activate([
            icon.widthAnchor.constraint(equalToConstant: 18),
            row.leadingAnchor.constraint(equalTo: leadingAnchor),
            row.trailingAnchor.constraint(equalTo: trailingAnchor),
            row.topAnchor.constraint(equalTo: topAnchor),
            row.bottomAnchor.constraint(equalTo: bottomAnchor),
        ])
    }

    required init?(coder: NSCoder) { fatalError("init(coder:) is not used") }
}

/// "3 connections at Acme · top 4%" and up to three faces: a verified photo from the signed
/// coachcompass.engineware.ai link, else the initials on the person's colour.
private final class PeopleRow: UIView {
    init(caption: String, people: [[String: Any]], accent: UIColor) {
        super.init(frame: .zero)
        let outer = UIStackView()
        outer.axis = .vertical
        outer.spacing = 6
        outer.translatesAutoresizingMaskIntoConstraints = false
        if !caption.isEmpty {
            let label = UILabel()
            label.text = caption
            label.font = UIFont.preferredFont(forTextStyle: .subheadline).withWeight(.semibold)
            label.textColor = CardColor.text
            label.numberOfLines = 1
            outer.addArrangedSubview(label)
        }
        let row = UIStackView()
        row.axis = .horizontal
        row.spacing = 8
        row.alignment = .top
        row.distribution = .fillEqually
        for person in people.prefix(3) {
            row.addArrangedSubview(PersonView(person: person, accent: accent))
        }
        outer.addArrangedSubview(row)
        addSubview(outer)
        NSLayoutConstraint.activate([
            outer.leadingAnchor.constraint(equalTo: leadingAnchor),
            outer.trailingAnchor.constraint(equalTo: trailingAnchor),
            outer.topAnchor.constraint(equalTo: topAnchor),
            outer.bottomAnchor.constraint(equalTo: bottomAnchor),
        ])
    }

    required init?(coder: NSCoder) { fatalError("init(coder:) is not used") }
}

private final class PersonView: UIView {
    private let avatar = UIImageView()
    private let initials = UILabel()

    init(person: [String: Any], accent: UIColor) {
        super.init(frame: .zero)
        let name = person["n"] as? String ?? ""
        avatar.backgroundColor = UIColor(ccHex: person["c"] as? String) ?? accent
        avatar.layer.cornerRadius = 22
        avatar.clipsToBounds = true
        avatar.contentMode = .scaleAspectFill
        avatar.translatesAutoresizingMaskIntoConstraints = false
        initials.text = (person["i"] as? String) ?? String(name.prefix(1)).uppercased()
        initials.font = .systemFont(ofSize: 16, weight: .bold)
        initials.textColor = .white
        initials.textAlignment = .center
        initials.translatesAutoresizingMaskIntoConstraints = false
        avatar.addSubview(initials)
        let nameLabel = UILabel()
        nameLabel.text = name
        nameLabel.font = UIFont.preferredFont(forTextStyle: .caption1).withWeight(.semibold)
        nameLabel.textColor = CardColor.text
        nameLabel.textAlignment = .center
        nameLabel.numberOfLines = 1
        var views: [UIView] = [avatar, nameLabel]
        if let title = person["t"] as? String, !title.isEmpty {
            let titleLabel = UILabel()
            titleLabel.text = title
            titleLabel.font = .preferredFont(forTextStyle: .caption2)
            titleLabel.textColor = CardColor.muted
            titleLabel.textAlignment = .center
            titleLabel.numberOfLines = 1
            views.append(titleLabel)
        }
        let column = UIStackView(arrangedSubviews: views)
        column.axis = .vertical
        column.alignment = .center
        column.spacing = 3
        column.translatesAutoresizingMaskIntoConstraints = false
        addSubview(column)
        NSLayoutConstraint.activate([
            avatar.widthAnchor.constraint(equalToConstant: 44),
            avatar.heightAnchor.constraint(equalToConstant: 44),
            initials.centerXAnchor.constraint(equalTo: avatar.centerXAnchor),
            initials.centerYAnchor.constraint(equalTo: avatar.centerYAnchor),
            column.leadingAnchor.constraint(equalTo: leadingAnchor),
            column.trailingAnchor.constraint(equalTo: trailingAnchor),
            column.topAnchor.constraint(equalTo: topAnchor),
            column.bottomAnchor.constraint(equalTo: bottomAnchor),
        ])
        loadPhoto(person["p"] as? String)
    }

    required init?(coder: NSCoder) { fatalError("init(coder:) is not used") }

    /// Signed, verified thumbnail served by the career API; the initials stay on any failure.
    private func loadPhoto(_ raw: String?) {
        guard let raw = raw, let url = URL(string: raw), url.scheme == "https",
              url.host?.lowercased() == "coachcompass.engineware.ai" else { return }
        var request = URLRequest(url: url)
        request.timeoutInterval = 6
        URLSession.shared.dataTask(with: request) { [weak self] data, response, _ in
            let ok = (response as? HTTPURLResponse).map { (200..<300).contains($0.statusCode) } ?? false
            guard ok, let data = data, let image = UIImage(data: data) else { return }
            DispatchQueue.main.async {
                self?.avatar.image = image
                self?.initials.isHidden = true
            }
        }.resume()
    }
}

/// KPI chips that wrap: three per line, so six numbers never run off the card.
private final class ChipGrid: UIStackView {
    init(chips: [String], accent: UIColor, perRow: Int = 3) {
        super.init(frame: .zero)
        axis = .vertical
        spacing = 6
        alignment = .leading
        var index = 0
        while index < chips.count {
            addArrangedSubview(ChipRow(chips: Array(chips[index..<min(index + perRow, chips.count)]), accent: accent))
            index += perRow
        }
    }

    required init(coder: NSCoder) { fatalError("init(coder:) is not used") }
}

private final class ChipRow: UIStackView {
    init(chips: [String], accent: UIColor) {
        super.init(frame: .zero)
        axis = .horizontal
        spacing = 8
        alignment = .leading
        for chip in chips {
            let label = PaddedLabel()
            label.text = chip
            label.font = .systemFont(ofSize: 14, weight: .semibold)
            label.textColor = accent
            label.backgroundColor = accent.withAlphaComponent(0.14)
            label.layer.cornerRadius = 8
            label.clipsToBounds = true
            addArrangedSubview(label)
        }
        addArrangedSubview(UIView())
    }

    required init(coder: NSCoder) { fatalError("init(coder:) is not used") }
}

private final class PaddedLabel: UILabel {
    override func drawText(in rect: CGRect) {
        super.drawText(in: rect.inset(by: UIEdgeInsets(top: 4, left: 10, bottom: 4, right: 10)))
    }

    override var intrinsicContentSize: CGSize {
        let size = super.intrinsicContentSize
        return CGSize(width: size.width + 20, height: size.height + 8)
    }
}

// MARK: - card polish views (owner order 2026-11-10)

/// The card's action button: 48 pt, 14 pt corners, an SF Symbol, a vertical gradient with a top shine and a
/// soft drop shadow. Primary = the accent gradient; secondary = navy glass with an accent edge; destructive =
/// glass with a red edge. Pressed: scales to 0.97 and darkens, with a light tap haptic. Phases: idle, loading
/// (spinner + "Saving…"), success (green, check, the result) and failure (red, "Didn't … - tap to retry").
final class CardButton: UIButton {
    enum Style { case primary, secondary, destructive }
    enum Phase { case idle, loading, success, failure }

    let style: Style
    private(set) var phase: Phase = .idle
    private let accent: UIColor
    private var idleTitle: String
    private var idleSymbol: String?
    private let gloss = GlossView()
    private let tapFeedback = UIImpactFeedbackGenerator(style: .light)

    var accentColor: UIColor { accent }

    init(title: String, symbol: String?, style: Style, accent: UIColor, action: @escaping (CardButton) -> Void) {
        self.style = style
        self.accent = accent
        idleTitle = title
        idleSymbol = symbol
        super.init(frame: .zero)
        var config = UIButton.Configuration.plain()
        config.title = title
        config.image = symbol.flatMap { UIImage(systemName: $0) }
        config.titleLineBreakMode = .byTruncatingTail
        config.imagePlacement = .leading
        config.imagePadding = 7
        config.preferredSymbolConfigurationForImage = UIImage.SymbolConfiguration(pointSize: 14, weight: .bold)
        config.contentInsets = NSDirectionalEdgeInsets(top: 10, leading: 12, bottom: 10, trailing: 12)
        config.background.customView = gloss
        config.background.cornerRadius = 14
        config.titleTextAttributesTransformer = UIConfigurationTextAttributesTransformer { incoming in
            var outgoing = incoming
            outgoing.font = UIFont.systemFont(ofSize: 16, weight: .semibold)
            return outgoing
        }
        configuration = config
        heightAnchor.constraint(equalToConstant: 48).isActive = true   // >= 44 pt tap target
        addAction(UIAction { [weak self] _ in self?.tapFeedback.impactOccurred() }, for: .touchDown)
        addAction(UIAction { [weak self] _ in
            guard let self = self, self.phase != .loading, self.phase != .success else { return }
            action(self)
        }, for: .primaryActionTriggered)
        applyColors()
    }

    required init?(coder: NSCoder) { fatalError("init(coder:) is not used") }

    override var isHighlighted: Bool {
        didSet {
            guard isHighlighted != oldValue else { return }
            gloss.pressed = isHighlighted
            let pressed = isHighlighted
            UIView.animate(withDuration: pressed ? 0.08 : 0.2, delay: 0,
                           options: [.beginFromCurrentState, .allowUserInteraction], animations: {
                self.transform = pressed ? CGAffineTransform(scaleX: 0.97, y: 0.97) : .identity
            }, completion: nil)
        }
    }

    override func layoutSubviews() {
        super.layoutSubviews()
        layer.shadowPath = UIBezierPath(roundedRect: bounds, cornerRadius: 14).cgPath
    }

    /// Moves the button to `next`; `title` replaces the label for that phase.
    func setPhase(_ next: Phase, title: String? = nil) {
        phase = next
        guard var config = configuration else { return }
        config.showsActivityIndicator = next == .loading
        switch next {
        case .idle:
            config.title = idleTitle
            config.image = idleSymbol.flatMap { UIImage(systemName: $0) }
        case .loading:
            config.title = title ?? "Working…"
            config.image = nil
        case .success:
            config.title = title ?? "Done"
            config.image = UIImage(systemName: "checkmark.circle.fill")
        case .failure:
            config.title = title ?? "Didn't go through - tap to retry"
            config.image = UIImage(systemName: "arrow.clockwise.circle.fill")
        }
        configuration = config
        isUserInteractionEnabled = next != .loading && next != .success
        applyColors()
        // In a shared row the busy button takes the full width so its result never truncates.
        if let row = superview as? UIStackView, row.axis == .horizontal {
            for other in row.arrangedSubviews where other !== self { other.isHidden = next != .idle }
        }
        if next == .success { pop() }
        if next == .failure { shake() }
    }

    func reset(title: String, symbol: String?) {
        idleTitle = title
        idleSymbol = symbol
        setPhase(.idle)
    }

    func shake() {
        let wobble = CAKeyframeAnimation(keyPath: "transform.translation.x")
        wobble.values = [0, -8, 8, -5, 5, -2, 0]
        wobble.duration = 0.4
        layer.add(wobble, forKey: "shake")
    }

    private func pop() {
        transform = CGAffineTransform(scaleX: 0.95, y: 0.95)
        UIView.animate(withDuration: 0.5, delay: 0, usingSpringWithDamping: 0.45, initialSpringVelocity: 0.8,
                       options: [.allowUserInteraction], animations: { self.transform = .identity }, completion: nil)
    }

    private func applyColors() {
        let green = UIColor(red: 0.02, green: 0.59, blue: 0.41, alpha: 1)
        let red = UIColor(red: 0.86, green: 0.15, blue: 0.15, alpha: 1)
        var foreground = UIColor.white
        var iconColor: UIColor?
        switch (phase, style) {
        case (.success, _):
            gloss.fill(top: UIColor(red: 0.20, green: 0.83, blue: 0.60, alpha: 1), bottom: green,
                       border: UIColor(white: 1, alpha: 0.25), shine: 0.32)
            setShadow(green, opacity: 0.55)
        case (.failure, _):
            gloss.fill(top: UIColor(red: 0.97, green: 0.44, blue: 0.44, alpha: 1), bottom: red,
                       border: UIColor(white: 1, alpha: 0.25), shine: 0.30)
            setShadow(red, opacity: 0.5)
        case (_, .primary):
            gloss.fill(top: accent.mixed(with: .white, amount: 0.18), bottom: accent.mixed(with: .black, amount: 0.16),
                       border: UIColor(white: 1, alpha: 0.22), shine: 0.30)
            setShadow(accent, opacity: 0.45)
        case (_, .secondary):
            gloss.fill(top: UIColor(white: 1, alpha: 0.14), bottom: UIColor(white: 1, alpha: 0.05),
                       border: accent.withAlphaComponent(0.65), shine: 0.10)
            setShadow(.black, opacity: 0.35)
            foreground = CardColor.text
            iconColor = accent.mixed(with: .white, amount: 0.25)
        case (_, .destructive):
            gloss.fill(top: UIColor(white: 1, alpha: 0.12), bottom: UIColor(white: 1, alpha: 0.04),
                       border: UIColor.systemRed.withAlphaComponent(0.75), shine: 0.08)
            setShadow(.black, opacity: 0.35)
            foreground = UIColor(red: 1, green: 0.50, blue: 0.50, alpha: 1)
        }
        configuration?.baseForegroundColor = foreground
        if let tint = iconColor {
            configuration?.imageColorTransformer = UIConfigurationColorTransformer { _ in tint }
        } else {
            configuration?.imageColorTransformer = nil
        }
    }

    private func setShadow(_ color: UIColor, opacity: Float) {
        layer.shadowColor = color.cgColor
        layer.shadowOpacity = opacity
        layer.shadowRadius = 9
        layer.shadowOffset = CGSize(width: 0, height: 4)
    }

    /// The SF Symbol for a button title or signal id.
    static func symbol(for title: String, id: String = "") -> String? {
        let t = (id + " " + title).lowercased()
        if t.contains("copy") { return "doc.on.doc" }
        if t.contains("send") { return "paperplane.fill" }
        if t.contains("preview") { return "eye" }
        if t.contains("snooze") || t.contains("later") || t.contains("tonight") || t.contains("tomorrow") { return "clock" }
        if t.contains("cancel") { return "xmark" }
        if t.contains("network") { return "person.2.fill" }
        if t.contains("open") { return "arrow.up.forward.app" }
        if t.contains("save") || t.contains("done") || t.contains("confirm") || t.contains("mark")
            || t.contains("approve") || t.contains("reviewed") { return "checkmark" }
        return nil
    }

    static func progressTitle(for id: String) -> String {
        switch id {
        case "snooze", "snooze_tonight", "snooze_tomorrow": return "Snoozing…"
        case "done", "mark_reviewed": return "Marking done…"
        case "send": return "Sending…"
        default: return "Working…"
        }
    }

    static func doneTitle(for id: String, title: String) -> String {
        switch id {
        case "snooze": return "Snoozed 1 hour"
        case "snooze_tonight": return "Snoozed to tonight"
        case "snooze_tomorrow": return "Snoozed to tomorrow"
        case "done": return "Marked done"
        case "mark_reviewed": return "Marked reviewed"
        default: return "\(title): done"
        }
    }
}

/// The button's face: base gradient, a shine over the top half, a hairline edge and a press dimmer.
private final class GlossView: UIView {
    private let base = CAGradientLayer()
    private let shine = CAGradientLayer()
    private let dim = CALayer()

    var pressed = false {
        didSet { dim.opacity = pressed ? 1 : 0 }
    }

    override init(frame: CGRect) {
        super.init(frame: frame)
        isUserInteractionEnabled = false
        layer.cornerRadius = 14
        layer.masksToBounds = true
        layer.borderWidth = 1
        base.startPoint = CGPoint(x: 0.5, y: 0)
        base.endPoint = CGPoint(x: 0.5, y: 1)
        shine.startPoint = CGPoint(x: 0.5, y: 0)
        shine.endPoint = CGPoint(x: 0.5, y: 1)
        dim.backgroundColor = UIColor(white: 0, alpha: 0.22).cgColor
        dim.opacity = 0
        layer.addSublayer(base)
        layer.addSublayer(shine)
        layer.addSublayer(dim)
    }

    required init?(coder: NSCoder) { fatalError("init(coder:) is not used") }

    func fill(top: UIColor, bottom: UIColor, border: UIColor, shine strength: CGFloat) {
        base.colors = [top.cgColor, bottom.cgColor]
        shine.colors = [UIColor(white: 1, alpha: strength).cgColor, UIColor(white: 1, alpha: 0).cgColor]
        layer.borderColor = border.cgColor
    }

    override func layoutSubviews() {
        super.layoutSubviews()
        CATransaction.begin()
        CATransaction.setDisableActions(true)
        base.frame = bounds
        shine.frame = CGRect(x: 0, y: 0, width: bounds.width, height: bounds.height * 0.55)
        dim.frame = bounds
        CATransaction.commit()
    }
}

/// The toast strip at the top of the card.
private final class ToastView: UIView {
    init(text: String, kind: NotificationViewController.ToastKind, symbol: String?) {
        super.init(frame: .zero)
        let fill: UIColor
        let icon: String
        switch kind {
        case .success:
            fill = UIColor(red: 0.02, green: 0.55, blue: 0.38, alpha: 1)
            icon = "checkmark.circle.fill"
        case .failure:
            fill = UIColor(red: 0.80, green: 0.13, blue: 0.13, alpha: 1)
            icon = "xmark.octagon.fill"
        case .warning:
            fill = UIColor(red: 0.80, green: 0.47, blue: 0.02, alpha: 1)
            icon = "exclamationmark.triangle.fill"
        case .info:
            fill = UIColor(red: 0.16, green: 0.21, blue: 0.45, alpha: 1)
            icon = "info.circle.fill"
        }
        backgroundColor = fill
        layer.cornerRadius = 16
        layer.borderWidth = 1
        layer.borderColor = UIColor(white: 1, alpha: 0.22).cgColor
        layer.shadowColor = UIColor.black.cgColor
        layer.shadowOpacity = 0.45
        layer.shadowRadius = 12
        layer.shadowOffset = CGSize(width: 0, height: 6)
        let image = UIImageView(image: UIImage(systemName: symbol ?? icon,
                                               withConfiguration: UIImage.SymbolConfiguration(pointSize: 16, weight: .bold)))
        image.tintColor = .white
        image.setContentHuggingPriority(.required, for: .horizontal)
        image.setContentCompressionResistancePriority(.required, for: .horizontal)
        let label = UILabel()
        label.text = text
        label.font = .systemFont(ofSize: 14, weight: .semibold)
        label.textColor = .white
        label.numberOfLines = 3
        let row = UIStackView(arrangedSubviews: [image, label])
        row.axis = .horizontal
        row.alignment = .center
        row.spacing = 8
        row.translatesAutoresizingMaskIntoConstraints = false
        addSubview(row)
        NSLayoutConstraint.activate([
            row.leadingAnchor.constraint(equalTo: leadingAnchor, constant: 14),
            row.trailingAnchor.constraint(equalTo: trailingAnchor, constant: -14),
            row.topAnchor.constraint(equalTo: topAnchor, constant: 10),
            row.bottomAnchor.constraint(equalTo: bottomAnchor, constant: -10),
        ])
        accessibilityIdentifier = "cc.card.toast"
    }

    required init?(coder: NSCoder) { fatalError("init(coder:) is not used") }
}

/// What the form collapses to after a successful Save or Send: a green panel with a seal check.
private final class DonePanel: UIView {
    init(title: String, detail: String?) {
        super.init(frame: .zero)
        let green = UIColor(red: 0.20, green: 0.83, blue: 0.60, alpha: 1)
        backgroundColor = green.withAlphaComponent(0.14)
        layer.cornerRadius = 14
        layer.borderWidth = 1
        layer.borderColor = green.withAlphaComponent(0.55).cgColor
        let icon = UIImageView(image: UIImage(systemName: "checkmark.seal.fill",
                                              withConfiguration: UIImage.SymbolConfiguration(pointSize: 28, weight: .bold)))
        icon.tintColor = green
        icon.setContentHuggingPriority(.required, for: .horizontal)
        icon.setContentCompressionResistancePriority(.required, for: .horizontal)
        let head = UILabel()
        head.text = title
        head.font = .systemFont(ofSize: 17, weight: .bold)
        head.textColor = CardColor.text
        head.numberOfLines = 2
        var lines: [UIView] = [head]
        if let detail = detail, !detail.isEmpty {
            let sub = UILabel()
            sub.text = detail
            sub.font = .preferredFont(forTextStyle: .footnote)
            sub.textColor = CardColor.muted
            sub.numberOfLines = 3
            lines.append(sub)
        }
        let texts = UIStackView(arrangedSubviews: lines)
        texts.axis = .vertical
        texts.spacing = 2
        let row = UIStackView(arrangedSubviews: [icon, texts])
        row.axis = .horizontal
        row.alignment = .center
        row.spacing = 12
        row.translatesAutoresizingMaskIntoConstraints = false
        addSubview(row)
        NSLayoutConstraint.activate([
            row.leadingAnchor.constraint(equalTo: leadingAnchor, constant: 14),
            row.trailingAnchor.constraint(equalTo: trailingAnchor, constant: -14),
            row.topAnchor.constraint(equalTo: topAnchor, constant: 14),
            row.bottomAnchor.constraint(equalTo: bottomAnchor, constant: -14),
        ])
        accessibilityIdentifier = "cc.card.done"
    }

    required init?(coder: NSCoder) { fatalError("init(coder:) is not used") }
}

/// The message card's inline preview: who gets it, the app notification and the email exactly as families see
/// it (CoachCompass band, subject, heading, the coach's text and the brand footer).
private final class MessagePreviewView: UIView {
    static let localFooter = "CoachCompass. A CoachCompass product, powered by EngineWare.\n"
        + "Questions? support@engineware.ai\n"
        + "Every email has a link to unsubscribe from this team's emails."

    init(team: String, text: String, preview: [String: Any]?, note: String?, accent: UIColor) {
        super.init(frame: .zero)
        backgroundColor = CardColor.panel
        layer.cornerRadius = 14
        layer.borderWidth = 1
        layer.borderColor = accent.withAlphaComponent(0.5).cgColor
        let teamName = team.isEmpty ? "Your team" : team
        let column = UIStackView()
        column.axis = .vertical
        column.spacing = 10
        column.translatesAutoresizingMaskIntoConstraints = false
        let kicker = UILabel()
        kicker.text = "PREVIEW · WHAT FAMILIES GET"
        kicker.font = .systemFont(ofSize: 12, weight: .heavy)
        kicker.textColor = accent
        column.addArrangedSubview(kicker)
        let to = (preview?["to"] as? String) ?? note ?? "Who gets it is checked when you tap Send."
        column.addArrangedSubview(Self.field("TO", to, strong: preview != nil))
        let push = (preview?["push_title"] as? String) ?? "\(teamName): a note from the coach"
        column.addArrangedSubview(Self.field("APP NOTIFICATION", push, strong: false))

        let ink = UIColor(red: 0.078, green: 0.129, blue: 0.239, alpha: 1)   // #14213D, the email header
        let email = UIStackView()
        email.axis = .vertical
        email.spacing = 0
        email.backgroundColor = .white
        email.layer.cornerRadius = 10
        email.clipsToBounds = true
        let band = PaddedLabel()
        let brand = NSMutableAttributedString(string: "● ", attributes: [.foregroundColor: accent,
                                                                           .font: UIFont.systemFont(ofSize: 14, weight: .bold)])
        brand.append(NSAttributedString(string: "CoachCompass", attributes: [.foregroundColor: UIColor.white,
                                                                              .font: UIFont.systemFont(ofSize: 15, weight: .bold)]))
        band.attributedText = brand
        band.backgroundColor = ink
        band.heightAnchor.constraint(greaterThanOrEqualToConstant: 32).isActive = true
        email.addArrangedSubview(band)
        let inner = UIStackView()
        inner.axis = .vertical
        inner.spacing = 8
        inner.isLayoutMarginsRelativeArrangement = true
        inner.layoutMargins = UIEdgeInsets(top: 12, left: 12, bottom: 12, right: 12)
        let subject = UILabel()
        subject.text = "Subject: " + ((preview?["subject"] as? String) ?? "A note from the coach | \(teamName)")
        subject.font = .systemFont(ofSize: 13, weight: .semibold)
        subject.textColor = UIColor(red: 0.22, green: 0.25, blue: 0.32, alpha: 1)
        subject.numberOfLines = 2
        let heading = UILabel()
        heading.text = "A note from the coach"
        heading.font = .systemFont(ofSize: 18, weight: .bold)
        heading.textColor = ink
        let body = UILabel()
        body.text = (preview?["body"] as? String) ?? text
        body.font = .systemFont(ofSize: 15)
        body.textColor = UIColor(red: 0.07, green: 0.09, blue: 0.15, alpha: 1)
        body.numberOfLines = 0
        let rule = UIView()
        rule.backgroundColor = UIColor(white: 0.90, alpha: 1)
        rule.heightAnchor.constraint(equalToConstant: 1).isActive = true
        let footer = UILabel()
        footer.text = (preview?["footer"] as? String) ?? Self.localFooter
        footer.font = .systemFont(ofSize: 11)
        footer.textColor = UIColor(red: 0.42, green: 0.45, blue: 0.50, alpha: 1)
        footer.numberOfLines = 0
        let parts: [UIView] = [subject, heading, body, rule, footer]
        parts.forEach { inner.addArrangedSubview($0) }
        email.addArrangedSubview(inner)
        column.addArrangedSubview(email)
        addSubview(column)
        NSLayoutConstraint.activate([
            column.leadingAnchor.constraint(equalTo: leadingAnchor, constant: 12),
            column.trailingAnchor.constraint(equalTo: trailingAnchor, constant: -12),
            column.topAnchor.constraint(equalTo: topAnchor, constant: 12),
            column.bottomAnchor.constraint(equalTo: bottomAnchor, constant: -12),
        ])
        accessibilityIdentifier = "cc.card.preview"
    }

    required init?(coder: NSCoder) { fatalError("init(coder:) is not used") }

    private static func field(_ name: String, _ value: String, strong: Bool) -> UIView {
        let key = UILabel()
        key.text = name
        key.font = .systemFont(ofSize: 11, weight: .heavy)
        key.textColor = CardColor.muted
        let val = UILabel()
        val.text = value
        val.font = .systemFont(ofSize: 15, weight: strong ? .semibold : .regular)
        val.textColor = CardColor.text
        val.numberOfLines = 0
        let column = UIStackView(arrangedSubviews: [key, val])
        column.axis = .vertical
        column.spacing = 2
        return column
    }
}

/// Fixed card palette (2026-11-03). The owner's long-press showed a blank panel, and the CI snapshot of
/// the same code showed every `.label` text invisible (dark text on the dark card): dynamic system colors
/// resolved against a different appearance than the card's background inside the extension host. The
/// card is always dark with these static colors; nothing here depends on trait resolution.
enum CardColor {
    static let background = UIColor(red: 0.067, green: 0.090, blue: 0.212, alpha: 1)   // #111736
    static let panel = UIColor(red: 0.106, green: 0.141, blue: 0.314, alpha: 1)        // #1B2450
    static let text = UIColor(white: 0.97, alpha: 1)
    static let muted = UIColor(white: 0.70, alpha: 1)
}

private extension UIFont {
    func withWeight(_ weight: UIFont.Weight) -> UIFont {
        UIFont.systemFont(ofSize: pointSize, weight: weight)
    }
}

private extension UIColor {
    /// This colour moved `amount` (0...1) of the way to `other`, in RGB.
    func mixed(with other: UIColor, amount: CGFloat) -> UIColor {
        var r1: CGFloat = 0, g1: CGFloat = 0, b1: CGFloat = 0, a1: CGFloat = 0
        var r2: CGFloat = 0, g2: CGFloat = 0, b2: CGFloat = 0, a2: CGFloat = 0
        getRed(&r1, green: &g1, blue: &b1, alpha: &a1)
        other.getRed(&r2, green: &g2, blue: &b2, alpha: &a2)
        let t = min(max(amount, 0), 1)
        return UIColor(red: r1 + (r2 - r1) * t, green: g1 + (g2 - g1) * t, blue: b1 + (b2 - b1) * t, alpha: a1)
    }

    convenience init?(ccHex hex: String?) {
        guard var s = hex?.trimmingCharacters(in: .whitespaces), s.hasPrefix("#"), s.count == 7 else { return nil }
        s.removeFirst()
        guard let v = UInt32(s, radix: 16) else { return nil }
        self.init(red: CGFloat((v >> 16) & 0xFF) / 255, green: CGFloat((v >> 8) & 0xFF) / 255,
                  blue: CGFloat(v & 0xFF) / 255, alpha: 1)
    }
}
