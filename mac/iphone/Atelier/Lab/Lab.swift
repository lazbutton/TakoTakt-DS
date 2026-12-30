// TakoTakt Lab dans l'app (S711) : l'éditeur de sons de la DS, en plein écran par-dessus la page, demandé par elle
// (« systeme.lab », app/src/pont-coque/coque.ts). C'est le second jeu de TakoTakt DS, tel quel : son code en C dans une
// bibliothèque à part (iphone/lab/, make -C mac lab-ios), sa console dans un fil à elle, ses écrans redessinés à la définition
// de l'iPhone par les mêmes fichiers que là-bas (ios/TakoTaktDS : Ecran, Icones, Touches).
//
//   LabEcran.swift      les deux écrans, les touches, les doigts, et TAKOTAKT, qui en revient
//   LabSon.swift        le son et le micro
//   LabFichiers.swift   importer un son, partager un fichier
//
// Il range ses sons dans « takotakt/sons » du dossier de l'app : la page les y lit (pont-coque/sons.ts). Fermé, il attend entre
// deux tours de sa boucle, tel qu'on l'a laissé ; il ne tourne pas tant qu'on ne l'a pas ouvert une fois.
//
// LE SON N'EST QU'À UN SEUL À LA FOIS. Le moteur de l'Atelier s'endort d'abord (Vie.auLab) ; une demi-seconde après s'être
// fermée, sa sortie rend la session au système (sortie_ios.mm, RENDRE_NS) : le Lab n'ouvre la sienne qu'ensuite. Sans cela,
// elle lui serait reprise en pleine note. Au retour, le moteur rouvre la sienne, ses réglages compris.

import UIKit

@MainActor
enum Lab {
    private static var lance = false
    private(set) static var ouvert = false

    /// L'ouvre par-dessus tout ; faux : une feuille est déjà là. « fini » : on en est revenu.
    static func ouvrir(depuis vue: UIView, _ fini: @escaping () -> Void) -> Bool {
        guard !ouvert, let hote = vue.window?.rootViewController, hote.presentedViewController == nil else { return false }
        ouvert = true
        if lance {
            lab_actif(true)
        } else {
            LabSon.brancher()
            LabFichiers.brancher()
            lab_demarrer()
            lance = true
        }
        let lab = LabControleur {
            LabSon.arreter()
            lab_actif(false)
            ouvert = false
            fini()
        }
        // Par-dessus, sans ôter la page : elle ne se recharge pas au retour.
        lab.modalPresentationStyle = .overFullScreen
        lab.modalTransitionStyle = .crossDissolve
        hote.present(lab, animated: true)
        LabSon.demarrer()
        return true
    }
}

/// Debout sur un iPhone, comme la console qu'il est ; un iPad reste comme on le tient.
final class LabControleur: UIViewController {
    private let fini: () -> Void
    private var veille = false

    init(fini: @escaping () -> Void) {
        self.fini = fini
        super.init(nibName: nil, bundle: nil)
    }

    required init?(coder: NSCoder) { fatalError("init(coder:) n'est pas utilisé") }

    override func loadView() {
        view = LabEcran { [weak self] in self?.revenir() }
    }

    override var supportedInterfaceOrientations: UIInterfaceOrientationMask {
        traitCollection.userInterfaceIdiom == .pad ? .all : .portrait
    }
    override var prefersStatusBarHidden: Bool { true }
    override var prefersHomeIndicatorAutoHidden: Bool { true }
    override var preferredScreenEdgesDeferringSystemGestures: UIRectEdge { .all }

    override func viewWillAppear(_ anime: Bool) {
        super.viewWillAppear(anime)
        // Un instrument : l'écran ne s'éteint pas tout seul.
        veille = UIApplication.shared.isIdleTimerDisabled
        UIApplication.shared.isIdleTimerDisabled = true
    }

    private func revenir() {
        // Une feuille du système est encore ouverte sur lui : elle d'abord.
        guard presentedViewController == nil else { return }
        UIApplication.shared.isIdleTimerDisabled = veille
        dismiss(animated: true) { [fini] in fini() }
    }
}
