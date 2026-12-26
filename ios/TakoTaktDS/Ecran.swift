// Un écran de la DS, redessiné à la définition de l'iPhone.
//
// La console garde ce que l'interface demande au dessin (liste.c) : des
// rectangles, des arrondis, des traits, des icônes, des textes, en pixels de
// la DS. Ici, cette liste est dessinée à la définition de l'iPhone (Inter en
// vecteurs, coins et traits exacts), avec ce que l'iPhone sait faire et pas la
// DS : ce qui est allumé éclaire (un dégradé, un halo), les surfaces prennent
// la lumière par le haut, les filets sont fins.
//
// Les règles sont celles des maquettes (outils/maquettes_iphone.py : lire() et
// la classe Ecran, rendu « lumière ») : un changement de l'un se reporte dans
// l'autre. Le net est dessiné ici (draw), seulement là où la liste a changé ;
// les halos sont des ombres que Core Animation floute et pose par-dessus.

import CoreText
import UIKit

/// Une teinte de la DS (15 bits), et ce qu'on en tire.
private struct Teinte {
    let r: CGFloat, v: CGFloat, b: CGFloat      // de 0 à 255

    init(_ c: UInt16) {
        func huit(_ x: UInt16) -> CGFloat { CGFloat(x << 3 | x >> 2) }
        r = huit(c & 31)
        v = huit((c >> 5) & 31)
        b = huit((c >> 10) & 31)
    }

    init(r: CGFloat, v: CGFloat, b: CGFloat) {
        self.r = r
        self.v = v
        self.b = b
    }

    static let blanc = Teinte(r: 255, v: 255, b: 255)
    static let noir = Teinte(r: 0, v: 0, b: 0)

    /// Une teinte vive : ce qui est allumé (l'accent, une piste, un état).
    var allumee: Bool { max(r, v, b) >= 0xB0 && max(r, v, b) - min(r, v, b) >= 0x38 }
    var lumiere: CGFloat { (0.2126 * r + 0.7152 * v + 0.0722 * b) / 255 }

    func vers(_ a: Teinte, _ t: CGFloat) -> Teinte {
        Teinte(r: r + (a.r - r) * t, v: v + (a.v - v) * t, b: b + (a.b - b) * t)
    }

    func couleur(_ alpha: CGFloat = 1) -> CGColor {
        CGColor(srgbRed: r / 255, green: v / 255, blue: b / 255, alpha: alpha)
    }
}

/// Les polices de l'interface : celles de outils/images.swift, à la taille de l'iPhone.
enum Polices {
    /// Taille en pixels de la DS, police, espace entre les lettres ; au rang de `police` dans la liste.
    static let toutes: [(taille: CGFloat, nom: String, espace: CGFloat)] = [
        (9, "Inter-Medium", 0), (11, "Inter-Medium", 0), (12, "Inter-SemiBold", 0), (16, "Inter-SemiBold", 0),
        (24, "Inter-Bold", 0), (9, "Inter-SemiBold", 0.5),
    ]

    /// Inter est dans l'app (outils/polices) : à enregistrer une fois, au lancement.
    static func enregistrer() {
        for nom in Set(toutes.map(\.nom)) {
            if let adresse = Bundle.main.url(forResource: nom, withExtension: "ttf") {
                CTFontManagerRegisterFontsForURL(adresse as CFURL, .process, nil)
            }
        }
    }

    static func police(_ nom: String, _ taille: CGFloat) -> CTFont {
        CTFontCreateWithName(nom as CFString, taille, nil)
    }
}

final class Ecran: UIView {
    static let largeur: CGFloat = 256, hauteur: CGFloat = 192

    /// Un élément prêt à dessiner, en pixels de la DS.
    private struct Forme {
        enum Sorte {
            case surface(rayon: CGFloat, relief: UInt16)
            case cadre(rayon: CGFloat)
            case pointilles
            case courbe([CGPoint], epaisseur: Int)
            case aire([CGPoint])
            case icone(Int)
            case potard(valeur: Int, origine: Int, vide: UInt16)
            case texte(String, police: Int, pose: Int)      // boite : sa gauche, sa ligne de base, sa largeur sur la DS
        }

        let sorte: Sorte
        let teinte: UInt16
        let boite: CGRect
        let decoupe: CGRect?        // nil : aucune
        let emprise: CGRect         // ce qu'il peut toucher : pour ne redessiner que ce qu'il faut
    }

    private struct CleTexte: Hashable {
        let texte: String
        let police: Int
        let teinte: UInt16
    }

    private struct CleHalo: Hashable {
        let teinte: UInt16
        let flou: Int       // en dixièmes de pixel de la DS
        let force: Int      // en centièmes
    }

    private let quel: Int32
    private let lab: Bool
    private var numero: UInt32 = 0
    private let elements = UnsafeMutablePointer<tako_element_t>.allocate(capacity: Int(TAKO_ELEMENTS_MAX))
    private let textes = UnsafeMutablePointer<CChar>.allocate(capacity: Int(TAKO_TEXTES_MAX))
    private var nb = 0
    private var blanc: UInt16 = 0
    private var formes: [Forme] = []

    private var echelle: CGFloat = 0                    // points par pixel de la DS
    private var polices: [CTFont] = []
    private var lignes: [CleTexte: (CTLine, CGFloat)] = [:]
    private var couleurs: [UInt16: CGColor] = [:]
    private var degrades: [UInt16: CGGradient] = [:]
    private var aretes: [UInt16: CGGradient] = [:]
    private static let espace = CGColorSpace(name: CGColorSpace.sRGB) ?? CGColorSpaceCreateDeviceRGB()
    private static let areteBlanche = CGGradient(
        colorsSpace: espace, colors: [Teinte.blanc.couleur(0.7), Teinte.blanc.couleur(0)] as CFArray, locations: [0, 1])!

    private let lueur = CALayer()
    private let masque = CAShapeLayer()
    private var halos: [CleHalo: CALayer] = [:]
    private var signatureHalos = 0

    /// 0 : l'écran du haut ; 1 : celui du bas. « lab » : ceux de TakoTakt Lab, sinon ceux de TakoTakt DS.
    init(quel: Int32, lab: Bool = false) {
        self.quel = quel
        self.lab = lab
        super.init(frame: .zero)
        isOpaque = true
        backgroundColor = .black
        isUserInteractionEnabled = false
        clearsContextBeforeDrawing = false
        masque.fillRule = .evenOdd
        masque.fillColor = UIColor.black.cgColor
        lueur.mask = masque
        layer.addSublayer(lueur)
    }

    required init?(coder: NSCoder) {
        fatalError("init(coder:) n'est pas utilisé")
    }

    deinit {
        elements.deallocate()
        textes.deallocate()
    }

    override func layoutSubviews() {
        super.layoutSubviews()
        let e = bounds.width / Ecran.largeur
        guard e > 0, e != echelle else { return }
        echelle = e
        polices = Polices.toutes.map { Polices.police($0.nom, $0.taille * e) }
        lignes.removeAll()
        CATransaction.begin()
        CATransaction.setDisableActions(true)
        lueur.frame = bounds
        masque.frame = bounds
        CATransaction.commit()
        signatureHalos = 0
        eclairer()
        setNeedsDisplay()
    }

    /// Prend la liste de la console si elle a changé, et redessine ce qui a changé ; rend l'état lu avec elle.
    func actualiser() -> tako_etat_t? {
        var etat = tako_etat_t()
        let n = lab ? lab_liste(quel, &numero, elements, TAKO_ELEMENTS_MAX, textes, TAKO_TEXTES_MAX, &etat)
                    : tako_liste(quel, &numero, elements, TAKO_ELEMENTS_MAX, textes, TAKO_TEXTES_MAX, &etat)
        guard n >= 0 else { return nil }
        nb = Int(n)
        blanc = etat.blanc
        preparer()
        let s = etat.sale
        if s.x0 < s.x1 && s.y0 < s.y1 && echelle > 0 {
            // De la marge : un texte en Inter n'a pas tout à fait la largeur de celui de la DS.
            let sale = CGRect(x: CGFloat(s.x0) - 2, y: CGFloat(s.y0) - 2,
                              width: CGFloat(s.x1 - s.x0) + 4, height: CGFloat(s.y1 - s.y0) + 4)
            let k = contentScaleFactor * echelle
            let x0 = (sale.minX * k).rounded(.down), y0 = (sale.minY * k).rounded(.down)
            let x1 = (sale.maxX * k).rounded(.up), y1 = (sale.maxY * k).rounded(.up)
            setNeedsDisplay(CGRect(x: x0, y: y0, width: x1 - x0, height: y1 - y0)
                .applying(CGAffineTransform(scaleX: 1 / contentScaleFactor, y: 1 / contentScaleFactor)))
        }
        eclairer()
        return etat
    }

    // MARK: - De la liste aux formes

    private static func decoupe(_ el: tako_element_t) -> CGRect {
        CGRect(x: Int(el.cx0), y: Int(el.cy0), width: Int(el.cx1) - Int(el.cx0), height: Int(el.cy1) - Int(el.cy0))
    }

    /// La découpe d'un élément, s'il en faut une : nil quand elle contient sa boîte.
    private static func decoupe(_ el: tako_element_t, autour boite: CGRect) -> CGRect? {
        let d = decoupe(el)
        return d.contains(boite) ? nil : d
    }

    private static func memeDecoupe(_ a: tako_element_t, _ b: tako_element_t) -> Bool {
        a.cx0 == b.cx0 && a.cy0 == b.cy0 && a.cx1 == b.cx1 && a.cy1 == b.cy1
    }

    private static func borne(_ emprise: CGRect, _ decoupe: CGRect?) -> CGRect {
        decoupe.map { emprise.intersection($0) } ?? emprise
    }

    /// La liste devient des formes. Le filet clair posé en haut d'un arrondi devient son relief ; les traits
    /// qui se suivent, une courbe ; des colonnes voisines, une surface (sous une courbe, la DS la remplit
    /// colonne par colonne, entre deux traits de la courbe).
    private func preparer() {
        var f: [Forme] = []
        f.reserveCapacity(nb)
        var attente: [(Int, Int, Int, Int)] = []        // des traits de même teinte et de même découpe
        var premier = tako_element_t()                  // le premier d'entre eux
        var arrondi: (rang: Int, x: Int, y: Int, l: Int, r: Int)?   // le dernier posé, si c'est un arrondi

        func vider() {
            if !attente.isEmpty {
                Ecran.traits(attente, premier, &f)
                attente.removeAll(keepingCapacity: true)
                arrondi = nil
            }
        }
        func trait(_ el: tako_element_t) {
            if !attente.isEmpty && (el.c != premier.c || !Ecran.memeDecoupe(el, premier)) {
                vider()
            }
            if attente.isEmpty {
                premier = el
            }
            attente.append((Int(el.x), Int(el.y), Int(el.l), Int(el.h)))
        }

        var i = 0
        while i < nb {
            let el = elements[i]
            let op = Int(el.op)
            let x = Int(el.x), y = Int(el.y), l = Int(el.l), h = Int(el.h)
            if op == Int(TAKO_E_LIGNE) {
                trait(el)
                i += 1
                continue
            }
            let boite = CGRect(x: x, y: y, width: l, height: h)
            if op == Int(TAKO_E_RECT) && l == 1 {
                // Des colonnes voisines, des traits entre elles : une surface, puis ces traits.
                var colonnes: [(Int, Int, Int)] = []
                var entre: [tako_element_t] = []
                var j = i
                while j < nb {
                    let e = elements[j]
                    guard Ecran.memeDecoupe(e, el) else { break }
                    if Int(e.op) == Int(TAKO_E_LIGNE) {
                        entre.append(e)
                    } else if Int(e.op) == Int(TAKO_E_RECT) && e.l == 1 && e.c == el.c && Int(e.x) == x + colonnes.count {
                        colonnes.append((Int(e.x), Int(e.y), Int(e.y) + Int(e.h) - 1))
                    } else {
                        break
                    }
                    j += 1
                }
                if colonnes.count >= 3 {
                    vider()
                    f.append(Ecran.aire(Ecran.polygone(colonnes), el))
                    entre.forEach(trait)
                    arrondi = nil
                    i = j
                    continue
                }
            }
            vider()
            if op == Int(TAKO_E_RECT) && h == 1, let a = arrondi,
               x == a.x + a.r && y == a.y && l == a.l - 2 * a.r {
                // Le filet de relief d'un arrondi : sa lumière.
                let avant = f[a.rang]
                if case .surface(let rayon, _) = avant.sorte {
                    f[a.rang] = Forme(sorte: .surface(rayon: rayon, relief: el.c), teinte: avant.teinte,
                                      boite: avant.boite, decoupe: avant.decoupe, emprise: avant.emprise)
                }
                arrondi = nil
                i += 1
                continue
            }
            arrondi = nil
            let d = Ecran.decoupe(el, autour: boite)
            let emprise = Ecran.borne(boite, d)
            var r = min(Int(el.rayon), 8, h / 2)
            switch op {
            case Int(TAKO_E_RECT):
                f.append(Forme(sorte: .surface(rayon: 0, relief: 0), teinte: el.c, boite: boite, decoupe: d, emprise: emprise))
            case Int(TAKO_E_ARRONDI), Int(TAKO_E_PANNEAU):
                r = min(r, l / 2)
                if op == Int(TAKO_E_ARRONDI) && r > 0 {
                    arrondi = (f.count, x, y, l, r)
                }
                f.append(Forme(sorte: .surface(rayon: CGFloat(max(r, 0)), relief: op == Int(TAKO_E_PANNEAU) ? el.c2 : 0),
                               teinte: el.c, boite: boite, decoupe: d, emprise: emprise))
            case Int(TAKO_E_CADRE):
                f.append(Forme(sorte: .cadre(rayon: CGFloat(max(r, 0))), teinte: el.c, boite: boite, decoupe: d, emprise: emprise))
            case Int(TAKO_E_POINTILLES):
                f.append(Forme(sorte: .pointilles, teinte: el.c, boite: boite, decoupe: d, emprise: emprise))
            case Int(TAKO_E_ICONE):
                f.append(Forme(sorte: .icone(Int(el.a)), teinte: el.c, boite: boite, decoupe: d, emprise: emprise))
            case Int(TAKO_E_POTARD):
                f.append(Forme(sorte: .potard(valeur: Int(el.a), origine: Int(el.b), vide: el.c2), teinte: el.c,
                               boite: boite, decoupe: d, emprise: emprise))
            case Int(TAKO_E_TEXTE):
                let police = min(Int(el.police), Polices.toutes.count - 1)
                let taille = Polices.toutes[police].taille
                let sur = CGRect(x: CGFloat(x), y: CGFloat(y) - taille, width: CGFloat(l), height: taille + 3)
                let dt = Ecran.decoupe(el, autour: sur)
                // De la marge : une lettre dépasse, et Inter en vecteurs n'a pas la largeur de celle de la DS.
                let large = sur.insetBy(dx: -6 - sur.width * 0.1, dy: -5)
                let chaine = String(cString: textes + Int(UInt16(bitPattern: el.a)))
                f.append(Forme(sorte: .texte(chaine, police: police, pose: Int(el.pose)), teinte: el.c,
                               boite: CGRect(x: x, y: y, width: l, height: 0), decoupe: dt, emprise: Ecran.borne(large, dt)))
            default:
                break
            }
            i += 1
        }
        vider()
        formes = f
    }

    /// Des colonnes voisines (x, haut, bas compris) : leur contour, d'un milieu de colonne à l'autre.
    private static func polygone(_ colonnes: [(Int, Int, Int)]) -> [CGPoint] {
        guard let a = colonnes.first, let z = colonnes.last else { return [] }
        var p = [CGPoint(x: CGFloat(a.0), y: CGFloat(a.1))]
        p += colonnes.map { CGPoint(x: CGFloat($0.0) + 0.5, y: CGFloat($0.1)) }
        p += [CGPoint(x: CGFloat(z.0 + 1), y: CGFloat(z.1)), CGPoint(x: CGFloat(z.0 + 1), y: CGFloat(z.2 + 1))]
        p += colonnes.reversed().map { CGPoint(x: CGFloat($0.0) + 0.5, y: CGFloat($0.2 + 1)) }
        p.append(CGPoint(x: CGFloat(a.0), y: CGFloat(a.2 + 1)))
        return p
    }

    private static func autour(_ points: [CGPoint], marge: CGFloat) -> CGRect {
        var r = CGRect.null
        for p in points {
            r = r.union(CGRect(x: p.x, y: p.y, width: 0, height: 0))
        }
        return r.insetBy(dx: -marge, dy: -marge)
    }

    private static func aire(_ points: [CGPoint], _ el: tako_element_t) -> Forme {
        let boite = autour(points, marge: 0)
        let d = decoupe(el, autour: boite)
        return Forme(sorte: .aire(points), teinte: el.c, boite: boite, decoupe: d, emprise: borne(boite.insetBy(dx: -1, dy: -1), d))
    }

    /// Une suite de traits d'une même teinte : une courbe (épaisse si elle est dessinée deux fois, décalée
    /// d'un pixel), ou une surface (des colonnes).
    private static func traits(_ s: [(Int, Int, Int, Int)], _ el: tako_element_t, _ f: inout [Forme]) {
        var k = 0
        while k < s.count {
            let (x0, y0, x1, y1) = s[k]
            if x0 == x1 {
                var colonnes = [(x0, min(y0, y1), max(y0, y1))]
                var m = k + 1
                while m < s.count, s[m].0 == s[m].2, s[m].0 == colonnes[colonnes.count - 1].0 + 1 {
                    colonnes.append((s[m].0, min(s[m].1, s[m].3), max(s[m].1, s[m].3)))
                    m += 1
                }
                if colonnes.count >= 3 {
                    f.append(aire(polygone(colonnes), el))
                    k = m
                    continue
                }
            }
            var points: [(Int, Int)] = []
            var epaisseur = 1
            while k < s.count {
                let a = s[k]
                var double = false
                if k + 1 < s.count {
                    let b = s[k + 1]
                    double = b == (a.0 + 1, a.1, a.2 + 1, a.3) || b == (a.0, a.1 + 1, a.2, a.3 + 1)
                }
                if let dernier = points.last, double != (epaisseur == 2) || (a.0, a.1) != dernier {
                    break
                }
                epaisseur = double ? 2 : 1
                if points.isEmpty {
                    points.append((a.0, a.1))
                }
                points.append((a.2, a.3))
                k += double ? 2 : 1
            }
            if epaisseur == 1 && points.count == 2 && (points[0].0 == points[1].0 || points[0].1 == points[1].1) {
                // Un trait droit : les pixels qu'il couvre, comme un rectangle (ses bords tombent juste).
                let boite = CGRect(x: min(points[0].0, points[1].0), y: min(points[0].1, points[1].1),
                                   width: abs(points[1].0 - points[0].0) + 1, height: abs(points[1].1 - points[0].1) + 1)
                let d = decoupe(el, autour: boite)
                f.append(Forme(sorte: .surface(rayon: 0, relief: 0), teinte: el.c, boite: boite, decoupe: d, emprise: borne(boite, d)))
                continue
            }
            let milieu: CGFloat = epaisseur == 2 ? 1 : 0.5
            let courbe = points.map { CGPoint(x: CGFloat($0.0) + milieu, y: CGFloat($0.1) + milieu) }
            let boite = autour(courbe, marge: 0)
            let d = decoupe(el, autour: boite.insetBy(dx: -1, dy: -1))
            f.append(Forme(sorte: .courbe(courbe, epaisseur: epaisseur), teinte: el.c, boite: boite, decoupe: d,
                           emprise: borne(boite.insetBy(dx: -2, dy: -2), d)))
        }
    }

    // MARK: - Le dessin

    /// Des pixels de la DS aux points, sur un pixel de l'iPhone : les bords tombent juste.
    private func p(_ v: CGFloat) -> CGFloat {
        (v * echelle * contentScaleFactor).rounded() / contentScaleFactor
    }

    private func rect(_ b: CGRect) -> CGRect {
        let x0 = p(b.minX), y0 = p(b.minY)
        return CGRect(x: x0, y: y0, width: p(b.maxX) - x0, height: p(b.maxY) - y0)
    }

    private func couleur(_ c: UInt16) -> CGColor {
        if let deja = couleurs[c] { return deja }
        let n = Teinte(c).couleur()
        couleurs[c] = n
        return n
    }

    /// Une surface allumée : plus claire en haut, plus dense en bas.
    private func degrade(_ c: UInt16) -> CGGradient {
        if let deja = degrades[c] { return deja }
        let t = Teinte(c)
        let n = CGGradient(colorsSpace: Ecran.espace,
                           colors: [t.vers(.blanc, 0.32).couleur(), t.couleur(), t.vers(.noir, 0.16).couleur()] as CFArray,
                           locations: [0, 0.5, 1])!
        degrades[c] = n
        return n
    }

    /// La lumière sur l'arête du haut d'une surface sombre : la teinte de son relief, qui s'éteint en descendant.
    private func arete(_ relief: UInt16) -> CGGradient {
        if let deja = aretes[relief] { return deja }
        let t = Teinte(relief).vers(.blanc, 0.25)
        let n = CGGradient(colorsSpace: Ecran.espace, colors: [t.couleur(1), t.couleur(0)] as CFArray, locations: [0, 1])!
        aretes[relief] = n
        return n
    }

    private func arrondi(_ r: CGRect, _ rayon: CGFloat) -> CGPath {
        let rr = max(0, min(rayon, r.width / 2, r.height / 2))
        return rr > 0.01 ? CGPath(roundedRect: r, cornerWidth: rr, cornerHeight: rr, transform: nil) : CGPath(rect: r, transform: nil)
    }

    /// Un contour qui s'éteint en descendant : la lumière prise par le haut.
    private func eclairerArete(_ ctx: CGContext, _ r: CGRect, rayon: CGFloat, retrait: CGFloat, epaisseur: CGFloat,
                               _ lumiere: CGGradient) {
        let b = r.insetBy(dx: retrait, dy: retrait)
        guard b.width > epaisseur, b.height > epaisseur else { return }
        ctx.saveGState()
        ctx.addPath(arrondi(b, rayon - retrait))
        ctx.setLineWidth(epaisseur)
        ctx.replacePathWithStrokedPath()
        ctx.clip()
        ctx.drawLinearGradient(lumiere, start: CGPoint(x: 0, y: r.minY), end: CGPoint(x: 0, y: r.minY + 0.6 * r.height), options: [])
        ctx.restoreGState()
    }

    private func ligne(_ texte: String, _ police: Int, _ teinte: UInt16) -> (CTLine, CGFloat) {
        let cle = CleTexte(texte: texte, police: police, teinte: teinte)
        if let deja = lignes[cle] { return deja }
        if lignes.count > 1500 {
            lignes.removeAll(keepingCapacity: true)
        }
        var attributs: [NSAttributedString.Key: Any] = [
            NSAttributedString.Key(kCTFontAttributeName as String): polices[police],
            NSAttributedString.Key(kCTForegroundColorAttributeName as String): couleur(teinte),
        ]
        let espace = Polices.toutes[police].espace
        if espace > 0 {
            attributs[NSAttributedString.Key(kCTKernAttributeName as String)] = espace * echelle
        }
        let l = CTLineCreateWithAttributedString(NSAttributedString(string: texte, attributes: attributs))
        let n = (l, CGFloat(CTLineGetTypographicBounds(l, nil, nil, nil)))
        lignes[cle] = n
        return n
    }

    /// L'arc d'un potentiomètre, de v0 à v1 (0 à 254) : 270°, ouvert en bas.
    private func arc(_ boite: CGRect, _ v0: Int, _ v1: Int) -> CGPath {
        let chemin = CGMutablePath()
        func angle(_ v: Int) -> CGFloat { (-225 + 270 * CGFloat(v) / 254) * .pi / 180 }
        chemin.addArc(center: CGPoint(x: (boite.minX + 12) * echelle, y: (boite.minY + 12) * echelle), radius: 9.3 * echelle,
                      startAngle: angle(v0), endAngle: angle(v1), clockwise: false)
        return chemin
    }

    private func plage(_ valeur: Int, _ origine: Int) -> (Int, Int) {
        var bas = min(valeur, origine), haut = max(valeur, origine)
        if haut - bas < 4 {
            bas = max(0, bas - 2)
            haut = min(254, haut + 2)
        }
        return (bas, haut)
    }

    private func trace(_ points: [CGPoint]) -> CGPath {
        let chemin = CGMutablePath()
        chemin.addLines(between: points.map { CGPoint(x: $0.x * echelle, y: $0.y * echelle) })
        return chemin
    }

    /// L'épaisseur d'une courbe, en points.
    private func epaisseur(_ points: [CGPoint], _ e: Int, _ t: Teinte) -> CGFloat {
        (e == 2 ? 1.5 : (t.lumiere < 0.3 && points.count == 2 ? 0.75 : 1)) * echelle
    }

    override func draw(_ zone: CGRect) {
        guard let ctx = UIGraphicsGetCurrentContext(), echelle > 0 else { return }
        let s = echelle, k = contentScaleFactor
        let sale = CGRect(x: zone.minX / s - 1, y: zone.minY / s - 1, width: zone.width / s + 2, height: zone.height / s + 2)
        var decoupe: CGRect?
        ctx.saveGState()
        for f in formes where f.emprise.intersects(sale) {
            if f.decoupe != decoupe {
                ctx.restoreGState()
                ctx.saveGState()
                if let d = f.decoupe {
                    ctx.clip(to: rect(d))
                }
                decoupe = f.decoupe
            }
            let t = Teinte(f.teinte)
            switch f.sorte {
            case .surface(let rayon, let relief):
                let r = rect(f.boite)
                let l = f.boite.width, h = f.boite.height, petit = min(l, h)
                let vif = t.allumee || f.teinte == blanc
                if !vif && rayon == 0 && t.lumiere < 0.3 && ((h == 1 && l >= 12) || (l == 1 && h >= 12)) {
                    // Un filet sombre : fin, au milieu de son pixel de la DS.
                    let fin = max(1, (0.5 * s * k).rounded()) / k
                    ctx.setFillColor(couleur(f.teinte))
                    if h == 1 {
                        ctx.fill(CGRect(x: r.minX, y: r.minY + ((r.height - fin) * k / 2).rounded(.down) / k, width: r.width, height: fin))
                    } else {
                        ctx.fill(CGRect(x: r.minX + ((r.width - fin) * k / 2).rounded(.down) / k, y: r.minY, width: fin, height: r.height))
                    }
                    continue
                }
                let chemin = arrondi(r, rayon * s)
                if vif && h >= 5 && l >= 4 {
                    ctx.saveGState()
                    ctx.addPath(chemin)
                    ctx.clip()
                    ctx.drawLinearGradient(degrade(f.teinte), start: CGPoint(x: 0, y: r.minY), end: CGPoint(x: 0, y: r.maxY), options: [])
                    ctx.restoreGState()
                } else {
                    ctx.setFillColor(couleur(f.teinte))
                    ctx.addPath(chemin)
                    ctx.fillPath()
                }
                if vif {
                    if petit >= 9 {
                        eclairerArete(ctx, r, rayon: rayon * s, retrait: 0.3 * s, epaisseur: 0.6 * s, Ecran.areteBlanche)
                    }
                } else if relief != 0 && petit >= 6 {
                    eclairerArete(ctx, r, rayon: rayon * s, retrait: 0.25 * s, epaisseur: 0.5 * s, arete(relief))
                }
            case .cadre(let rayon):
                let r = rect(f.boite), e = max(1 / k, p(1))
                ctx.setStrokeColor(couleur(f.teinte))
                ctx.setLineWidth(e)
                ctx.addPath(arrondi(r.insetBy(dx: e / 2, dy: e / 2), rayon * s - e / 2))
                ctx.strokePath()
            case .pointilles:
                let r = rect(f.boite), e = max(1 / k, p(1))
                ctx.saveGState()
                ctx.setStrokeColor(couleur(f.teinte))
                ctx.setLineWidth(e)
                ctx.setLineDash(phase: 0.5 * s, lengths: [2 * s, 2 * s])
                ctx.addPath(arrondi(r.insetBy(dx: e / 2, dy: e / 2), 1.5 * s))
                ctx.strokePath()
                ctx.restoreGState()
            case .courbe(let points, let e):
                ctx.setStrokeColor(couleur(f.teinte))
                ctx.setLineWidth(epaisseur(points, e, t))
                ctx.setLineCap(e == 2 ? .round : .square)
                ctx.setLineJoin(.round)
                ctx.addPath(trace(points))
                ctx.strokePath()
            case .aire(let points):
                ctx.setFillColor(couleur(f.teinte))
                ctx.addPath(trace(points))
                ctx.closePath()
                ctx.fillPath()
            case .icone(let n):
                guard n >= 0 && n < Icones.icones.count else { continue }
                let cote = f.boite.width * s
                ctx.saveGState()
                ctx.translateBy(x: f.boite.minX * s, y: f.boite.minY * s + cote)
                ctx.scaleBy(x: cote / Icones.T, y: -cote / Icones.T)
                ctx.setFillColor(couleur(f.teinte))
                ctx.setStrokeColor(couleur(f.teinte))
                Icones.icones[n].2(ctx)
                ctx.restoreGState()
            case .potard(let valeur, let origine, let vide):
                let (bas, haut) = plage(valeur, origine)
                ctx.setLineWidth(2.6 * s)
                ctx.setLineCap(.round)
                ctx.setStrokeColor(couleur(vide))
                ctx.addPath(arc(f.boite, 0, 254))
                ctx.strokePath()
                ctx.setStrokeColor(couleur(f.teinte))
                ctx.addPath(arc(f.boite, bas, haut))
                ctx.strokePath()
            case .texte(let texte, let police, let pose):
                let (l, large) = ligne(texte, police, f.teinte)
                var x = f.boite.minX * s
                if pose == Int(TAKO_CENTRE) {
                    x += (f.boite.width * s - large) / 2
                } else if pose == Int(TAKO_A_DROITE) {
                    x += f.boite.width * s - large
                }
                ctx.textMatrix = CGAffineTransform(scaleX: 1, y: -1)
                ctx.textPosition = CGPoint(x: x, y: p(f.boite.minY))
                CTLineDraw(l, ctx)
            }
        }
        ctx.restoreGState()
    }

    // MARK: - La lumière

    /// Ce qui est allumé éclaire autour : une ombre de sa teinte, floue, par-dessus le net. Les grandes
    /// surfaces allumées sont percées dans la lumière : elle ne voile pas ce qu'elles portent. (Les icônes
    /// allumées n'éclairent pas ici ; dans les maquettes, si.)
    private func eclairer() {
        guard echelle > 0 else { return }
        let s = echelle
        var chemins: [CleHalo: CGMutablePath] = [:]
        let trous = CGMutablePath()
        var percee = false
        var signature = Hasher()

        func ajouter(_ chemin: CGPath, _ f: Forme, flou: CGFloat, force: CGFloat) {
            var c = chemin
            if let d = f.decoupe {
                c = chemin.intersection(CGPath(rect: rect(d), transform: nil))
            }
            let cle = CleHalo(teinte: f.teinte, flou: Int(flou * 10), force: Int(force * 100))
            let ensemble: CGMutablePath
            if let deja = chemins[cle] {
                ensemble = deja
            } else {
                ensemble = CGMutablePath()
                chemins[cle] = ensemble
            }
            ensemble.addPath(c)
            signature.combine(cle)
            signature.combine(f.boite.minX)
            signature.combine(f.boite.minY)
            signature.combine(f.boite.width)
            signature.combine(f.boite.height)
            signature.combine(f.decoupe?.minX)
            signature.combine(f.decoupe?.width)
            signature.combine(f.decoupe?.minY)
            signature.combine(f.decoupe?.height)
        }

        for f in formes {
            let t = Teinte(f.teinte)
            switch f.sorte {
            case .surface(let rayon, _):
                let estBlanc = f.teinte == blanc
                guard t.allumee || estBlanc else { continue }
                let l = f.boite.width, h = f.boite.height, petit = min(l, h)
                if !t.allumee && rayon == 0 && ((h == 1 && l >= 12) || (l == 1 && h >= 12)) && t.lumiere < 0.3 { continue }
                let chemin = arrondi(rect(f.boite), rayon * s)
                if estBlanc && l * h > 260 {
                    ajouter(chemin, f, flou: 5, force: 0.22)         // une grande surface blanche : un halo discret
                } else if petit <= 3 {
                    ajouter(chemin, f, flou: 1.4, force: 0.95)
                } else if petit <= 8 {
                    ajouter(chemin, f, flou: 2.4, force: 0.8)
                } else if petit <= 30 {
                    ajouter(chemin, f, flou: 4, force: 0.6)
                } else {
                    ajouter(chemin, f, flou: 6, force: 0.5)
                }
                if petit >= 9 {
                    trous.addPath(f.decoupe.map { chemin.intersection(CGPath(rect: rect($0), transform: nil)) } ?? chemin)
                    percee = true
                }
            case .cadre(let rayon):
                guard t.allumee || f.teinte == blanc else { continue }
                let e = max(1 / contentScaleFactor, p(1))
                let contour = arrondi(rect(f.boite).insetBy(dx: e / 2, dy: e / 2), rayon * s - e / 2)
                ajouter(contour.copy(strokingWithWidth: e, lineCap: .butt, lineJoin: .miter, miterLimit: 10), f, flou: 2.4, force: 0.7)
            case .courbe(let points, let e):
                guard t.allumee, e == 2 else { continue }
                ajouter(trace(points).copy(strokingWithWidth: epaisseur(points, e, t), lineCap: .round, lineJoin: .round, miterLimit: 10),
                        f, flou: 2.4, force: 0.8)
            case .potard(let valeur, let origine, _):
                guard t.allumee else { continue }
                let (bas, haut) = plage(valeur, origine)
                ajouter(arc(f.boite, bas, haut).copy(strokingWithWidth: 2.6 * s, lineCap: .round, lineJoin: .round, miterLimit: 10),
                        f, flou: 2.4, force: 0.8)
            default:
                continue
            }
        }

        let nouvelle = signature.finalize()
        guard nouvelle != signatureHalos else { return }
        signatureHalos = nouvelle
        CATransaction.begin()
        CATransaction.setDisableActions(true)
        for (cle, couche) in halos where chemins[cle] == nil {
            couche.removeFromSuperlayer()
            halos[cle] = nil
        }
        for (cle, chemin) in chemins {
            let couche: CALayer
            if let deja = halos[cle] {
                couche = deja
            } else {
                couche = CALayer()
                couche.shadowColor = couleur(cle.teinte)
                couche.shadowOffset = .zero
                couche.shadowOpacity = Float(cle.force) / 100
                halos[cle] = couche
                lueur.addSublayer(couche)
            }
            couche.frame = lueur.bounds
            couche.shadowRadius = CGFloat(cle.flou) / 10 * s
            couche.shadowPath = chemin
        }
        // La lumière déborde de l'écran (sur l'autre écran, sur les touches) ; elle ne voile pas les
        // grandes surfaces allumées.
        let visible = CGMutablePath()
        visible.addRect(bounds.insetBy(dx: -60, dy: -60))
        if percee {
            visible.addPath(trous.normalized(using: .winding))
        }
        masque.path = visible
        CATransaction.commit()
    }
}
