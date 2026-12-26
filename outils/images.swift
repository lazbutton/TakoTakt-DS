// TakoTakt DS : fabrique source/ds/images.c et images.h.
//
//   swift outils/images.swift [dossier-aperçu]
//
// Rastérise la police Inter (outils/polices, licence OFL) en plusieurs tailles,
// alpha sur 16 niveaux (et une « capitale » espacée, pour les titres de
// groupe en majuscules) ; dessine les icônes, l'anneau des potentiomètres et
// les coins arrondis. Avec un dossier, écrit aussi un aperçu PNG (×3).
// Écrit aussi ios/TakoTaktDS/Icones.swift : les mêmes icônes, pour l'app
// iPhone qui les redessine en vecteurs.

import CoreGraphics
import CoreText
import Foundation
import ImageIO
import UniformTypeIdentifiers

let ici = URL(fileURLWithPath: CommandLine.arguments[0]).deletingLastPathComponent()
let racine = ici.deletingLastPathComponent()
let sortieC = racine.appendingPathComponent("source/ds/images.c")
let sortieH = racine.appendingPathComponent("source/ds/images.h")
let apercu: URL? = CommandLine.arguments.count > 1 ? URL(fileURLWithPath: CommandLine.arguments[1]) : nil

// Alpha 0…255 vers 0…15, un peu renforcé : du texte clair sur fond sombre
// paraît sinon trop maigre à cette taille.
func quantifier(_ a: UInt8) -> UInt8 {
    let x = pow(Double(a) / 255.0, 0.8)
    return UInt8(min(15, max(0, Int((x * 15.0).rounded()))))
}

func contexte(_ l: Int, _ h: Int) -> CGContext {
    let c = CGContext(data: nil, width: l, height: h, bitsPerComponent: 8, bytesPerRow: l,
                      space: CGColorSpaceCreateDeviceGray(), bitmapInfo: CGImageAlphaInfo.none.rawValue)!
    c.setFillColor(gray: 0, alpha: 1)
    c.fill(CGRect(x: 0, y: 0, width: l, height: h))
    c.setFillColor(gray: 1, alpha: 1)
    c.setStrokeColor(gray: 1, alpha: 1)
    c.setShouldAntialias(true)
    c.setAllowsFontSmoothing(false)
    c.setShouldSmoothFonts(false)
    c.setAllowsFontSubpixelPositioning(false)
    c.setShouldSubpixelPositionFonts(false)
    c.setAllowsFontSubpixelQuantization(false)
    return c
}

// Les pixels d'un contexte, la rangée 0 en haut.
func pixels(_ c: CGContext) -> [[UInt8]] {
    let l = c.width, h = c.height
    let p = c.data!.bindMemory(to: UInt8.self, capacity: l * h)
    return (0..<h).map { y in (0..<l).map { x in p[y * l + x] } }
}

// 4 bits par pixel, deux par octet, rangées complètes.
func emballer(_ px: [[UInt8]]) -> [UInt8] {
    var o: [UInt8] = []
    for r in px {
        var i = 0
        while i < r.count {
            let a = quantifier(r[i])
            let b = i + 1 < r.count ? quantifier(r[i + 1]) : 0
            o.append(a | (b << 4))
            i += 2
        }
    }
    return o
}

// Police

struct Glyphe { var x = 0, y = 0, l = 0, h = 0, avance = 0, debut = 0 }

// Les majuscules accentuées après les autres : les rangs d'avant ne bougent pas.
let extras: [Character] = Array("éèêëàâäçôöûùüîïÉÈÊÀÂÇÔœŒ«»‹›°·…–—’→♯♭×ÛÙÜÎÏË")

func chargerPolice(_ fichier: String, _ taille: CGFloat) -> CTFont {
    let url = racine.appendingPathComponent("outils/polices/\(fichier)") as CFURL
    let d = (CTFontManagerCreateFontDescriptorsFromURL(url) as! [CTFontDescriptor])[0]
    return CTFontCreateWithFontDescriptor(d, taille, nil)
}

var sourceC = """
// TakoTakt DS : images (police Inter, icônes, potentiomètre, coins).
// Fabriqué par outils/images.swift, ne pas modifier.
// Police Inter : SIL Open Font License 1.1 (outils/polices/Inter-LICENSE-OFL.txt).

#include "images.h"


"""

var apercus: [(String, [[UInt8]])] = []

// espace : ajouté à l'avance de chaque caractère (avant l'arrondi au pixel).
func police(_ nom: String, _ fichier: String, _ taille: CGFloat, espace: CGFloat = 0) {
    let f = chargerPolice(fichier, taille)
    let asc = Int(ceil(CTFontGetAscent(f)))
    let desc = Int(ceil(CTFontGetDescent(f)))
    var caracteres: [Character] = (32...126).map { Character(UnicodeScalar($0)!) }
    caracteres += extras
    var glyphes: [Glyphe] = []
    var octets: [UInt8] = []
    var ligne: [[UInt8]] = Array(repeating: [], count: asc + desc + 2)

    for ch in caracteres {
        var u = Array(String(ch).utf16)
        var g = [CGGlyph](repeating: 0, count: u.count)
        let trouve = CTFontGetGlyphsForCharacters(f, &u, &g, u.count)
        if !trouve || g[0] == 0 {
            // Absent de la police : on reprend le point d'interrogation.
            glyphes.append(glyphes[Int(Character("?").asciiValue!) - 32])
            continue
        }
        var adv = CGSize.zero
        CTFontGetAdvancesForGlyphs(f, .horizontal, &g, &adv, 1)
        let b = CTFontGetBoundingRectsForGlyphs(f, .horizontal, &g, nil, 1)
        let l = Int(ceil(b.maxX) - floor(b.minX)) + 2
        let h = Int(ceil(b.maxY) - floor(b.minY)) + 2
        var gl = Glyphe()
        gl.avance = Int((adv.width + espace).rounded())
        if ch == " " || l <= 2 || h <= 2 {
            gl.debut = octets.count
            glyphes.append(gl)
            continue
        }
        let c = contexte(l, h)
        var pos = CGPoint(x: -floor(b.minX) + 1, y: -floor(b.minY) + 1)
        CTFontDrawGlyphs(f, &g, &pos, 1, c)
        var px = pixels(c)
        // Rogner les bords vides
        var haut = 0, bas = h - 1, gauche = 0, droite = l - 1
        while haut < bas && px[haut].allSatisfy({ $0 == 0 }) { haut += 1 }
        while bas > haut && px[bas].allSatisfy({ $0 == 0 }) { bas -= 1 }
        while gauche < droite && px.allSatisfy({ $0[gauche] == 0 }) { gauche += 1 }
        while droite > gauche && px.allSatisfy({ $0[droite] == 0 }) { droite -= 1 }
        px = Array(px[haut...bas]).map { Array($0[gauche...droite]) }
        // Ligne de base dans le bitmap : rangée h − pos.y
        let base = h - Int(pos.y)
        gl.x = Int(floor(b.minX)) - 1 + gauche
        gl.y = base - haut          // du sommet du glyphe à la ligne de base
        gl.l = droite - gauche + 1
        gl.h = bas - haut + 1
        gl.debut = octets.count
        octets += emballer(px)
        glyphes.append(gl)
    }

    // Aperçu : la chaîne de démonstration
    let essai = "Synthé DS · Lam7 Do#m7b5 Ré♭ 120,0 BPM ▶ Écho Vélo. Durée 100 % «Pas» →"
    var stylo = 1
    for _ in ligne.indices { }
    var lignes = Array(repeating: Array(repeating: UInt8(0), count: 600), count: asc + desc + 4)
    for ch in essai {
        var k: Int
        if let a = ch.asciiValue, a >= 32, a < 127 { k = Int(a) - 32 }
        else if let i = extras.firstIndex(of: ch) { k = 95 + i }
        else { k = Int(Character("?").asciiValue!) - 32 }
        let gl = glyphes[k]
        let p = octets
        for yy in 0..<gl.h {
            for xx in 0..<gl.l {
                let o = p[gl.debut + yy * ((gl.l + 1) / 2) + xx / 2]
                let a = xx % 2 == 0 ? o & 15 : o >> 4
                let X = stylo + gl.x + xx, Y = asc + 2 - gl.y + yy
                if X >= 0 && X < 600 && Y >= 0 && Y < lignes.count {
                    lignes[Y][X] = max(lignes[Y][X], a * 17)
                }
            }
        }
        stylo += gl.avance
    }
    ligne = lignes
    apercus.append((nom, ligne))

    sourceC += "static const uint16_t \(nom)_EXTRA[] = { "
    sourceC += extras.map { "0x" + String(Int($0.unicodeScalars.first!.value), radix: 16) }.joined(separator: ", ")
    sourceC += " };\n"
    sourceC += "static const glyphe_t \(nom)_GLYPHES[] =\n{\n"
    for g in glyphes {
        sourceC += "    { \(g.x), \(g.y), \(g.l), \(g.h), \(g.avance), \(g.debut) },\n"
    }
    sourceC += "};\nstatic const uint8_t \(nom)_PIXELS[] =\n{\n"
    for i in stride(from: 0, to: octets.count, by: 24) {
        sourceC += "    " + octets[i..<min(i + 24, octets.count)].map { String(format: "0x%02X", $0) }.joined(separator: ", ") + ",\n"
    }
    sourceC += "};\n"
    sourceC += "const police_t \(nom) = { \(asc), \(desc), \(extras.count), \(nom)_EXTRA, \(nom)_GLYPHES, \(nom)_PIXELS };\n\n"
    print("\(nom) : \(fichier) \(taille) px, ascendante \(asc), descendante \(desc), \(octets.count) octets")
}

police("POLICE_PETITE", "Inter-Medium.ttf", 9)
police("POLICE_TEXTE", "Inter-Medium.ttf", 11)
police("POLICE_FORTE", "Inter-SemiBold.ttf", 12)
police("POLICE_TITRE", "Inter-SemiBold.ttf", 16)
police("POLICE_GRANDE", "Inter-Bold.ttf", 24)
// Les titres de groupe en capitales (ÉCHO ET SORTIE, PAS 1) : SemiBold 9,
// espacée d'un demi-pixel environ.
police("POLICE_CAPITALE", "Inter-SemiBold.ttf", 9, espace: 0.5)

// Icônes : dessinées à 14 × 14, l'origine de CoreGraphics en bas à gauche.

typealias Dessin = (CGContext) -> Void
let T: CGFloat = 14

func trait(_ c: CGContext, _ e: CGFloat = 1.6) {
    c.setLineWidth(e)
    c.setLineCap(.round)
    c.setLineJoin(.round)
}

let dessinWifi: Dessin = { c in trait(c, 1.5)
    for r in [CGFloat(4.5), 8.5] {
        c.addArc(center: CGPoint(x: 7, y: 2.5), radius: r, startAngle: .pi / 4, endAngle: 3 * .pi / 4, clockwise: false)
        c.strokePath()
    }
    c.fillEllipse(in: CGRect(x: 5.6, y: 1.6, width: 2.8, height: 2.8)) }
let dessinMidi: Dessin = { c in trait(c, 1.3)
    c.strokeEllipse(in: CGRect(x: 1.5, y: 1.5, width: 11, height: 11))
    for a in stride(from: 0.0, through: Double.pi, by: Double.pi / 4) {
        let x = 7 + 3.2 * cos(a), y = 7.2 + 3.2 * sin(a) * 0.9
        c.fillEllipse(in: CGRect(x: x - 0.9, y: y - 0.9, width: 1.8, height: 1.8))
    } }
let dessinCorbeille: Dessin = { c in trait(c, 1.3)
    c.move(to: CGPoint(x: 2, y: 11)); c.addLine(to: CGPoint(x: 12, y: 11))
    c.move(to: CGPoint(x: 5.5, y: 11)); c.addLine(to: CGPoint(x: 5.5, y: 12.5)); c.addLine(to: CGPoint(x: 8.5, y: 12.5)); c.addLine(to: CGPoint(x: 8.5, y: 11))
    c.move(to: CGPoint(x: 3.5, y: 9.5)); c.addLine(to: CGPoint(x: 4.3, y: 1.8)); c.addLine(to: CGPoint(x: 9.7, y: 1.8)); c.addLine(to: CGPoint(x: 10.5, y: 9.5))
    c.move(to: CGPoint(x: 6, y: 4)); c.addLine(to: CGPoint(x: 6, y: 8))
    c.move(to: CGPoint(x: 8, y: 4)); c.addLine(to: CGPoint(x: 8, y: 8)); c.strokePath() }

let dessinGauche: Dessin = { c in trait(c, 1.8)
    c.move(to: CGPoint(x: 9, y: 2.5)); c.addLine(to: CGPoint(x: 4.5, y: 7)); c.addLine(to: CGPoint(x: 9, y: 11.5)); c.strokePath() }
let dessinDroite: Dessin = { c in trait(c, 1.8)
    c.move(to: CGPoint(x: 5, y: 2.5)); c.addLine(to: CGPoint(x: 9.5, y: 7)); c.addLine(to: CGPoint(x: 5, y: 11.5)); c.strokePath() }
let dessinHaut: Dessin = { c in trait(c, 1.8)
    c.move(to: CGPoint(x: 2.5, y: 5)); c.addLine(to: CGPoint(x: 7, y: 9.5)); c.addLine(to: CGPoint(x: 11.5, y: 5)); c.strokePath() }
let dessinBas: Dessin = { c in trait(c, 1.8)
    c.move(to: CGPoint(x: 2.5, y: 9)); c.addLine(to: CGPoint(x: 7, y: 4.5)); c.addLine(to: CGPoint(x: 11.5, y: 9)); c.strokePath() }

let icones: [(String, Int, Dessin)] = [
    ("LECTURE", 14, { c in
        c.move(to: CGPoint(x: 3.5, y: 2)); c.addLine(to: CGPoint(x: 12, y: 7)); c.addLine(to: CGPoint(x: 3.5, y: 12))
        c.closePath(); c.fillPath() }),
    ("ARRET", 14, { c in
        c.addPath(CGPath(roundedRect: CGRect(x: 3, y: 3, width: 8, height: 8), cornerWidth: 1.2, cornerHeight: 1.2, transform: nil))
        c.fillPath() }),
    ("ROND", 14, { c in c.fillEllipse(in: CGRect(x: 3, y: 3, width: 8, height: 8)) }),
    ("PLUS", 14, { c in trait(c, 1.6)
        c.move(to: CGPoint(x: 7, y: 2.5)); c.addLine(to: CGPoint(x: 7, y: 11.5))
        c.move(to: CGPoint(x: 2.5, y: 7)); c.addLine(to: CGPoint(x: 11.5, y: 7)); c.strokePath() }),
    ("MOINS", 14, { c in trait(c, 1.6)
        c.move(to: CGPoint(x: 2.5, y: 7)); c.addLine(to: CGPoint(x: 11.5, y: 7)); c.strokePath() }),
    ("CORBEILLE", 14, dessinCorbeille),
    ("ECOUTE", 14, { c in
        c.move(to: CGPoint(x: 1.5, y: 5)); c.addLine(to: CGPoint(x: 4, y: 5)); c.addLine(to: CGPoint(x: 7.5, y: 2))
        c.addLine(to: CGPoint(x: 7.5, y: 12)); c.addLine(to: CGPoint(x: 4, y: 9)); c.addLine(to: CGPoint(x: 1.5, y: 9)); c.closePath(); c.fillPath()
        trait(c, 1.3)
        c.addArc(center: CGPoint(x: 7.5, y: 7), radius: 3, startAngle: -.pi / 4, endAngle: .pi / 4, clockwise: false)
        c.strokePath()
        c.addArc(center: CGPoint(x: 7.5, y: 7), radius: 5.3, startAngle: -.pi / 3.5, endAngle: .pi / 3.5, clockwise: false)
        c.strokePath() }),
    ("WIFI", 14, dessinWifi),
    ("GAUCHE", 14, dessinGauche),
    ("DROITE", 14, dessinDroite),
    ("PAS", 14, { c in
        for i in 0..<4 { for j in 0..<2 {
            c.addPath(CGPath(roundedRect: CGRect(x: 0.5 + CGFloat(i) * 3.4, y: 2.5 + CGFloat(j) * 5, width: 2.6, height: 4), cornerWidth: 0.6, cornerHeight: 0.6, transform: nil))
        } }
        c.fillPath() }),
    ("ACCORDS", 14, { c in
        for (i, l) in [(0, 8.0), (1, 11.0), (2, 6.0)] {
            c.addPath(CGPath(roundedRect: CGRect(x: 1.5 + CGFloat(i == 2 ? 3 : 0), y: 2 + CGFloat(i) * 3.8, width: CGFloat(l), height: 2.4), cornerWidth: 1, cornerHeight: 1, transform: nil))
        }
        c.fillPath() }),
    ("SON", 14, { c in trait(c, 1.6)
        c.move(to: CGPoint(x: 1, y: 7))
        for i in 0...24 {
            let x = 1 + CGFloat(i) * 0.5
            c.addLine(to: CGPoint(x: x, y: 7 + 4.2 * sin(CGFloat(i) / 24 * 2 * .pi)))
        }
        c.strokePath() }),
    ("REGLAGES", 14, { c in trait(c, 1.4)
        for (y, k) in [(CGFloat(11), CGFloat(4.5)), (7, 9.5), (3, 6)] {
            c.move(to: CGPoint(x: 1.5, y: y)); c.addLine(to: CGPoint(x: 12.5, y: y)); c.strokePath()
            c.fillEllipse(in: CGRect(x: k - 1.8, y: y - 1.8, width: 3.6, height: 3.6))
        } }),
    ("MIDI", 14, dessinMidi),
    ("HAUT", 14, dessinHaut),
    ("BAS", 14, dessinBas),
    ("EFFACER", 14, { c in trait(c, 1.3)
        c.move(to: CGPoint(x: 1, y: 7)); c.addLine(to: CGPoint(x: 4.5, y: 11.5)); c.addLine(to: CGPoint(x: 13, y: 11.5))
        c.addLine(to: CGPoint(x: 13, y: 2.5)); c.addLine(to: CGPoint(x: 4.5, y: 2.5)); c.closePath(); c.strokePath()
        c.move(to: CGPoint(x: 6.5, y: 5)); c.addLine(to: CGPoint(x: 10.5, y: 9))
        c.move(to: CGPoint(x: 10.5, y: 5)); c.addLine(to: CGPoint(x: 6.5, y: 9)); c.strokePath() }),
    ("COPIER", 14, { c in trait(c, 1.3)
        c.addPath(CGPath(roundedRect: CGRect(x: 4.5, y: 1.5, width: 8, height: 8), cornerWidth: 1.5, cornerHeight: 1.5, transform: nil))
        c.strokePath()
        c.move(to: CGPoint(x: 2, y: 5)); c.addLine(to: CGPoint(x: 2, y: 12)); c.addLine(to: CGPoint(x: 9, y: 12)); c.strokePath() }),
    // En 12 pixels : la barre d'état de l'écran du haut, le bouton qui efface les pas
    ("WIFI_12", 12, dessinWifi),
    ("MIDI_12", 12, dessinMidi),
    ("CORBEILLE_12", 12, dessinCorbeille),
    // En 10 pixels : le son précédent ou suivant d'un fût (la table de mixage)
    ("GAUCHE_10", 10, dessinGauche),
    ("DROITE_10", 10, dessinDroite),
    // Live : ses onglets (Jouer, Scènes, Gestes, Mixage), rejouer la scène et
    // la suivante ; en 12 pixels, changer de mode (R), garder, revenir ; en
    // 10, la scène qui joue.
    ("JOUER", 14, { c in
        for x in [CGFloat(1.6), 7.6] { for y in [CGFloat(1.6), 7.6] {
            c.addPath(CGPath(roundedRect: CGRect(x: x, y: y, width: 4.8, height: 4.8), cornerWidth: 1.1, cornerHeight: 1.1, transform: nil))
        } }
        c.fillPath() }),
    ("SCENES", 14, { c in
        for y in [CGFloat(1.8), 5.7, 9.6] {
            c.addPath(CGPath(roundedRect: CGRect(x: 1.5, y: 14 - y - 2.6, width: 3, height: 2.6), cornerWidth: 0.6, cornerHeight: 0.6, transform: nil))
            c.fillPath()
            trait(c, 1.4)
            c.move(to: CGPoint(x: 6.5, y: 14 - y - 1.3)); c.addLine(to: CGPoint(x: 12.5, y: 14 - y - 1.3)); c.strokePath()
        } }),
    ("GESTES", 14, { c in trait(c, 1.3)
        c.addPath(CGPath(roundedRect: CGRect(x: 1.5, y: 1.5, width: 11, height: 11), cornerWidth: 2.2, cornerHeight: 2.2, transform: nil))
        c.strokePath()
        trait(c, 0.9)
        c.move(to: CGPoint(x: 8.6, y: 10.4)); c.addLine(to: CGPoint(x: 8.6, y: 1.5))
        c.move(to: CGPoint(x: 1.5, y: 8.6)); c.addLine(to: CGPoint(x: 6.8, y: 8.6)); c.strokePath()
        c.fillEllipse(in: CGRect(x: 6.5, y: 6.5, width: 4.2, height: 4.2)) }),
    ("MIXAGE", 14, { c in trait(c, 1.2)
        for x in [CGFloat(3), 7, 11] {
            c.move(to: CGPoint(x: x, y: 1.8)); c.addLine(to: CGPoint(x: x, y: 12.2))
        }
        c.strokePath()
        for (x, y) in [(CGFloat(1.2), CGFloat(4.0)), (5.2, 8.4), (9.2, 6.0)] {
            c.addPath(CGPath(roundedRect: CGRect(x: x, y: y, width: 3.6, height: 2.4), cornerWidth: 0.7, cornerHeight: 0.7, transform: nil))
        }
        c.fillPath() }),
    ("PRECEDENTE", 14, { c in
        c.move(to: CGPoint(x: 11.5, y: 2.5)); c.addLine(to: CGPoint(x: 5, y: 7)); c.addLine(to: CGPoint(x: 11.5, y: 11.5))
        c.closePath(); c.fillPath()
        trait(c, 1.6)
        c.move(to: CGPoint(x: 3, y: 2.5)); c.addLine(to: CGPoint(x: 3, y: 11.5)); c.strokePath() }),
    ("SUIVANTE", 14, { c in
        c.move(to: CGPoint(x: 2.5, y: 2.5)); c.addLine(to: CGPoint(x: 9, y: 7)); c.addLine(to: CGPoint(x: 2.5, y: 11.5))
        c.closePath(); c.fillPath()
        trait(c, 1.6)
        c.move(to: CGPoint(x: 11, y: 2.5)); c.addLine(to: CGPoint(x: 11, y: 11.5)); c.strokePath() }),
    ("ECHANGER_12", 12, { c in trait(c, 1.5)
        c.move(to: CGPoint(x: 4.6, y: 2)); c.addLine(to: CGPoint(x: 4.6, y: 11.6))
        c.move(to: CGPoint(x: 2.2, y: 9.2)); c.addLine(to: CGPoint(x: 4.6, y: 11.6)); c.addLine(to: CGPoint(x: 7, y: 9.2))
        c.move(to: CGPoint(x: 9.4, y: 12)); c.addLine(to: CGPoint(x: 9.4, y: 2.4))
        c.move(to: CGPoint(x: 7, y: 4.8)); c.addLine(to: CGPoint(x: 9.4, y: 2.4)); c.addLine(to: CGPoint(x: 11.8, y: 4.8))
        c.strokePath() }),
    ("GARDER_12", 12, { c in trait(c, 1.4)
        c.move(to: CGPoint(x: 7, y: 12.2)); c.addLine(to: CGPoint(x: 7, y: 5.8))
        c.move(to: CGPoint(x: 4.4, y: 8.2)); c.addLine(to: CGPoint(x: 7, y: 5.6)); c.addLine(to: CGPoint(x: 9.6, y: 8.2))
        c.move(to: CGPoint(x: 2, y: 5)); c.addLine(to: CGPoint(x: 2, y: 2.4)); c.addLine(to: CGPoint(x: 12, y: 2.4)); c.addLine(to: CGPoint(x: 12, y: 5))
        c.strokePath() }),
    ("REVENIR_12", 12, { c in trait(c, 1.4)
        c.addArc(center: CGPoint(x: 7.17, y: 6.84), radius: 4, startAngle: 186.3 * .pi / 180, endAngle: 490 * .pi / 180, clockwise: false)
        c.strokePath()
        c.move(to: CGPoint(x: 2.8, y: 12.1)); c.addLine(to: CGPoint(x: 2.8, y: 9.3)); c.addLine(to: CGPoint(x: 5.6, y: 9.3))
        c.strokePath() }),
    ("LECTURE_10", 10, { c in
        c.move(to: CGPoint(x: 3.5, y: 2)); c.addLine(to: CGPoint(x: 12, y: 7)); c.addLine(to: CGPoint(x: 3.5, y: 12))
        c.closePath(); c.fillPath() }),
    // Un réseau protégé (10 pixels) : le corps plein, l'anse en arc
    ("CADENAS", 10, { c in
        c.addPath(CGPath(roundedRect: CGRect(x: 3, y: 1.5, width: 8, height: 6), cornerWidth: 1.2, cornerHeight: 1.2, transform: nil))
        c.fillPath()
        trait(c, 1.4)
        c.move(to: CGPoint(x: 4.8, y: 7.5)); c.addLine(to: CGPoint(x: 4.8, y: 9.4))
        c.addArc(center: CGPoint(x: 7, y: 9.4), radius: 2.2, startAngle: .pi, endAngle: 0, clockwise: true)
        c.addLine(to: CGPoint(x: 9.2, y: 7.5))
        c.strokePath() }),
    // Compo : l'onglet du piano (page Son), ⋯ (les autres actions des
    // projets) ; en 10 pixels, la tonalité qui s'ouvre ou se ferme.
    ("CLAVIER", 14, { c in trait(c, 1.2)
        c.addPath(CGPath(roundedRect: CGRect(x: 1.5, y: 2, width: 11, height: 10), cornerWidth: 1.3, cornerHeight: 1.3, transform: nil))
        c.strokePath()
        trait(c, 1)
        c.move(to: CGPoint(x: 5.2, y: 6.5)); c.addLine(to: CGPoint(x: 5.2, y: 2))
        c.move(to: CGPoint(x: 8.8, y: 6.5)); c.addLine(to: CGPoint(x: 8.8, y: 2)); c.strokePath()
        c.fill(CGRect(x: 4.1, y: 6.4, width: 2.2, height: 5.6))
        c.fill(CGRect(x: 7.7, y: 6.4, width: 2.2, height: 5.6)) }),
    ("SUITE", 14, { c in
        for x in [CGFloat(3), 7, 11] { c.fillEllipse(in: CGRect(x: x - 1.3, y: 5.7, width: 2.6, height: 2.6)) } }),
    ("HAUT_10", 10, dessinHaut),
    ("BAS_10", 10, dessinBas),
]

sourceC += "// Icônes\n"
var noms: [String] = []
for (nom, taille, dessin) in icones {
    let c = contexte(taille, taille)
    c.scaleBy(x: CGFloat(taille) / T, y: CGFloat(taille) / T)
    dessin(c)
    let px = pixels(c)
    let o = emballer(px)
    sourceC += "static const uint8_t ICONE_\(nom)_PX[] = { " + o.map { String(format: "0x%02X", $0) }.joined(separator: ", ") + " };\n"
    noms.append(nom)
    apercus.append(("ICONE_\(nom)", px))
}
sourceC += "const icone_t ICONES[NB_ICONES] =\n{\n"
for (nom, taille, _) in icones {
    sourceC += "    { \(taille), \(taille), ICONE_\(nom)_PX },\n"
}
sourceC += "};\n\n"

// Potentiomètre : un anneau de 270°, ouvert en bas. Pour chaque pixel :
// sa couverture (alpha) et sa place le long de l'arc (0 à 254 ; 255 : hors arc).
let P = 24
var alpha: [UInt8] = [], angle: [UInt8] = []
let rExt = 10.6, rInt = 8.0
for y in 0..<P {
    for x in 0..<P {
        var couvert = 0
        var somme = 0.0
        for sy in 0..<4 {
            for sx in 0..<4 {
                let dx = Double(x) + (Double(sx) + 0.5) / 4 - Double(P) / 2
                let dy = Double(y) + (Double(sy) + 0.5) / 4 - Double(P) / 2
                let r = (dx * dx + dy * dy).squareRoot()
                let a = atan2(dx, -dy) * 180 / .pi     // 0 en haut, + à droite
                if r >= rInt && r <= rExt && abs(a) <= 135 {
                    couvert += 1
                    somme += (a + 135) / 270
                }
            }
        }
        let a8 = UInt8(min(255, couvert * 255 / 16))
        alpha.append(quantifier(a8))
        angle.append(couvert == 0 ? 255 : UInt8(min(254.0, (somme / Double(couvert)) * 254)))
    }
}
sourceC += "const uint8_t POTARD_ALPHA[POTARD_TAILLE * POTARD_TAILLE] =\n{\n"
for y in 0..<P { sourceC += "    " + alpha[(y * P)..<(y * P + P)].map { String($0) }.joined(separator: ", ") + ",\n" }
sourceC += "};\nconst uint8_t POTARD_ANGLE[POTARD_TAILLE * POTARD_TAILLE] =\n{\n"
for y in 0..<P { sourceC += "    " + angle[(y * P)..<(y * P + P)].map { String($0) }.joined(separator: ", ") + ",\n" }
sourceC += "};\n\n"

// Coins arrondis : le quart en haut à gauche, rayon 1 à 8 (couverture 0 à 15).
sourceC += "const uint8_t COINS[9][64] =\n{\n    { 0 },\n"
for r in 1...8 {
    var v: [UInt8] = []
    for y in 0..<8 {
        for x in 0..<8 {
            if x >= r || y >= r { v.append(15); continue }
            var n = 0
            for sy in 0..<8 { for sx in 0..<8 {
                let dx = Double(r) - (Double(x) + (Double(sx) + 0.5) / 8)
                let dy = Double(r) - (Double(y) + (Double(sy) + 0.5) / 8)
                if dx * dx + dy * dy <= Double(r * r) { n += 1 }
            } }
            v.append(UInt8((n * 15 + 32) / 64))
        }
    }
    sourceC += "    { " + v.map { String($0) }.joined(separator: ", ") + " },\n"
}
sourceC += "};\n"

try! sourceC.write(to: sortieC, atomically: true, encoding: .utf8)

var h = """
// TakoTakt DS : images (fabriquées par outils/images.swift, ne pas modifier).

#ifndef IMAGES_H
#define IMAGES_H

#include <stdint.h>

// Un glyphe : x, y du coin haut gauche par rapport au stylo et à la ligne de
// base (y vers le haut), taille, avance, début dans les pixels (4 bits).
typedef struct
{
    int8_t x, y;
    uint8_t l, h, avance;
    uint16_t debut;
} glyphe_t;

typedef struct
{
    uint8_t ascendante, descendante;
    uint8_t nb_extra;
    const uint16_t *extra;      // points de code au-delà de l'ASCII
    const glyphe_t *glyphes;    // ASCII 32 à 126, puis les extra
    const uint8_t *pixels;
} police_t;

extern const police_t POLICE_PETITE, POLICE_TEXTE, POLICE_FORTE, POLICE_TITRE, POLICE_GRANDE, POLICE_CAPITALE;

typedef struct
{
    uint8_t l, h;
    const uint8_t *pixels;      // 4 bits par pixel
} icone_t;

enum
{

"""
for n in noms { h += "    ICONE_\(n),\n" }
h += """
    NB_ICONES
};

extern const icone_t ICONES[NB_ICONES];

#define POTARD_TAILLE \(P)
extern const uint8_t POTARD_ALPHA[POTARD_TAILLE * POTARD_TAILLE];
extern const uint8_t POTARD_ANGLE[POTARD_TAILLE * POTARD_TAILLE];

extern const uint8_t COINS[9][64];

#endif

"""
try! h.write(to: sortieH, atomically: true, encoding: .utf8)
print("écrit source/ds/images.c et images.h")

// Les mêmes icônes pour l'app iPhone, qui les redessine en vecteurs à sa
// définition : le texte de leurs dessins (ce fichier, de « Icônes :
// dessinées » à la fin de leur liste), rangé dans ios/TakoTaktDS/Icones.swift.
let moi = try! String(contentsOf: URL(fileURLWithPath: CommandLine.arguments[0]), encoding: .utf8)
let debutIcones = moi.range(of: "// Icônes : dessinées")!.lowerBound
let finIcones = moi.range(of: "\n]\n", range: debutIcones..<moi.endIndex)!.upperBound
var pourIphone = """
// TakoTakt DS sur l'iPhone : les icônes de l'interface, en vecteurs.
// Fabriqué par outils/images.swift (le texte de ses propres dessins), ne pas
// modifier. Le rang d'une icône est celui de ICONE_… dans images.h.

import CoreGraphics
import Foundation

enum Icones {

"""
for ligne in moi[debutIcones..<finIcones].split(separator: "\n", omittingEmptySubsequences: false) {
    if ligne.isEmpty { pourIphone += "\n"; continue }
    let statique = ligne.hasPrefix("let ") || ligne.hasPrefix("func ")
    pourIphone += "    " + (statique ? "static " : "") + ligne + "\n"
}
pourIphone += "}\n"
try! pourIphone.write(to: racine.appendingPathComponent("ios/TakoTaktDS/Icones.swift"), atomically: true, encoding: .utf8)
print("écrit ios/TakoTaktDS/Icones.swift")

// Aperçu ×3
if let dossier = apercu {
    let echelle = 3
    let largeur = 600, marge = 4
    let hauteur = apercus.reduce(0) { $0 + $1.1.count + marge }
    let ctx = contexte(largeur * echelle, hauteur * echelle)
    ctx.setFillColor(red: 0.07, green: 0.07, blue: 0.075, alpha: 1)
    var y0 = 0
    for (_, px) in apercus {
        for (yy, r) in px.enumerated() {
            for (xx, a) in r.enumerated() where a > 0 && xx < largeur {
                ctx.setFillColor(gray: CGFloat(a) / 255 * 0.91, alpha: 1)
                ctx.fill(CGRect(x: xx * echelle, y: (hauteur - 1 - (y0 + yy)) * echelle, width: echelle, height: echelle))
            }
        }
        y0 += px.count + marge
    }
    let img = ctx.makeImage()!
    let url = dossier.appendingPathComponent("apercu-police.png") as CFURL
    let dest = CGImageDestinationCreateWithURL(url, UTType.png.identifier as CFString, 1, nil)!
    CGImageDestinationAddImage(dest, img, nil)
    CGImageDestinationFinalize(dest)
    print("aperçu :", (url as URL).path)
}
