// L'écran du Lab : les deux écrans de la DS l'un sur l'autre, celui du bas tactile (le doigt y est le stylet), et les touches de
// la console en dessous. Comme dans TakoTakt DS (ios/TakoTaktDS/Console.swift), moins le passage d'un jeu à l'autre : ici,
// TAKOTAKT, au milieu des touches, ramène à la page.
//
// Un second doigt sur l'écran du bas fait un pincement : le premier n'est plus le stylet, le Lab reçoit leur milieu et leur
// écart (lab_pince). Un doigt levé, il est fini, et celui qui reste ne fait plus rien, pour ne pas toucher ce qui est dessous.

import UIKit

final class LabEcran: UIView {
    private enum Doigt {
        case stylet
        case touche(Int)
        case pince
        case rien
    }

    private let haut: Ecran
    private let bas: Ecran
    private let touches = Touches()
    private let retour = UIButton(type: .system)
    private var echelle: CGFloat = 1
    private var zone = CGRect.zero              // les deux écrans
    private var doigts: [ObjectIdentifier: Doigt] = [:]
    private var pinces: [UITouch] = []          // les deux doigts d'un pincement
    private var ecartPose: CGFloat = 1          // leur écart à la pose
    private var tenues: UInt32 = 0
    private let vibreur = UIImpactFeedbackGenerator(style: .light)
    private var lien: CADisplayLink?

    init(revenir: @escaping () -> Void) {
        // Avant les écrans : ils prennent leurs lettres en se faisant.
        Polices.enregistrer()
        haut = Ecran(quel: 0)
        bas = Ecran(quel: 1)
        super.init(frame: .zero)
        backgroundColor = .black
        isMultipleTouchEnabled = true
        // Les touches dessous : la lumière de l'écran du bas déborde sur elles.
        for v in [touches, haut, bas] as [UIView] {
            v.isUserInteractionEnabled = false
            addSubview(v)
        }
        var titre = AttributeContainer()
        titre.font = UIFont(name: "Inter-SemiBold", size: 13) ?? .systemFont(ofSize: 13, weight: .semibold)
        titre.kern = 1
        var forme = UIButton.Configuration.plain()
        forme.attributedTitle = AttributedString("TAKOTAKT", attributes: titre)
        forme.baseForegroundColor = .white
        forme.contentInsets = .zero
        retour.configuration = forme
        retour.accessibilityIdentifier = "retour"
        retour.addAction(UIAction { _ in revenir() }, for: .touchUpInside)
        addSubview(retour)
    }

    required init?(coder: NSCoder) { fatalError("init(coder:) n'est pas utilisé") }

    override func didMoveToWindow() {
        super.didMoveToWindow()
        // Le lien garde sa cible : posé et ôté avec la fenêtre.
        lien?.invalidate()
        lien = nil
        guard window != nil else { return lacherTout() }
        let l = CADisplayLink(target: self, selector: #selector(rafraichir))
        l.add(to: .main, forMode: .common)
        lien = l
    }

    // Sous l'encoche, les écrans aussi grands que possible, un nombre entier de pixels de l'iPhone ; les touches dessous.
    override func layoutSubviews() {
        super.layoutSubviews()
        let k = max(traitCollection.displayScale, 1)
        let pied: CGFloat = safeAreaInsets.bottom > 0 ? 17 : 8
        let libre = bounds.height - safeAreaInsets.top - Touches.hauteur - pied
        let e = max(0.5, min(bounds.width / Ecran.largeur, libre / (2 * Ecran.hauteur)))
        let l = (Ecran.largeur * e * k).rounded(.down) / k, h = (Ecran.hauteur * e * k).rounded(.down) / k
        let x = ((bounds.width - l) / 2 * k).rounded() / k
        echelle = l / Ecran.largeur
        zone = CGRect(x: x, y: safeAreaInsets.top, width: l, height: 2 * h)
        haut.frame = CGRect(x: x, y: zone.minY, width: l, height: h)
        bas.frame = CGRect(x: x, y: zone.minY + h, width: l, height: h)
        touches.pied = pied
        touches.frame = CGRect(x: 0, y: zone.maxY, width: bounds.width, height: bounds.height - zone.maxY)
        // Entre la croix et X Y A B, sous SELECT et START.
        retour.frame = CGRect(x: bounds.midX - 50, y: touches.frame.maxY - pied - 63 - 22, width: 100, height: 44)
    }

    @objc private func rafraichir() {
        _ = haut.actualiser()
        if let etat = bas.actualiser() {
            touches.eclairer(accent: etat.accent, blanc: etat.blanc, live: etat.live)
        }
    }

    // Les doigts : le premier posé sur l'écran du bas est le stylet ; les autres tiennent une touche, et passent de l'une à
    // l'autre en glissant (sur la croix).

    private var zoneBas: CGRect { bas.frame }

    private func touche(en p: CGPoint) -> Int? { touches.touche(en: convert(p, to: touches)) }

    private func stylet(_ p: CGPoint, appuye: Bool) {
        lab_stylet(appuye, Int32(((p.x - zoneBas.minX) / echelle).rounded(.down)), Int32(((p.y - zoneBas.minY) / echelle).rounded(.down)))
    }

    private var styletPose: Bool {
        doigts.values.contains { if case .stylet = $0 { true } else { false } }
    }

    private var ecart: CGFloat {
        let a = pinces[0].location(in: self), b = pinces[1].location(in: self)
        // Deux doigts presque joints : sans plancher, un rien les écarterait dix fois.
        return max(hypot(a.x - b.x, a.y - b.y), 16 * echelle)
    }

    /// Le second doigt posé : le premier n'est plus le stylet.
    private func pincer(avec second: UITouch, evenement: UIEvent?) -> Bool {
        guard pinces.isEmpty, let id = doigts.first(where: { if case .stylet = $0.value { true } else { false } })?.key,
              let premier = evenement?.allTouches?.first(where: { ObjectIdentifier($0) == id })
        else { return false }
        pinces = [premier, second]
        doigts[id] = .pince
        doigts[ObjectIdentifier(second)] = .pince
        ecartPose = ecart
        // Le pincement d'abord : le Lab sait alors que le stylet qui se lève n'est pas un toucher.
        direPince()
        stylet(premier.location(in: self), appuye: false)
        return true
    }

    private func direPince() {
        let a = pinces[0].location(in: self), b = pinces[1].location(in: self)
        lab_pince(true, Int32((((a.x + b.x) / 2 - zoneBas.minX) / echelle).rounded(.down)),
                  Int32((((a.y + b.y) / 2 - zoneBas.minY) / echelle).rounded(.down)), Int32((256 * ecart / ecartPose).rounded()))
    }

    private func finirPince() {
        for t in pinces { doigts[ObjectIdentifier(t)] = .rien }
        pinces = []
        lab_pince(false, 0, 0, 256)
    }

    /// Il s'en va : ni touche tenue, ni stylet posé ne lui reste.
    private func lacherTout() {
        if !pinces.isEmpty { finirPince() }
        if styletPose { lab_stylet(false, 0, 0) }
        doigts = [:]
        envoyer()
    }

    override func touchesBegan(_ posees: Set<UITouch>, with evenement: UIEvent?) {
        for t in posees {
            let p = t.location(in: self), id = ObjectIdentifier(t)
            if zoneBas.contains(p), !styletPose, pinces.isEmpty {
                doigts[id] = .stylet
                stylet(p, appuye: true)
            } else if zoneBas.contains(p), pincer(avec: t, evenement: evenement) {
                continue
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
            switch d {
            case .stylet: stylet(p, appuye: true)
            case .pince: break              // les deux ensemble, plus bas
            default: doigts[id] = touche(en: p).map { .touche($0) } ?? .rien
            }
        }
        if pinces.contains(where: { bougees.contains($0) }) { direPince() }
        envoyer()
    }

    override func touchesEnded(_ levees: Set<UITouch>, with evenement: UIEvent?) {
        for t in levees {
            let id = ObjectIdentifier(t)
            switch doigts[id] {
            case .stylet: stylet(t.location(in: self), appuye: false)
            case .pince: finirPince()
            default: break
            }
            doigts[id] = nil
        }
        envoyer()
    }

    override func touchesCancelled(_ annulees: Set<UITouch>, with evenement: UIEvent?) { touchesEnded(annulees, with: evenement) }

    private func envoyer() {
        var masque: UInt32 = 0
        for case .touche(let i) in doigts.values { masque |= touches.masque(i) }
        guard masque != tenues else { return }
        if masque & ~tenues != 0 { vibreur.impactOccurred() }
        tenues = masque
        lab_touches(masque)
        touches.tenues = masque
    }
}
