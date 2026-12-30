// La vie de l'app (S452) : ce que le système lui fait, ce qu'on en dit à la page, et ce qui se passe sans elle. Le contrat est
// app/src/pont-coque/coque.ts (« La vie de l'app »).
//
//   derrière     la page l'apprend d'abord (elle lâche ce qui est tenu, et enregistre), puis le moteur : il joue encore si l'on
//                lisait, et s'endort seul dès que plus rien ne s'entend (ATELIER_DERRIERE). Ensuite la page peut être figée :
//                rien ne compte plus sur elle.
//   devant       le moteur réveillé, puis la page.
//   un appel     rien ici : la sortie du moteur se tait, il arrête la lecture, et seul un geste la rend (sortie_ios.mm,
//                Moteur::interrompre).
//   l'écran      EcranVerrouille.swift.
//   verrouillé
//   le Lab       (S711) le moteur dort tant qu'il est ouvert, même si l'app passe derrière et revient : le son est à lui.

import AVFAudio
import UIKit

@MainActor
final class Vie {
    private let moteur: Moteur
    private let dire: (_ moment: String) -> Void
    private let ecran: EcranVerrouille
    /// La page a demandé d'entendre la vie de l'app.
    private var suivie = false
    private var sansFil = false
    private(set) var derriere = false
    /// TakoTakt Lab est par-dessus la page, et le son est à lui.
    var auLab = false {
        didSet { if auLab != oldValue { moteur.veiller(auLab ? .dort : derriere ? .derriere : .reveil) } }
    }
    /// Ce qui attend qu'on revienne : la page tombée, à relever.
    private var auRetour: (() -> Void)?

    init(moteur: Moteur, dire: @escaping (_ moment: String) -> Void) {
        self.moteur = moteur
        self.dire = dire
        ecran = EcranVerrouille { [weak moteur] in moteur?.lire($0) }
        moteur.lecture = { [weak self] joue in self?.ecran.lecture(joue) }
        #if targetEnvironment(simulator)
        Essai.vie = (moteur, ecran)
        #endif
        entendre(UIApplication.didEnterBackgroundNotification) { $0.passerDerriere() }
        entendre(UIApplication.willEnterForegroundNotification) { $0.revenir() }
        entendre(UIApplication.didReceiveMemoryWarningNotification) { $0.direALaPage("memoire") }
        entendre(AVAudioSession.routeChangeNotification) { $0.regarderLeCasque() }
    }

    func suivre() {
        suivie = true
        sansFil = false
        regarderLeCasque()
    }

    func titre(_ nom: String) { ecran.titre(nom) }

    /// Le programme de la page est tombé. « relever » : la charge à neuf, tout de suite ou au retour.
    func pageTombee(_ relever: @escaping () -> Void) {
        suivie = false
        let chute = LoiDeLaVie.pageTombee(derriere: derriere, joue: moteur.joue)
        if !chute.garderLeMoteur { moteur.arreter() }
        if chute.attendreLeRetour { auRetour = relever } else { relever() }
    }

    func partir() {
        suivie = false
        auRetour = nil
        moteur.arreter()
        ecran.partir()
    }

    private func passerDerriere() {
        derriere = true
        direALaPage("derriere")
        if !auLab { moteur.veiller(.derriere) }
    }

    private func revenir() {
        derriere = false
        if !auLab { moteur.veiller(.reveil) }
        if let relever = auRetour {
            auRetour = nil
            // La page neuve en demandera un neuf : celui-ci ne doit rien dire à une page qui se charge.
            moteur.arreter()
            relever()
        } else {
            direALaPage("devant")
        }
    }

    private func regarderLeCasque() {
        let ici = LoiDeLaVie.sansFil(AVAudioSession.sharedInstance().currentRoute.outputs.map(\.portType.rawValue))
        if ici && !sansFil { direALaPage("casque") }
        // Pas encore suivie, elle l'apprendra en suivant.
        sansFil = ici && suivie
    }

    private func direALaPage(_ moment: String) {
        if suivie { dire(moment) }
    }

    private func entendre(_ nom: Notification.Name, _ faire: @escaping @MainActor (Vie) -> Void) {
        NotificationCenter.default.addObserver(forName: nom, object: nil, queue: .main) { [weak self] _ in
            MainActor.assumeIsolated { if let self { faire(self) } }
        }
    }
}
