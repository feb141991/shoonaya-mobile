// Store screenshots in the approved style (1320x2868 PNG, no alpha). Run from the repository root:
//   swift .claude/skills/store-shots/compose.swift                 builds every screen in shots.json
//   swift .claude/skills/store-shots/compose.swift 02-panchang     builds the named ones only
// Every picture is scaled by one factor for width and height. Lifted cards are crops of the same capture.
import AppKit
import CoreImage
import CoreText

struct Spec: Decodable { let brand, captures, out, statusReference: String; let shots: [Shot] }
struct Shot: Decodable {
    let name, capture, statusBar, title: String
    let lines: [String]
    let background: Background
    let cards: [Card]?
    let props: [Prop]?
}
// Either "cover" (one portrait picture fills the canvas) or "layer" (a wide picture fading into a colour at the bottom).
struct Background: Decodable {
    let cover: String?; let top: Double?; let bottom: Double?; let shade: [CGFloat]?
    let layer: String?; let scale: Double?; let focusX: Double?; let fade: Double?; let from: [CGFloat]?; let to: [CGFloat]?
}
// "crop" is x, y, width, height in capture pixels. The card sits over its original unless "center" (canvas pixels) is given.
struct Card: Decodable { let crop: [CGFloat]; let scale: CGFloat; let pad: [CGFloat]?; let center: [CGFloat]?; let shift: [CGFloat]?; let roll: CGFloat?; let round: Bool?; let corner: CGFloat? }
struct Prop: Decodable { let art: String; let center: [CGFloat]; let size: CGFloat; let flip: Bool?; let glow: Bool?; let knockoutWhite: Bool? }

let W: CGFloat = 1320, H: CGFloat = 2868
let space = CGColorSpace(name: CGColorSpace.sRGB)!
let ci = CIContext(options: [.workingColorSpace: space])

func fail(_ message: String) -> Never { FileHandle.standardError.write((message + "\n").data(using: .utf8)!); exit(1) }
func load(_ path: String) -> CGImage {
    guard let src = CGImageSourceCreateWithURL(URL(fileURLWithPath: path) as CFURL, nil),
          let img = CGImageSourceCreateImageAtIndex(src, 0, nil) else { fail("cannot read \(path)") }
    return img
}
func rgb(_ r: CGFloat, _ g: CGFloat, _ b: CGFloat, _ a: CGFloat = 1) -> CGColor {
    CGColor(colorSpace: space, components: [r / 255, g / 255, b / 255, a])!
}
func canvas(_ w: Int, _ h: Int, opaque: Bool = false) -> CGContext {
    let info = opaque ? CGImageAlphaInfo.noneSkipLast.rawValue : CGImageAlphaInfo.premultipliedLast.rawValue
    let c = CGContext(data: nil, width: w, height: h, bitsPerComponent: 8, bytesPerRow: 0, space: space, bitmapInfo: info)!
    c.interpolationQuality = .high
    return c
}
func rounded(_ r: CGRect, _ radius: CGFloat) -> CGPath { CGPath(roundedRect: r, cornerWidth: radius, cornerHeight: radius, transform: nil) }

let specPath = ".claude/skills/store-shots/shots.json"
guard let data = FileManager.default.contents(atPath: specPath) else { fail("run from the repository root: \(specPath) not found") }
let spec: Spec
do { spec = try JSONDecoder().decode(Spec.self, from: data) } catch { fail("shots.json: \(error)") }

// The status bar glyphs, lifted as a mask from a capture taken with the clean 9:41 override on a light screen.
let band = 160   // status bar rows only: the first buttons start just below
let glyphAreas = [(80, 430), (850, 1280)]
func statusMask(_ color: (CGFloat, CGFloat, CGFloat)) -> CGImage {
    let reference = load("\(spec.captures)/\(spec.statusReference)")
    let source = canvas(Int(W), band)
    source.draw(reference, in: CGRect(x: 0, y: band - reference.height, width: reference.width, height: reference.height))
    let pixels = source.data!.bindMemory(to: UInt8.self, capacity: source.bytesPerRow * band)
    let mask = canvas(Int(W), band)
    let out = mask.data!.bindMemory(to: UInt8.self, capacity: mask.bytesPerRow * band)
    for row in 40..<band {
        for area in glyphAreas {
            for col in area.0..<area.1 {
                let i = row * source.bytesPerRow + col * 4
                let lum = (Int(pixels[i]) + Int(pixels[i + 1]) + Int(pixels[i + 2])) / 3
                let alpha = CGFloat(max(0, min(255, (215 - lum) * 255 / 200))) / 255
                let j = row * mask.bytesPerRow + col * 4
                out[j] = UInt8(color.0 * alpha); out[j + 1] = UInt8(color.1 * alpha); out[j + 2] = UInt8(color.2 * alpha); out[j + 3] = UInt8(255 * alpha)
            }
        }
    }
    return mask.makeImage()!
}

// "keep": as captured. "light": white glyphs for a dark screen. "replace": swap another time for the 9:41 bar.
func screenImage(_ capture: CGImage, statusBar: String) -> CGImage {
    if statusBar == "keep" { return capture }
    let w = capture.width, h = capture.height
    let out = canvas(w, h)
    out.draw(capture, in: CGRect(x: 0, y: 0, width: w, height: h))
    if statusBar == "replace" {
        let p = out.data!.bindMemory(to: UInt8.self, capacity: out.bytesPerRow * h)
        for row in 40..<band {
            for area in glyphAreas {
                let left = row * out.bytesPerRow + (area.0 - 6) * 4, right = row * out.bytesPerRow + (area.1 + 6) * 4
                for col in area.0..<area.1 {
                    let t = Double(col - area.0) / Double(area.1 - area.0), i = row * out.bytesPerRow + col * 4
                    for c in 0..<3 { p[i + c] = UInt8(Double(p[left + c]) * (1 - t) + Double(p[right + c]) * t) }
                }
            }
        }
    } else if statusBar != "light" { fail("statusBar must be keep, light or replace, not \(statusBar)") }
    out.draw(statusMask(statusBar == "light" ? (255, 255, 255) : (0, 0, 0)), in: CGRect(x: 0, y: h - band, width: w, height: band))
    return out.makeImage()!
}

// The phone, tilted: right edge a little farther away, with a slight roll. Corners are measured from the top-left.
func rolled(_ x: CGFloat, _ y: CGFloat) -> CGPoint {
    let angle: CGFloat = -2.6 * .pi / 180, cx: CGFloat = 660, cy: CGFloat = 1475
    let dx = x - cx, dy = y - cy
    return CGPoint(x: cx + dx * cos(angle) - dy * sin(angle), y: cy + dx * sin(angle) + dy * cos(angle))
}
let quad = [rolled(212, 438), rolled(1108, 486), rolled(1108, 2440), rolled(212, 2510)]   // TL, TR, BR, BL

// Where a capture pixel lands on the canvas, using the same projective transform as the tilt.
func onCanvas(_ x: CGFloat, _ y: CGFloat) -> CGPoint {
    let u = (27.5 + x * 911 / 1320) / 967, v = (27.5 + y * 1979 / 2868) / 2035
    let p0 = quad[0], p1 = quad[1], p2 = quad[2], p3 = quad[3]
    let dx1 = p1.x - p2.x, dx2 = p3.x - p2.x, sx = p0.x - p1.x + p2.x - p3.x
    let dy1 = p1.y - p2.y, dy2 = p3.y - p2.y, sy = p0.y - p1.y + p2.y - p3.y
    let den = dx1 * dy2 - dx2 * dy1
    let g = (sx * dy2 - dx2 * sy) / den, h = (dx1 * sy - sx * dy1) / den
    let a = p1.x - p0.x + g * p1.x, b = p3.x - p0.x + h * p3.x
    let d = p1.y - p0.y + g * p1.y, e = p3.y - p0.y + h * p3.y
    let w = g * u + h * v + 1
    return CGPoint(x: (a * u + b * v + p0.x) / w, y: (d * u + e * v + p0.y) / w)
}

func tiltedPhone(_ screen: CGImage) -> (CGImage, CGRect) {
    let s: CGFloat = 1.4, w = 967 * s, h = 2035 * s
    let c = canvas(Int(w), Int(h))
    c.setFillColor(rgb(20, 16, 17)); c.addPath(rounded(CGRect(x: 0, y: 0, width: w, height: h), 130 * s)); c.fillPath()
    c.setStrokeColor(rgb(242, 201, 130)); c.setLineWidth(4 * s)
    c.addPath(rounded(CGRect(x: 2 * s, y: 2 * s, width: w - 4 * s, height: h - 4 * s), 128 * s)); c.strokePath()
    let inner = CGRect(x: 27.5 * s, y: 27.5 * s, width: 911 * s, height: 1979 * s)
    c.saveGState(); c.addPath(rounded(inner, 102 * s)); c.clip(); c.draw(screen, in: inner); c.restoreGState()
    let tilt = CIFilter(name: "CIPerspectiveTransform")!
    tilt.setValue(CIImage(cgImage: c.makeImage()!), forKey: kCIInputImageKey)
    for (key, p) in zip(["inputTopLeft", "inputTopRight", "inputBottomRight", "inputBottomLeft"], quad) {
        tilt.setValue(CIVector(x: p.x, y: H - p.y), forKey: key)
    }
    let output = tilt.outputImage!
    return (ci.createCGImage(output, from: output.extent, format: .RGBA8, colorSpace: space)!, output.extent)
}

func glow(_ c: CGContext, _ x: CGFloat, _ y: CGFloat, _ radius: CGFloat, _ color: (CGFloat, CGFloat, CGFloat), _ alpha: CGFloat) {
    let g = CGGradient(colorsSpace: space, colors: [rgb(color.0, color.1, color.2, alpha), rgb(color.0, color.1, color.2, 0)] as CFArray, locations: [0, 1])!
    c.drawRadialGradient(g, startCenter: CGPoint(x: x, y: H - y), startRadius: 0, endCenter: CGPoint(x: x, y: H - y), endRadius: radius, options: [])
}

func drawBackground(_ c: CGContext, _ bg: Background) {
    func shade(fromTop: Bool, height: CGFloat, alpha: CGFloat, color: [CGFloat]) {
        let g = CGGradient(colorsSpace: space, colors: [rgb(color[0], color[1], color[2], alpha), rgb(color[0], color[1], color[2], alpha * 0.66),
                                                       rgb(color[0], color[1], color[2], 0)] as CFArray, locations: [0, 0.55, 1])!
        c.drawLinearGradient(g, start: CGPoint(x: 0, y: fromTop ? H : 0), end: CGPoint(x: 0, y: fromTop ? H - height : height), options: [])
    }
    if let cover = bg.cover {
        let art = load(cover)
        let k = max(W / CGFloat(art.width), H / CGFloat(art.height))
        c.draw(art, in: CGRect(x: (W - CGFloat(art.width) * k) / 2, y: (H - CGFloat(art.height) * k) / 2,
                               width: CGFloat(art.width) * k, height: CGFloat(art.height) * k))
        let color = bg.shade ?? [28, 14, 6]
        shade(fromTop: true, height: 720, alpha: CGFloat(bg.top ?? 0.7), color: color)
        shade(fromTop: false, height: 700, alpha: CGFloat(bg.bottom ?? 0.66), color: color)
    } else if let layer = bg.layer, let from = bg.from, let to = bg.to {
        let fill = CGGradient(colorsSpace: space, colors: [rgb(from[0], from[1], from[2]), rgb(to[0], to[1], to[2])] as CFArray, locations: [0, 1])!
        c.drawLinearGradient(fill, start: CGPoint(x: 0, y: H), end: CGPoint(x: 0, y: 0), options: [])
        let art = load(layer), k = CGFloat(bg.scale ?? 2)
        let w = CGFloat(art.width) * k, h = CGFloat(art.height) * k
        if w < W { fail("\(layer) at scale \(k) is narrower than the canvas") }
        let left = min(0, max(W - w, W / 2 - CGFloat(bg.focusX ?? 0.5) * w))
        c.saveGState(); c.beginTransparencyLayer(auxiliaryInfo: nil)
        c.draw(art, in: CGRect(x: left, y: 0, width: w, height: h))
        c.setBlendMode(.destinationIn)
        let mask = CGGradient(colorsSpace: space, colors: [rgb(0, 0, 0, 1), rgb(0, 0, 0, 0)] as CFArray, locations: [0, 1])!
        c.drawLinearGradient(mask, start: CGPoint(x: 0, y: h - CGFloat(bg.fade ?? 500)), end: CGPoint(x: 0, y: h), options: [.drawsBeforeStartLocation, .drawsAfterEndLocation])
        c.endTransparencyLayer(); c.restoreGState()
        shade(fromTop: false, height: 560, alpha: 0.6, color: [to[0], to[1], to[2]])
    } else { fail("a background needs \"cover\", or \"layer\" with \"from\" and \"to\"") }
}

func drawCard(_ c: CGContext, _ card: Card, _ capture: CGImage) {
    let r = CGRect(x: card.crop[0], y: card.crop[1], width: card.crop[2], height: card.crop[3])
    if r.maxX > CGFloat(capture.width) || r.maxY > CGFloat(capture.height) { fail("crop \(card.crop) is outside the capture") }
    let piece = capture.cropping(to: r)!
    let round = card.round ?? false
    let pad = card.pad ?? [0, 0]
    let w = r.width * card.scale + pad[0] * 2, h = r.height * card.scale + pad[1] * 2
    let mapped = onCanvas(r.midX, r.midY)
    let center = card.center.map { CGPoint(x: $0[0], y: $0[1]) }
        ?? CGPoint(x: mapped.x + (card.shift?[0] ?? 0), y: mapped.y + (card.shift?[1] ?? 0))
    // The padding takes the capture's own colour just inside the crop, so the card has no visible seam.
    let sample = canvas(1, 1)
    sample.draw(capture.cropping(to: CGRect(x: r.minX + 2, y: r.minY + 2, width: 1, height: 1))!, in: CGRect(x: 0, y: 0, width: 1, height: 1))
    let p = sample.data!.bindMemory(to: UInt8.self, capacity: 4)
    c.saveGState()
    c.translateBy(x: center.x, y: H - center.y)
    c.rotate(by: (card.roll ?? 0) * .pi / 180)
    let box = CGRect(x: -w / 2, y: -h / 2, width: w, height: h)
    let radius = round ? min(w, h) / 2 : min(card.corner.map { $0 * card.scale } ?? 54, min(w, h) / 2)
    c.saveGState()
    c.setShadow(offset: CGSize(width: 0, height: -36), blur: 70, color: rgb(0, 0, 0, 0.55))
    c.setFillColor(rgb(CGFloat(p[0]), CGFloat(p[1]), CGFloat(p[2]))); c.addPath(rounded(box, radius)); c.fillPath()
    c.restoreGState()
    c.saveGState(); c.addPath(rounded(box, radius)); c.clip(); c.draw(piece, in: box.insetBy(dx: pad[0], dy: pad[1])); c.restoreGState()
    c.setStrokeColor(rgb(242, 201, 130)); c.setLineWidth(4); c.addPath(rounded(box, radius)); c.strokePath()
    c.restoreGState()
}

func drawProp(_ c: CGContext, _ prop: Prop) {
    var art = load(prop.art)
    if prop.knockoutWhite ?? false {   // near-white holes left by a poor cut-out
        let k = canvas(art.width, art.height)
        k.draw(art, in: CGRect(x: 0, y: 0, width: art.width, height: art.height))
        let p = k.data!.bindMemory(to: UInt8.self, capacity: k.bytesPerRow * art.height)
        for row in 0..<art.height {
            for col in 0..<art.width {
                let i = row * k.bytesPerRow + col * 4
                let low = min(p[i], p[i + 1], p[i + 2]), high = max(p[i], p[i + 1], p[i + 2])
                if p[i + 3] > 0 && low > 160 && high - low < 48 { p[i] = 0; p[i + 1] = 0; p[i + 2] = 0; p[i + 3] = 0 }
            }
        }
        art = k.makeImage()!
    }
    let size = prop.size, flip = prop.flip ?? false
    let x = prop.center[0] - size / 2, y = prop.center[1] - size / 2
    if prop.glow ?? false { glow(c, x + size * (flip ? 0.84 : 0.16), y + size * 0.2, 300, (255, 176, 66), 0.5) }
    c.saveGState()
    c.translateBy(x: prop.center[0], y: H - prop.center[1])
    if flip { c.scaleBy(x: -1, y: 1) }
    c.setShadow(offset: CGSize(width: flip ? -10 : 10, height: -30), blur: 50, color: rgb(0, 0, 0, 0.7))
    c.draw(art, in: CGRect(x: -size / 2, y: -size / 2, width: size, height: size))
    c.restoreGState()
}

// Type.
func line(_ text: String, _ font: String, _ size: CGFloat, kern: CGFloat = 0, color: CGColor = rgb(255, 245, 223)) -> (CTLine, CGFloat) {
    var size = size
    while true {
        let attributes: [NSAttributedString.Key: Any] = [
            .font: CTFontCreateWithName(font as CFString, size, nil), .kern: kern,
            NSAttributedString.Key(kCTForegroundColorAttributeName as String): color,
        ]
        let l = CTLineCreateWithAttributedString(NSAttributedString(string: text, attributes: attributes))
        let width = CGFloat(CTLineGetTypographicBounds(l, nil, nil, nil)) - kern
        if width <= 1180 { return (l, width) }
        size -= 2
    }
}
func drawCentered(_ c: CGContext, _ item: (CTLine, CGFloat), baseline: CGFloat) {
    c.saveGState()
    c.setShadow(offset: CGSize(width: 0, height: -5), blur: 20, color: rgb(0, 0, 0, 0.75))
    c.textPosition = CGPoint(x: (W - item.1) / 2, y: H - baseline)
    CTLineDraw(item.0, c)
    c.restoreGState()
}
func glyphPath(_ l: CTLine, at origin: CGPoint) -> CGPath {
    let path = CGMutablePath()
    for run in CTLineGetGlyphRuns(l) as! [CTRun] {
        let font = (CTRunGetAttributes(run) as NSDictionary)[kCTFontAttributeName as String] as! CTFont
        for i in 0..<CTRunGetGlyphCount(run) {
            var glyph = CGGlyph(), position = CGPoint.zero
            CTRunGetGlyphs(run, CFRange(location: i, length: 1), &glyph)
            CTRunGetPositions(run, CFRange(location: i, length: 1), &position)
            if let g = CTFontCreatePathForGlyph(font, glyph, nil) {
                path.addPath(g, transform: CGAffineTransform(translationX: origin.x + position.x, y: origin.y + position.y))
            }
        }
    }
    return path
}
func drawWords(_ c: CGContext, _ shot: Shot) {
    let gold = rgb(242, 201, 130)
    drawCentered(c, line(spec.brand, "Georgia", 44, kern: 16, color: gold), baseline: 128)
    let title = line(shot.title, "Georgia-Bold", 168)
    let path = glyphPath(title.0, at: CGPoint(x: (W - title.1) / 2, y: H - 292))
    c.saveGState()
    c.setShadow(offset: CGSize(width: 0, height: -8), blur: 30, color: rgb(0, 0, 0, 0.75))
    c.addPath(path); c.setFillColor(gold); c.fillPath()
    c.restoreGState()
    c.saveGState(); c.addPath(path); c.clip()
    let metal = CGGradient(colorsSpace: space, colors: [rgb(255, 246, 219), rgb(247, 210, 137), rgb(201, 143, 58), rgb(248, 214, 146)] as CFArray,
                           locations: [0, 0.45, 0.72, 1])!
    let bounds = path.boundingBox
    c.drawLinearGradient(metal, start: CGPoint(x: 0, y: bounds.maxY), end: CGPoint(x: 0, y: bounds.minY), options: [])
    c.restoreGState()
    c.setStrokeColor(rgb(242, 201, 130, 0.85)); c.setLineWidth(3)
    c.move(to: CGPoint(x: 490, y: H - 370)); c.addLine(to: CGPoint(x: 626, y: H - 370))
    c.move(to: CGPoint(x: 694, y: H - 370)); c.addLine(to: CGPoint(x: 830, y: H - 370)); c.strokePath()
    c.saveGState(); c.translateBy(x: 660, y: H - 370); c.rotate(by: .pi / 4)
    c.setFillColor(gold); c.fill(CGRect(x: -10, y: -10, width: 20, height: 20)); c.restoreGState()
    if shot.lines.count == 1 { drawCentered(c, line(shot.lines[0], "Georgia-Italic", 58), baseline: 2716) }
    else { for (i, text) in shot.lines.enumerated() { drawCentered(c, line(text, "Georgia-Italic", 52), baseline: 2664 + CGFloat(i) * 74) } }
}

func render(_ shot: Shot) {
    let capture = load("\(spec.captures)/\(shot.capture)")
    if capture.width != Int(W) || capture.height != Int(H) { fail("\(shot.name): capture is \(capture.width)x\(capture.height), not 1320x2868") }
    let screen = screenImage(capture, statusBar: shot.statusBar)
    let out = canvas(Int(W), Int(H), opaque: true)
    drawBackground(out, shot.background)
    glow(out, 660, 1280, 1050, (255, 171, 74), 0.28)
    for (x, y, r, a) in [(92, 640, 46, 0.34), (1232, 820, 30, 0.42), (150, 1110, 22, 0.30), (1190, 2280, 60, 0.26), (60, 1930, 34, 0.24), (1255, 1420, 18, 0.34)] as [(CGFloat, CGFloat, CGFloat, CGFloat)] {
        glow(out, x, y, r, (255, 205, 130), a)
    }
    let (phone, extent) = tiltedPhone(screen)
    out.saveGState()
    out.setShadow(offset: CGSize(width: 34, height: -58), blur: 110, color: rgb(0, 0, 0, 0.72))
    out.draw(phone, in: extent)
    out.restoreGState()
    for card in shot.cards ?? [] { drawCard(out, card, screen) }
    for prop in shot.props ?? [] { drawProp(out, prop) }
    drawWords(out, shot)
    let url = URL(fileURLWithPath: "\(spec.out)/\(shot.name).png")
    let dest = CGImageDestinationCreateWithURL(url as CFURL, "public.png" as CFString, 1, nil)!
    CGImageDestinationAddImage(dest, out.makeImage()!, nil)
    if !CGImageDestinationFinalize(dest) { fail("cannot write \(url.path)") }
    print(url.path)
}

let wanted = Set(CommandLine.arguments.dropFirst())
let unknown = wanted.subtracting(spec.shots.map { $0.name })
if !unknown.isEmpty { fail("not in shots.json: \(unknown.sorted().joined(separator: ", "))") }
try FileManager.default.createDirectory(atPath: spec.out, withIntermediateDirectories: true)
spec.shots.filter { wanted.isEmpty || wanted.contains($0.name) }.forEach(render)
