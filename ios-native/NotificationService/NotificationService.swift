// CoachCompass Notification Service Extension (2026-10-02).
//
// Runs for every push with aps.mutable-content = 1 (the backend sets it
// whenever cc.media is present) and attaches one composed image:
//
//   ┌───────────────┬─────────────────────────────┐
//   │  company logo │  APPLICATION                │
//   │           ◉   │  Acme                       │   ◉ = per-type badge
//   │               │  Financial Risk Manager …   │       (cc.media.icon on
//   └───────────────┴─────────────────────────────┘        cc.media.accent)
//
// Collapsed banners clip the thumbnail to the left square (logo + badge);
// long-press shows the full card. With no logo the square is the type icon
// on its accent tile, so every push type still gets a distinct sub-icon.
// Any failure delivers the original content untouched.
import UIKit
import UserNotifications

final class NotificationService: UNNotificationServiceExtension {
    private var contentHandler: ((UNNotificationContent) -> Void)?
    private var bestAttempt: UNMutableNotificationContent?

    override func didReceive(_ request: UNNotificationRequest,
                             withContentHandler contentHandler: @escaping (UNNotificationContent) -> Void) {
        self.contentHandler = contentHandler
        guard let content = request.content.mutableCopy() as? UNMutableNotificationContent,
              let cc = content.userInfo["cc"] as? [String: Any],
              let media = cc["media"] as? [String: Any] else {
            contentHandler(request.content)
            return
        }
        bestAttempt = content
        let spec = CardSpec(media: media)
        fetchLogo(spec.logoURL) { [weak self] logo in
            guard let self = self else { return }
            if let attachment = CardRenderer.attachment(spec: spec, logo: logo) {
                content.attachments = [attachment]
            }
            self.finish()
        }
    }

    override func serviceExtensionTimeWillExpire() { finish() }

    private func finish() {
        guard let handler = contentHandler, let content = bestAttempt else { return }
        contentHandler = nil
        handler(content)
    }

    private func fetchLogo(_ url: URL?, completion: @escaping (UIImage?) -> Void) {
        guard let url = url, url.scheme == "https" else { completion(nil); return }
        var request = URLRequest(url: url)
        request.timeoutInterval = 8
        URLSession.shared.dataTask(with: request) { data, response, _ in
            let ok = (response as? HTTPURLResponse).map { (200..<300).contains($0.statusCode) } ?? false
            completion(ok ? data.flatMap(UIImage.init(data:)) : nil)
        }.resume()
    }
}

struct CardSpec {
    let icon: String
    let accent: UIColor
    let label: String
    let headline: String?
    let lines: [String]
    let logoURL: URL?

    init(media: [String: Any]) {
        icon = media["icon"] as? String ?? "bell.fill"
        accent = UIColor(hex: media["accent"] as? String) ?? UIColor.systemBlue
        label = (media["label"] as? String ?? "CoachCompass").uppercased()
        headline = media["headline"] as? String
        lines = (media["lines"] as? [String] ?? []).prefix(3).map { $0 }
        logoURL = (media["logo_url"] as? String).flatMap(URL.init(string:))
    }

    var hasText: Bool { headline != nil || !lines.isEmpty }
}

enum CardRenderer {
    static let side: CGFloat = 480

    static func attachment(spec: CardSpec, logo: UIImage?) -> UNNotificationAttachment? {
        let size = CGSize(width: spec.hasText ? side * 2 : side, height: side)
        let format = UIGraphicsImageRendererFormat()
        format.scale = 1
        let image = UIGraphicsImageRenderer(size: size, format: format).image { ctx in
            UIColor.white.setFill()
            ctx.fill(CGRect(origin: .zero, size: size))
            drawTile(spec: spec, logo: logo, in: CGRect(x: 0, y: 0, width: side, height: side))
            if spec.hasText { drawText(spec: spec, in: CGRect(x: side, y: 0, width: side, height: side)) }
        }
        guard let png = image.pngData() else { return nil }
        let file = FileManager.default.temporaryDirectory
            .appendingPathComponent("cc-media-\(UUID().uuidString).png")
        do { try png.write(to: file) } catch { return nil }
        var options: [AnyHashable: Any] = [:]
        if spec.hasText {
            let clip = CGRect(x: 0, y: 0, width: 0.5, height: 1)
            options[UNNotificationAttachmentOptionsThumbnailClippingRectKey] = clip.dictionaryRepresentation
        }
        return try? UNNotificationAttachment(identifier: "cc-media", url: file, options: options)
    }

    private static func symbol(_ name: String, size: CGFloat) -> UIImage? {
        let config = UIImage.SymbolConfiguration(pointSize: size, weight: .semibold)
        let image = UIImage(systemName: name, withConfiguration: config)
            ?? UIImage(systemName: "bell.fill", withConfiguration: config)
        return image?.withTintColor(.white, renderingMode: .alwaysOriginal)
    }

    private static func drawCentered(_ image: UIImage, in rect: CGRect) {
        let scale = min(rect.width / image.size.width, rect.height / image.size.height)
        let fit = CGSize(width: image.size.width * scale, height: image.size.height * scale)
        image.draw(in: CGRect(x: rect.midX - fit.width / 2, y: rect.midY - fit.height / 2,
                              width: fit.width, height: fit.height))
    }

    private static func drawTile(spec: CardSpec, logo: UIImage?, in rect: CGRect) {
        guard let logo = logo else {
            spec.accent.setFill()
            UIBezierPath(roundedRect: rect.insetBy(dx: 40, dy: 40), cornerRadius: 72).fill()
            if let glyph = symbol(spec.icon, size: 170) { drawCentered(glyph, in: rect.insetBy(dx: 120, dy: 120)) }
            return
        }
        UIColor(white: 0.96, alpha: 1).setFill()
        UIBezierPath(roundedRect: rect.insetBy(dx: 40, dy: 40), cornerRadius: 72).fill()
        drawCentered(logo, in: rect.insetBy(dx: 100, dy: 100))
        // Per-type badge, bottom-right, ringed in white so it reads on any logo.
        let badge = CGRect(x: rect.maxX - 190, y: rect.maxY - 190, width: 150, height: 150)
        UIColor.white.setFill()
        UIBezierPath(ovalIn: badge.insetBy(dx: -10, dy: -10)).fill()
        spec.accent.setFill()
        UIBezierPath(ovalIn: badge).fill()
        if let glyph = symbol(spec.icon, size: 64) { drawCentered(glyph, in: badge.insetBy(dx: 32, dy: 32)) }
    }

    private static func drawText(spec: CardSpec, in rect: CGRect) {
        let paragraph = NSMutableParagraphStyle()
        paragraph.lineBreakMode = .byTruncatingTail
        var y = rect.minY + 70
        let x = rect.minX + 10
        let width = rect.width - 50
        func draw(_ text: String, font: UIFont, color: UIColor, height: CGFloat) {
            NSAttributedString(string: text, attributes: [.font: font, .foregroundColor: color,
                                                          .paragraphStyle: paragraph])
                .draw(with: CGRect(x: x, y: y, width: width, height: height),
                      options: [.usesLineFragmentOrigin, .truncatesLastVisibleLine], context: nil)
            y += height
        }
        draw(spec.label, font: .systemFont(ofSize: 30, weight: .heavy), color: spec.accent, height: 56)
        if let headline = spec.headline {
            draw(headline, font: .systemFont(ofSize: 52, weight: .bold), color: .black, height: 80)
        }
        for line in spec.lines {
            draw(line, font: .systemFont(ofSize: 34, weight: .regular),
                 color: UIColor(white: 0.25, alpha: 1), height: 58)
        }
    }
}

extension UIColor {
    convenience init?(hex: String?) {
        guard var s = hex?.trimmingCharacters(in: .whitespaces), s.hasPrefix("#"), s.count == 7 else { return nil }
        s.removeFirst()
        guard let v = UInt32(s, radix: 16) else { return nil }
        self.init(red: CGFloat((v >> 16) & 0xFF) / 255, green: CGFloat((v >> 8) & 0xFF) / 255,
                  blue: CGFloat(v & 0xFF) / 255, alpha: 1)
    }
}
