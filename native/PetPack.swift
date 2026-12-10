// pet-pack: turn generated pose strips into a pet sprite sheet (v2 layout).
//
//   pet-pack --strips <dir> --id <id> --name <name> [--description <text>] [--out <pets root>]
//            [--chroma auto|#RRGGBB] [--cell 192|384] [--qa <dir>]
//   pet-pack --strips <dir> --check <state> [--chroma ...] [--qa <dir>]
//
// <dir> holds one image per state: separated full-body poses on a flat chroma-key background (or real
// transparency), ideally one row with the exact count; grids, a few extra or missing poses and touching
// poses are tolerated (see findPoses / fitCount):
//   idle(6) running-right(8) [running-left(8), else mirrored] waving(4) jumping(5) failed(8)
//   waiting(6) running(6) review(6) [look-a(8): 000..157.5°, look-b(8): 180..337.5° → v2 sheet]
// Any .png/.webp/.jpg extension works. Poses are found as connected regions; the key colour and its
// darker shadows are removed and edges decontaminated; each strip gets one transform (the two look rows
// share one), poses sit on a shared baseline and lower-body centre (jumping keeps its lift), and rows are
// assembled in the standard order.
//
// --check <state> reads one strip and writes <qa>/rows/<state>.png without installing anything.
// Gates (off with --skip-gates, for maintainers only): a full run needs --qa, a fresh rows/<state>.png for
// every strip, strips/look-cardinals when look rows exist, and qa/direction-review.md naming all sixteen
// directions without a fail before it installs; until then it writes the QA files and reports installed:false.
// A full run writes <out>/<id>/{spritesheet.png,pet.json} and fails on empty or dirty cells or a jump that
// never leaves the ground. With --qa it also writes contact.png, directions.png (labelled 16-direction
// clock), previews/*.gif (each state, all states, idle-jump-idle, look loop) and report.json.
// Prints a JSON report either way.
import AppKit
import Foundation

struct Spec { let state: String; let file: String; let frames: Int }
let SPECS: [Spec] = [
    .init(state: "idle", file: "idle", frames: 6), .init(state: "running-right", file: "running-right", frames: 8),
    .init(state: "running-left", file: "running-left", frames: 8), .init(state: "waving", file: "waving", frames: 4),
    .init(state: "jumping", file: "jumping", frames: 5), .init(state: "failed", file: "failed", frames: 8),
    .init(state: "waiting", file: "waiting", frames: 6), .init(state: "running", file: "running", frames: 6),
    .init(state: "review", file: "review", frames: 6), .init(state: "look-a", file: "look-a", frames: 8),
    .init(state: "look-b", file: "look-b", frames: 8),
]

var report: [String: Any] = ["ok": false]
var warnings: [String] = []
func emit(_ code: Int32) -> Never {
    report["warnings"] = warnings
    let data = try! JSONSerialization.data(withJSONObject: report, options: [.sortedKeys])
    print(String(data: data, encoding: .utf8)!)
    exit(code)
}
func fail(_ message: String) -> Never { report["error"] = message; emit(1) }

// MARK: arguments
var args: [String: String] = [:]
do {
    var key: String?
    for a in CommandLine.arguments.dropFirst() {
        if a.hasPrefix("--") { key = String(a.dropFirst(2)); args[key!] = "" } else if let k = key { args[k] = a; key = nil }
    }
}
/// Half-size copy of an HD sheet: the standard 1536-wide sheet other pet apps expect.
func standardSize(_ img: CGImage) -> CGImage? {
    let w = img.width / 2, h = img.height / 2
    guard let c = CGContext(data: nil, width: w, height: h, bitsPerComponent: 8, bytesPerRow: w * 4, space: CGColorSpaceCreateDeviceRGB(),
                            bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue) else { return nil }
    c.interpolationQuality = .high
    c.draw(img, in: CGRect(x: 0, y: 0, width: w, height: h))
    return c.makeImage()
}
func writePNGFile(_ image: CGImage, _ path: String) -> Bool {
    guard let dest = CGImageDestinationCreateWithURL(URL(fileURLWithPath: path) as CFURL, "public.png" as CFString, 1, nil) else { return false }
    CGImageDestinationAddImage(dest, image, nil)
    return CGImageDestinationFinalize(dest)
}

// MARK: downscale
// `--downscale <hd sheet> --to <file>` writes the standard-size copy of an existing HD (384-cell) sheet.
if let input = args["downscale"] {
    guard let output = args["to"], !output.isEmpty else { fail("--downscale needs --to <file>") }
    guard let src = CGImageSourceCreateWithURL(URL(fileURLWithPath: input) as CFURL, nil),
          let img = CGImageSourceCreateImageAtIndex(src, 0, nil) else { fail("--downscale: cannot read \(input)") }
    guard img.width == 3072, [3744, 4576].contains(img.height) else { fail("--downscale: \(input) is not an HD 3072-wide pet sheet") }
    guard let small = standardSize(img), writePNGFile(small, output) else { fail("--downscale: cannot write \(output)") }
    report = ["ok": true, "out": output, "size": "\(small.width)x\(small.height)"]
    emit(0)
}

guard let stripsDir = args["strips"], !stripsDir.isEmpty else { fail("--strips <dir> is required") }
let id = (args["id"] ?? args["name"] ?? "custom-pet").lowercased()
    .replacingOccurrences(of: "[^a-z0-9]+", with: "-", options: .regularExpression).trimmingCharacters(in: CharacterSet(charactersIn: "-"))
guard !id.isEmpty else { fail("--id must contain letters or digits") }
let name = args["name"] ?? id
let petDescription = args["description"] ?? ""
let outRoot = args["out"] ?? (NSHomeDirectory() + "/.dsh/pets/created")
let qaDir = args["qa"]
/// --from-sheet: an existing v1 or v2 sheet whose rows fill every state that has no strip (upgrading a
/// 9-row pet to v2 needs only the look strips, while rows 0-8 stay exactly as approved).
let fromSheet: CGImage? = {
    guard let path = args["from-sheet"] else { return nil }
    guard let src = CGImageSourceCreateWithURL(URL(fileURLWithPath: path) as CFURL, nil),
          let img = CGImageSourceCreateImageAtIndex(src, 0, nil) else { fail("--from-sheet: cannot read \(path)") }
    let cw = img.width / 8, ch = cw * 208 / 192
    guard img.width % 8 == 0, ch > 0, img.height % ch == 0, [9, 11].contains(img.height / ch) else {
        fail("--from-sheet: \(path) is not an 8-column v1 or v2 pet sheet")
    }
    return img
}()
/// Cell size: --cell 192 or 384. Without --cell, an upgrade keeps the cell size of its --from-sheet
/// (a standard 1536-wide sheet stays standard instead of being blown up), and a new pet is built in HD.
let CW: Int = {
    if let cell = args["cell"] { return Int(cell) == 192 ? 192 : 384 }
    if let base = fromSheet, base.width / 8 <= 192 { return 192 }
    return 384
}()
let CH = CW * 208 / 192

// MARK: pixels
struct Bitmap {
    var w: Int, h: Int, px: [UInt8] // RGBA, straight alpha
    func at(_ x: Int, _ y: Int) -> Int { (y * w + x) * 4 }
}

func load(_ url: URL) -> Bitmap? {
    guard let src = CGImageSourceCreateWithURL(url as CFURL, nil), let img = CGImageSourceCreateImageAtIndex(src, 0, nil) else { return nil }
    let w = img.width, h = img.height
    var px = [UInt8](repeating: 0, count: w * h * 4)
    guard let ctx = CGContext(data: &px, width: w, height: h, bitsPerComponent: 8, bytesPerRow: w * 4, space: CGColorSpaceCreateDeviceRGB(),
                              bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue) else { return nil }
    ctx.draw(img, in: CGRect(x: 0, y: 0, width: w, height: h))
    // un-premultiply
    for i in stride(from: 0, to: px.count, by: 4) where px[i + 3] > 0 && px[i + 3] < 255 {
        let a = Double(px[i + 3]) / 255
        for c in 0..<3 { px[i + c] = UInt8(min(255, Double(px[i + c]) / a)) }
    }
    return Bitmap(w: w, h: h, px: px)
}

func findFile(_ base: String) -> URL? {
    for ext in ["png", "webp", "jpg", "jpeg"] {
        let u = URL(fileURLWithPath: stripsDir).appendingPathComponent("\(base).\(ext)")
        if FileManager.default.fileExists(atPath: u.path) { return u }
    }
    return nil
}

/// Detect the flat background color from the border, unless the strip is already transparent.
func detectKey(_ b: Bitmap) -> (r: Double, g: Double, b: Double)? {
    var transparent = 0, samples: [(Double, Double, Double)] = []
    let step = max(1, (b.w + b.h) / 400)
    func sample(_ x: Int, _ y: Int) {
        let i = b.at(x, y)
        if b.px[i + 3] < 16 { transparent += 1 } else { samples.append((Double(b.px[i]), Double(b.px[i + 1]), Double(b.px[i + 2]))) }
    }
    for x in stride(from: 0, to: b.w, by: step) { sample(x, 0); sample(x, b.h - 1) }
    for y in stride(from: 0, to: b.h, by: step) { sample(0, y); sample(b.w - 1, y) }
    if transparent > samples.count { return nil }
    func median(_ v: [Double]) -> Double { let s = v.sorted(); return s[s.count / 2] }
    return (median(samples.map { $0.0 }), median(samples.map { $0.1 }), median(samples.map { $0.2 }))
}

func parseHex(_ s: String) -> (r: Double, g: Double, b: Double)? {
    let h = s.trimmingCharacters(in: CharacterSet(charactersIn: "#"))
    guard h.count == 6, let v = UInt32(h, radix: 16) else { return nil }
    return (Double((v >> 16) & 255), Double((v >> 8) & 255), Double(v & 255))
}

/// Soft chroma key with color decontamination of edge pixels.
func keyOut(_ b: inout Bitmap, _ key: (r: Double, g: Double, b: Double)) {
    let t0 = 38.0, t1 = 110.0
    for i in stride(from: 0, to: b.px.count, by: 4) {
        let r = Double(b.px[i]), g = Double(b.px[i + 1]), bl = Double(b.px[i + 2])
        let d = sqrt((r - key.r) * (r - key.r) + (g - key.g) * (g - key.g) + (bl - key.b) * (bl - key.b))
        let a = min(1, max(0, (d - t0) / (t1 - t0))) * Double(b.px[i + 3]) / 255
        if a <= 0.001 { b.px[i] = 0; b.px[i + 1] = 0; b.px[i + 2] = 0; b.px[i + 3] = 0; continue }
        if a < 0.999 {
            // observed = a*fg + (1-a)*key  →  fg = (observed - (1-a)*key) / a
            b.px[i] = UInt8(min(255, max(0, (r - (1 - a) * key.r) / a)))
            b.px[i + 1] = UInt8(min(255, max(0, (g - (1 - a) * key.g) / a)))
            b.px[i + 2] = UInt8(min(255, max(0, (bl - (1 - a) * key.b) / a)))
        }
        b.px[i + 3] = UInt8(a * 255)
    }
}

func hueSat(_ r: Double, _ g: Double, _ b: Double) -> (hue: Double, sat: Double) {
    let mx = max(r, g, b), mn = min(r, g, b), d = mx - mn
    guard mx > 0, d > 0 else { return (0, 0) }
    var h: Double
    if mx == r { h = (g - b) / d } else if mx == g { h = 2 + (b - r) / d } else { h = 4 + (r - g) / d }
    h *= 60; if h < 0 { h += 360 }
    return (h, d / mx)
}

/// Generated "ground shadows" are often a darker shade of the key colour: same hue, lower value, so the
/// distance key keeps them as a purple (or dark green) smudge under the feet. Remove anything that still
/// has the key's hue and is clearly saturated; real character colours sit outside this narrow hue window.
func keyShadows(_ b: inout Bitmap, _ key: (r: Double, g: Double, b: Double)) {
    let k = hueSat(key.r, key.g, key.b)
    guard k.sat > 0.5 else { return }
    for i in stride(from: 0, to: b.px.count, by: 4) where b.px[i + 3] > 0 {
        let p = hueSat(Double(b.px[i]), Double(b.px[i + 1]), Double(b.px[i + 2]))
        var dh = abs(p.hue - k.hue); if dh > 180 { dh = 360 - dh }
        if dh < 14 && p.sat > 0.3 { b.px[i] = 0; b.px[i + 1] = 0; b.px[i + 2] = 0; b.px[i + 3] = 0 }
    }
}

/// Remove key-colored spill from edge pixels (within 3 px of transparency). JPEG chroma subsampling
/// leaves a tinted rim that keying alone cannot remove.
func despill(_ b: inout Bitmap, _ key: (r: Double, g: Double, b: Double)) {
    let w = b.w, h = b.h
    var near = [Bool](repeating: false, count: w * h)
    for y in 0..<h { for x in 0..<w where b.px[b.at(x, y) + 3] < 250 {
        for dy in -3...3 { for dx in -3...3 {
            let xx = x + dx, yy = y + dy
            if xx >= 0 && yy >= 0 && xx < w && yy < h { near[yy * w + xx] = true }
        } }
    } }
    let magenta = key.r > 150 && key.b > 150 && key.g < 100
    let green = key.g > 150 && key.r < 100 && key.b < 100
    for i in 0..<(w * h) where near[i] && b.px[i * 4 + 3] > 0 {
        var r = Double(b.px[i * 4]), g = Double(b.px[i * 4 + 1]), bl = Double(b.px[i * 4 + 2])
        if magenta { let spill = min(r, bl) - g; if spill > 0 { r -= spill; bl -= spill } }
        if green { let spill = g - max(r, bl); if spill > 0 { g -= spill } }
        b.px[i * 4] = UInt8(max(0, r)); b.px[i * 4 + 1] = UInt8(max(0, g)); b.px[i * 4 + 2] = UInt8(max(0, bl))
    }
}

struct Comp {
    var area = 0, minX = Int.max, maxX = -1, minY = Int.max, maxY = -1
    var w: Int { maxX - minX + 1 }
    var h: Int { maxY - minY + 1 }
}

/// Label 8-connected regions of visible pixels.
func components(_ b: Bitmap) -> (label: [Int32], comps: [Comp]) {
    var label = [Int32](repeating: 0, count: b.w * b.h)
    var comps: [Comp] = []
    var stack: [Int] = []
    for start in 0..<(b.w * b.h) where label[start] == 0 && b.px[start * 4 + 3] > 40 {
        let id = Int32(comps.count + 1)
        var c = Comp()
        label[start] = id; stack.append(start)
        while let p = stack.popLast() {
            let x = p % b.w, y = p / b.w
            c.area += 1; c.minX = min(c.minX, x); c.maxX = max(c.maxX, x); c.minY = min(c.minY, y); c.maxY = max(c.maxY, y)
            for dy in -1...1 { for dx in -1...1 where dx != 0 || dy != 0 {
                let nx = x + dx, ny = y + dy
                guard nx >= 0, ny >= 0, nx < b.w, ny < b.h else { continue }
                let q = ny * b.w + nx
                if label[q] == 0 && b.px[q * 4 + 3] > 40 { label[q] = id; stack.append(q) }
            } }
        }
        comps.append(c)
    }
    return (label, comps)
}

/// One pose cut out of a strip: only its own pixels in a tight box, and where it stood in the strip.
struct Pose { var bmp: Bitmap; var bottom: Int; var band: Int; var anchorX: Double }

/// Find every pose in a strip, in reading order. Generators often ignore "one row, exact count", so this
/// accepts grids (rows split by empty horizontal bands), splits poses that touch (a region about twice the
/// usual width is cut at its thinnest columns), and keeps small details (sweat drops, papers, sparkles) with
/// the nearest pose. Returns nil, with a reason, when the strip cannot be read.
func findPoses(_ b: Bitmap, file: String, allowSplit: Bool, need: Int) -> (poses: [Pose], split: Int) {
    let (label, comps) = components(b)
    guard let maxArea = comps.map({ $0.area }).max() else { return ([], 0) }
    // Characters are the big regions; the rest are details or specks.
    let majors = comps.indices.filter { comps[$0].area * 100 >= maxArea * 15 }
    // Width of one character: the lower quartile, so it holds even when half the regions are touching pairs.
    let widths = majors.map { comps[$0].w }.sorted(), heights = majors.map { comps[$0].h }.sorted()
    let medianW = Double(widths[widths.count / 4]), medianH = Double(heights[heights.count / 2])

    // Groups: each is one pose. A major region is one group, or k groups split by column ranges.
    struct Group { var comp: Int; var x0: Int; var x1: Int }
    var groups: [Group] = []
    var splitCount = 0
    /// Cut one region's column range [x0, x1] into k pieces at the thinnest columns near even spacing.
    func split(_ m: Int, _ x0: Int, _ x1: Int, _ k: Int) -> [Group] {
        let c = comps[m], w = x1 - x0 + 1
        var occ = [Int](repeating: 0, count: w)
        for y in c.minY...c.maxY { for x in x0...x1 where label[y * b.w + x] == Int32(m + 1) { occ[x - x0] += 1 } }
        let window = max(2, Int(Double(w) / Double(k) * 0.3))
        var pieces: [Group] = []
        var lo = x0
        for j in 1..<k {
            let center = w * j / k
            var best = center, bestOcc = Int.max
            for x in max(1, center - window)...min(w - 2, center + window) where occ[x] < bestOcc { bestOcc = occ[x]; best = x }
            pieces.append(Group(comp: m, x0: lo, x1: x0 + best)); lo = x0 + best + 1
        }
        pieces.append(Group(comp: m, x0: lo, x1: x1))
        return pieces
    }
    for m in majors {
        let c = comps[m]
        let k = Int((Double(c.w) / medianW).rounded())
        if allowSplit && k >= 2 && Double(c.w) > medianW * 1.7 && Double(c.h) < medianH * 1.35 {
            groups += split(m, c.minX, c.maxX, k)
            splitCount += k - 1
        } else {
            groups.append(Group(comp: m, x0: c.minX, x1: c.maxX))
        }
    }
    // Still short of the poses the row needs (long hair, tails or capes can join every pose into one
    // region): keep splitting the widest group by the average width one pose should have.
    while allowSplit && groups.count < need {
        let unit = Double(groups.reduce(0) { $0 + $1.x1 - $1.x0 + 1 }) / Double(need)
        guard let g = groups.indices.max(by: { groups[$0].x1 - groups[$0].x0 < groups[$1].x1 - groups[$1].x0 }) else { break }
        let gw = Double(groups[g].x1 - groups[g].x0 + 1)
        guard gw > unit * 1.4 else { break }
        let k = min(need - groups.count + 1, max(2, Int((gw / unit).rounded())))
        groups.replaceSubrange(g...g, with: split(groups[g].comp, groups[g].x0, groups[g].x1, k))
        splitCount += k - 1
    }

    // Owner of every pixel: its group, a nearby group for small details, or none.
    var owner = [Int](repeating: -1, count: b.w * b.h)
    var groupOfComp = [Int: [Int]]()
    for (g, gr) in groups.enumerated() { groupOfComp[gr.comp, default: []].append(g) }
    var detailOwner = [Int: Int]()
    for (i, c) in comps.enumerated() where groupOfComp[i] == nil {
        let cx = Double(c.minX + c.maxX) / 2, cy = Double(c.minY + c.maxY) / 2
        var best = -1, bestD = Double.infinity
        for (g, gr) in groups.enumerated() {
            let p = comps[gr.comp]
            let dx = max(0, Double(gr.x0) - cx, cx - Double(gr.x1)), dy = max(0, Double(p.minY) - cy, cy - Double(p.maxY))
            let d = hypot(dx, dy)
            if d < bestD { bestD = d; best = g }
        }
        if best >= 0 && bestD <= max(medianW, medianH) * 0.2 { detailOwner[i] = best }
    }
    for p in 0..<(b.w * b.h) {
        let l = Int(label[p]); if l == 0 { continue }
        if let gs = groupOfComp[l - 1] {
            let x = p % b.w
            owner[p] = gs.first { x >= groups[$0].x0 && x <= groups[$0].x1 } ?? gs[0]
        } else if let g = detailOwner[l - 1] { owner[p] = g }
    }

    // Touching poses: the column cuts only seed the split. Pixels away from a cut keep their side; the band
    // around each cut is then grown from both sides through the shape (geodesic BFS), so the boundary follows
    // the bridge where the poses meet instead of a straight vertical line through ears or tails.
    let band = max(3, Int(medianW * 0.18))
    for (compIndex, gs) in groupOfComp where gs.count > 1 {
        let c = comps[compIndex], id = Int32(compIndex + 1)
        var queue: [Int] = []
        var head = 0
        var assigned = [Int: Int]()
        for y in c.minY...c.maxY { for x in c.minX...c.maxX where label[y * b.w + x] == id {
            let p = y * b.w + x
            guard let g = gs.first(where: { x >= groups[$0].x0 && x <= groups[$0].x1 }) else { continue }
            let gr = groups[g]
            // Never let the band swallow a whole piece: at most a fifth of the piece's width on each side.
            let b = min(band, max(2, (gr.x1 - gr.x0 + 1) / 5))
            let nearCut = (gr.x0 != c.minX && x - gr.x0 < b) || (gr.x1 != c.maxX && gr.x1 - x < b)
            if nearCut { owner[p] = -1 } else { owner[p] = g; assigned[p] = g; queue.append(p) }
        } }
        while head < queue.count {
            let p = queue[head]; head += 1
            let g = owner[p], x = p % b.w, y = p / b.w
            for dy in -1...1 { for dx in -1...1 where dx != 0 || dy != 0 {
                let nx = x + dx, ny = y + dy
                guard nx >= c.minX, ny >= c.minY, nx <= c.maxX, ny <= c.maxY else { continue }
                let q = ny * b.w + nx
                if label[q] == id && assigned[q] == nil { assigned[q] = g; owner[q] = g; queue.append(q) }
            } }
        }
    }

    // Bounding boxes from ownership.
    var box = [(x0: Int, x1: Int, y0: Int, y1: Int)](repeating: (Int.max, -1, Int.max, -1), count: groups.count)
    for p in 0..<(b.w * b.h) where owner[p] >= 0 {
        let g = owner[p], x = p % b.w, y = p / b.w
        box[g].x0 = min(box[g].x0, x); box[g].x1 = max(box[g].x1, x); box[g].y0 = min(box[g].y0, y); box[g].y1 = max(box[g].y1, y)
    }

    // Rows of a grid: bands of occupied rows separated by empty ones.
    var rowOcc = [Bool](repeating: false, count: b.h)
    for p in 0..<(b.w * b.h) where owner[p] >= 0 { rowOcc[p / b.w] = true }
    var bands: [(Int, Int)] = []
    var y = 0
    let minGap = max(4, b.h / 120)
    while y < b.h {
        if rowOcc[y] {
            let s = y
            var e = y
            while y < b.h {
                if rowOcc[y] { e = y; y += 1; continue }
                var gap = 0
                while y + gap < b.h && !rowOcc[y + gap] { gap += 1 }
                if gap >= minGap { break }
                y += gap
            }
            bands.append((s, e))
        } else { y += 1 }
    }
    func bandOf(_ cy: Int) -> Int {
        bands.indices.min { abs((bands[$0].0 + bands[$0].1) / 2 - cy) < abs((bands[$1].0 + bands[$1].1) / 2 - cy) } ?? 0
    }

    var poses: [(pose: Pose, cx: Int)] = []
    for g in groups.indices {
        let bx = box[g]
        guard bx.x1 >= bx.x0 else { continue }
        let w = bx.x1 - bx.x0 + 1, h = bx.y1 - bx.y0 + 1
        var bmp = Bitmap(w: w, h: h, px: [UInt8](repeating: 0, count: w * h * 4))
        for yy in bx.y0...bx.y1 { for xx in bx.x0...bx.x1 where owner[yy * b.w + xx] == g {
            let s = b.at(xx, yy), d = bmp.at(xx - bx.x0, yy - bx.y0)
            for c in 0..<4 { bmp.px[d + c] = b.px[s + c] }
        } }
        // A piece cut from touching poses may carry a sliver of its neighbour: drop small loose fragments.
        if groupOfComp[groups[g].comp]!.count > 1 { pruneFragments(&bmp) }
        // Anchor: alpha-weighted center of the lower 45% (feet/base), robust to raised arms and tails.
        var sum = 0.0, wsum = 0.0
        for yy in Int(Double(h) * 0.55)..<h { for xx in 0..<w { let a = Double(bmp.px[bmp.at(xx, yy) + 3]); sum += a * Double(xx); wsum += a } }
        let pose = Pose(bmp: bmp, bottom: bx.y1, band: bandOf((bx.y0 + bx.y1) / 2), anchorX: wsum > 0 ? sum / wsum : Double(w) / 2)
        poses.append((pose, (bx.x0 + bx.x1) / 2))
    }
    poses.sort { $0.pose.band != $1.pose.band ? $0.pose.band < $1.pose.band : $0.cx < $1.cx }
    return (poses.map { $0.pose }, splitCount)
}

/// Keep the main body and details close to it; erase small fragments near the box edges (a neighbour's
/// tail tip or ear cup left over from splitting touching poses).
func pruneFragments(_ b: inout Bitmap) {
    let (label, comps) = components(b)
    guard let main = comps.indices.max(by: { comps[$0].area < comps[$1].area }) else { return }
    let m = comps[main]
    var drop = Set<Int32>()
    for (i, c) in comps.enumerated() where i != main {
        let atEdge = c.minX <= 1 || c.maxX >= b.w - 2
        if atEdge && c.area * 6 < m.area { drop.insert(Int32(i + 1)) }
    }
    guard !drop.isEmpty else { return }
    for p in 0..<(b.w * b.h) where drop.contains(label[p]) { for c in 0..<4 { b.px[p * 4 + c] = 0 } }
}

/// Fit the poses found to the frames a row needs: evenly pick from extras, ping-pong pad a short loop.
func fitCount(_ poses: [Pose], _ need: Int, file: String) -> [Pose] {
    let n = poses.count
    if n == need { return poses }
    if n > need {
        warnings.append("\(file): found \(n) poses, used \(need) evenly spaced")
        return (0..<need).map { poses[$0 * n / need] }
    }
    guard n >= 3 && n >= need - 2 else {
        fail("\(file): found only \(n) separate poses, need \(need). Regenerate it as one row of \(need) full-body poses with clear gaps")
    }
    warnings.append("\(file): found \(n) poses, padded to \(need) by repeating frames")
    let cycle = Array(0..<n) + Array((1..<(n - 1)).reversed())
    return (0..<need).map { poses[cycle[$0 % cycle.count]] }
}

func cgImage(_ b: Bitmap) -> CGImage {
    var p = b.px
    for i in stride(from: 0, to: p.count, by: 4) where p[i + 3] < 255 { // premultiply for CoreGraphics
        let a = Double(p[i + 3]) / 255
        for c in 0..<3 { p[i + c] = UInt8(Double(p[i + c]) * a) }
    }
    let data = CFDataCreate(nil, p, p.count)!
    return CGImage(width: b.w, height: b.h, bitsPerComponent: 8, bitsPerPixel: 32, bytesPerRow: b.w * 4, space: CGColorSpaceCreateDeviceRGB(),
                   bitmapInfo: CGBitmapInfo(rawValue: CGImageAlphaInfo.premultipliedLast.rawValue), provider: CGDataProvider(data: data)!,
                   decode: nil, shouldInterpolate: true, intent: .defaultIntent)!
}

// MARK: assemble
let ground = Double(CH) * 0.955
let targetHeight = Double(CH) * 0.84
var frameCounts: [String: Int] = [:]
var foundCounts: [String: Int] = [:]
var keysUsed: [String: String] = [:]
let space = CGColorSpaceCreateDeviceRGB()

/// One strip, keyed and cut into the poses its row will show.
struct Prepared { let state: String; let poses: [Pose]; let mirrored: Bool; let bandBase: [Int: Double] }

func prepare(_ spec: Spec, mirrorFrom: Spec? = nil) -> Prepared? {
    let source = mirrorFrom ?? spec
    guard let url = findFile(source.file), var bmp = load(url) else {
        if spec.state == "idle" && fromSheet == nil { fail("missing strip idle.png in \(stripsDir)") }
        return nil
    }
    if let forced = args["chroma"], forced != "auto", let k = parseHex(forced) {
        // The image model sometimes ignores the key and paints white or grey: say so plainly instead of
        // failing later with a confusing pose count.
        if let seen = detectKey(bmp) {
            let d = sqrt(pow(seen.r - k.r, 2) + pow(seen.g - k.g, 2) + pow(seen.b - k.b, 2))
            if d > 90 {
                let hex = String(format: "#%02X%02X%02X", Int(seen.r), Int(seen.g), Int(seen.b))
                fail("\(source.file): the background is \(hex), not the key \(forced). Regenerate it on a plain flat \(forced) background")
            }
        }
        keyOut(&bmp, k); keyShadows(&bmp, k); despill(&bmp, k); keysUsed[spec.state] = forced
    }
    else if let k = detectKey(bmp) { keyOut(&bmp, k); keyShadows(&bmp, k); despill(&bmp, k); keysUsed[spec.state] = String(format: "#%02X%02X%02X", Int(k.r), Int(k.g), Int(k.b)) }
    let found = findPoses(bmp, file: source.file, allowSplit: spec.state != "jumping", need: source.frames)
    if found.split > 0 { warnings.append("\(source.file): split \(found.split) touching pose(s)") }
    foundCounts[spec.state] = found.poses.count
    let poses = fitCount(found.poses, source.frames, file: source.file)
    // A long straight vertical edge on a pose's outer column means the strip was sliced, not separated.
    if found.split == 0 {
        for (i, p) in poses.enumerated() {
            for x in [0, p.bmp.w - 1] {
                var run = 0, best = 0
                for y in 0..<p.bmp.h { if p.bmp.px[p.bmp.at(x, y) + 3] > 200 { run += 1; best = max(best, run) } else { run = 0 } }
                if Double(best) > Double(p.bmp.h) * 0.18 {
                    fail("\(source.file) pose \(i): straight vertical edge (artwork was cut). Regenerate this strip with wider gaps; never slice strips.")
                }
            }
        }
    }
    // Each row of a grid has its own ground line.
    var bandBase = [Int: Double]()
    for p in poses { bandBase[p.band] = max(bandBase[p.band] ?? 0, Double(p.bottom)) }
    return Prepared(state: spec.state, poses: poses, mirrored: mirrorFrom != nil, bandBase: bandBase)
}

/// One transform for the given strips: median pose height → target height, capped so the widest and
/// tallest poses fit. The two look rows share one transform so the gaze loop never changes size.
func scaleFor(_ strips: [Prepared]) -> Double {
    let poses = strips.flatMap { $0.poses }
    let heights = poses.map { Double($0.bmp.h) }.sorted()
    let widest = poses.map { Double($0.bmp.w) }.max()!
    return min(targetHeight / heights[heights.count / 2], Double(CW) * 0.94 / widest, ground * 0.97 / heights.last!)
}

func draw(_ p: Prepared, row: Int, scale: Double, into ctx: CGContext, height H: Int) {
    // Jumping keeps the body the same size as every other row; when the generated jump is higher than
    // the cell allows, only the lift is compressed (uniformly, so the arc keeps its shape).
    var liftFactor = 1.0
    if p.state == "jumping" {
        for pose in p.poses {
            let lift = (p.bandBase[pose.band]! - Double(pose.bottom)) * scale
            let room = ground - Double(pose.bmp.h) * scale - Double(CH) * 0.02
            if lift > room && lift > 0 { liftFactor = min(liftFactor, max(0, room) / lift) }
        }
    }
    for (i, pose) in p.poses.enumerated() {
        let crop = cgImage(pose.bmp)
        let w = Double(pose.bmp.w) * scale, h = Double(pose.bmp.h) * scale
        let lift = p.state == "jumping" ? (p.bandBase[pose.band]! - Double(pose.bottom)) * scale * liftFactor : 0
        let bottom = ground - lift
        var left = Double(i * CW) + Double(CW) / 2 - pose.anchorX * scale
        left = min(max(left, Double(i * CW) + 2), Double((i + 1) * CW) - w - 2)
        let top = Double(row * CH) + bottom - h
        // CGContext origin is bottom-left.
        let rect = CGRect(x: left, y: Double(H) - top - h, width: w, height: h)
        ctx.saveGState()
        ctx.clip(to: CGRect(x: i * CW, y: H - (row + 1) * CH, width: CW, height: CH))
        if p.mirrored {
            ctx.translateBy(x: rect.midX, y: 0); ctx.scaleBy(x: -1, y: 1); ctx.translateBy(x: -rect.midX, y: 0)
        }
        ctx.draw(crop, in: rect)
        ctx.restoreGState()
    }
    frameCounts[p.state] = p.poses.count
}

func newCanvas(_ w: Int, _ h: Int) -> CGContext {
    guard let c = CGContext(data: nil, width: w, height: h, bitsPerComponent: 8, bytesPerRow: w * 4, space: space,
                            bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue) else { fail("cannot allocate \(w)x\(h) canvas") }
    c.interpolationQuality = .high
    return c
}

func writePNG(_ image: CGImage, _ path: String) {
    try? FileManager.default.createDirectory(atPath: (path as NSString).deletingLastPathComponent, withIntermediateDirectories: true)
    let dest = CGImageDestinationCreateWithURL(URL(fileURLWithPath: path) as CFURL, "public.png" as CFString, 1, nil)!
    CGImageDestinationAddImage(dest, image, nil)
    if !CGImageDestinationFinalize(dest) { fail("cannot write \(path)") }
}

/// The sheet (or one row) on a checkerboard with the cell grid, so halos, holes and clipping are visible.
func checkerSheet(_ image: CGImage, rows: Int, scale: Double) -> CGImage {
    let cw = Int(Double(image.width) * scale), chh = Int(Double(image.height) * scale)
    let c = newCanvas(cw, chh)
    for y in stride(from: 0, to: chh, by: 12) { for x in stride(from: 0, to: cw, by: 12) {
        c.setFillColor(((x + y) / 12) % 2 == 0 ? CGColor(gray: 0.86, alpha: 1) : CGColor(gray: 0.72, alpha: 1))
        c.fill(CGRect(x: x, y: y, width: 12, height: 12)) } }
    c.draw(image, in: CGRect(x: 0, y: 0, width: cw, height: chh))
    c.setStrokeColor(CGColor(red: 0.2, green: 0.4, blue: 1, alpha: 0.5)); c.setLineWidth(1)
    for r in 0...rows { c.move(to: CGPoint(x: 0, y: Double(r * CH) * scale)); c.addLine(to: CGPoint(x: Double(cw), y: Double(r * CH) * scale)) }
    for col in 0...8 { c.move(to: CGPoint(x: Double(col * CW) * scale, y: 0)); c.addLine(to: CGPoint(x: Double(col * CW) * scale, y: Double(chh))) }
    c.strokePath()
    return c.makeImage()!
}

// MARK: check one strip
// `--check <state>` reads a single strip right after it is generated: it reports what pet-pack found and
// writes <qa>/rows/<state>.png, the row exactly as it will appear in the sheet. Nothing is installed.
if let state = args["check"] {
    guard let spec = SPECS.first(where: { $0.state == state }) else {
        fail("--check: unknown state \(state); use one of \(SPECS.map { $0.state }.joined(separator: ", "))")
    }
    guard let p = prepare(spec) else { fail("\(state): no strip named \(state).png/.jpg/.webp in \(stripsDir)") }
    let row = newCanvas(CW * 8, CH)
    draw(p, row: 0, scale: scaleFor([p]), into: row, height: CH)
    report = ["ok": true, "state": state, "found": foundCounts[state] ?? 0, "frames": p.poses.count, "required": spec.frames,
              "chroma": keysUsed[state] ?? "none"]
    if let qa = qaDir {
        let path = (qa as NSString).appendingPathComponent("rows/\(state).png")
        writePNG(checkerSheet(row.makeImage()!, rows: 1, scale: 0.5), path)
        report["preview"] = path
    }
    emit(0)
}

// MARK: gates before assembly
// The workflow's checks are enforced here rather than left to the agent's discipline: every strip must
// have been checked (its row preview is newer than the strip), and look rows need their cardinal anchors.
// --skip-gates is for maintainers repacking existing strips, never for a creation run.
let hasLook = findFile("look-a") != nil && findFile("look-b") != nil
let gates = args["skip-gates"] == nil
func mtime(_ path: String) -> Date? { (try? FileManager.default.attributesOfItem(atPath: path))?[.modificationDate] as? Date }
if gates {
    guard let qa = qaDir else { fail("--qa <dir> is required: pet-pack writes the review files there") }
    var unchecked: [String] = []
    for spec in SPECS {
        guard let url = findFile(spec.file) else { continue }
        let row = (qa as NSString).appendingPathComponent("rows/\(spec.state).png")
        if let r = mtime(row), let st = mtime(url.path), r >= st { continue }
        unchecked.append(spec.state)
    }
    if !unchecked.isEmpty {
        fail("not checked yet: \(unchecked.joined(separator: ", ")). Run --check <state> for each and look at qa/rows/<state>.png before hatching")
    }
    if hasLook && findFile("look-cardinals") == nil {
        fail("missing strips/look-cardinals: generate and approve the four cardinal anchors (up, right, down, left) before the look rows")
    }
}

// MARK: assemble the sheet
let rows = hasLook ? 11 : 9
let W = CW * 8, H = CH * rows
let sheet = newCanvas(W, H)
/// Copy one row of the --from-sheet sheet into the new sheet, cell by cell at the new cell size.
func copyRow(_ img: CGImage, row: Int) -> Bool {
    let cw = img.width / 8, ch = cw * 208 / 192
    guard (row + 1) * ch <= img.height else { return false }
    sheet.saveGState()
    sheet.interpolationQuality = .high
    for c in 0..<8 {
        guard let cell = img.cropping(to: CGRect(x: c * cw, y: row * ch, width: cw, height: ch)) else { continue }
        sheet.draw(cell, in: CGRect(x: c * CW, y: H - (row + 1) * CH, width: CW, height: CH))
    }
    sheet.restoreGState()
    return true
}
for (row, idx) in [0, 1, 2, 3, 4, 5, 6, 7, 8].enumerated() {
    let spec = SPECS[idx]
    if findFile(spec.file) == nil, let base = fromSheet, copyRow(base, row: row) {
        frameCounts[spec.state] = [6, 8, 8, 4, 5, 8, 6, 6, 6][row]
        warnings.append("\(spec.state): kept from --from-sheet")
        continue
    }
    let mirror = spec.state == "running-left" && findFile("running-left") == nil
    guard let p = prepare(spec, mirrorFrom: mirror ? SPECS[1] : nil) else {
        warnings.append("\(spec.state): no strip; row left empty"); frameCounts[spec.state] = 0; continue
    }
    draw(p, row: row, scale: scaleFor([p]), into: sheet, height: H)
}
if hasLook, let a = prepare(SPECS[9]), let b = prepare(SPECS[10]) {
    let shared = scaleFor([a, b])
    draw(a, row: 9, scale: shared, into: sheet, height: H)
    draw(b, row: 10, scale: shared, into: sheet, height: H)
}

// MARK: validate
guard let final = sheet.makeImage(), let data = final.dataProvider?.data, let ptr = CFDataGetBytePtr(data) else { fail("cannot read back sheet") }
let required = [6, 8, 8, 4, 5, 8, 6, 6, 6, 8, 8]
func alpha(_ x: Int, _ y: Int) -> UInt8 { ptr[(y * W + x) * 4 + 3] } // y from the top
/// Visible bounds of one cell, in cell coordinates from the top-left.
func cellBounds(_ r: Int, _ c: Int) -> (x0: Int, x1: Int, y0: Int, y1: Int)? {
    var b = (x0: Int.max, x1: -1, y0: Int.max, y1: -1)
    for y in 0..<CH { for x in 0..<CW where alpha(c * CW + x, r * CH + y) > 24 {
        b.x0 = min(b.x0, x); b.x1 = max(b.x1, x); b.y0 = min(b.y0, y); b.y1 = max(b.y1, y) } }
    return b.x1 < 0 ? nil : b
}
var emptyCells: [String] = [], dirtyUnused: [String] = [], edgeCells: [String] = []
var bounds = [[(x0: Int, x1: Int, y0: Int, y1: Int)?]](repeating: [], count: rows)
for r in 0..<rows {
    for c in 0..<8 {
        let b = cellBounds(r, c)
        bounds[r].append(b)
        if c < required[r] && b == nil { emptyCells.append("r\(r)c\(c)") }
        if c >= required[r] && b != nil { dirtyUnused.append("r\(r)c\(c)") }
        if let b, b.x0 <= 1 || b.x1 >= CW - 2 || b.y0 <= 1 { edgeCells.append("r\(r)c\(c)") }
    }
}
if !emptyCells.isEmpty { fail("empty required cells: \(emptyCells.joined(separator: ","))") }
if !dirtyUnused.isEmpty { fail("unused cells are not transparent: \(dirtyUnused.joined(separator: ","))") }
if !edgeCells.isEmpty { warnings.append("poses touch their cell edge and may be clipped: \(edgeCells.joined(separator: ","))") }

// A jump must visibly leave the ground. Measured on the body's vertical centre of mass rather than its
// lowest pixel, so a dangling tail or stretched leg cannot hide the lift.
func centroidY(_ r: Int, _ c: Int) -> Double? {
    var sum = 0.0, wsum = 0.0
    for y in stride(from: 0, to: CH, by: 2) { for x in stride(from: 0, to: CW, by: 2) {
        let a = Double(alpha(c * CW + x, r * CH + y)); sum += a * Double(y); wsum += a } }
    return wsum > 0 ? sum / wsum : nil
}
let idleBase = bounds[0].compactMap { $0?.y1 }.max() ?? CH
let idleCentroids = (0..<6).compactMap { centroidY(0, $0) }.sorted()
let jumpPeak = (0..<5).compactMap { centroidY(4, $0) }.min() ?? idleCentroids[idleCentroids.count / 2]
let jumpLift = Int(idleCentroids[idleCentroids.count / 2] - jumpPeak)
if Double(jumpLift) < Double(CH) * 0.035 {
    fail("jumping: the pet never leaves the ground (peak \(jumpLift)px above idle). Regenerate jumping with a clear mid-air peak")
}
// Look cells should keep the idle size and ground line; they only change the gaze.
var lookDrift: [String] = []
if hasLook {
    let idleHeights = bounds[0].compactMap { $0.map { Double($0.y1 - $0.y0) } }.sorted()
    let idleH = idleHeights[idleHeights.count / 2]
    for r in 9...10 { for c in 0..<8 { if let b = bounds[r][c] {
        let ratio = Double(b.y1 - b.y0) / idleH
        if ratio < 0.8 || ratio > 1.2 || abs(b.y1 - idleBase) > CH / 16 { lookDrift.append("r\(r)c\(c)") }
    } } }
    if !lookDrift.isEmpty { warnings.append("look cells differ from idle in size or ground line: \(lookDrift.joined(separator: ","))") }
}

report = ["ok": true, "id": id, "size": "\(W)x\(H)", "cell": "\(CW)x\(CH)", "spriteVersionNumber": hasLook ? 2 : 1,
          "frames": frameCounts, "found": foundCounts, "chroma": keysUsed,
          "checks": ["jumpLiftPx": jumpLift, "edgeCells": edgeCells, "lookDrift": lookDrift]]

// MARK: QA sheets and previews
if let qa = qaDir {
    let qaPath = { (name: String) in (qa as NSString).appendingPathComponent(name) }
    writePNG(checkerSheet(final, rows: rows, scale: 0.5), qaPath("contact.png"))
    var outputs: [String: Any] = ["contact": qaPath("contact.png")]

    /// One cell of the final sheet, scaled to a 192-pixel-wide preview on a light background.
    let pw = 192, ph = 208
    func cell(_ r: Int, _ c: Int, background: CGColor? = CGColor(gray: 0.96, alpha: 1)) -> CGImage {
        let ctx = newCanvas(pw, ph)
        if let background { ctx.setFillColor(background); ctx.fill(CGRect(x: 0, y: 0, width: pw, height: ph)) }
        let crop = final.cropping(to: CGRect(x: c * CW, y: r * CH, width: CW, height: CH))!
        ctx.draw(crop, in: CGRect(x: 0, y: 0, width: pw, height: ph))
        return ctx.makeImage()!
    }
    func writeGIF(_ frames: [(CGImage, Int)], _ path: String) {
        try? FileManager.default.createDirectory(atPath: (path as NSString).deletingLastPathComponent, withIntermediateDirectories: true)
        guard let dest = CGImageDestinationCreateWithURL(URL(fileURLWithPath: path) as CFURL, "com.compuserve.gif" as CFString, frames.count, nil) else { return }
        CGImageDestinationSetProperties(dest, [kCGImagePropertyGIFDictionary: [kCGImagePropertyGIFLoopCount: 0]] as CFDictionary)
        for (img, ms) in frames {
            CGImageDestinationAddImage(dest, img, [kCGImagePropertyGIFDictionary: [kCGImagePropertyGIFDelayTime: Double(ms) / 1000]] as CFDictionary)
        }
        if !CGImageDestinationFinalize(dest) { warnings.append("could not write \(path)") }
    }
    // Playback timings per row (ms), the same as the app's renderer.
    let timings: [[Int]] = [
        [280, 110, 110, 140, 140, 320], [120, 120, 120, 120, 120, 120, 120, 220], [120, 120, 120, 120, 120, 120, 120, 220],
        [140, 140, 140, 280], [140, 140, 140, 140, 280], [140, 140, 140, 140, 140, 140, 140, 240],
        [150, 150, 150, 150, 150, 260], [120, 120, 120, 120, 120, 220], [150, 150, 150, 150, 150, 280],
    ]
    func rowFrames(_ r: Int) -> [(CGImage, Int)] { (0..<required[r]).map { (cell(r, $0), timings[r][$0]) } }
    var previews: [String] = []
    var all: [(CGImage, Int)] = []
    for r in 0..<9 {
        let path = qaPath("previews/\(SPECS[r].state).gif")
        writeGIF(rowFrames(r), path); previews.append(path)
        all += rowFrames(r) + rowFrames(r)
    }
    writeGIF(all, qaPath("previews/all-states.gif")); previews.append(qaPath("previews/all-states.gif"))
    writeGIF(rowFrames(0) + rowFrames(4) + rowFrames(0), qaPath("previews/idle-jump-idle.gif"))
    previews.append(qaPath("previews/idle-jump-idle.gif"))

    if hasLook {
        let looks = (0..<16).map { cell(9 + $0 / 8, $0 % 8) }
        writeGIF(looks.map { ($0, 220) }, qaPath("previews/look-loop.gif")); previews.append(qaPath("previews/look-loop.gif"))
        // Labelled direction sheet: the idle frame as neutral, then all sixteen looks with their expected
        // direction, laid out on a clock so a wrong quadrant stands out.
        let names = ["up", "up-right", "up-right", "up-right", "right", "down-right", "down-right", "down-right",
                     "down", "down-left", "down-left", "down-left", "left", "up-left", "up-left", "up-left"]
        let side = 1100, center = Double(side) / 2, radius = 430.0
        let ctx = newCanvas(side, side)
        ctx.setFillColor(CGColor(gray: 0.98, alpha: 1)); ctx.fill(CGRect(x: 0, y: 0, width: side, height: side))
        let ns = NSGraphicsContext(cgContext: ctx, flipped: false)
        NSGraphicsContext.saveGraphicsState(); NSGraphicsContext.current = ns
        func label(_ text: String, _ x: Double, _ y: Double, bold: Bool = false) {
            let a: [NSAttributedString.Key: Any] = [.font: bold ? NSFont.boldSystemFont(ofSize: 15) : NSFont.systemFont(ofSize: 13),
                                                    .foregroundColor: NSColor(white: 0.15, alpha: 1)]
            let s = text as NSString, size = s.size(withAttributes: a)
            s.draw(at: NSPoint(x: x - size.width / 2, y: y), withAttributes: a)
        }
        let cw = 110.0, chh = 119.0
        ctx.draw(cell(0, 0, background: nil), in: CGRect(x: center - cw / 2, y: center - chh / 2, width: cw, height: chh))
        label("neutral (idle)", center, center - chh / 2 - 20, bold: true)
        for i in 0..<16 {
            let deg = Double(i) * 22.5, rad = deg * .pi / 180
            let x = center + radius * sin(rad), y = center + radius * cos(rad) // 000 at the top, clockwise
            ctx.draw(looks[i], in: CGRect(x: x - cw / 2, y: y - chh / 2, width: cw, height: chh))
            label(String(format: deg.truncatingRemainder(dividingBy: 1) == 0 ? "%03.0f° %@" : "%05.1f° %@", deg, names[i]), x, y - chh / 2 - 18)
        }
        NSGraphicsContext.restoreGraphicsState()
        writePNG(ctx.makeImage()!, qaPath("directions.png"))
        outputs["directions"] = qaPath("directions.png")
    }
    outputs["previews"] = previews
    report["qa"] = outputs
    let d = try! JSONSerialization.data(withJSONObject: report.merging(["warnings": warnings]) { a, _ in a }, options: [.prettyPrinted, .sortedKeys])
    try? d.write(to: URL(fileURLWithPath: qaPath("report.json")))
}
// MARK: review gate
// With look rows, the pet is installed only after the agent has reviewed directions.png and recorded a
// verdict for all sixteen directions in qa/direction-review.md, none of them a fail.
if gates && hasLook, let qa = qaDir {
    let reviewPath = (qa as NSString).appendingPathComponent("direction-review.md")
    let labels = ["000", "022.5", "045", "067.5", "090", "112.5", "135", "157.5", "180", "202.5", "225", "247.5", "270", "292.5", "315", "337.5"]
    var problem: String?
    if let text = try? String(contentsOfFile: reviewPath, encoding: .utf8),
       let reviewed = mtime(reviewPath), let lookA = findFile("look-a"), let lookB = findFile("look-b"),
       reviewed >= (mtime(lookA.path) ?? .distantPast), reviewed >= (mtime(lookB.path) ?? .distantPast) {
        let lines = text.components(separatedBy: .newlines)
        let missing = labels.filter { l in !lines.contains { $0.contains(l) } }
        let failed = labels.filter { l in lines.contains { $0.contains(l) && $0.lowercased().contains("fail") } }
        if !missing.isEmpty { problem = "qa/direction-review.md has no line for: \(missing.joined(separator: ", "))" }
        else if !failed.isEmpty { problem = "directions marked fail: \(failed.joined(separator: ", ")). Regenerate the look row that contains them" }
    } else {
        problem = "review qa/directions.png and write qa/direction-review.md (one line per direction: degrees | expected | observed | pass/warning/fail), newer than both look strips"
    }
    if let problem {
        report["ok"] = false
        report["installed"] = false
        report["error"] = "Not installed yet: \(problem). Then run the same command again."
        emit(1)
    }
}

// MARK: write
let petDir = (outRoot as NSString).appendingPathComponent(id)
try? FileManager.default.createDirectory(atPath: petDir, withIntermediateDirectories: true)
// spritesheet.png is always the standard 1536-wide sheet, so the folder works as is in any compatible pet
// app; an HD build also writes spritesheet@2x.png, which DeepSeek Harness prefers for crisp Retina rendering.
let sheetPath = (petDir as NSString).appendingPathComponent("spritesheet.png")
let hdPath = (petDir as NSString).appendingPathComponent("spritesheet@2x.png")
if CW == 384 {
    writePNG(final, hdPath)
    guard let small = standardSize(final) else { fail("cannot build the standard-size sheet") }
    writePNG(small, sheetPath)
} else {
    writePNG(final, sheetPath)
    try? FileManager.default.removeItem(atPath: hdPath)
}
let manifest: [String: Any] = ["id": id, "displayName": name, "description": petDescription,
                               "spritesheetPath": "spritesheet.png", "spriteVersionNumber": hasLook ? 2 : 1]
try! JSONSerialization.data(withJSONObject: manifest, options: [.prettyPrinted, .sortedKeys])
    .write(to: URL(fileURLWithPath: (petDir as NSString).appendingPathComponent("pet.json")))

report["dir"] = petDir
report["spritesheet"] = sheetPath
if CW == 384 { report["spritesheetHD"] = hdPath }

report["installed"] = true
emit(0)
