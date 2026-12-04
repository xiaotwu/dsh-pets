// pet-pack: turn generated pose strips into a Codex-compatible pet sprite sheet.
//
//   pet-pack --strips <dir> --id <id> --name <name> [--description <text>] [--out <pets root>]
//            [--chroma auto|#RRGGBB] [--cell 192|384] [--qa <dir>]
//
// <dir> holds one image per state, each a single horizontal row of separated full-body poses
// on a flat chroma-key background (or real transparency):
//   idle.png(6) running-right.png(8) [running-left.png(8), else mirrored] waving.png(4)
//   jumping.png(5) failed.png(8) waiting.png(6) running.png(6) review.png(6)
//   [look-a.png(8): 000..157.5°, look-b.png(8): 180..337.5° → v2 sheet]
// Any .png/.webp/.jpg extension works. Poses are found as connected column groups, keyed,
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
let outRoot = args["out"] ?? (NSHomeDirectory() + "/.dsh/pets/pets")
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

/// Inside one pose's column range, keep the main body plus nearby attached details (sweat drops, marks);
/// erase fragments that belong to a neighbouring pose (a tail or hand crossing the boundary).
func cleanFragments(_ b: inout Bitmap, x0: Int, x1: Int) {
    let w = x1 - x0 + 1, h = b.h
    var label = [Int32](repeating: 0, count: w * h)
    var comps: [(area: Int, minX: Int, maxX: Int, minY: Int, maxY: Int)] = []
    var stack: [Int] = []
    for y in 0..<h { for x in 0..<w where label[y * w + x] == 0 && b.px[b.at(x0 + x, y) + 3] > 40 {
        let id = Int32(comps.count + 1)
        var c = (area: 0, minX: x, maxX: x, minY: y, maxY: y)
        label[y * w + x] = id; stack.append(y * w + x)
        while let p = stack.popLast() {
            let px = p % w, py = p / w
            c.area += 1; c.minX = min(c.minX, px); c.maxX = max(c.maxX, px); c.minY = min(c.minY, py); c.maxY = max(c.maxY, py)
            for (dx, dy) in [(1, 0), (-1, 0), (0, 1), (0, -1), (1, 1), (-1, -1), (1, -1), (-1, 1)] {
                let nx = px + dx, ny = py + dy
                if nx >= 0 && ny >= 0 && nx < w && ny < h && label[ny * w + nx] == 0 && b.px[b.at(x0 + nx, ny) + 3] > 40 {
                    label[ny * w + nx] = id; stack.append(ny * w + nx)
                }
            }
        }
        comps.append(c)
    } }
    guard let main = comps.indices.max(by: { comps[$0].area < comps[$1].area }) else { return }
    let m = comps[main]
    let padX = Double(m.maxX - m.minX) * 0.12, padY = Double(m.maxY - m.minY) * 0.12
    var keep = [Bool](repeating: false, count: comps.count + 1)
    for (i, c) in comps.enumerated() {
        let cx = Double(c.minX + c.maxX) / 2, cy = Double(c.minY + c.maxY) / 2
        let inside = cx >= Double(m.minX) - padX && cx <= Double(m.maxX) + padX && cy >= Double(m.minY) - padY && cy <= Double(m.maxY) + padY
        let touchesEdge = c.minX == 0 || c.maxX == w - 1
        keep[i + 1] = i == main || (inside && !(touchesEdge && c.area < m.area / 4))
    }
    for y in 0..<h { for x in 0..<w { let l = Int(label[y * w + x]); if l > 0 && !keep[l] {
        let i = b.at(x0 + x, y); b.px[i] = 0; b.px[i + 1] = 0; b.px[i + 2] = 0; b.px[i + 3] = 0 } } }
}

struct Pose { var x0: Int, x1: Int, y0: Int, y1: Int, anchorX: Double }

/// Find pose groups by column occupancy, merging the narrowest gaps until `count` remain.
func segment(_ b: Bitmap, _ count: Int) -> [Pose]? {
    var occ = [Int](repeating: 0, count: b.w)
    for y in 0..<b.h { for x in 0..<b.w where b.px[b.at(x, y) + 3] > 100 { occ[x] += 1 } }
    let minCol = max(1, b.h / 200)
    var runs: [(Int, Int, Int)] = [] // start, end, mass
    var x = 0
    while x < b.w {
        if occ[x] >= minCol {
            let s = x; var m = 0
            while x < b.w && occ[x] >= minCol { m += occ[x]; x += 1 }
            runs.append((s, x - 1, m))
        } else { x += 1 }
    }
    guard !runs.isEmpty else { return nil }
    let maxMass = runs.map { $0.2 }.max()!
    runs = runs.filter { $0.2 * 60 >= maxMass } // drop specks
    while runs.count > count {
        var best = 0, bestGap = Int.max
        for i in 0..<(runs.count - 1) { let gap = runs[i + 1].0 - runs[i].1; if gap < bestGap { bestGap = gap; best = i } }
        runs[best] = (runs[best].0, runs[best + 1].1, runs[best].2 + runs[best + 1].2)
        runs.remove(at: best + 1)
    }
    guard runs.count == count else { return nil }
    return runs.map { r in
        var y0 = b.h, y1 = -1
        for y in 0..<b.h { for x in r.0...r.1 where b.px[b.at(x, y) + 3] > 60 { y0 = min(y0, y); y1 = max(y1, y); break } }
        // Anchor: alpha-weighted center of the lower 45% of the pose (feet/skirt/base), robust to raised arms.
        var sum = 0.0, wsum = 0.0
        let ly = y0 + Int(Double(y1 - y0) * 0.55)
        for y in ly...max(ly, y1) { for x in r.0...r.1 { let a = Double(b.px[b.at(x, y) + 3]); sum += a * Double(x); wsum += a } }
        return Pose(x0: r.0, x1: r.1, y0: y0, y1: y1, anchorX: wsum > 0 ? sum / wsum : Double(r.0 + r.1) / 2)
    }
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
    if let forced = args["chroma"], forced != "auto", let k = parseHex(forced) { keyOut(&bmp, k); despill(&bmp, k); keysUsed[spec.state] = forced }
    else if let k = detectKey(bmp) { keyOut(&bmp, k); despill(&bmp, k); keysUsed[spec.state] = String(format: "#%02X%02X%02X", Int(k.r), Int(k.g), Int(k.b)) }
    guard let rough = segment(bmp, source.frames) else {
        fail("\(source.file): could not find exactly \(source.frames) separated poses; regenerate the strip with clear gaps between poses")
    }
    for p in rough { cleanFragments(&bmp, x0: p.x0, x1: p.x1) }
    guard let poses = segment(bmp, source.frames) else { fail("\(source.file): poses changed after fragment cleanup") }
    // A long straight vertical edge on a pose's outer column means the strip was sliced, not separated.
    for (i, p) in poses.enumerated() {
        for x in [p.x0, p.x1] {
            var run = 0, best = 0
            for y in p.y0...p.y1 { if bmp.px[bmp.at(x, y) + 3] > 200 { run += 1; best = max(best, run) } else { run = 0 } }
            if Double(best) > Double(p.y1 - p.y0 + 1) * 0.18 {
                fail("\(source.file) pose \(i): straight vertical edge (artwork was cut). Regenerate this strip with wider gaps; never slice strips.")
            }
        }
    }
    // One transform per strip: median pose height → target height, capped so the widest pose fits.
    let heights = poses.map { Double($0.y1 - $0.y0 + 1) }.sorted()
    var scale = targetHeight / heights[heights.count / 2]
    let widest = poses.map { Double($0.x1 - $0.x0 + 1) }.max()!
    let tallest = heights.last!
    let stripBase = Double(poses.map { $0.y1 }.max()!)
    scale = min(scale, Double(CW) * 0.94 / widest, ground * 0.97 / tallest)
    // Jumping keeps the body the same size as every other row; when the generated jump is higher than
    // the cell allows, only the lift is compressed (uniformly, so the arc keeps its shape).
    var liftFactor = 1.0
    if spec.state == "jumping" {
        for p in poses {
            let lift = (stripBase - Double(p.y1)) * scale
            let room = ground - Double(p.y1 - p.y0 + 1) * scale - Double(CH) * 0.02
            if lift > room && lift > 0 { liftFactor = min(liftFactor, max(0, room) / lift) }
        }
    }
    let img = cgImage(bmp)
    for (i, p) in poses.enumerated() {
        guard let crop = img.cropping(to: CGRect(x: p.x0, y: p.y0, width: p.x1 - p.x0 + 1, height: p.y1 - p.y0 + 1)) else { continue }
        let w = Double(p.x1 - p.x0 + 1) * scale, h = Double(p.y1 - p.y0 + 1) * scale
        // Jumping keeps its airborne lift; every other row sits on the shared baseline.
        let lift = spec.state == "jumping" ? (stripBase - Double(p.y1)) * scale * liftFactor : 0
        let bottom = ground - lift
        var left = Double(i * CW) + Double(CW) / 2 - (p.anchorX - Double(p.x0)) * scale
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
