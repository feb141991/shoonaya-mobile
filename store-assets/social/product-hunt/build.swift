// The App Store header (3840x1646) and search picture (3840x2560) in the Ivory morning look. Run from the repository root:
//   swift .claude/skills/store-shots/creative.swift            writes both pictures
//   swift .claude/skills/store-shots/creative.swift guides     also writes check copies with Apple's safe areas drawn
// Words, captures and the background come from the "creative" block of shots.json. Positions are measured from the top left.
// Every picture is scaled by one factor for width and height.
import AppKit
import CoreImage
import CoreText

struct Crop: Decodable { let crop: [CGFloat]; let center: [CGFloat]; let roll: CGFloat }
struct Creative: Decodable {
    let out, background: String
    let header, search: [String]          // the headline, one string per line
    let main, side: String                // captures: main is the dark Panchang screen, side is a light screen
    let cards: [Crop]                     // real pieces of the main capture, lifted out on the search picture
}
struct Settings: Decodable { let brand, captures, statusReference: String; let creative: Creative }

let here = URL(fileURLWithPath: CommandLine.arguments[0]).deletingLastPathComponent()
let settings = try JSONDecoder().decode(Settings.self, from: Data(contentsOf: here.appendingPathComponent("shots.json")))
let set = settings.creative
let guides = CommandLine.arguments.contains("guides")
try FileManager.default.createDirectory(atPath: set.out, withIntermediateDirectories: true)

let space = CGColorSpace(name: CGColorSpace.sRGB)!
let ci = CIContext(options: [.workingColorSpace: space])
func load(_ path: String) -> CGImage {
    guard let s = CGImageSourceCreateWithURL(URL(fileURLWithPath: path) as CFURL, nil),
          let i = CGImageSourceCreateImageAtIndex(s, 0, nil) else { fatalError("cannot read \(path)") }
    return i
}
func capture(_ name: String) -> CGImage { load("\(settings.captures)/\(name)") }
func rgb(_ r: CGFloat, _ g: CGFloat, _ b: CGFloat, _ a: CGFloat = 1) -> CGColor { CGColor(colorSpace: space, components: [r / 255, g / 255, b / 255, a])! }
func context(_ w: Int, _ h: Int, opaque: Bool = false) -> CGContext {
    let info = opaque ? CGImageAlphaInfo.noneSkipLast.rawValue : CGImageAlphaInfo.premultipliedLast.rawValue
    let c = CGContext(data: nil, width: w, height: h, bitsPerComponent: 8, bytesPerRow: 0, space: space, bitmapInfo: info)!
    c.interpolationQuality = .high
    return c
}
func rounded(_ r: CGRect, _ radius: CGFloat) -> CGPath { CGPath(roundedRect: r, cornerWidth: radius, cornerHeight: radius, transform: nil) }
func write(_ image: CGImage, _ path: String) {
    let d = CGImageDestinationCreateWithURL(URL(fileURLWithPath: path) as CFURL, "public.png" as CFString, 1, nil)!
    CGImageDestinationAddImage(d, image, nil)
    if !CGImageDestinationFinalize(d) { fatalError("cannot write \(path)") }
}

let metal = [rgb(96, 58, 30), rgb(78, 45, 22), rgb(132, 82, 30), rgb(94, 55, 24)]   // headline, top to bottom
let brandGold = rgb(166, 104, 30), halo = rgb(255, 250, 238, 0.9), rim = rgb(242, 201, 130)
let depth: CGFloat = 0.34                                                           // shadow strength on a light ground

struct Canvas {
    let W: CGFloat, H: CGFloat
    let c: CGContext
    init(_ w: CGFloat, _ h: CGFloat) { W = w; H = h; c = context(Int(w), Int(h), opaque: true) }
    func pt(_ x: CGFloat, _ y: CGFloat) -> CGPoint { CGPoint(x: x, y: H - y) }

    func glow(_ x: CGFloat, _ y: CGFloat, _ radius: CGFloat, _ color: (CGFloat, CGFloat, CGFloat), _ alpha: CGFloat) {
        let g = CGGradient(colorsSpace: space, colors: [rgb(color.0, color.1, color.2, alpha), rgb(color.0, color.1, color.2, 0)] as CFArray, locations: [0, 1])!
        c.drawRadialGradient(g, startCenter: pt(x, y), startRadius: 0, endCenter: pt(x, y), endRadius: radius, options: [])
    }
    func ivory(focus: CGPoint) {
        let art = load(set.background)
        let k = max(W / CGFloat(art.width), H / CGFloat(art.height))
        let w = CGFloat(art.width) * k, h = CGFloat(art.height) * k
        c.draw(art, in: CGRect(x: (W - w) / 2, y: H - h + min(0, h - H), width: w, height: h))
        glow(W / 2, H * 0.45, H * 0.85, (255, 250, 238), 0.55)
        glow(focus.x, focus.y, H * 0.55, (255, 214, 140), 0.3)
        let edge = CGGradient(colorsSpace: space, colors: [rgb(150, 88, 30, 0), rgb(150, 88, 30, 0.3)] as CFArray, locations: [0, 1])!
        c.drawRadialGradient(edge, startCenter: CGPoint(x: W / 2, y: H / 2), startRadius: H * 0.3,
                             endCenter: CGPoint(x: W / 2, y: H / 2), endRadius: W * 0.62, options: [.drawsAfterEndLocation])
    }
    // Cut-out art from the app. knockoutWhite removes the pale backing the mala file carries.
    func art(_ path: String, _ x: CGFloat, _ y: CGFloat, _ size: CGFloat, shadow: Bool = true, knockoutWhite: Bool = false) {
        var image = load(path)
        if knockoutWhite {
            let k = context(image.width, image.height)
            k.draw(image, in: CGRect(x: 0, y: 0, width: image.width, height: image.height))
            let p = k.data!.bindMemory(to: UInt8.self, capacity: k.bytesPerRow * image.height)
            for row in 0..<image.height {
                for col in 0..<image.width {
                    let i = row * k.bytesPerRow + col * 4
                    let low = min(p[i], p[i + 1], p[i + 2]), high = max(p[i], p[i + 1], p[i + 2])
                    if p[i + 3] > 0 && low > 118 && high - low < 110 { p[i] = 0; p[i + 1] = 0; p[i + 2] = 0; p[i + 3] = 0 }
                }
            }
            image = k.makeImage()!
        }
        c.saveGState()
        c.translateBy(x: x, y: H - y)
        if shadow { c.setShadow(offset: CGSize(width: 10, height: -30), blur: 50, color: rgb(0, 0, 0, depth)) }
        c.draw(image, in: CGRect(x: -size / 2, y: -size / 2, width: size, height: size))
        c.restoreGState()
    }
    func line(_ text: String, _ font: String, _ size: CGFloat, kern: CGFloat = 0, color: CGColor) -> (CTLine, CGFloat) {
        let l = CTLineCreateWithAttributedString(NSAttributedString(string: text, attributes: [
            .font: CTFontCreateWithName(font as CFString, size, nil), .kern: kern,
            NSAttributedString.Key(kCTForegroundColorAttributeName as String): color,
        ]))
        return (l, CGFloat(CTLineGetTypographicBounds(l, nil, nil, nil)) - kern)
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
    func headline(_ text: String, _ size: CGFloat, x: CGFloat, baseline: CGFloat, centred: Bool) {
        let item = line(text, "Georgia-Bold", size, color: metal[1])
        let path = glyphPath(item.0, at: CGPoint(x: centred ? x - item.1 / 2 : x, y: H - baseline))
        c.saveGState()
        c.setShadow(offset: CGSize(width: 0, height: -6), blur: 34, color: halo)
        c.addPath(path); c.setFillColor(metal[1]); c.fillPath()
        c.restoreGState()
        c.saveGState(); c.addPath(path); c.clip()
        let shine = CGGradient(colorsSpace: space, colors: metal as CFArray, locations: [0, 0.45, 0.74, 1])!
        let b = path.boundingBox
        c.drawLinearGradient(shine, start: CGPoint(x: 0, y: b.maxY), end: CGPoint(x: 0, y: b.minY), options: [])
        c.restoreGState()
    }
    func brand(x: CGFloat, y: CGFloat, centred: Bool) {
        let item = line(settings.brand, "Georgia", 66, kern: 20, color: brandGold)
        let emblem: CGFloat = 190, gap: CGFloat = 26
        let left = centred ? x - (emblem + gap + item.1) / 2 : x
        glow(left + emblem / 2, y, 190, (255, 196, 100), 0.45)
        art("assets/brand/shoonaya-emblem-transparent.png", left + emblem / 2, y, emblem, shadow: false)
        c.saveGState()
        c.setShadow(offset: CGSize(width: 0, height: -4), blur: 20, color: halo)
        c.textPosition = CGPoint(x: left + emblem + gap, y: H - (y + 23))
        CTLineDraw(item.0, c)
        c.restoreGState()
    }
    func divider(x: CGFloat, y: CGFloat) {
        c.setStrokeColor(brandGold); c.setLineWidth(4)
        c.move(to: pt(x, y)); c.addLine(to: pt(x + 170, y))
        c.move(to: pt(x + 256, y)); c.addLine(to: pt(x + 426, y)); c.strokePath()
        c.saveGState(); c.translateBy(x: x + 213, y: H - y); c.rotate(by: .pi / 4)
        c.setFillColor(brandGold); c.fill(CGRect(x: -13, y: -13, width: 26, height: 26)); c.restoreGState()
    }
    // The tilted phone of the screenshot set. lean -1 tips it the other way, for the left side of the header.
    // whiteBar replaces the black status bar glyphs of a night screen with white ones, using statusReference.
    func phone(_ screenshot: CGImage, cx: CGFloat, cy: CGFloat, k: CGFloat, lean: CGFloat = 1, whiteBar: Bool) {
        var screen = screenshot
        if whiteBar {
            let reference = capture(settings.statusReference)
            let band = 160, w = screenshot.width, h = screenshot.height
            let source = context(w, band)
            source.draw(reference, in: CGRect(x: 0, y: band - reference.height, width: reference.width, height: reference.height))
            let pixels = source.data!.bindMemory(to: UInt8.self, capacity: source.bytesPerRow * band)
            let mask = context(w, band)
            let m = mask.data!.bindMemory(to: UInt8.self, capacity: mask.bytesPerRow * band)
            for row in 40..<band {
                for area in [(80, 430), (850, 1280)] {
                    for col in area.0..<area.1 {
                        let i = row * source.bytesPerRow + col * 4
                        let lum = (Int(pixels[i]) + Int(pixels[i + 1]) + Int(pixels[i + 2])) / 3
                        let a = UInt8(max(0, min(255, (215 - lum) * 255 / 200)))
                        let j = row * mask.bytesPerRow + col * 4
                        m[j] = a; m[j + 1] = a; m[j + 2] = a; m[j + 3] = a
                    }
                }
            }
            let bar = context(w, h)
            bar.draw(screenshot, in: CGRect(x: 0, y: 0, width: w, height: h))
            bar.draw(mask.makeImage()!, in: CGRect(x: 0, y: h - band, width: w, height: band))
            screen = bar.makeImage()!
        }
        func corner(_ x: CGFloat, _ y: CGFloat) -> CGPoint {
            let angle: CGFloat = -2.6 * .pi / 180 * lean, dx = (x - 660) * k, dy = (y - 1475) * k
            return CGPoint(x: cx + dx * cos(angle) - dy * sin(angle), y: cy + dx * sin(angle) + dy * cos(angle))
        }
        let far: CGFloat = lean > 0 ? 0 : 1   // which side sits a little farther away
        let quad = [corner(212, 438 + 48 * far), corner(1108, 486 - 48 * far), corner(1108, 2440 + 70 * far), corner(212, 2510 - 70 * far)]
        let s: CGFloat = 1.4, pw = 967 * s, ph = 2035 * s
        let body = context(Int(pw), Int(ph))
        body.setFillColor(rgb(20, 16, 17)); body.addPath(rounded(CGRect(x: 0, y: 0, width: pw, height: ph), 130 * s)); body.fillPath()
        body.setStrokeColor(rim); body.setLineWidth(4 * s)
        body.addPath(rounded(CGRect(x: 2 * s, y: 2 * s, width: pw - 4 * s, height: ph - 4 * s), 128 * s)); body.strokePath()
        let inner = CGRect(x: 27.5 * s, y: 27.5 * s, width: 911 * s, height: 1979 * s)
        body.saveGState(); body.addPath(rounded(inner, 102 * s)); body.clip(); body.draw(screen, in: inner); body.restoreGState()
        let tilt = CIFilter(name: "CIPerspectiveTransform")!
        tilt.setValue(CIImage(cgImage: body.makeImage()!), forKey: kCIInputImageKey)
        for (key, p) in zip(["inputTopLeft", "inputTopRight", "inputBottomRight", "inputBottomLeft"], quad) {
            tilt.setValue(CIVector(x: p.x, y: H - p.y), forKey: key)
        }
        let image = tilt.outputImage!
        c.saveGState()
        c.setShadow(offset: CGSize(width: 34 * lean, height: -58), blur: 110, color: rgb(0, 0, 0, depth))
        c.draw(ci.createCGImage(image, from: image.extent, format: .RGBA8, colorSpace: space)!, in: image.extent)
        c.restoreGState()
    }
    func card(_ screenshot: CGImage, _ item: Crop) {
        let crop = CGRect(x: item.crop[0], y: item.crop[1], width: item.crop[2], height: item.crop[3])
        let w = crop.width * 1.45 + 120, h = crop.height * 1.45 + 52
        let sample = context(1, 1)
        sample.draw(screenshot.cropping(to: CGRect(x: crop.minX + 2, y: crop.minY + 2, width: 1, height: 1))!, in: CGRect(x: 0, y: 0, width: 1, height: 1))
        let p = sample.data!.bindMemory(to: UInt8.self, capacity: 4)
        c.saveGState()
        c.translateBy(x: item.center[0], y: H - item.center[1]); c.rotate(by: item.roll * .pi / 180)
        let box = CGRect(x: -w / 2, y: -h / 2, width: w, height: h)
        c.saveGState()
        c.setShadow(offset: CGSize(width: 0, height: -36), blur: 70, color: rgb(0, 0, 0, depth * 0.7))
        c.setFillColor(rgb(CGFloat(p[0]), CGFloat(p[1]), CGFloat(p[2]))); c.addPath(rounded(box, 54)); c.fillPath()
        c.restoreGState()
        c.saveGState(); c.addPath(rounded(box, 54)); c.clip(); c.draw(screenshot.cropping(to: crop)!, in: box.insetBy(dx: 60, dy: 26)); c.restoreGState()
        c.setStrokeColor(rim); c.setLineWidth(4); c.addPath(rounded(box, 54)); c.strokePath()
        c.restoreGState()
    }
    func finish(_ name: String, safe: CGRect) {
        let path = "\(set.out)/\(name)-\(Int(W))x\(Int(H)).png"
        write(c.makeImage()!, path)
        let saved = load(path)
        let opaque = [CGImageAlphaInfo.none, .noneSkipLast, .noneSkipFirst].contains(saved.alphaInfo)
        print("\(path)  \(saved.width)x\(saved.height) PNG, alpha \(opaque ? "no" : "YES")")
        if guides {
            let g = context(Int(W), Int(H), opaque: true)
            g.draw(saved, in: CGRect(x: 0, y: 0, width: W, height: H))
            g.setStrokeColor(rgb(0, 255, 170)); g.setLineWidth(8)
            g.stroke(CGRect(x: safe.minX, y: H - safe.maxY, width: safe.width, height: safe.height))
            write(g.makeImage()!, NSTemporaryDirectory() + "\(name)-safe.png")   // check copies only; never upload these
            print("  check copy: \(NSTemporaryDirectory())\(name)-safe.png")
        }
    }
}

let diya = "assets/relics/diya-bronze.png", mala = "assets/relics/mala.png"
let ink = rgb(92, 58, 34)
extension Canvas {
    // where a point of the capture lands on the drawn phone (perspective ignored; it is under 1 percent)
    func onPhone(_ x: CGFloat, _ y: CGFloat, cx: CGFloat, cy: CGFloat, k: CGFloat) -> CGPoint {
        let s = 911.0 / 1320.0 * 0.927 / 1.0
        let a: CGFloat = -2.6 * .pi / 180, dx = (x - 660) * s * k, dy = (y - 1434) * (1979.0 / 2868.0) * k
        return CGPoint(x: cx + dx * cos(a) - dy * sin(a), y: cy + dx * sin(a) + dy * cos(a))
    }
    func lift(_ shot: CGImage, _ crop: CGRect, at p: CGPoint, scale: CGFloat, corner: CGFloat, roll: CGFloat) {
        let w = crop.width * scale, h = crop.height * scale, box = CGRect(x: -w / 2, y: -h / 2, width: w, height: h)
        c.saveGState(); c.translateBy(x: p.x, y: H - p.y); c.rotate(by: roll * .pi / 180)
        c.saveGState(); c.setShadow(offset: CGSize(width: 0, height: -36), blur: 80, color: rgb(60, 30, 0, 0.42))
        c.setFillColor(rgb(253, 248, 240)); c.addPath(rounded(box, corner * scale)); c.fillPath(); c.restoreGState()
        c.saveGState(); c.addPath(rounded(box, corner * scale)); c.clip(); c.draw(shot.cropping(to: crop)!, in: box); c.restoreGState()
        c.setStrokeColor(rim); c.setLineWidth(5); c.addPath(rounded(box, corner * scale)); c.strokePath()
        c.restoreGState()
    }
    func text(_ t: String, _ font: String, _ size: CGFloat, x: CGFloat, y: CGFloat, centred: Bool = false, kern: CGFloat = 0, color: CGColor = ink) {
        let l = line(t, font, size, kern: kern, color: color)
        c.saveGState(); c.setShadow(offset: .zero, blur: 24, color: halo)
        c.textPosition = CGPoint(x: centred ? x - l.1 / 2 : x, y: H - y); CTLineDraw(l.0, c); c.restoreGState()
    }
    func save(_ name: String) {
        let o = context(2540, 1520, opaque: true)
        o.draw(c.makeImage()!, in: CGRect(x: 0, y: 0, width: 2540, height: 1520))
        let path = CommandLine.arguments[1] + "/" + name + ".jpg"
        let d = CGImageDestinationCreateWithURL(URL(fileURLWithPath: path) as CFURL, "public.jpeg" as CFString, 1, nil)!
        CGImageDestinationAddImage(d, o.makeImage()!, [kCGImageDestinationLossyCompressionQuality: 0.93] as CFDictionary)
        if !CGImageDestinationFinalize(d) { fatalError(path) }
        print(path)
    }
}
let CW: CGFloat = 3840, CH: CGFloat = 2298
let one = Canvas(CW, CH); one.ivory(focus: CGPoint(x: 1920, y: 1100))
one.phone(capture("home-guest.png"), cx: 560, cy: 1290, k: 0.86, lean: -1, whiteBar: false)
one.phone(capture("panchang.png"), cx: 3280, cy: 1290, k: 0.86, whiteBar: true)
one.brand(x: 1920, y: 720, centred: true)
one.headline("Know when tomorrow", 138, x: 1920, baseline: 1020, centred: true)
one.headline("is sacred.", 138, x: 1920, baseline: 1188, centred: true)
one.divider(x: 1920 - 213, y: 1310)
one.text("Find your infinite.", "Georgia-Italic", 84, x: 1920, y: 1450, centred: true)
one.text("Hindu  ·  Sikh  ·  Buddhist  ·  Jain", "Georgia", 60, x: 1920, y: 1590, centred: true)
one.text("ON GOOGLE PLAY", "Georgia-Bold", 48, x: 1920, y: 1760, centred: true, kern: 10, color: brandGold)
one.save("1-know-when-tomorrow-is-sacred")

struct Lift { let r: CGRect; let scale, corner, roll, dx, dy: CGFloat }
func slide(_ name: String, _ shot: String, _ head: [String], _ sub: [String], _ lifts: [Lift], white: Bool = false, prop: ((Canvas) -> Void)? = nil) {
    let s = Canvas(CW, CH), cx: CGFloat = 2760, cy: CGFloat = 1330, k: CGFloat = 1.08, img = capture(shot)
    s.ivory(focus: CGPoint(x: cx, y: 1150))
    s.phone(img, cx: cx, cy: cy, k: k, whiteBar: white)
    for l in lifts { let p = s.onPhone(l.r.midX, l.r.midY, cx: cx, cy: cy, k: k)
        s.lift(img, l.r, at: CGPoint(x: p.x + l.dx, y: p.y + l.dy), scale: l.scale, corner: l.corner, roll: l.roll) }
    prop?(s)
    let top = 1149 - CGFloat(head.count) * 95 - 60
    s.brand(x: 470, y: top - 170, centred: false)
    for (i, t) in head.enumerated() { s.headline(t, 176, x: 476, baseline: top + 150 + CGFloat(i) * 206, centred: false) }
    let b = top + 150 + CGFloat(head.count - 1) * 206
    s.divider(x: 480, y: b + 130)
    for (i, t) in sub.enumerated() { s.text(t, "Georgia-Italic", 84, x: 478, y: b + 290 + CGFloat(i) * 108) }
    s.save(name)
}
slide("2-sacred-days", "home-guest.png", ["Sacred days,", "before they", "arrive."], ["Festival and vrat reminders", "for your tradition."],
      [Lift(r: CGRect(x: 74, y: 1872, width: 1138, height: 294), scale: 0.9, corner: 84, roll: 1.4, dx: -30, dy: 0)], prop: { $0.art(diya, 2030, 1990, 430) })
slide("3-panchang", "panchang.png", ["Panchang", "for your city."], ["Tithi, sunrise and sunset", "for the place you set."],
      [Lift(r: CGRect(x: 48, y: 1706, width: 1224, height: 232), scale: 0.86, corner: 60, roll: 2.0, dx: 0, dy: 4)], white: true, prop: { $0.art(diya, 2030, 1990, 430) })
slide("4-japa", "japa.png", ["Your mala,", "always with you."], ["Choose a mantra", "and count each round."],
      [Lift(r: CGRect(x: 60, y: 724, width: 1202, height: 782), scale: 0.79, corner: 84, roll: 2.2, dx: 0, dy: 6)], prop: { $0.art(mala, 2080, 1900, 520, knockoutWhite: true) })
slide("5-dharm-veer", "dharm-veer-story.png", ["Meet the", "heroes of", "dharma."], ["Dharm Veer stories,", "told chapter by chapter."],
      [Lift(r: CGRect(x: 48, y: 508, width: 1226, height: 1010), scale: 0.78, corner: 60, roll: 2.2, dx: 0, dy: -8)])
slide("6-daily-quiz", "quiz.png", ["One question", "a day."], ["A daily quiz from", "your own tradition."],
      [Lift(r: CGRect(x: 60, y: 430, width: 1202, height: 1500), scale: 0.8, corner: 84, roll: 1.8, dx: 0, dy: 0)])
