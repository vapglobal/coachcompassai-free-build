// EngineWare Apple platforms kit - watch screens, all driven by watch_config.json + the phone's context.
import SwiftUI
import WatchKit

struct RootView: View {
    @EnvironmentObject var store: WatchStore

    // Kit 1.3.0: one navigation stack for the whole app. Locked: straight into that module. One module: its pages.
    // Several: the module menu.
    var body: some View {
        NavigationStack {
            if let locked = store.lockedModule {
                ModuleView(module: locked, locked: true)
            } else if store.modules.count == 1, let only = store.modules.first {
                ModuleView(module: only, locked: false)
            } else {
                ModuleMenu()
            }
        }
        // Kit 1.4.0: a tap on a watch face complication opens its module (or the record page) over the menu.
        .onOpenURL { store.open($0) }
        .sheet(item: $store.route) { target in
            RouteView(target: target)
        }
    }
}

/// The module a complication opened. Quick record with a number-input action lands on its crown entry.
struct RouteView: View {
    @EnvironmentObject var store: WatchStore
    let target: WatchRoute

    var body: some View {
        NavigationStack {
            if let module = store.modules.first(where: { $0.id == target.module }) {
                if let spec = store.directSpec(target.action, in: module) {
                    NumberInputView(spec: spec)
                } else {
                    ModuleView(module: module, locked: false, startPage: target.page)
                }
            }
        }
    }
}

struct StatusLine: View {
    @EnvironmentObject var store: WatchStore
    var body: some View {
        if let status = store.status {
            Text(status).font(.footnote).foregroundStyle(.secondary).lineLimit(2)
        }
    }
}

struct BannerView: View {
    @EnvironmentObject var store: WatchStore
    var body: some View {
        if let alert = store.banner {
            Text(alert.text)
                .font(.footnote.bold())
                .padding(6)
                .frame(maxWidth: .infinity, alignment: .leading)
                .background(alert.isMust ? Color.red.opacity(0.35) : Color.gray.opacity(0.3), in: RoundedRectangle(cornerRadius: 8))
                .onTapGesture { store.banner = nil }
        }
    }
}

struct ModuleMenu: View {
    @EnvironmentObject var store: WatchStore

    var body: some View {
        List {
            BannerView()
            ForEach(WatchLock.menuOrder(store.modules, context: store.context)) { module in
                NavigationLink {
                    ModuleView(module: module, locked: false)
                } label: {
                    ModuleRow(module: module, live: store.moduleContext(module)?.active == true)
                }
            }
            StatusLine()
        }
        .navigationTitle(store.config.title)
    }
}

struct ModuleRow: View {
    @EnvironmentObject var store: WatchStore
    let module: WatchModuleSpec
    let live: Bool

    var body: some View {
        HStack(spacing: 8) {
            if let icon = module.icon {
                Image(systemName: icon).foregroundStyle(store.accent).frame(width: 22)
            }
            Text(module.label).lineLimit(1).minimumScaleFactor(0.7)
            Spacer(minLength: 2)
            if live {
                Circle().fill(Color.green).frame(width: 8, height: 8).accessibilityLabel("Live now")
            }
        }
    }
}

/// One module's pages: now, actions, cards, timer. A lockable module carries the lock button.
struct ModuleView: View {
    @EnvironmentObject var store: WatchStore
    let module: WatchModuleSpec
    let locked: Bool
    /// Kit 1.4.0: the page a complication asked for ("now", "actions", "cards", "timer").
    var startPage: String? = nil
    @State private var askUnlock = false
    @State private var page = "now"
    @State private var directAction: WatchActionSpec?

    var body: some View {
        TabView(selection: $page) {
            NowView(module: module).tag("now")
            if !store.config.actions(in: module).isEmpty { ActionsView(module: module).tag("actions") }
            if module.cards == true { CardsView().tag("cards") }
            if module.timer == true, store.config.timer?.enabled == true { TimerView().tag("timer") }
        }
        .tabViewStyle(.verticalPage)
        .onAppear {
            if let wanted = startPage {
                show(wanted)
            } else {
                take(store.pageRequest)
            }
        }
        .onChange(of: store.pageRequest) { request in
            if startPage == nil { take(request) }
        }
        .sheet(item: $directAction) { spec in
            NavigationStack { NumberInputView(spec: spec) }
        }
        .navigationTitle(module.label)
        .toolbar {
            if module.lockable == true {
                ToolbarItem(placement: .topBarTrailing) {
                    Button {
                        if locked { askUnlock = true } else { store.lock(module) }
                    } label: {
                        Image(systemName: locked ? "lock.fill" : "lock.open")
                    }
                    .accessibilityLabel(Text(verbatim: locked ? "Unlock \(module.label)" : "Lock to \(module.label)"))
                }
            }
        }
        .confirmationDialog("Unlock \(module.label)?", isPresented: $askUnlock) {
            Button("Unlock") { store.unlock() }
        }
    }
}

extension ModuleView {
    /// Only a page this module really has; anything else lands on Now.
    fileprivate func show(_ wanted: String) {
        page = store.config.pages(in: module).contains(wanted) ? wanted : "now"
    }

    /// A complication tap aimed at this module (locked, or the app's only module). Taken once, never replayed.
    fileprivate func take(_ request: WatchPageRequest?) {
        guard let request = request, request.module == module.id else { return }
        store.consume(request)
        show(request.page)
        directAction = store.directSpec(request.action, in: module)
    }
}

struct NowView: View {
    @EnvironmentObject var store: WatchStore
    let module: WatchModuleSpec

    var body: some View {
        let ctx = store.moduleContext(module)
        ScrollView {
            VStack(alignment: .leading, spacing: 6) {
                HStack {
                    Text(module.label).font(.headline).foregroundStyle(store.accent).lineLimit(1)
                    Spacer()
                    Circle().fill(store.reachable ? Color.green : Color.gray).frame(width: 8, height: 8)
                        .accessibilityLabel(store.reachable ? "iPhone connected" : "iPhone not reachable")
                }
                BannerView()
                if let ctx = ctx, ctx.active != false, ctx.headline != nil || !(ctx.tiles ?? []).isEmpty {
                    if let headline = ctx.headline { Text(headline).font(.title3.bold()).minimumScaleFactor(0.6).lineLimit(2) }
                    if let sub = ctx.sub { Text(sub).font(.footnote).foregroundStyle(.secondary).lineLimit(2) }
                    LazyVGrid(columns: [GridItem(.flexible()), GridItem(.flexible())], spacing: 6) {
                        ForEach(ctx.tiles ?? []) { tile in
                            VStack(spacing: 1) {
                                Text(tile.value).font(.headline.monospacedDigit()).minimumScaleFactor(0.5).lineLimit(1)
                                Text(tile.label).font(.caption2).foregroundStyle(.secondary).lineLimit(1)
                            }
                            .frame(maxWidth: .infinity)
                            .padding(.vertical, 4)
                            .background(Color.gray.opacity(0.2), in: RoundedRectangle(cornerRadius: 8))
                        }
                    }
                } else {
                    Text(ctx?.sub ?? module.emptyText ?? store.config.emptyText ?? "Open the app on your iPhone to start.")
                        .font(.footnote).foregroundStyle(.secondary)
                }
                StatusLine()
            }
        }
    }
}

struct ActionsView: View {
    @EnvironmentObject var store: WatchStore
    let module: WatchModuleSpec
    @State private var pendingConfirm: WatchActionSpec?

    var body: some View {
        let ctx = store.moduleContext(module) ?? WatchModuleContext()
        ScrollView {
            LazyVGrid(columns: [GridItem(.flexible()), GridItem(.flexible())], spacing: 6) {
                ForEach(store.config.actions(in: module)) { spec in
                    let off = !ctx.allows(spec)
                    if spec.input != nil {
                        NavigationLink { NumberInputView(spec: spec) } label: { ActionLabel(spec: spec) }
                            .disabled(off)
                    } else {
                        Button {
                            if spec.confirm == true { pendingConfirm = spec } else { store.send(spec) }
                        } label: { ActionLabel(spec: spec) }
                            .disabled(off)
                    }
                }
            }
            StatusLine()
        }
        .confirmationDialog(pendingConfirm?.label ?? "", isPresented: Binding(
            get: { pendingConfirm != nil }, set: { if !$0 { pendingConfirm = nil } })) {
            Button(pendingConfirm?.label ?? "Confirm", role: pendingConfirm?.role == "destructive" ? .destructive : nil) {
                if let spec = pendingConfirm { store.send(spec) }
                pendingConfirm = nil
            }
        }
    }
}

struct ActionLabel: View {
    let spec: WatchActionSpec
    var body: some View {
        VStack(spacing: 2) {
            if let icon = spec.icon { Image(systemName: icon) }
            Text(spec.label).font(.footnote).lineLimit(1).minimumScaleFactor(0.7)
        }
        .frame(maxWidth: .infinity, minHeight: 44)
    }
}

struct NumberInputView: View {
    @EnvironmentObject var store: WatchStore
    @Environment(\.dismiss) private var dismiss
    let spec: WatchActionSpec
    @State private var value: Double = 0

    var body: some View {
        let input = spec.input!
        VStack(spacing: 6) {
            Text(input.label).font(.footnote).foregroundStyle(.secondary)
            Text("\(Int(value))\(input.unit.map { " \($0)" } ?? "")")
                .font(.system(size: 40, weight: .bold).monospacedDigit())
                .focusable()
                .digitalCrownRotation($value, from: input.min, through: input.max, by: input.step ?? 1,
                                      sensitivity: .medium, isContinuous: false, isHapticFeedbackEnabled: true)
            Button("Send \(spec.label)") {
                store.send(spec, value: value.rounded())
                dismiss()
            }
        }
        .onAppear { value = input.start }
    }
}

struct CardsView: View {
    @EnvironmentObject var store: WatchStore

    var body: some View {
        List {
            Text(store.config.cards?.title ?? "Cards").font(.headline).foregroundStyle(store.accent)
            let cards = store.context?.cards ?? []
            if cards.isEmpty {
                Text("Nothing waiting for you.").font(.footnote).foregroundStyle(.secondary)
            }
            ForEach(cards) { card in
                NavigationLink {
                    ScrollView {
                        VStack(alignment: .leading, spacing: 6) {
                            Text(card.title).font(.headline)
                            if let body = card.body { Text(body).font(.footnote) }
                            ForEach(card.choices) { choice in
                                Button(choice.label, role: choice.destructive == true ? .destructive : nil) {
                                    store.choose(card: card, choice: choice)
                                }
                            }
                            StatusLine()
                        }
                    }
                } label: {
                    Text(card.title).lineLimit(2)
                }
            }
        }
    }
}

struct TimerView: View {
    @EnvironmentObject var store: WatchStore
    @EnvironmentObject var timer: WatchTimer

    var body: some View {
        let spec = store.config.timer
        TimelineView(.periodic(from: .now, by: 0.5)) { context in
            VStack(spacing: 6) {
                if timer.running {
                    Text(Self.format(timer.remaining(at: context.date)))
                        .font(.system(size: 44, weight: .bold).monospacedDigit())
                    HStack {
                        Button("Stop") { timer.stop() }
                        Button("Again") { timer.start(timer.preset, warn: spec?.warnSeconds) }
                    }
                } else {
                    Text("Timer").font(.headline)
                    ScrollView {
                        LazyVGrid(columns: [GridItem(.flexible()), GridItem(.flexible())], spacing: 6) {
                            ForEach(spec?.presetsSeconds ?? [], id: \.self) { s in
                                Button(Self.format(s)) { timer.start(s, warn: spec?.warnSeconds) }
                            }
                        }
                    }
                }
            }
        }
    }

    static func format(_ seconds: Int) -> String {
        seconds >= 60 ? String(format: "%d:%02d", seconds / 60, seconds % 60) : "\(seconds)s"
    }
}
