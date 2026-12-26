// TakoTakt DS sur l'iPhone : les icônes de l'interface, en vecteurs.
// Fabriqué par outils/images.swift (le texte de ses propres dessins), ne pas
// modifier. Le rang d'une icône est celui de ICONE_… dans images.h.

import CoreGraphics
import Foundation

enum Icones {
    // Icônes : dessinées à 14 × 14, l'origine de CoreGraphics en bas à gauche.

    typealias Dessin = (CGContext) -> Void
    static let T: CGFloat = 14

    static func trait(_ c: CGContext, _ e: CGFloat = 1.6) {
        c.setLineWidth(e)
        c.setLineCap(.round)
        c.setLineJoin(.round)
    }

    static let dessinWifi: Dessin = { c in trait(c, 1.5)
        for r in [CGFloat(4.5), 8.5] {
            c.addArc(center: CGPoint(x: 7, y: 2.5), radius: r, startAngle: .pi / 4, endAngle: 3 * .pi / 4, clockwise: false)
            c.strokePath()
        }
        c.fillEllipse(in: CGRect(x: 5.6, y: 1.6, width: 2.8, height: 2.8)) }
    static let dessinMidi: Dessin = { c in trait(c, 1.3)
        c.strokeEllipse(in: CGRect(x: 1.5, y: 1.5, width: 11, height: 11))
        for a in stride(from: 0.0, through: Double.pi, by: Double.pi / 4) {
            let x = 7 + 3.2 * cos(a), y = 7.2 + 3.2 * sin(a) * 0.9
            c.fillEllipse(in: CGRect(x: x - 0.9, y: y - 0.9, width: 1.8, height: 1.8))
        } }
    static let dessinCorbeille: Dessin = { c in trait(c, 1.3)
        c.move(to: CGPoint(x: 2, y: 11)); c.addLine(to: CGPoint(x: 12, y: 11))
        c.move(to: CGPoint(x: 5.5, y: 11)); c.addLine(to: CGPoint(x: 5.5, y: 12.5)); c.addLine(to: CGPoint(x: 8.5, y: 12.5)); c.addLine(to: CGPoint(x: 8.5, y: 11))
        c.move(to: CGPoint(x: 3.5, y: 9.5)); c.addLine(to: CGPoint(x: 4.3, y: 1.8)); c.addLine(to: CGPoint(x: 9.7, y: 1.8)); c.addLine(to: CGPoint(x: 10.5, y: 9.5))
        c.move(to: CGPoint(x: 6, y: 4)); c.addLine(to: CGPoint(x: 6, y: 8))
        c.move(to: CGPoint(x: 8, y: 4)); c.addLine(to: CGPoint(x: 8, y: 8)); c.strokePath() }

    static let dessinGauche: Dessin = { c in trait(c, 1.8)
        c.move(to: CGPoint(x: 9, y: 2.5)); c.addLine(to: CGPoint(x: 4.5, y: 7)); c.addLine(to: CGPoint(x: 9, y: 11.5)); c.strokePath() }
    static let dessinDroite: Dessin = { c in trait(c, 1.8)
        c.move(to: CGPoint(x: 5, y: 2.5)); c.addLine(to: CGPoint(x: 9.5, y: 7)); c.addLine(to: CGPoint(x: 5, y: 11.5)); c.strokePath() }
    static let dessinHaut: Dessin = { c in trait(c, 1.8)
        c.move(to: CGPoint(x: 2.5, y: 5)); c.addLine(to: CGPoint(x: 7, y: 9.5)); c.addLine(to: CGPoint(x: 11.5, y: 5)); c.strokePath() }
    static let dessinBas: Dessin = { c in trait(c, 1.8)
        c.move(to: CGPoint(x: 2.5, y: 9)); c.addLine(to: CGPoint(x: 7, y: 4.5)); c.addLine(to: CGPoint(x: 11.5, y: 9)); c.strokePath() }

    static let icones: [(String, Int, Dessin)] = [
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

}
