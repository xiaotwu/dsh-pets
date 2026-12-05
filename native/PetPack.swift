// pet-pack: turn generated pose strips into a Codex-compatible pet sprite sheet.
//
//   pet-pack --strips <dir> --id <id> --name <name> [--description <text>] [--out <pets root>]
//            [--chroma auto|#RRGGBB] [--cell 192|384] [--qa <dir>]
//
// <dir> holds one image per state: separated full-body poses on a flat chroma-key background (or real
// transparency), ideally one row with the exact count; grids, a few extra or missing poses and touching
// poses are tolerated (see findPoses / fitCount):
//   idle.png(6) running-right.png(8) [running-left.png(8), else mirrored] waving.png(4)
//   jumping.png(5) failed.png(8) waiting.png(6) running.png(6) review.png(6)
//   [look-a.png(8): 000..157.5°, look-b.png(8): 180..337.5° → v2 sheet]
// Any .png/.webp/.jpg extension works. Poses are found as connected regions, keyed,
// decontaminated, scaled with one per-strip transform, registered on a shared baseline and
// lower-body center, and assembled in Codex row order. Writes <out>/<id>/{spritesheet.png,pet.json}
// and, with --qa, contact.png (checkerboard, labelled) + report.json. Prints a JSON report.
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
guard let stripsDir = args["strips"], !stripsDir.isEmpty else { fail("--strips <dir> is required") }
let id = (args["id"] ?? args["name"] ?? "custom-pet").lowercased()
    .replacingOccurrences(of: "[^a-z0-9]+", with: "-", options: .regularExpression).trimmingCharacters(in: CharacterSet(charactersIn: "-"))
guard !id.isEmpty else { fail("--id must contain letters or digits") }
let name = args["name"] ?? id
let petDescription = args["description"] ?? ""
let outRoot = args["out"] ?? (NSHomeDirectory() + "/.dsh/pets/created")
let CW = Int(args["cell"] ?? "384") == 192 ? 192 : 384
let CH = CW * 208 / 192
let qaDir = args["qa"]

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
func findPoses(_ b: Bitmap, file: String, allowSplit: Bool) -> (poses: [Pose], split: Int) {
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
    for m in majors {
        let c = comps[m]
        let k = Int((Double(c.w) / medianW).rounded())
        if allowSplit && k >= 2 && Double(c.w) > medianW * 1.7 && Double(c.h) < medianH * 1.35 {
            var occ = [Int](repeating: 0, count: c.w)
            for y in c.minY...c.maxY { for x in c.minX...c.maxX where label[y * b.w + x] == Int32(m + 1) { occ[x - c.minX] += 1 } }
            var cuts: [Int] = []
            let window = max(2, Int(Double(c.w) / Double(k) * 0.3))
            for j in 1..<k {
                let center = c.w * j / k
                var best = center, bestOcc = Int.max
                for x in max(1, center - window)...min(c.w - 2, center + window) where occ[x] < bestOcc { bestOcc = occ[x]; best = x }
                cuts.append(c.minX + best)
            }
            var lo = c.minX
            for cut in cuts { groups.append(Group(comp: m, x0: lo, x1: cut)); lo = cut + 1 }
            groups.append(Group(comp: m, x0: lo, x1: c.maxX))
            splitCount += k - 1
        } else {
            groups.append(Group(comp: m, x0: c.minX, x1: c.maxX))
        }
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
            let nearCut = (gr.x0 != c.minX && x - gr.x0 < band) || (gr.x1 != c.maxX && gr.x1 - x < band)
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
let hasLook = findFile("look-a") != nil && findFile("look-b") != nil
let rows = hasLook ? 11 : 9
let W = CW * 8, H = CH * rows
let space = CGColorSpaceCreateDeviceRGB()
guard let sheet = CGContext(data: nil, width: W, height: H, bitsPerComponent: 8, bytesPerRow: W * 4, space: space,
                            bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue) else { fail("cannot allocate sheet") }
sheet.interpolationQuality = .high
let ground = Double(CH) * 0.955
let targetHeight = Double(CH) * 0.84
var frameCounts: [String: Int] = [:]
var keysUsed: [String: String] = [:]

func place(row: Int, specIndex: Int, mirrorFrom: Spec? = nil) {
    let spec = SPECS[specIndex]
    let source = mirrorFrom ?? spec
    guard let url = findFile(source.file), var bmp = load(url) else {
        if spec.state == "idle" { fail("missing strip idle.png in \(stripsDir)") }
        warnings.append("\(spec.state): no strip; row left empty"); frameCounts[spec.state] = 0; return
    }
    if let forced = args["chroma"], forced != "auto", let k = parseHex(forced) { keyOut(&bmp, k); keyShadows(&bmp, k); despill(&bmp, k); keysUsed[spec.state] = forced }
    else if let k = detectKey(bmp) { keyOut(&bmp, k); keyShadows(&bmp, k); despill(&bmp, k); keysUsed[spec.state] = String(format: "#%02X%02X%02X", Int(k.r), Int(k.g), Int(k.b)) }
    let found = findPoses(bmp, file: source.file, allowSplit: spec.state != "jumping")
    if found.split > 0 { warnings.append("\(source.file): split \(found.split) touching pose(s)") }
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
    // One transform per strip: median pose height → target height, capped so the widest pose fits.
    let heights = poses.map { Double($0.bmp.h) }.sorted()
    var scale = targetHeight / heights[heights.count / 2]
    let widest = poses.map { Double($0.bmp.w) }.max()!
    let tallest = heights.last!
    // Each row of a grid has its own ground line.
    var bandBase = [Int: Double]()
    for p in poses { bandBase[p.band] = max(bandBase[p.band] ?? 0, Double(p.bottom)) }
    scale = min(scale, Double(CW) * 0.94 / widest, ground * 0.97 / tallest)
    // Jumping keeps the body the same size as every other row; when the generated jump is higher than
    // the cell allows, only the lift is compressed (uniformly, so the arc keeps its shape).
    var liftFactor = 1.0
    if spec.state == "jumping" {
        for p in poses {
            let lift = (bandBase[p.band]! - Double(p.bottom)) * scale
            let room = ground - Double(p.bmp.h) * scale - Double(CH) * 0.02
            if lift > room && lift > 0 { liftFactor = min(liftFactor, max(0, room) / lift) }
        }
    }
    for (i, p) in poses.enumerated() {
        let crop = cgImage(p.bmp)
        let w = Double(p.bmp.w) * scale, h = Double(p.bmp.h) * scale
        // Jumping keeps its airborne lift; every other row sits on the shared baseline.
        let lift = spec.state == "jumping" ? (bandBase[p.band]! - Double(p.bottom)) * scale * liftFactor : 0
        let bottom = ground - lift
        var left = Double(i * CW) + Double(CW) / 2 - p.anchorX * scale
        left = min(max(left, Double(i * CW) + 2), Double((i + 1) * CW) - w - 2)
        let top = Double(row * CH) + bottom - h
        // CGContext origin is bottom-left.
        let rect = CGRect(x: left, y: Double(H) - top - h, width: w, height: h)
        sheet.saveGState()
        sheet.clip(to: CGRect(x: i * CW, y: H - (row + 1) * CH, width: CW, height: CH))
        if mirrorFrom != nil {
            sheet.translateBy(x: rect.midX, y: 0); sheet.scaleBy(x: -1, y: 1); sheet.translateBy(x: -rect.midX, y: 0)
        }
        sheet.draw(crop, in: rect)
        sheet.restoreGState()
        if top < Double(row * CH) + 1 { warnings.append("\(spec.state) frame \(i): touches the top of its cell") }
    }
    frameCounts[spec.state] = poses.count
}

for (row, idx) in [0, 1, 2, 3, 4, 5, 6, 7, 8].enumerated() {
    if SPECS[idx].state == "running-left" && findFile("running-left") == nil { place(row: row, specIndex: idx, mirrorFrom: SPECS[1]) }
    else { place(row: row, specIndex: idx) }
}
if hasLook { place(row: 9, specIndex: 9); place(row: 10, specIndex: 10) }

// MARK: validate
guard let final = sheet.makeImage(), let data = final.dataProvider?.data, let ptr = CFDataGetBytePtr(data) else { fail("cannot read back sheet") }
let required = [6, 8, 8, 4, 5, 8, 6, 6, 6, 8, 8]
var emptyCells: [String] = [], dirtyUnused: [String] = []
for r in 0..<rows {
    for c in 0..<8 {
        var filled = false
        scan: for y in stride(from: r * CH, to: (r + 1) * CH, by: 3) {
            for x in stride(from: c * CW, to: (c + 1) * CW, by: 3) where ptr[(y * W + x) * 4 + 3] > 8 { filled = true; break scan }
        }
        if c < required[r] && !filled { emptyCells.append("r\(r)c\(c)") }
        if c >= required[r] && filled { dirtyUnused.append("r\(r)c\(c)") }
    }
}
if !emptyCells.isEmpty { fail("empty required cells: \(emptyCells.joined(separator: ","))") }
if !dirtyUnused.isEmpty { fail("unused cells are not transparent: \(dirtyUnused.joined(separator: ","))") }

// MARK: write
let petDir = (outRoot as NSString).appendingPathComponent(id)
try? FileManager.default.createDirectory(atPath: petDir, withIntermediateDirectories: true)
func writePNG(_ image: CGImage, _ path: String) {
    let dest = CGImageDestinationCreateWithURL(URL(fileURLWithPath: path) as CFURL, "public.png" as CFString, 1, nil)!
    CGImageDestinationAddImage(dest, image, nil)
    if !CGImageDestinationFinalize(dest) { fail("cannot write \(path)") }
}
let sheetPath = (petDir as NSString).appendingPathComponent("spritesheet.png")
writePNG(final, sheetPath)
let manifest: [String: Any] = ["id": id, "displayName": name, "description": petDescription,
                               "spritesheetPath": "spritesheet.png", "spriteVersionNumber": hasLook ? 2 : 1]
try! JSONSerialization.data(withJSONObject: manifest, options: [.prettyPrinted, .sortedKeys])
    .write(to: URL(fileURLWithPath: (petDir as NSString).appendingPathComponent("pet.json")))

if let qa = qaDir {
    // Contact sheet on a checkerboard so halos and holes are visible.
    try? FileManager.default.createDirectory(atPath: qa, withIntermediateDirectories: true)
    let scale = 0.5
    let cw = Int(Double(W) * scale), chh = Int(Double(H) * scale)
    let c = CGContext(data: nil, width: cw, height: chh, bitsPerComponent: 8, bytesPerRow: cw * 4, space: space,
                      bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)!
    for y in stride(from: 0, to: chh, by: 12) { for x in stride(from: 0, to: cw, by: 12) {
        c.setFillColor(((x + y) / 12) % 2 == 0 ? CGColor(gray: 0.86, alpha: 1) : CGColor(gray: 0.72, alpha: 1))
        c.fill(CGRect(x: x, y: y, width: 12, height: 12)) } }
    c.interpolationQuality = .high
    c.draw(final, in: CGRect(x: 0, y: 0, width: cw, height: chh))
    c.setStrokeColor(CGColor(red: 0.2, green: 0.4, blue: 1, alpha: 0.5)); c.setLineWidth(1)
    for r in 0...rows { c.move(to: CGPoint(x: 0, y: Double(r * CH) * scale)); c.addLine(to: CGPoint(x: Double(cw), y: Double(r * CH) * scale)) }
    for col in 0...8 { c.move(to: CGPoint(x: Double(col * CW) * scale, y: 0)); c.addLine(to: CGPoint(x: Double(col * CW) * scale, y: Double(chh))) }
    c.strokePath()
    writePNG(c.makeImage()!, (qa as NSString).appendingPathComponent("contact.png"))
}

report = ["ok": true, "id": id, "dir": petDir, "spritesheet": sheetPath, "size": "\(W)x\(H)", "cell": "\(CW)x\(CH)",
          "spriteVersionNumber": hasLook ? 2 : 1, "frames": frameCounts, "chroma": keysUsed]
if let qa = qaDir { report["contact"] = (qa as NSString).appendingPathComponent("contact.png") }
if let qa = qaDir {
    let d = try! JSONSerialization.data(withJSONObject: report.merging(["warnings": warnings]) { a, _ in a }, options: [.prettyPrinted, .sortedKeys])
    try? d.write(to: URL(fileURLWithPath: (qa as NSString).appendingPathComponent("report.json")))
}
emit(0)
