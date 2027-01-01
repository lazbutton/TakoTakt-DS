// Les touches de la DS, sous les écrans, sans rien d'autre : L, SELECT, START
// et R sur un rang, puis la croix à gauche et X Y A B à droite. En verre
// sombre, éclairé par le haut ; tenues, elles s'allument : de l'accent en
// Compo, en blanc en Live, comme ce qui est choisi à l'écran. Les mesures sont
// celles des maquettes de l'app (page « App iPhone » de leur toile).

import UIKit

final class Touches: UIView {
    private struct Touche {
        let nom: String
        let masque: UInt32
        var cadre = CGRect.zero
    }

    // Dans cet ordre : les gâchettes, SELECT et START, la croix, X Y A B.
    private var touches = [
        Touche(nom: "L", masque: UInt32(TAKO_L)),
        Touche(nom: "R", masque: UInt32(TAKO_R)),
        Touche(nom: "SELECT", masque: UInt32(TAKO_SELECT)),
        Touche(nom: "START", masque: UInt32(TAKO_START)),
        Touche(nom: "haut", masque: UInt32(TAKO_HAUT)),
        Touche(nom: "bas", masque: UInt32(TAKO_BAS)),
        Touche(nom: "gauche", masque: UInt32(TAKO_GAUCHE)),
        Touche(nom: "droite", masque: UInt32(TAKO_DROITE)),
        Touche(nom: "X", masque: UInt32(TAKO_X)),
        Touche(nom: "Y", masque: UInt32(TAKO_Y)),
        Touche(nom: "A", masque: UInt32(TAKO_A)),
        Touche(nom: "B", masque: UInt32(TAKO_B)),
    ]
    private static let premiereCroix = 4, premierBouton = 8

    private static let marge: CGFloat = 14, haut: CGFloat = 8, entre: CGFloat = 8
    private static let gachette = CGSize(width: 100, height: 44), petite = CGSize(width: 64, height: 32)
    private static let cote: CGFloat = 126              // la croix
    private static let bouton: CGFloat = 44, ecart: CGFloat = 38    // X Y A B : leur diamètre, du centre à chacun
    /// La hauteur qu'il leur faut, sans la marge du bas.
    static let hauteur: CGFloat = haut + gachette.height + entre + cote

    /// La marge sous les touches (la barre d'accueil d'iOS, les coins de l'écran).
    var pied: CGFloat = 17 {
        didSet { if pied != oldValue { setNeedsLayout() } }
    }

    /// Celles qu'on tient : allumées.
    var tenues: UInt32 = 0 {
        didSet { if tenues != oldValue { setNeedsDisplay() } }
    }

    private var clair: (r: CGFloat, v: CGFloat, b: CGFloat) = (0xF7, 0x73, 0xAD)
    private var croix = CGRect.zero

    private static let espace = CGColorSpace(name: CGColorSpace.sRGB) ?? CGColorSpaceCreateDeviceRGB()
    private static let texte = UIColor(red: 0xE7 / 255, green: 0xE7 / 255, blue: 0xEF / 255, alpha: 1)
    private static let gris = UIColor(red: 0xB5 / 255, green: 0xB5 / 255, blue: 0xC6 / 255, alpha: 1)
    private static let encre = UIColor(red: 0x10 / 255, green: 0x10 / 255, blue: 0x18 / 255, alpha: 1)

    private static func teinte(_ r: CGFloat, _ v: CGFloat, _ b: CGFloat, _ a: CGFloat = 1) -> CGColor {
        CGColor(srgbRed: r / 255, green: v / 255, blue: b / 255, alpha: a)
    }

    private static func degrade(_ couleurs: [CGColor], _ places: [CGFloat]) -> CGGradient {
        CGGradient(colorsSpace: espace, colors: couleurs as CFArray, locations: places)!
    }

    private static let fond = degrade([teinte(0x14, 0x14, 0x1C), teinte(0x0A, 0x0A, 0x0F)], [0, 1])
    private static let verre = degrade([teinte(0x2C, 0x2C, 0x37), teinte(0x1A, 0x1A, 0x22)], [0, 1])
    private static let reflet = degrade([teinte(255, 255, 255, 0.3), teinte(255, 255, 255, 0)], [0, 1])
    private static let creux = degrade([teinte(0x10, 0x10, 0x16), teinte(0x1E, 0x1E, 0x27)], [0, 1])

    override init(frame: CGRect) {
        super.init(frame: frame)
        isOpaque = true
        backgroundColor = .black
        isUserInteractionEnabled = false
        contentMode = .redraw
    }

    required init?(coder: NSCoder) {
        fatalError("init(coder:) n'est pas utilisé")
    }

    /// La teinte de ce qui est tenu : l'accent de l'interface en Compo, son blanc en Live.
    func eclairer(accent: UInt16, blanc: UInt16, live: Bool) {
        let c = live ? blanc : accent
        func huit(_ x: UInt16) -> CGFloat { CGFloat(x << 3 | x >> 2) }
        let n = (huit(c & 31), huit((c >> 5) & 31), huit((c >> 10) & 31))
        if n != clair {
            clair = n
            if tenues != 0 {
                setNeedsDisplay()
            }
        }
    }

    func masque(_ i: Int) -> UInt32 {
        touches[i].masque
    }

    /// La touche sous ce point (dans cette vue).
    func touche(en p: CGPoint) -> Int? {
        touches.firstIndex { $0.cadre.contains(p) }
    }

    // Disposition : le bloc des touches en haut de la place, ou au milieu s'il en reste.

    override func layoutSubviews() {
        super.layoutSubviews()
        let m = Touches.marge
        let reste = bounds.height - Touches.hauteur - pied
        let y0 = Touches.haut + max(0, reste / 2)
        // Les gâchettes aux coins, SELECT et START entre elles (plus étroites sur un petit écran).
        let g = Touches.gachette, s = Touches.petite
        let large = min(g.width, (bounds.width - 2 * m - 2 * s.width - Touches.entre - 2 * 12) / 2)
        touches[0].cadre = CGRect(x: m, y: y0, width: large, height: g.height)
        touches[1].cadre = CGRect(x: bounds.width - m - large, y: y0, width: large, height: g.height)
        let ys = y0 + (g.height - s.height) / 2
        touches[2].cadre = CGRect(x: bounds.midX - Touches.entre / 2 - s.width, y: ys, width: s.width, height: s.height)
        touches[3].cadre = CGRect(x: bounds.midX + Touches.entre / 2, y: ys, width: s.width, height: s.height)
        // La croix à gauche, X Y A B à droite (comme sur la console).
        let y1 = y0 + g.height + Touches.entre
        let c = Touches.cote, bras = (c / 3).rounded(), bout = (c - bras) / 2
        croix = CGRect(x: m, y: y1, width: c, height: c)
        touches[4].cadre = CGRect(x: m + bout, y: y1, width: bras, height: bout)
        touches[5].cadre = CGRect(x: m + bout, y: y1 + c - bout, width: bras, height: bout)
        touches[6].cadre = CGRect(x: m, y: y1 + bout, width: bout, height: bras)
        touches[7].cadre = CGRect(x: m + c - bout, y: y1 + bout, width: bout, height: bras)
        let d = Touches.bouton, e = Touches.ecart
        let cx = bounds.width - m - d / 2 - e, cy = y1 + c / 2
        for (i, (dx, dy)) in [(0, -e), (-e, 0), (e, 0), (0, e)].enumerated() {
            touches[8 + i].cadre = CGRect(x: cx + dx - d / 2, y: cy + dy - d / 2, width: d, height: d)
        }
        setNeedsDisplay()
    }

    // Le dessin

    private func tenue(_ i: Int) -> Bool {
        tenues & touches[i].masque != 0
    }

    /// Une touche de verre : son ombre, sa matière, la lumière sur son arête du haut. Tenue : elle éclaire.
    private func poser(_ ctx: CGContext, _ forme: CGPath, haut: CGFloat, bas: CGFloat, allumee: Bool) {
        let (r, v, b) = clair
        ctx.saveGState()
        if allumee {
            ctx.setShadow(offset: .zero, blur: 22, color: Touches.teinte(r, v, b, 0.55))
            ctx.setFillColor(Touches.teinte(r, v, b))
            ctx.addPath(forme)
            ctx.fillPath()
            ctx.setShadow(offset: .zero, blur: 4, color: Touches.teinte(r, v, b, 0.9))
        } else {
            ctx.setShadow(offset: CGSize(width: 0, height: 6), blur: 14, color: Touches.teinte(0, 0, 0, 0.45))
            ctx.setFillColor(Touches.teinte(0x1A, 0x1A, 0x22))
            ctx.addPath(forme)
            ctx.fillPath()
            ctx.setShadow(offset: CGSize(width: 0, height: 1), blur: 1.5, color: Touches.teinte(0, 0, 0, 0.7))
        }
        ctx.addPath(forme)
        ctx.fillPath()
        ctx.restoreGState()

        ctx.saveGState()
        ctx.addPath(forme)
        ctx.clip()
        if allumee {
            let m = { (c: CGFloat, vers: CGFloat, t: CGFloat) in c + (vers - c) * t }
            let matiere = Touches.degrade([Touches.teinte(m(r, 255, 0.32), m(v, 255, 0.32), m(b, 255, 0.32)), Touches.teinte(r, v, b),
                                           Touches.teinte(m(r, 0, 0.16), m(v, 0, 0.16), m(b, 0, 0.16))], [0, 0.5, 1])
            ctx.drawLinearGradient(matiere, start: CGPoint(x: 0, y: haut), end: CGPoint(x: 0, y: bas), options: [])
        } else {
            ctx.drawLinearGradient(Touches.verre, start: CGPoint(x: 0, y: haut), end: CGPoint(x: 0, y: bas), options: [])
        }
        // L'arête : un liseré très fin tout autour, et la lumière en haut.
        ctx.addPath(forme)
        ctx.setLineWidth(1)
        ctx.setStrokeColor(Touches.teinte(255, 255, 255, 0.07))
        ctx.strokePath()
        ctx.addPath(forme)
        ctx.setLineWidth(1.2)
        ctx.replacePathWithStrokedPath()
        ctx.clip()
        ctx.drawLinearGradient(Touches.reflet, start: CGPoint(x: 0, y: haut), end: CGPoint(x: 0, y: haut + (bas - haut) * 0.55), options: [])
        ctx.restoreGState()
    }

    private func ecrire(_ nom: String, dans cadre: CGRect, taille: CGFloat, couleur: UIColor, espace: CGFloat = 0) {
        let police = UIFont(name: "Inter-SemiBold", size: taille) ?? .systemFont(ofSize: taille, weight: .semibold)
        let attributs: [NSAttributedString.Key: Any] = [.font: police, .foregroundColor: couleur, .kern: espace]
        let t = nom as NSString
        let place = t.size(withAttributes: attributs)
        t.draw(at: CGPoint(x: cadre.midX - (place.width - espace) / 2, y: cadre.midY - place.height / 2), withAttributes: attributs)
    }

    /// La croix, d'une seule pièce : douze coins, ceux du dehors ronds, ceux du dedans à peine.
    private func formeCroix() -> CGPath {
        let c = croix, s = c.width, bras = (s / 3).rounded(), o = (s - bras) / 2
        let coins: [(CGFloat, CGFloat, CGFloat)] = [
            (o + bras, 0, 10), (o + bras, o, 5), (s, o, 10), (s, o + bras, 10), (o + bras, o + bras, 5), (o + bras, s, 10),
            (o, s, 10), (o, o + bras, 5), (0, o + bras, 10), (0, o, 10), (o, o, 5), (o, 0, 10),
        ]
        let chemin = CGMutablePath()
        chemin.move(to: CGPoint(x: c.minX + s / 2, y: c.minY))
        for (i, coin) in coins.enumerated() {
            let suivant = coins[(i + 1) % coins.count]
            chemin.addArc(tangent1End: CGPoint(x: c.minX + coin.0, y: c.minY + coin.1),
                          tangent2End: CGPoint(x: c.minX + suivant.0, y: c.minY + suivant.1), radius: coin.2)
        }
        chemin.closeSubpath()
        return chemin
    }

    private func chevron(_ ctx: CGContext, _ sens: Int, dans cadre: CGRect, _ couleur: CGColor) {
        // En haut, en bas, à gauche, à droite : dans un carré de 14.
        let points: [[(CGFloat, CGFloat)]] = [[(3, 9), (7, 5), (11, 9)], [(3, 5), (7, 9), (11, 5)], [(9, 3), (5, 7), (9, 11)], [(5, 3), (9, 7), (5, 11)]]
        let x = cadre.midX - 7, y = cadre.midY - 7
        ctx.setStrokeColor(couleur)
        ctx.setLineWidth(2)
        ctx.setLineCap(.round)
        ctx.setLineJoin(.round)
        ctx.addLines(between: points[sens].map { CGPoint(x: x + $0.0, y: y + $0.1) })
        ctx.strokePath()
    }

    override func draw(_ zone: CGRect) {
        guard let ctx = UIGraphicsGetCurrentContext() else { return }
        // La matière de la coque, et un filet de lumière sous les écrans.
        ctx.drawLinearGradient(Touches.fond, start: .zero, end: CGPoint(x: 0, y: bounds.height), options: [])
        ctx.setFillColor(Touches.teinte(255, 255, 255, 0.07))
        ctx.fill(CGRect(x: 0, y: 0, width: bounds.width, height: 0.5))

        let (r, v, b) = clair
        for i in 0..<Touches.premiereCroix {
            let t = touches[i], allumee = tenue(i)
            poser(ctx, CGPath(roundedRect: t.cadre, cornerWidth: t.cadre.height / 2, cornerHeight: t.cadre.height / 2, transform: nil),
                  haut: t.cadre.minY, bas: t.cadre.maxY, allumee: allumee)
            if i < 2 {
                ecrire(t.nom, dans: t.cadre, taille: 16, couleur: allumee ? Touches.encre : Touches.texte)
            } else {
                ecrire(t.nom, dans: t.cadre, taille: 10.5, couleur: allumee ? Touches.encre : Touches.gris, espace: 0.5)
            }
        }

        // La croix : une pièce, un creux au milieu ; un bras tenu s'éclaire.
        poser(ctx, formeCroix(), haut: croix.minY, bas: croix.maxY, allumee: false)
        let rayon = croix.width / 3 * 0.27
        ctx.saveGState()
        ctx.addEllipse(in: CGRect(x: croix.midX - rayon, y: croix.midY - rayon, width: 2 * rayon, height: 2 * rayon))
        ctx.clip()
        ctx.drawRadialGradient(Touches.creux, startCenter: CGPoint(x: croix.midX, y: croix.midY), startRadius: 0,
                               endCenter: CGPoint(x: croix.midX, y: croix.midY), endRadius: rayon, options: [])
        ctx.restoreGState()
        for i in Touches.premiereCroix..<Touches.premierBouton {
            let t = touches[i], allumee = tenue(i)
            if allumee {
                let lueur = Touches.degrade([Touches.teinte(r, v, b, 0.55), Touches.teinte(r, v, b, 0)], [0, 1])
                let centre = CGPoint(x: t.cadre.midX, y: t.cadre.midY)
                ctx.saveGState()
                ctx.clip(to: t.cadre)
                ctx.drawRadialGradient(lueur, startCenter: centre, startRadius: 0, endCenter: centre,
                                       endRadius: min(t.cadre.width, t.cadre.height) / 2, options: [])
                ctx.restoreGState()
            }
            chevron(ctx, i - Touches.premiereCroix, dans: t.cadre, allumee ? Touches.teinte(r, v, b) : Touches.gris.cgColor)
        }

        for i in Touches.premierBouton..<touches.count {
            let t = touches[i], allumee = tenue(i)
            poser(ctx, CGPath(ellipseIn: t.cadre, transform: nil), haut: t.cadre.minY, bas: t.cadre.maxY, allumee: allumee)
            ecrire(t.nom, dans: t.cadre, taille: 16, couleur: allumee ? Touches.encre : Touches.texte)
        }
    }
}
