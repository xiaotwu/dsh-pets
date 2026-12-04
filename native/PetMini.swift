// DeepSeek Harness Pets — native floating pet window ("Mini") for macOS.
// The Host plugin writes mini-state.json; this process renders it in a
// borderless always-on-top panel and appends user actions to mini-actions.jsonl.
import Carbon.HIToolbox
import Cocoa
import ImageIO

// MARK: - Shared state model

struct PetInfo: Codable, Equatable {
    var key: String
    var name: String
    var spritesheetPath: String
    var rows: Int
    var columns: Int
    var revision: Double?
}

struct PetChoice: Codable, Equatable {
    var key: String
    var name: String
}

struct Thread: Codable, Equatable {
    var id: String
    var title: String
    var status: String
    var statusLabel: String?
}

struct MiniState: Codable {
    var visible: Bool
    var shortcut: Bool?
    var display: String?
    var scale: Double
    var petKey: String?
    var pet: PetInfo?
    var pets: [PetChoice]?
    var status: String
    var statusLabel: String?
    var bubble: String?
    var threads: [Thread]
    var labels: [String: String]
    var revision: Double?

    static let empty = MiniState(visible: false, shortcut: true, scale: 1, petKey: nil, pet: nil, pets: [], status: "idle",
                                 statusLabel: nil, bubble: nil, threads: [], labels: [:], revision: nil)
}

func label(_ state: MiniState, _ key: String, _ fallback: String) -> String {
    state.labels[key] ?? fallback
}

func statusColor(_ status: String) -> NSColor {
    switch status {
    case "needs-input": return .systemOrange
    case "blocked": return .systemRed
    case "ready": return .systemGreen
    case "running": return .systemBlue
    default: return .secondaryLabelColor
    }
}

// Codex sprite rows: 0 idle, 1 run right, 2 run left, 3 wave, 4 jump, 5 failed, 6 waiting, 7 running, 8 review.
let ROW_META: [String: (row: Int, durations: [Double])] = [
    "idle": (0, [360, 280, 280, 180, 280, 340]),
    "running-right": (1, [150, 150, 150, 150, 150, 150, 150, 150]),
    "running-left": (2, [150, 150, 150, 150, 150, 150, 150, 150]),
    "waving": (3, [220, 210, 260, 220]),
    "jumping": (4, [200, 160, 220, 160, 260]),
    "failed": (5, [190, 190, 200, 220, 280, 280, 300, 320]),
    "waiting": (6, [260, 240, 260, 240, 260, 280]),
    "running": (7, [220, 220, 220, 220, 220, 220]),
    "review": (8, [220, 220, 240, 220, 220, 280]),
]

func animationFor(status: String) -> String {
    switch status {
    case "running": return "running"
    case "needs-input": return "waiting"
    case "ready": return "review"
    case "blocked": return "failed"
    default: return "idle"
    }
}

// MARK: - Sprite view

@MainActor
final class SpriteView: NSView {
    var image: CGImage?
    var rows = 9
    var columns = 8
    var rowFrames: [Int] = Array(repeating: 8, count: 11)
    var loadedKey = ""
    var animation = "idle"
    var oneShot: (name: String, until: Double)?
    var enteredAt = ProcessInfo.processInfo.systemUptime
    var lookAngle: Double?
    var squash: CGFloat = 0
    var onClick: (() -> Void)?
    var onMenu: ((NSEvent) -> Void)?
    var onDrag: ((CGFloat, CGFloat) -> Void)?
    private var dragOrigin: NSPoint?
    private var dragged = false

    override var isFlipped: Bool { true }
    override func acceptsFirstMouse(for event: NSEvent?) -> Bool { true }

    func load(_ pet: PetInfo?) {
        guard let pet else { image = nil; loadedKey = ""; needsDisplay = true; return }
        let key = "\(pet.spritesheetPath)#\(pet.revision ?? 0)"
        if key == loadedKey { return }
        loadedKey = key
        rows = max(1, pet.rows)
        columns = max(1, pet.columns)
        guard let src = CGImageSourceCreateWithURL(URL(fileURLWithPath: pet.spritesheetPath) as CFURL, nil),
              let img = CGImageSourceCreateImageAtIndex(src, 0, nil) else { image = nil; return }
        image = img
        rowFrames = countFrames(img)
        needsDisplay = true
    }

    /// Count non-empty cells per row so short rows do not flash blank frames.
    private func countFrames(_ img: CGImage) -> [Int] {
        let cw = img.width / columns, ch = img.height / rows
        guard let ctx = CGContext(data: nil, width: img.width, height: img.height, bitsPerComponent: 8, bytesPerRow: img.width * 4,
                                  space: CGColorSpaceCreateDeviceRGB(), bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue),
              let data = ctx.data else { return Array(repeating: columns, count: rows) }
        ctx.draw(img, in: CGRect(x: 0, y: 0, width: img.width, height: img.height))
        let ptr = data.bindMemory(to: UInt8.self, capacity: img.width * img.height * 4)
        var result: [Int] = []
        for r in 0..<rows {
            var last = 0
            for c in 0..<columns {
                var filled = false
                // CGContext rows are bottom-up.
                let y0 = img.height - (r + 1) * ch
                scan: for y in stride(from: y0, to: y0 + ch, by: 5) {
                    for x in stride(from: c * cw, to: (c + 1) * cw, by: 5) where ptr[(y * img.width + x) * 4 + 3] > 24 {
                        filled = true
                        break scan
                    }
                }
                if filled { last = c + 1 }
            }
            result.append(max(1, last))
        }
        return result
    }

    func play(_ name: String, seconds: Double) {
        oneShot = (name, ProcessInfo.processInfo.systemUptime + seconds)
        enteredAt = ProcessInfo.processInfo.systemUptime
    }

    func setAnimation(_ name: String) {
        if name != animation {
            animation = name
            enteredAt = ProcessInfo.processInfo.systemUptime
        }
    }

    override func draw(_ dirtyRect: NSRect) {
        guard let img = image else { return }
        let now = ProcessInfo.processInfo.systemUptime
        if let shot = oneShot, now > shot.until { oneShot = nil; enteredAt = now }
        let name = oneShot?.name ?? animation
        let meta = ROW_META[name] ?? ROW_META["idle"]!
        var row = min(rows - 1, meta.row)
        var frame = 0
        let reduceMotion = NSWorkspace.shared.accessibilityDisplayShouldReduceMotion
        if let angle = lookAngle, rows >= 11, name == "idle", oneShot == nil {
            let idx = Int((angle / 22.5).rounded()) % 16
            row = idx < 8 ? 9 : 10
            frame = idx % 8
        } else if !reduceMotion {
            let count = max(1, min(row < rowFrames.count ? rowFrames[row] : columns, meta.durations.count))
            let total = meta.durations.prefix(count).reduce(0, +)
            var t = ((now - enteredAt) * 1000).truncatingRemainder(dividingBy: max(1, total))
            for i in 0..<count {
                if t < meta.durations[i] { frame = i; break }
                t -= meta.durations[i]
            }
        }
        let cw = img.width / columns, ch = img.height / rows
        guard let cell = img.cropping(to: CGRect(x: frame * cw, y: row * ch, width: cw, height: ch)) else { return }
        let h = bounds.height
        let w = h * CGFloat(cw) / CGFloat(ch)
        squash *= 0.86
        let sq = squash
        let fw = w * (1 + 0.1 * sq), fh = h * (1 - 0.08 * sq)
        let rect = CGRect(x: (bounds.width - fw) / 2, y: h - fh, width: fw, height: fh)
        NSGraphicsContext.current?.imageInterpolation = .high
        NSImage(cgImage: cell, size: NSSize(width: cw, height: ch)).draw(in: rect, from: .zero, operation: .sourceOver, fraction: 1, respectFlipped: true, hints: nil)
    }

    override func mouseDown(with event: NSEvent) {
        dragOrigin = NSEvent.mouseLocation
        dragged = false
    }

    override func mouseDragged(with event: NSEvent) {
        guard let origin = dragOrigin, let window else { return }
        let now = NSEvent.mouseLocation
        if !dragged && hypot(now.x - origin.x, now.y - origin.y) < 3 { return }
        dragged = true
        _ = window
        onDrag?(now.x - origin.x, now.y - origin.y)
        dragOrigin = now
    }

    override func mouseUp(with event: NSEvent) {
        if !dragged { onClick?() }
        dragOrigin = nil
        if dragged { (window?.delegate as? MiniController)?.saveGeometry() }
    }

    override func rightMouseDown(with event: NSEvent) { onMenu?(event) }
}

// MARK: - Panel

final class MiniPanel: NSPanel {
    override var canBecomeKey: Bool { true }
    override var canBecomeMain: Bool { false }
}

@MainActor
final class Pill: NSView {
    var text = "" { didSet { needsDisplay = true } }
    var dot: NSColor = .systemBlue { didSet { needsDisplay = true } }
    override var isFlipped: Bool { true }
    override func draw(_ dirtyRect: NSRect) {
        guard !text.isEmpty else { return }
        let font = NSFont.systemFont(ofSize: 11, weight: .medium)
        let attrs: [NSAttributedString.Key: Any] = [.font: font, .foregroundColor: NSColor.white]
        let size = (text as NSString).size(withAttributes: attrs)
        let w = min(bounds.width, size.width + 30)
        let r = NSRect(x: (bounds.width - w) / 2, y: 1, width: w, height: bounds.height - 2)
        NSGraphicsContext.saveGraphicsState()
        let shadow = NSShadow(); shadow.shadowBlurRadius = 6; shadow.shadowOffset = NSSize(width: 0, height: -1)
        shadow.shadowColor = NSColor(calibratedWhite: 0, alpha: 0.35); shadow.set()
        NSColor(calibratedRed: 0.09, green: 0.11, blue: 0.2, alpha: 0.9).setFill()
        NSBezierPath(roundedRect: r, xRadius: r.height / 2, yRadius: r.height / 2).fill()
        NSGraphicsContext.restoreGraphicsState()
        dot.setFill()
        NSBezierPath(ovalIn: NSRect(x: r.minX + 9, y: r.midY - 3.5, width: 7, height: 7)).fill()
        (text as NSString).draw(with: NSRect(x: r.minX + 21, y: r.midY - size.height / 2, width: w - 28, height: size.height),
                                options: [.truncatesLastVisibleLine, .usesLineFragmentOrigin], attributes: attrs)
    }
}

@MainActor
final class Card: NSVisualEffectView {
    override var isFlipped: Bool { true }
    override init(frame: NSRect) {
        super.init(frame: frame)
        // Frosted HUD glass, like native macOS overlays.
        material = .hudWindow
        blendingMode = .behindWindow
        state = .active
        appearance = NSAppearance(named: .vibrantDark)
        wantsLayer = true
        layer?.cornerRadius = 13
        layer?.cornerCurve = .continuous
        layer?.masksToBounds = true
        layer?.borderWidth = 1
        layer?.borderColor = NSColor(calibratedWhite: 1, alpha: 0.14).cgColor
    }
    required init?(coder: NSCoder) { fatalError("unused") }
}

@MainActor
final class ThreadRow: NSButton {
    var thread: Thread!
    var hovering = false
    override var isFlipped: Bool { true }
    override func updateTrackingAreas() {
        super.updateTrackingAreas()
        trackingAreas.forEach(removeTrackingArea)
        addTrackingArea(NSTrackingArea(rect: bounds, options: [.mouseEnteredAndExited, .activeAlways, .inVisibleRect], owner: self))
    }
    override func mouseEntered(with event: NSEvent) { hovering = true; needsDisplay = true }
    override func mouseExited(with event: NSEvent) { hovering = false; needsDisplay = true }
    override func draw(_ dirtyRect: NSRect) {
        if hovering {
            NSColor(calibratedWhite: 1, alpha: 0.08).setFill()
            NSBezierPath(roundedRect: bounds.insetBy(dx: 4, dy: 1), xRadius: 7, yRadius: 7).fill()
        }
        statusColor(thread.status).setFill()
        NSBezierPath(ovalIn: NSRect(x: 12, y: bounds.midY - 3.5, width: 7, height: 7)).fill()
        let titleAttrs: [NSAttributedString.Key: Any] = [.font: NSFont.systemFont(ofSize: 12), .foregroundColor: NSColor.white]
        let stAttrs: [NSAttributedString.Key: Any] = [.font: NSFont.systemFont(ofSize: 10.5), .foregroundColor: NSColor(calibratedWhite: 1, alpha: 0.55)]
        let st = (thread.statusLabel ?? "") as NSString
        let stSize = st.size(withAttributes: stAttrs)
        st.draw(at: NSPoint(x: bounds.width - stSize.width - 12, y: bounds.midY - stSize.height / 2), withAttributes: stAttrs)
        (thread.title as NSString).draw(with: NSRect(x: 26, y: bounds.midY - 8, width: bounds.width - stSize.width - 46, height: 16),
                                        options: [.truncatesLastVisibleLine, .usesLineFragmentOrigin], attributes: titleAttrs)
    }
}

// MARK: - Controller

@MainActor
final class MiniController: NSObject, NSApplicationDelegate, NSWindowDelegate, NSTextFieldDelegate {
    let dataDir: String
    let parentPid: pid_t
    let appBundleId: String
    var state = MiniState.empty
    var lastRevision: Double = -1
    var lastStatus = "idle"

    var panel: MiniPanel!
    let root = FlippedView()
    let pill = Pill()
    let sprite = SpriteView()
    let controls = Card()
    let chatCard = Card()
    let trayCard = Card()
    let field = NSTextField()
    var buttons: [String: NSButton] = [:]
    var badge = NSView()

    var hovering = false
    var hoverOffAt: Double = 0
    var chatOpen = false
    var trayOpen = false
    var hotKeyRef: EventHotKeyRef?

    let width: CGFloat = 280

    init(dataDir: String, parentPid: pid_t, appBundleId: String) {
        self.dataDir = dataDir
        self.parentPid = parentPid
        self.appBundleId = appBundleId
    }

    var statePath: String { dataDir + "/mini-state.json" }
    var actionsPath: String { dataDir + "/mini-actions.jsonl" }
    var geometryPath: String { dataDir + "/mini-window.json" }

    // MARK: lifecycle

    func applicationDidFinishLaunching(_ notification: Notification) {
        panel = MiniPanel(contentRect: NSRect(x: 0, y: 0, width: width, height: 260), styleMask: [.borderless, .nonactivatingPanel],
                          backing: .buffered, defer: false)
        panel.isOpaque = false
        panel.backgroundColor = .clear
        panel.hasShadow = false
        panel.level = .floating
        panel.hidesOnDeactivate = false
        panel.collectionBehavior = [.canJoinAllSpaces, .fullScreenAuxiliary, .ignoresCycle, .stationary]
        panel.delegate = self
        panel.contentView = root

        root.onHover = { [weak self] inside in self?.setHover(inside) }
        sprite.onClick = { [weak self] in self?.petClicked() }
        sprite.onMenu = { [weak self] event in self?.showMenu(event) }
        sprite.onDrag = { [weak self] dx, dy in
            guard let self else { return }
            self.anchor.x += dx
            self.anchor.y += dy
            self.layout()
        }
        root.onMenu = { [weak self] event in self?.showMenu(event) }
        [pill, sprite, controls, chatCard, trayCard].forEach { root.addSubview($0) }
        buildControls()
        buildChat()

        restoreGeometry()
        readState(force: true)
        registerHotKey()

        Timer.scheduledTimer(withTimeInterval: 1.0 / 30.0, repeats: true) { [weak self] _ in
            MainActor.assumeIsolated { self?.tick() }
        }
        Timer.scheduledTimer(withTimeInterval: 0.25, repeats: true) { [weak self] _ in
            MainActor.assumeIsolated { self?.readState(force: false) }
        }
        Timer.scheduledTimer(withTimeInterval: 2, repeats: true) { [weak self] _ in
            MainActor.assumeIsolated {
                guard let self else { return }
                if self.parentPid > 0 && kill(self.parentPid, 0) != 0 { NSApp.terminate(nil) }
            }
        }
    }

    func applicationWillTerminate(_ notification: Notification) { saveGeometry() }

    // MARK: state

    func readState(force: Bool) {
        guard let data = FileManager.default.contents(atPath: statePath),
              let next = try? JSONDecoder().decode(MiniState.self, from: data) else { return }
        if !force && next.revision == lastRevision { return }
        lastRevision = next.revision ?? 0
        let wasVisible = state.visible
        let previousStatus = state.status
        state = next
        sprite.load(next.pet)
        sprite.setAnimation(animationFor(status: next.status))
        if previousStatus != next.status && next.status == "ready" { sprite.play("jumping", seconds: 1.2) }
        if next.shortcut == false { unregisterHotKey() } else if hotKeyRef == nil { registerHotKey() }
        field.placeholderString = label(next, "placeholder", "Ask DeepSeek…")
        if next.visible && !wasVisible {
            sprite.play("waving", seconds: 1.6)
            panel.orderFrontRegardless()
        } else if !next.visible {
            closeChat()
            panel.orderOut(nil)
        } else if force {
            panel.orderFrontRegardless()
        }
        layout()
    }

    func emit(_ payload: [String: Any]) {
        var object = payload
        object["ts"] = Int(Date().timeIntervalSince1970 * 1000)
        guard let data = try? JSONSerialization.data(withJSONObject: object), var line = String(data: data, encoding: .utf8) else { return }
        line += "\n"
        if let handle = FileHandle(forWritingAtPath: actionsPath) {
            handle.seekToEndOfFile()
            handle.write(line.data(using: .utf8)!)
            handle.closeFile()
        } else {
            FileManager.default.createFile(atPath: actionsPath, contents: line.data(using: .utf8))
        }
    }

    // MARK: layout

    var petHeight: CGFloat { state.pet == nil ? 0 : CGFloat(132 * state.scale) }
    var controlsVisible: Bool { state.pet == nil || hovering || chatOpen || trayOpen }

    /// Pet bottom-centre in screen coordinates; the window is laid out around it.
    var anchor = NSPoint(x: 0, y: 0)

    var petWidth: CGFloat {
        guard let img = sprite.image else { return petHeight * 192 / 208 }
        return petHeight * CGFloat(img.width / sprite.columns) / CGFloat(img.height / sprite.rows)
    }

    func screenFor(_ p: NSPoint) -> NSRect {
        (NSScreen.screens.first { $0.frame.contains(p) } ?? panel.screen ?? NSScreen.main)?.visibleFrame
            ?? NSRect(x: 0, y: 0, width: 1440, height: 900)
    }

    func layout() {
        let petH = petHeight, petW = state.pet == nil ? 0 : petWidth
        let screen = screenFor(NSPoint(x: anchor.x, y: anchor.y + max(petH, 20) / 2))
        // The pet itself may touch every screen edge; transparent sprite margins may overhang slightly.
        anchor.x = min(max(anchor.x, screen.minX + petW * 0.44), screen.maxX - petW * 0.44)
        anchor.y = min(max(anchor.y, screen.minY - petH * 0.04), screen.maxY - petH - 2)

        let showPill = !(state.bubble ?? "").isEmpty
        let expanded = chatOpen || trayOpen
        let threadCount = min(state.threads.count, 6)
        let pillH: CGFloat = showPill ? 28 : 0
        var panelsH: CGFloat = controlsVisible ? 40 : 0
        if chatOpen { panelsH += 44 }
        if trayOpen { panelsH += CGFloat(max(1, threadCount)) * 30 + 40 }
        // Open the panels below the pet when there is room, otherwise above it.
        let below = anchor.y - panelsH >= screen.minY
        let height = max(pillH + petH + panelsH + 4, 44)

        // Keep the window on screen; the pet keeps its anchor inside it.
        let winX = min(max(anchor.x - width / 2, screen.minX), screen.maxX - width)
        let petX = anchor.x - winX - petW / 2
        let winY = below ? anchor.y - panelsH : anchor.y
        let center = anchor.x - winX

        // Vertical stack in flipped coordinates (y grows downward).
        var y: CGFloat = 0
        func place(_ view: NSView, _ w: CGFloat, _ h: CGFloat) -> NSRect {
            let x = min(max(center - w / 2, 4), width - w - 4)
            let r = NSRect(x: x, y: y, width: w, height: h)
            view.frame = r
            return r
        }
        let barWidth: CGFloat = expanded ? 132 : 92
        func panels() {
            let order: [String] = below ? ["controls", "chat", "tray"] : ["tray", "chat", "controls"]
            for item in order {
                switch item {
                case "controls":
                    controls.isHidden = !controlsVisible
                    if controlsVisible { _ = place(controls, barWidth, 34); y += 40 }
                case "chat":
                    chatCard.isHidden = !chatOpen
                    if chatOpen {
                        let r = place(chatCard, width - 16, 38)
                        field.frame = NSRect(x: 12, y: 9, width: r.width - 24, height: 20)
                        y += 44
                    }
                default:
                    trayCard.isHidden = !trayOpen
                    if trayOpen {
                        let h = CGFloat(max(1, threadCount)) * 30 + 34
                        _ = place(trayCard, width - 16, h)
                        rebuildTray()
                        y += h + 6
                    }
                }
            }
        }
        if !below { panels() }
        pill.text = state.bubble ?? ""
        pill.dot = statusColor(state.status)
        pill.isHidden = !showPill
        if showPill { pill.frame = NSRect(x: 8, y: y, width: width - 16, height: 24); y += pillH }
        sprite.isHidden = state.pet == nil
        sprite.frame = NSRect(x: petX, y: y, width: petW, height: petH)
        y += petH
        if below { y += 4; panels() }

        badge.isHidden = state.status == "idle"
        badge.layer?.backgroundColor = statusColor(state.status).cgColor
        (buttons["collapse"])?.isHidden = !expanded

        panel.setFrame(NSRect(x: winX, y: winY, width: width, height: height), display: true)
        root.frame = NSRect(origin: .zero, size: NSSize(width: width, height: height))
    }

    func buildControls() {
        func make(_ id: String, _ symbol: String, _ tip: String, _ x: CGFloat) {
            let button = NSButton(frame: NSRect(x: x, y: 3, width: 36, height: 28))
            button.bezelStyle = .accessoryBarAction
            button.isBordered = true
            button.showsBorderOnlyWhileMouseInside = true
            button.image = NSImage(systemSymbolName: symbol, accessibilityDescription: tip)?
                .withSymbolConfiguration(.init(pointSize: 14, weight: .medium))
            button.contentTintColor = .white
            button.toolTip = tip
            button.target = self
            button.action = #selector(controlPressed(_:))
            button.identifier = NSUserInterfaceItemIdentifier(id)
            controls.addSubview(button)
            buttons[id] = button
        }
        make("chat", "square.and.pencil", "New chat", 8)
        make("tray", "bell", "Threads", 48)
        make("collapse", "chevron.up", "Collapse", 88)
        badge.wantsLayer = true
        badge.layer?.cornerRadius = 3.5
        badge.frame = NSRect(x: 48 + 22, y: 7, width: 7, height: 7)
        controls.addSubview(badge)
    }

    func buildChat() {
        field.isBordered = false
        field.drawsBackground = false
        field.focusRingType = .none
        field.textColor = .white
        field.font = .systemFont(ofSize: 13)
        field.delegate = self
        field.target = self
        field.action = #selector(sendChat)
        chatCard.addSubview(field)
    }

    func rebuildTray() {
        trayCard.subviews.forEach { $0.removeFromSuperview() }
        let header = NSTextField(labelWithString: label(state, "threads", "Threads"))
        header.font = .systemFont(ofSize: 11, weight: .semibold)
        header.textColor = NSColor(calibratedWhite: 1, alpha: 0.6)
        header.frame = NSRect(x: 12, y: 8, width: 200, height: 16)
        trayCard.addSubview(header)
        if state.threads.isEmpty {
            let empty = NSTextField(labelWithString: label(state, "noThreads", "No active threads"))
            empty.font = .systemFont(ofSize: 12)
            empty.textColor = NSColor(calibratedWhite: 1, alpha: 0.5)
            empty.frame = NSRect(x: 12, y: 32, width: trayCard.frame.width - 24, height: 18)
            trayCard.addSubview(empty)
            return
        }
        for (i, thread) in state.threads.prefix(6).enumerated() {
            let row = ThreadRow(frame: NSRect(x: 0, y: 28 + CGFloat(i) * 30, width: trayCard.frame.width, height: 30))
            row.thread = thread
            row.isBordered = false
            row.title = ""
            row.target = self
            row.action = #selector(openThread(_:))
            trayCard.addSubview(row)
        }
    }

    // MARK: interaction

    func setHover(_ inside: Bool) {
        if inside {
            hovering = true
            hoverOffAt = 0
            layout()
        } else {
            hoverOffAt = ProcessInfo.processInfo.systemUptime + 1.0
        }
    }

    func tick() {
        if hoverOffAt > 0 && ProcessInfo.processInfo.systemUptime > hoverOffAt {
            hoverOffAt = 0
            hovering = false
            layout()
        }
        if let window = sprite.window, state.pet != nil, sprite.animation == "idle" {
            let mouse = NSEvent.mouseLocation
            let f = window.convertToScreen(sprite.convert(sprite.bounds, to: nil))
            let dx = mouse.x - f.midX, dy = mouse.y - f.midY
            // Look at the pointer only when it is near but outside the pet.
            if hypot(dx, dy) > f.height * 0.45 && hypot(dx, dy) < 600 {
                sprite.lookAngle = (atan2(dx, dy) * 180 / .pi + 360).truncatingRemainder(dividingBy: 360)
            } else {
                sprite.lookAngle = nil
            }
        } else {
            sprite.lookAngle = nil
        }
        sprite.needsDisplay = true
    }

    @objc func controlPressed(_ sender: NSButton) {
        switch sender.identifier?.rawValue {
        case "chat": chatOpen ? closeChat() : openChat()
        case "tray": trayOpen.toggle(); layout()
        case "collapse": trayOpen = false; closeChat()
        default: break
        }
    }

    func openChat() {
        chatOpen = true
        layout()
        NSApp.activate(ignoringOtherApps: true)
        panel.makeKeyAndOrderFront(nil)
        panel.makeFirstResponder(field)
    }

    func closeChat() {
        guard chatOpen else { layout(); return }
        chatOpen = false
        field.stringValue = ""
        panel.makeFirstResponder(nil)
        layout()
    }

    @objc func sendChat() {
        let text = field.stringValue.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !text.isEmpty else { return }
        emit(["type": "new-chat", "text": text])
        field.stringValue = ""
        sprite.play("waving", seconds: 1.4)
        chatOpen = false
        trayOpen = true
        panel.makeFirstResponder(nil)
        layout()
    }

    func control(_ control: NSControl, textView: NSTextView, doCommandBy selector: Selector) -> Bool {
        if selector == #selector(NSResponder.cancelOperation(_:)) { closeChat(); return true }
        return false
    }

    @objc func openThread(_ sender: ThreadRow) {
        emit(["type": "open-thread", "id": sender.thread.id])
        activateApp()
    }

    func activateApp() {
        NSRunningApplication.runningApplications(withBundleIdentifier: appBundleId).first?.activate()
    }

    func petClicked() {
        sprite.squash = 1
        sprite.play("jumping", seconds: 1.0)
        trayOpen.toggle()
        layout()
    }

    func showMenu(_ event: NSEvent) {
        let menu = NSMenu()
        func item(_ title: String, _ action: Selector, _ represented: Any? = nil, checked: Bool = false) -> NSMenuItem {
            let i = NSMenuItem(title: title, action: action, keyEquivalent: "")
            i.target = self
            i.representedObject = represented
            i.state = checked ? .on : .off
            return i
        }
        menu.addItem(item(label(state, "openApp", "Open DeepSeek Harness"), #selector(menuOpenApp)))
        menu.addItem(item(label(state, "newChat", "New chat"), #selector(menuNewChat)))
        menu.addItem(.separator())
        let pets = NSMenuItem(title: label(state, "changePet", "Change pet"), action: nil, keyEquivalent: "")
        let petMenu = NSMenu()
        for choice in state.pets ?? [] {
            petMenu.addItem(item(choice.name, #selector(menuSelectPet(_:)), choice.key, checked: choice.key == state.petKey))
        }
        petMenu.addItem(.separator())
        petMenu.addItem(item(label(state, "mini", "Mini (no pet)"), #selector(menuSelectPet(_:)), "mini", checked: state.petKey == "mini"))
        pets.submenu = petMenu
        menu.addItem(pets)
        let size = NSMenuItem(title: label(state, "size", "Pet size"), action: nil, keyEquivalent: "")
        let sizeMenu = NSMenu()
        for (name, value) in [("75%", 0.75), ("100%", 1.0), ("125%", 1.25), ("150%", 1.5)] {
            sizeMenu.addItem(item(name, #selector(menuScale(_:)), value, checked: abs(state.scale - value) < 0.01))
        }
        sizeMenu.addItem(.separator())
        sizeMenu.addItem(item(label(state, "reset", "Reset size"), #selector(menuScale(_:)), 1.0))
        size.submenu = sizeMenu
        menu.addItem(size)
        menu.addItem(.separator())
        menu.addItem(item(label(state, "hide", "Hide"), #selector(menuHide)))
        NSMenu.popUpContextMenu(menu, with: event, for: root)
    }

    @objc func menuOpenApp() { emit(["type": "open-app"]); activateApp() }
    @objc func menuNewChat() { openChat() }
    @objc func menuHide() { emit(["type": "hide"]); state.visible = false; panel.orderOut(nil) }
    @objc func menuSelectPet(_ sender: NSMenuItem) { if let key = sender.representedObject as? String { emit(["type": "select-pet", "key": key]) } }
    @objc func menuScale(_ sender: NSMenuItem) { if let v = sender.representedObject as? Double { emit(["type": "scale", "scale": v]) } }

    // MARK: global shortcut (Option+Space)

    func registerHotKey() {
        guard hotKeyRef == nil, state.shortcut != false else { return }
        var spec = EventTypeSpec(eventClass: OSType(kEventClassKeyboard), eventKind: UInt32(kEventHotKeyPressed))
        InstallEventHandler(GetApplicationEventTarget(), { _, _, _ in
            MainActor.assumeIsolated { HotKeyBridge.handler?() }
            return noErr
        }, 1, &spec, nil, nil)
        HotKeyBridge.handler = { [weak self] in self?.hotKeyPressed() }
        let id = EventHotKeyID(signature: OSType(0x44534850), id: 1) // 'DSHP'
        RegisterEventHotKey(UInt32(kVK_Space), UInt32(optionKey), id, GetApplicationEventTarget(), 0, &hotKeyRef)
    }

    func unregisterHotKey() {
        if let ref = hotKeyRef { UnregisterEventHotKey(ref) }
        hotKeyRef = nil
    }

    func hotKeyPressed() {
        if state.display == "app" {
            // App-only mode: bring DeepSeek Harness forward; its in-window pet opens Quick Chat.
            emit(["type": "show"])
            activateApp()
            return
        }
        if !state.visible {
            state.visible = true
            emit(["type": "show"])
            panel.orderFrontRegardless()
        }
        openChat()
    }

    // MARK: geometry

    func saveGeometry() {
        let geo = ["cx": anchor.x, "bottom": anchor.y]
        if let data = try? JSONSerialization.data(withJSONObject: geo) {
            try? data.write(to: URL(fileURLWithPath: geometryPath), options: .atomic)
        }
    }

    func restoreGeometry() {
        let screen = NSScreen.main?.visibleFrame ?? NSRect(x: 0, y: 0, width: 1440, height: 900)
        anchor = NSPoint(x: screen.maxX - 90, y: screen.minY + 40)
        if let data = FileManager.default.contents(atPath: geometryPath),
           let geo = try? JSONSerialization.jsonObject(with: data) as? [String: Double],
           let cx = geo["cx"], let bottom = geo["bottom"],
           NSScreen.screens.contains(where: { $0.frame.contains(NSPoint(x: cx, y: bottom + 20)) }) {
            anchor = NSPoint(x: cx, y: bottom)
        }
        panel.setFrame(NSRect(x: anchor.x - width / 2, y: anchor.y, width: width, height: 200), display: false)
    }


}

enum HotKeyBridge {
    nonisolated(unsafe) static var handler: (() -> Void)?
}

@MainActor
final class FlippedView: NSView {
    var onHover: ((Bool) -> Void)?
    var onMenu: ((NSEvent) -> Void)?
    override var isFlipped: Bool { true }
    override func updateTrackingAreas() {
        super.updateTrackingAreas()
        trackingAreas.forEach(removeTrackingArea)
        addTrackingArea(NSTrackingArea(rect: bounds, options: [.mouseEnteredAndExited, .activeAlways, .inVisibleRect], owner: self))
    }
    override func mouseEntered(with event: NSEvent) { onHover?(true) }
    override func mouseExited(with event: NSEvent) { onHover?(false) }
    override func rightMouseDown(with event: NSEvent) { onMenu?(event) }
    // Transparent areas let clicks fall through to the windows below.
    override func hitTest(_ point: NSPoint) -> NSView? {
        let hit = super.hitTest(point)
        return hit === self ? nil : hit
    }
}

// MARK: - main

var dataDir = NSHomeDirectory() + "/.dsh/pets"
var parentPid: pid_t = 0
var bundleId = "com.deepseek.dsh"
let argv = CommandLine.arguments
for i in 0..<argv.count where i + 1 < argv.count {
    switch argv[i] {
    case "--data-dir": dataDir = argv[i + 1]
    case "--parent-pid": parentPid = pid_t(argv[i + 1]) ?? 0
    case "--app-bundle-id": bundleId = argv[i + 1]
    default: break
    }
}
try? FileManager.default.createDirectory(atPath: dataDir, withIntermediateDirectories: true)
signal(SIGTERM) { _ in exit(0) }

MainActor.assumeIsolated {
    let app = NSApplication.shared
    app.setActivationPolicy(.accessory)
    let controller = MiniController(dataDir: dataDir, parentPid: parentPid, appBundleId: bundleId)
    app.delegate = controller
    app.run()
}
