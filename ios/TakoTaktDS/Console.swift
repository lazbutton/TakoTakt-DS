// L'écran de l'iPhone : les deux écrans de la DS l'un sur l'autre, sans
// charnière, sur toute la largeur, celui du bas tactile (le doigt y est le
// stylet), et les touches de la console en dessous (Touches.swift). Plusieurs
// doigts à la fois : tenir L en touchant l'écran, tenir A en appuyant sur la
// croix.
//
// Deux jeux, côte à côte comme deux pages : TakoTakt DS à gauche, TakoTakt Lab
// à droite, chacun à la définition de l'iPhone (EcranFin.swift pose ce que la
// console de TakoTakt DS y a tracé, Ecran.swift redessine la liste du Lab). On passe de l'un à l'autre en glissant
// l'écran du haut, qui ne sert à rien d'autre sous le doigt : les écrans
// suivent le doigt, et lâchés au-delà du quart de la largeur (ou lancés d'un
// geste vif), ils laissent la place à l'autre jeu. Les touches ne bougent pas.
//
// Dans le Lab, un second doigt sur l'écran du bas fait un pincement : le premier
// n'est plus le stylet, le Lab reçoit leur milieu et leur écart (lab_pince). Un
// doigt levé, le pincement est fini ; celui qui reste ne fait plus rien, pour ne
// pas toucher ce qui se trouve dessous.

import UIKit

final class Console: UIView {
    private enum Doigt {
        case stylet
        case touche(Int)
        case glisse(depart: CGPoint, date: TimeInterval)
        case pince
        case rien
    }

    // Les écrans de chaque jeu, dans une vue qui glisse.
    private let scenes = [UIView(), UIView()]
    private let haut = EcranFin(quel: 0)
    private let bas = EcranFin(quel: 1)
    private let hautLab = Ecran(quel: 0)
    private let basLab = Ecran(quel: 1)
    private let touches = Touches()
    private var echelle: CGFloat = 1
    private var zone = CGRect.zero              // les deux écrans du jeu en scène
    private var jeu = Jeu.garde
    private var position: CGFloat               // 0 : TakoTakt DS ; 1 : le Lab ; entre les deux : en glissant
    private var etats: [tako_etat_t?] = [nil, nil]      // l'accent de chaque jeu, pour les touches
    private var doigts: [ObjectIdentifier: Doigt] = [:]
    private var pinces: [UITouch] = []          // les deux doigts d'un pincement
    private var ecartPose: CGFloat = 1          // leur écart à la pose
    private var tenues: UInt32 = 0
    private let vibreur = UIImpactFeedbackGenerator(style: .light)
    private let cran = UIImpactFeedbackGenerator(style: .medium)

    override init(frame: CGRect) {
        Polices.enregistrer()
        position = CGFloat(jeu)
        super.init(frame: frame)
        backgroundColor = .black
        isMultipleTouchEnabled = true
        // Les touches dessous : la lumière de l'écran du bas déborde sur elles.
        addSubview(touches)
        scenes[0].addSubview(haut)
        scenes[0].addSubview(bas)
        scenes[1].addSubview(hautLab)
        scenes[1].addSubview(basLab)
        for s in scenes {
            s.isUserInteractionEnabled = false
            addSubview(s)
        }
        eclairer()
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
        zone = CGRect(x: x, y: safeAreaInsets.top, width: l, height: 2 * h)
        haut.frame = CGRect(x: 0, y: 0, width: l, height: h)
        bas.frame = CGRect(x: 0, y: h, width: l, height: h)
        hautLab.frame = haut.frame
        basLab.frame = bas.frame
        placer()
        touches.pied = pied
        touches.frame = CGRect(x: 0, y: zone.maxY, width: bounds.width, height: bounds.height - zone.maxY)
    }

    /// Les deux jeux à leur place : celui en scène dans la zone des écrans, l'autre une largeur plus loin.
    private func placer() {
        let k = max(traitCollection.displayScale, 1)
        for (i, s) in scenes.enumerated() {
            let dx = ((CGFloat(i) - position) * bounds.width * k).rounded() / k
            s.frame = zone.offsetBy(dx: dx, dy: 0)
        }
    }

    // Les écrans : ce que les consoles ont dessiné de nouveau, à chaque image de l'iPhone.

    @objc private func rafraichir() {
        let a = haut.actualiser(), b = bas.actualiser(), c = hautLab.actualiser(), d = basLab.actualiser()
        for (i, lu) in [b ?? a, d ?? c].enumerated() {
            if let etat = lu {
                etats[i] = etat
                eclairer()
            }
        }
    }

    /// Les touches tenues s'allument de la teinte du jeu en scène : l'accent de TakoTakt DS (son blanc en
    /// Live), le blanc du Lab.
    private func eclairer() {
        if let etat = etats[Int(jeu)] {
            touches.eclairer(accent: etat.accent, blanc: etat.blanc, live: etat.live)
        }
    }

    // D'un jeu à l'autre

    /// Où sont les écrans quand le doigt a glissé de dx : ils le suivent ; au-delà du dernier jeu, ils résistent.
    private func position(glissee dx: CGFloat) -> CGFloat {
        let p = CGFloat(jeu) - dx / max(bounds.width, 1)
        if p < 0 { return p / 4 }
        if p > 1 { return 1 + (p - 1) / 4 }
        return p
    }

    private func poser(sur cible: Int32) {
        if cible != jeu {
            jeu = cible
            Jeu.garder(cible)
            cran.impactOccurred()
            // Les touches tenues passent au jeu qui arrive (jeux_choisir les a lâchées dans l'autre).
            jeux_choisir(cible)
            tenues = 0
            envoyer()
            eclairer()
        }
        UIView.animate(withDuration: 0.28, delay: 0, usingSpringWithDamping: 0.9, initialSpringVelocity: 0, options: [.allowUserInteraction, .beginFromCurrentState]) {
            self.position = CGFloat(cible)
            self.placer()
        }
    }

    /// Le doigt levé après avoir glissé : l'autre jeu s'il est allé assez loin ou assez vite, sinon on revient.
    private func lacher(depuis depart: CGPoint, date: TimeInterval, en p: CGPoint, a maintenant: TimeInterval) {
        let dx = p.x - depart.x, dy = p.y - depart.y
        let vif = maintenant - date < 0.3 && abs(dx) > 40
        let loin = abs(dx) > bounds.width / 4
        var cible = jeu
        if abs(dx) > abs(dy) && (vif || loin) {
            cible = dx < 0 ? Jeu.lab : Jeu.ds
        }
        poser(sur: cible)
    }

    // Les doigts : le premier posé sur l'écran du bas est le stylet ; un doigt posé sur l'écran du haut
    // glisse d'un jeu à l'autre ; les autres tiennent une touche, et passent d'une touche à l'autre en
    // glissant (sur la croix).

    private var zoneHaut: CGRect {
        CGRect(x: 0, y: zone.minY, width: bounds.width, height: zone.height / 2)
    }

    private var zoneBas: CGRect {
        CGRect(x: zone.minX, y: zone.midY, width: zone.width, height: zone.height / 2)
    }

    private func touche(en p: CGPoint) -> Int? {
        touches.touche(en: convert(p, to: touches))
    }

    private func stylet(_ p: CGPoint, appuye: Bool) {
        let x = Int32(((p.x - zoneBas.minX) / echelle).rounded(.down))
        let y = Int32(((p.y - zoneBas.minY) / echelle).rounded(.down))
        jeux_stylet(appuye, x, y)
    }

    private var styletPose: Bool {
        doigts.values.contains { if case .stylet = $0 { return true } else { return false } }
    }

    private var glisse: Bool {
        doigts.values.contains { if case .glisse = $0 { return true } else { return false } }
    }

    // Deux doigts dans le Lab

    private var ecart: CGFloat {
        let a = pinces[0].location(in: self), b = pinces[1].location(in: self)
        // Deux doigts presque joints : sans plancher, un rien les écarterait dix fois.
        return max(hypot(a.x - b.x, a.y - b.y), 16 * echelle)
    }

    /// Le second doigt posé : le premier n'est plus le stylet.
    private func pincer(avec second: UITouch, evenement: UIEvent?) -> Bool {
        guard jeu == Jeu.lab, pinces.isEmpty,
              let id = doigts.first(where: { if case .stylet = $0.value { return true } else { return false } })?.key,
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
                  Int32((((a.y + b.y) / 2 - zoneBas.minY) / echelle).rounded(.down)),
                  Int32((256 * ecart / ecartPose).rounded()))
    }

    private func finirPince() {
        for t in pinces {
            doigts[ObjectIdentifier(t)] = .rien
        }
        pinces = []
        lab_pince(false, 0, 0, 256)
    }

    override func touchesBegan(_ posees: Set<UITouch>, with evenement: UIEvent?) {
        for t in posees {
            let p = t.location(in: self)
            let id = ObjectIdentifier(t)
            if zoneBas.contains(p) && !styletPose && !glisse && pinces.isEmpty {
                doigts[id] = .stylet
                stylet(p, appuye: true)
            } else if zoneBas.contains(p) && pincer(avec: t, evenement: evenement) {
                continue
            } else if zoneHaut.contains(p) && !glisse && !styletPose && pinces.isEmpty {
                doigts[id] = .glisse(depart: p, date: t.timestamp)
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
            case .stylet:
                stylet(p, appuye: true)
            case .glisse(let depart, _):
                position = position(glissee: p.x - depart.x)
                placer()
            case .pince:
                break           // les deux ensemble, plus bas
            default:
                doigts[id] = touche(en: p).map { .touche($0) } ?? .rien
            }
        }
        if pinces.contains(where: { bougees.contains($0) }) {
            direPince()
        }
        envoyer()
    }

    override func touchesEnded(_ levees: Set<UITouch>, with evenement: UIEvent?) {
        for t in levees {
            let id = ObjectIdentifier(t)
            switch doigts[id] {
            case .stylet:
                stylet(t.location(in: self), appuye: false)
            case .glisse(let depart, let date):
                doigts[id] = nil
                lacher(depuis: depart, date: date, en: t.location(in: self), a: t.timestamp)
            case .pince:
                finirPince()
            default:
                break
            }
            doigts[id] = nil
        }
        envoyer()
    }

    override func touchesCancelled(_ annulees: Set<UITouch>, with evenement: UIEvent?) {
        // Un geste qu'iOS reprend : rien ne change de jeu.
        for t in annulees {
            let id = ObjectIdentifier(t)
            if case .glisse = doigts[id] {
                doigts[id] = nil
                poser(sur: jeu)
            }
        }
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
        jeux_touches(masque)
        touches.tenues = masque
    }
}
