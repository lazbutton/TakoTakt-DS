// L'écran de l'iPhone : les deux écrans de la DS l'un sur l'autre, sans
// charnière, sur toute la largeur (Ecran.swift les redessine à la définition
// de l'iPhone), celui du bas tactile (le doigt y est le stylet), et les touches
// de la console en dessous (Touches.swift). Plusieurs doigts à la fois : tenir
// L en touchant l'écran, tenir A en appuyant sur la croix.

import UIKit

final class Console: UIView {
    private enum Doigt {
        case stylet
        case touche(Int)
        case rien
    }

    private let haut = Ecran(quel: 0)
    private let bas = Ecran(quel: 1)
    private let touches = Touches()
    private var echelle: CGFloat = 1
    private var doigts: [ObjectIdentifier: Doigt] = [:]
    private var tenues: UInt32 = 0
    private let vibreur = UIImpactFeedbackGenerator(style: .light)

    override init(frame: CGRect) {
        Polices.enregistrer()
        super.init(frame: frame)
        backgroundColor = .black
        isMultipleTouchEnabled = true
        // Les touches dessous : la lumière de l'écran du bas déborde sur elles.
        addSubview(touches)
        addSubview(haut)
        addSubview(bas)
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

    // Disposition : sous l'encoche, les écrans aussi grands que possible (toute la largeur, s'il reste
    // la place des touches) ; les touches dessous, jusqu'en bas (le milieu du bas reste à la barre d'iOS).

    override func layoutSubviews() {
        super.layoutSubviews()
        let k = max(traitCollection.displayScale, 1)
        let pied: CGFloat = safeAreaInsets.bottom > 0 ? 17 : 8
        let libre = bounds.height - safeAreaInsets.top - Touches.hauteur - pied
        let e = max(0.5, min(bounds.width / Ecran.largeur, libre / (2 * Ecran.hauteur)))
        // Un nombre entier de pixels de l'iPhone : le dessin y tombe juste.
        let l = (Ecran.largeur * e * k).rounded(.down) / k, h = (Ecran.hauteur * e * k).rounded(.down) / k
        let x = ((bounds.width - l) / 2 * k).rounded() / k
        echelle = l / Ecran.largeur
        haut.frame = CGRect(x: x, y: safeAreaInsets.top, width: l, height: h)
        bas.frame = CGRect(x: x, y: haut.frame.maxY, width: l, height: h)
        touches.pied = pied
        touches.frame = CGRect(x: 0, y: bas.frame.maxY, width: bounds.width, height: bounds.height - bas.frame.maxY)
    }

    // Les écrans : ce que la console a dessiné de nouveau, à chaque image de l'iPhone.

    @objc private func rafraichir() {
        let a = haut.actualiser(), b = bas.actualiser()
        if let etat = b ?? a {
            touches.eclairer(accent: etat.accent, blanc: etat.blanc, live: etat.live)
        }
    }

    // Les doigts : le premier posé sur l'écran du bas est le stylet ; les
    // autres tiennent une touche, et passent d'une touche à l'autre en
    // glissant (sur la croix).

    private func touche(en p: CGPoint) -> Int? {
        touches.touche(en: convert(p, to: touches))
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
                masque |= touches.masque(i)
            }
        }
        guard masque != tenues else { return }
        if masque & ~tenues != 0 {
            vibreur.impactOccurred()
        }
        tenues = masque
        tako_touches(masque)
        touches.tenues = masque
    }
}
