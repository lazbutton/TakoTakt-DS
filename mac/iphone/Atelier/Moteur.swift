// Le moteur de l'Atelier, dans l'app : lancé sur un bout d'un socketpair, l'autre bout est au tuyau.
//
// Un seul à la fois. Lancer et arrêter passent par une file : un moteur neuf attend que celui d'avant ait fini, sans
// retenir l'écran. Relancer autant qu'on veut : le moteur n'y garde rien, c'est la page qui lui redit le projet.

import Foundation

final class Moteur {
    struct Refus: Error {
        let detail: String
    }

    static var version: String { String(cString: atelier_version()) }

    private let file = DispatchQueue(label: "atelier.moteur", qos: .userInitiated)
    // Sur la file seulement.
    private var courant: OpaquePointer?
    private var veille = Veille.reveil
    // Sur le fil principal seulement.
    private var tuyau: Tuyau?
    /// Change à chaque lancer et à chaque arrêt : ce qu'un moteur d'avant dit encore ne compte plus.
    private var tour = 0
    /// La lecture tourne : c'est le moteur qui le dit, page figée ou non.
    private(set) var joue = false
    /// Appelé à chaque fois qu'elle part ou s'arrête.
    var lecture: ((_ joue: Bool) -> Void)?

    /// atelier_veille (atelier_embarque.h).
    enum Veille: Int32 {
        case reveil = 0, dort = 1, derriere = 2
    }

    /// Arrête celui qui tourne et en lance un neuf. « ferme » : il est parti de lui-même. Tout se dit sur le fil principal.
    func lancer(livrer: @escaping Tuyau.Livrer, ferme: @escaping (_ detail: String) -> Void,
                suite: @escaping (Result<Void, Refus>) -> Void) {
        arreter()
        let ici = tour
        file.async { [self] in
            guard let bouts = Tuyau.paire() else {
                let pourquoi = String(cString: strerror(errno))
                return DispatchQueue.main.async { suite(.failure(Refus(detail: pourquoi))) }
            }
            var options = atelier_options_neuves()
            options.drapeaux = Self.drapeaux
            options.fils = UInt32(clamping: UserDefaults.standard.integer(forKey: Banc.fils))
            // Le moteur vit moins longtemps que nous : la file le tient jusqu'à ce qu'il soit arrêté.
            options.pour = Unmanaged.passUnretained(self).toOpaque()
            options.lecture = { pour, joue in
                let moi = Unmanaged<Moteur>.fromOpaque(pour!).takeUnretainedValue()
                DispatchQueue.main.async { moi.dire(joue != 0) }
            }
            options.micro = { _, ouvrir in
                if ouvrir != 0 { return Micro.ouvrir() ? 1 : 0 }
                Micro.fermer()
                return 1
            }
            var pourquoi = [CChar](repeating: 0, count: 256)
            guard let moteur = atelier_lancer(bouts.moteur, &options, &pourquoi, pourquoi.count) else {
                close(bouts.tuyau)
                close(bouts.moteur)
                let detail = String(cString: pourquoi)
                return DispatchQueue.main.async { suite(.failure(Refus(detail: detail))) }
            }
            courant = moteur
            Micro.moteur = moteur
            if veille != .reveil { atelier_veille(moteur, veille.rawValue) }
            DispatchQueue.main.async { [self] in
                // Remplacé avant d'avoir servi : la file l'a déjà arrêté, ou va le faire.
                guard tour == ici else {
                    close(bouts.tuyau)
                    return suite(.failure(Refus(detail: "un autre moteur a pris sa place")))
                }
                tuyau = Tuyau(prise: bouts.tuyau, livrer: livrer, ferme: ferme)
                suite(.success(()))
            }
        }
    }

    /// En base64, comme la page les donne ; jetés s'il n'y a pas de moteur.
    func ecrire(_ base64: String) { tuyau?.ecrire(base64) }

    /// Ce que la page avait déjà écrit (son au revoir) est lu d'abord.
    func arreter() {
        tour += 1
        tuyau?.finir()
        tuyau = nil
        file.async { [self] in
            guard let moteur = courant else { return }
            courant = nil
            atelier_arreter(moteur)
        }
    }

    /// Un moteur lancé plus tard y entre aussi.
    func veiller(_ comment: Veille) {
        file.async { [self] in
            veille = comment
            if let moteur = courant { atelier_veille(moteur, comment.rawValue) }
        }
    }

    /// Lire ou arrêter sans la page (l'écran verrouillé). Endormi de force (le Lab a le son), rien : lire le réveillerait.
    func lire(_ oui: Bool) {
        file.async { [self] in
            if let moteur = courant, veille != .dort { atelier_lecture(moteur, oui ? 1 : 0) }
        }
    }

    private func dire(_ joue: Bool) {
        guard joue != self.joue else { return }
        self.joue = joue
        lecture?(joue)
    }

    /// Ce que dit le moteur de lui-même, pour les essais et le banc.
    func regarder(_ suite: @escaping (atelier_etat?) -> Void) {
        file.async { [self] in
            var etat: atelier_etat?
            if let moteur = courant {
                var e = atelier_etat()
                e.taille = UInt32(MemoryLayout<atelier_etat>.size)
                atelier_regarder(moteur, &e)
                etat = e
            }
            DispatchQueue.main.async { suite(etat) }
        }
    }

    /// Le simulateur joue sur les haut-parleurs du Mac : tout s'y calcule, et rien n'en sort. « --avec-son » le rend.
    static var drapeaux: UInt32 {
        #if targetEnvironment(simulator)
        ProcessInfo.processInfo.arguments.contains("--avec-son") ? 0 : UInt32(ATELIER_A_ZERO)
        #else
        0
        #endif
    }
}
