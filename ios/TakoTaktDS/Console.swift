// L'écran de l'iPhone : les deux écrans de la DS l'un sur l'autre, celui du
// bas tactile (le doigt y est le stylet), et les touches de la console en
// dessous. Plusieurs doigts à la fois : tenir L en touchant l'écran, tenir A
// en appuyant sur la croix.

import UIKit

final class Console: UIView {
    // Les teintes de l'interface de la DS (source/ds/dessin.c, palette rose).
    private static func rvb5(_ r: Int, _ g: Int, _ b: Int) -> UIColor {
        func huit(_ c: Int) -> CGFloat { CGFloat(c << 3 | c >> 2) / 255 }
        return UIColor(red: huit(r), green: huit(g), blue: huit(b), alpha: 1)
    }

    private static let facade = rvb5(2, 2, 3)
    private static let caseTouche = rvb5(5, 5, 6)
    private static let texte = rvb5(28, 28, 29)
    private static let accent = rvb5(30, 14, 21)
    private static let espace = CGColorSpace(name: CGColorSpace.sRGB) ?? CGColorSpaceCreateDeviceRGB()

    private struct Touche {
        let nom: String
        let masque: UInt32
        var cadre = CGRect.zero
    }

    private enum Doigt {
        case stylet
        case touche(Int)
        case rien
    }

    // Dans cet ordre : les gâchettes, SELECT et START, la croix, X Y A B.
    private var touches = [
        Touche(nom: "L", masque: UInt32(TAKO_L)),
        Touche(nom: "R", masque: UInt32(TAKO_R)),
        Touche(nom: "SELECT", masque: UInt32(TAKO_SELECT)),
        Touche(nom: "START", masque: UInt32(TAKO_START)),
        Touche(nom: "▲", masque: UInt32(TAKO_HAUT)),
        Touche(nom: "▼", masque: UInt32(TAKO_BAS)),
        Touche(nom: "◀", masque: UInt32(TAKO_GAUCHE)),
        Touche(nom: "▶", masque: UInt32(TAKO_DROITE)),
        Touche(nom: "X", masque: UInt32(TAKO_X)),
        Touche(nom: "Y", masque: UInt32(TAKO_Y)),
        Touche(nom: "A", masque: UInt32(TAKO_A)),
        Touche(nom: "B", masque: UInt32(TAKO_B)),
    ]
    private static let premiereCroix = 4, premierBouton = 8

    private let haut = CALayer()
    private let bas = CALayer()
    private var echelle: CGFloat = 1
    private var centreCroix = CGRect.zero
    private var doigts: [ObjectIdentifier: Doigt] = [:]
    private var tenues: UInt32 = 0
    private var pixelsHaut = [UInt32](repeating: 0, count: 256 * 192)
    private var pixelsBas = [UInt32](repeating: 0, count: 256 * 192)
    private var vue: UInt32 = 0
    private let vibreur = UIImpactFeedbackGenerator(style: .light)

    override init(frame: CGRect) {
        super.init(frame: frame)
        backgroundColor = Console.facade
        isMultipleTouchEnabled = true
        contentMode = .redraw
        for ecran in [haut, bas] {
            ecran.magnificationFilter = .nearest
            ecran.backgroundColor = UIColor.black.cgColor
            layer.addSublayer(ecran)
        }
        let lien = CADisplayLink(target: self, selector: #selector(rafraichir))
        lien.add(to: .main, forMode: .common)
    }

    required init?(coder: NSCoder) {
        fatalError("init(coder:) n'est pas utilisé")
    }

    override func didMoveToWindow() {
        super.didMoveToWindow()
        // Un instrument : l'écran ne s'éteint pas tout seul.
        UIApplication.shared.isIdleTimerDisabled = window != nil
    }

    // Disposition : les écrans aussi grands que possible, les touches dessous.

    override func layoutSubviews() {
        super.layoutSubviews()
        let zone = bounds.inset(by: safeAreaInsets)
        let commandes: CGFloat = 176, charniere: CGFloat = 6
        echelle = max(0.5, min(zone.width / 256, (zone.height - commandes - charniere) / 384))
        let l = 256 * echelle, h = 192 * echelle
        let x = (zone.midX - l / 2).rounded()
        CATransaction.begin()
        CATransaction.setDisableActions(true)
        haut.frame = CGRect(x: x, y: zone.minY, width: l, height: h)
        bas.frame = CGRect(x: x, y: zone.minY + h + charniere, width: l, height: h)
        CATransaction.commit()
        disposer(CGRect(x: zone.minX, y: bas.frame.maxY, width: zone.width, height: zone.maxY - bas.frame.maxY))
        setNeedsDisplay()
    }

    private func disposer(_ r: CGRect) {
        let zone = r.insetBy(dx: 12, dy: 10)
        let ligne: CGFloat = 36
        let epaule = CGSize(width: 76, height: ligne)
        touches[0].cadre = CGRect(origin: CGPoint(x: zone.minX, y: zone.minY), size: epaule)
        touches[1].cadre = CGRect(origin: CGPoint(x: zone.maxX - epaule.width, y: zone.minY), size: epaule)
        let petit = CGSize(width: 72, height: 28)
        let y = zone.minY + (ligne - petit.height) / 2
        touches[2].cadre = CGRect(origin: CGPoint(x: zone.midX - 6 - petit.width, y: y), size: petit)
        touches[3].cadre = CGRect(origin: CGPoint(x: zone.midX + 6, y: y), size: petit)

        // La croix à gauche, X Y A B à droite (comme sur la console).
        let dessous = zone.minY + ligne + 8
        let cote = max(60, min(zone.maxY - dessous, 150, (zone.width - 24) / 2))
        let c = cote / 3
        let y0 = dessous + max(0, (zone.maxY - dessous - cote) / 2)
        func case_(_ x: CGFloat, _ i: Int, _ j: Int) -> CGRect {
            CGRect(x: x + CGFloat(i) * c, y: y0 + CGFloat(j) * c, width: c, height: c)
        }
        let croix = zone.minX, boutons = zone.maxX - cote
        touches[4].cadre = case_(croix, 1, 0)
        touches[5].cadre = case_(croix, 1, 2)
        touches[6].cadre = case_(croix, 0, 1)
        touches[7].cadre = case_(croix, 2, 1)
        centreCroix = case_(croix, 1, 1)
        touches[8].cadre = case_(boutons, 1, 0)
        touches[9].cadre = case_(boutons, 0, 1)
        touches[10].cadre = case_(boutons, 2, 1)
        touches[11].cadre = case_(boutons, 1, 2)
    }

    override func draw(_ rect: CGRect) {
        Console.caseTouche.setFill()
        UIBezierPath(rect: centreCroix.insetBy(dx: -1, dy: 2)).fill()
        UIBezierPath(rect: centreCroix.insetBy(dx: 2, dy: -1)).fill()
        for (i, t) in touches.enumerated() {
            let appuyee = tenues & t.masque != 0
            let forme: UIBezierPath
            if i >= Console.premierBouton {
                forme = UIBezierPath(ovalIn: t.cadre.insetBy(dx: 3, dy: 3))
            } else if i >= Console.premiereCroix {
                forme = UIBezierPath(roundedRect: t.cadre.insetBy(dx: 2, dy: 2), cornerRadius: 6)
            } else {
                forme = UIBezierPath(roundedRect: t.cadre, cornerRadius: t.cadre.height / 2)
            }
            (appuyee ? Console.accent : Console.caseTouche).setFill()
            forme.fill()
            let police = UIFont.systemFont(ofSize: i == 2 || i == 3 ? 11 : 16, weight: .bold)
            let attributs: [NSAttributedString.Key: Any] = [
                .font: police,
                .foregroundColor: appuyee ? Console.facade : Console.texte,
            ]
            let nom = t.nom as NSString
            let taille = nom.size(withAttributes: attributs)
            nom.draw(at: CGPoint(x: t.cadre.midX - taille.width / 2, y: t.cadre.midY - taille.height / 2),
                     withAttributes: attributs)
        }
    }

    // Les écrans : une image nouvelle de la console, à chaque image de l'iPhone.

    @objc private func rafraichir() {
        let n = pixelsHaut.withUnsafeMutableBufferPointer { h in
            pixelsBas.withUnsafeMutableBufferPointer { b in
                tako_ecrans(vue, h.baseAddress, b.baseAddress)
            }
        }
        guard n != vue else { return }
        vue = n
        CATransaction.begin()
        CATransaction.setDisableActions(true)
        haut.contents = image(pixelsHaut)
        bas.contents = image(pixelsBas)
        CATransaction.commit()
    }

    private func image(_ pixels: [UInt32]) -> CGImage? {
        let donnees = pixels.withUnsafeBytes { Data($0) }
        guard let fournisseur = CGDataProvider(data: donnees as CFData) else { return nil }
        return CGImage(width: 256, height: 192, bitsPerComponent: 8, bitsPerPixel: 32, bytesPerRow: 256 * 4,
                       space: Console.espace, bitmapInfo: CGBitmapInfo(rawValue: CGImageAlphaInfo.noneSkipLast.rawValue),
                       provider: fournisseur, decode: nil, shouldInterpolate: false, intent: .defaultIntent)
    }

    // Les doigts : le premier posé sur l'écran du bas est le stylet ; les
    // autres tiennent une touche, et passent d'une touche à l'autre en
    // glissant (sur la croix).

    private func touche(en p: CGPoint) -> Int? {
        touches.firstIndex { $0.cadre.contains(p) }
    }

    private func stylet(_ p: CGPoint, appuye: Bool) {
        let x = Int32(((p.x - bas.frame.minX) / echelle).rounded(.down))
        let y = Int32(((p.y - bas.frame.minY) / echelle).rounded(.down))
        tako_stylet(appuye, x, y)
    }

    private var styletPose: Bool {
        doigts.values.contains { if case .stylet = $0 { return true } else { return false } }
    }

    override func touchesBegan(_ posees: Set<UITouch>, with evenement: UIEvent?) {
        for t in posees {
            let p = t.location(in: self)
            let id = ObjectIdentifier(t)
            if bas.frame.contains(p) && !styletPose {
                doigts[id] = .stylet
                stylet(p, appuye: true)
            } else {
                doigts[id] = touche(en: p).map { .touche($0) } ?? .rien
            }
        }
        envoyer()
    }

    override func touchesMoved(_ bougees: Set<UITouch>, with evenement: UIEvent?) {
        for t in bougees {
            let id = ObjectIdentifier(t)
            guard let d = doigts[id] else { continue }
            let p = t.location(in: self)
            if case .stylet = d {
                stylet(p, appuye: true)
            } else {
                doigts[id] = touche(en: p).map { .touche($0) } ?? .rien
            }
        }
        envoyer()
    }

    override func touchesEnded(_ levees: Set<UITouch>, with evenement: UIEvent?) {
        for t in levees {
            let id = ObjectIdentifier(t)
            if case .stylet = doigts[id] {
                stylet(t.location(in: self), appuye: false)
            }
            doigts[id] = nil
        }
        envoyer()
    }

    override func touchesCancelled(_ annulees: Set<UITouch>, with evenement: UIEvent?) {
        touchesEnded(annulees, with: evenement)
    }

    private func envoyer() {
        var masque: UInt32 = 0
        for d in doigts.values {
            if case .touche(let i) = d {
                masque |= touches[i].masque
            }
        }
        guard masque != tenues else { return }
        if masque & ~tenues != 0 {
            vibreur.impactOccurred()
        }
        tenues = masque
        tako_touches(masque)
        setNeedsDisplay()
    }
}
