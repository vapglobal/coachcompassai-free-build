// EngineWare Apple platforms kit - watch face complications (WidgetKit extension, kit 1.4.0).
// Two complications for every app, driven by watch_config.json "complications":
//   Signal: the app's top signal (one module's headline and tile), written by the watch app from the iPhone's
//           already-sanitised context. Tap opens the watch app at that module.
//   Record: quick-record. Tap opens the watch app straight into recording.
// Families: accessoryCircular, accessoryRectangular, accessoryInline, accessoryCorner. Vendored; never edit a copy.
import SwiftUI
import WidgetKit

enum ComplicationConfig {
    static func load() -> WatchConfig {
        if let url = Bundle.main.url(forResource: "watch_config", withExtension: "json"),
           let data = try? Data(contentsOf: url),
           let cfg = try? WatchConfig.decode(data) {
            return cfg
        }
        let fallback = #"{"schema":1,"title":"","actions":[]}"#
        return try! WatchConfig.decode(Data(fallback.utf8))
    }

    static func signalIcon(_ config: WatchConfig) -> String {
        let spec = config.complications?.signal
        let modules = config.resolvedModules()
        let module = modules.first { $0.id == spec?.module } ?? modules.first
        return spec?.icon ?? module?.icon ?? "app.badge"
    }

    static func recordIcon(_ config: WatchConfig) -> String {
        config.complications?.quickRecord?.icon ?? "plus.circle.fill"
    }

    static func recordLabel(_ config: WatchConfig) -> String {
        config.complications?.quickRecord?.label ?? "Record"
    }
}

struct EWEntry: TimelineEntry {
    let date: Date
    let config: WatchConfig
    /// nil: nothing live to show (no signal declared, nothing sent yet, or the last value went stale).
    let snapshot: WatchComplicationSnapshot?
}

struct SignalProvider: TimelineProvider {
    func placeholder(in context: Context) -> EWEntry {
        EWEntry(date: Date(), config: ComplicationConfig.load(), snapshot: nil)
    }

    func getSnapshot(in context: Context, completion: @escaping (EWEntry) -> Void) {
        completion(current(at: Date()))
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<EWEntry>) -> Void) {
        let now = Date()
        let first = current(at: now)
        var entries = [first]
        var next = now.addingTimeInterval(3600)
        if let snap = first.snapshot {
            // The value drops off the face by itself when it goes stale, even if the watch app never runs again.
            let stale = Date(timeIntervalSince1970: snap.updated + WatchComplicationSnapshot.staleAfter)
            entries.append(EWEntry(date: stale, config: first.config, snapshot: nil))
            next = stale.addingTimeInterval(60)
        }
        completion(Timeline(entries: entries, policy: .after(next)))
    }

    private func current(at now: Date) -> EWEntry {
        let config = ComplicationConfig.load()
        var snapshot: WatchComplicationSnapshot?
        if config.complications?.signal != nil,
           let json = WatchSharedStore.read(),
           let snap = WatchComplicationSnapshot.decode(json: json),
           snap.isFresh(at: now, for: config) {
            snapshot = snap
        }
        return EWEntry(date: now, config: config, snapshot: snapshot)
    }
}

struct RecordProvider: TimelineProvider {
    func placeholder(in context: Context) -> EWEntry {
        EWEntry(date: Date(), config: ComplicationConfig.load(), snapshot: nil)
    }

    func getSnapshot(in context: Context, completion: @escaping (EWEntry) -> Void) {
        completion(placeholder(in: context))
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<EWEntry>) -> Void) {
        completion(Timeline(entries: [placeholder(in: context)], policy: .never))
    }
}

struct SignalView: View {
    @Environment(\.widgetFamily) private var family
    let entry: EWEntry

    private var title: String { entry.config.title.isEmpty ? "Open" : entry.config.title }
    private var icon: String { ComplicationConfig.signalIcon(entry.config) }
    private var short: String? { entry.snapshot?.value ?? entry.snapshot?.headline }

    var body: some View {
        content
            .widgetURL(WatchDeepLink.signalURL)
            .containerBackground(for: .widget) { Color.clear }
    }

    @ViewBuilder private var content: some View {
        switch family {
        case .accessoryCircular:
            if let value = short {
                VStack(spacing: 0) {
                    Text(value).font(.headline.monospacedDigit()).minimumScaleFactor(0.4).lineLimit(1)
                        .privacySensitive()
                    if let label = entry.snapshot?.label {
                        Text(label).font(.system(size: 9)).minimumScaleFactor(0.6).lineLimit(1)
                            .privacySensitive()
                    }
                }
                .padding(.horizontal, 3)
                .widgetAccentable()
            } else {
                Image(systemName: icon).font(.title3).widgetAccentable()
            }
        case .accessoryCorner:
            if let value = short {
                Text(value).font(.headline.monospacedDigit()).minimumScaleFactor(0.4).lineLimit(1)
                    .privacySensitive()
                    .widgetLabel { Text(entry.snapshot?.label ?? title).privacySensitive() }
            } else {
                Image(systemName: icon).font(.title3).widgetAccentable()
                    .widgetLabel { Text(title) }
            }
        case .accessoryInline:
            if let value = entry.snapshot?.headline ?? entry.snapshot?.value {
                Text("\(title): \(value)").privacySensitive()
            } else {
                Label(title, systemImage: icon)
            }
        default:
            VStack(alignment: .leading, spacing: 1) {
                Label(title, systemImage: icon).font(.headline).lineLimit(1).widgetAccentable()
                if let snap = entry.snapshot {
                    Text(snap.headline ?? [snap.value, snap.label].compactMap { $0 }.joined(separator: " "))
                        .font(.body.monospacedDigit()).minimumScaleFactor(0.6).lineLimit(1)
                        .privacySensitive()
                    if let sub = snap.sub {
                        Text(sub).font(.caption2).foregroundStyle(.secondary).lineLimit(1).privacySensitive()
                    }
                } else {
                    Text("Tap to open").font(.caption2).foregroundStyle(.secondary)
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
        }
    }
}

struct RecordView: View {
    @Environment(\.widgetFamily) private var family
    let entry: EWEntry

    private var label: String { ComplicationConfig.recordLabel(entry.config) }
    private var icon: String { ComplicationConfig.recordIcon(entry.config) }

    var body: some View {
        content
            .widgetURL(WatchDeepLink.recordURL)
            .containerBackground(for: .widget) { Color.clear }
    }

    @ViewBuilder private var content: some View {
        switch family {
        case .accessoryCircular:
            Image(systemName: icon).font(.title2).widgetAccentable()
        case .accessoryCorner:
            Image(systemName: icon).font(.title2).widgetAccentable()
                .widgetLabel { Text(label) }
        case .accessoryInline:
            Label(label, systemImage: icon)
        default:
            HStack(spacing: 6) {
                Image(systemName: icon).font(.title2).widgetAccentable()
                VStack(alignment: .leading, spacing: 1) {
                    Text(label).font(.headline).lineLimit(1)
                    Text(entry.config.title).font(.caption2).foregroundStyle(.secondary).lineLimit(1)
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
        }
    }
}

struct EWSignalComplication: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "ew.complication.signal", provider: SignalProvider()) { entry in
            SignalView(entry: entry)
        }
        .configurationDisplayName("Now")
        .description("What is happening now. Tap to open it.")
        .supportedFamilies([.accessoryCircular, .accessoryRectangular, .accessoryInline, .accessoryCorner])
    }
}

struct EWRecordComplication: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "ew.complication.record", provider: RecordProvider()) { entry in
            RecordView(entry: entry)
        }
        .configurationDisplayName("Quick record")
        .description("One tap opens straight into recording.")
        .supportedFamilies([.accessoryCircular, .accessoryRectangular, .accessoryInline, .accessoryCorner])
    }
}

@main
struct EWComplications: WidgetBundle {
    var body: some Widget {
        EWSignalComplication()
        EWRecordComplication()
    }
}
