// Le tuyau : les octets entre la page et le moteur, par une prise déjà ouverte (un bout d'un socketpair).
//
// Du moteur vers la page : un fil lit la prise. Un lot part dès qu'il y a de quoi, s'il n'y en a pas déjà un en route ;
// sinon les octets attendent et partent ensemble au retour du précédent. Une nouvelle seule n'attend donc rien, et une
// page lente reçoit de gros lots plutôt qu'une file sans fin. Quand trop d'octets attendent (une page suspendue, l'app
// derrière), le fil cesse de lire : c'est le moteur qui jette alors sa position et ses niveaux (lien/serveur).
//
// De la page vers le moteur : une file, dans l'ordre, sans lot ni attente.

import Foundation

final class Tuyau {
    /// Au-delà, on ne lit plus la prise tant que la page n'a pas pris ce qui attend.
    private static let attenteMax = 4 << 20
    /// Un lot ne dépasse pas cette taille : la page garde la main entre deux.
    private static let lotMax = 512 << 10

    /// Donne un lot à la page ; elle appelle « pris » une fois qu'elle l'a. Toujours sur le fil principal.
    typealias Livrer = (_ base64: String, _ pris: @escaping () -> Void) -> Void

    private let prise: Int32
    private let livrer: Livrer
    private let ferme: () -> Void
    private let ecriture = DispatchQueue(label: "atelier.tuyau.ecriture", qos: .userInteractive)

    // Sous « etat » : ce que se partagent le fil qui lit et le fil principal.
    private let etat = NSCondition()
    private var attente = Data()
    private var enRoute = false
    private var fini = false
    /// La prise est fermée : son numéro peut déjà servir à un autre fichier. Sur la file d'écriture seulement.
    private var fermee = false

    /// Prend la prise à son compte et la ferme à la fin. « ferme » : l'autre bout est parti (jamais après finir()).
    init(prise: Int32, livrer: @escaping Livrer, ferme: @escaping () -> Void) {
        self.prise = prise
        self.livrer = livrer
        self.ferme = ferme
        // Écrire à un moteur parti rend une erreur, pas un signal qui tuerait l'app.
        var oui: Int32 = 1
        setsockopt(prise, SOL_SOCKET, SO_NOSIGPIPE, &oui, socklen_t(MemoryLayout<Int32>.size))
        let fil = Thread { [self] in lire() }
        fil.name = "atelier.tuyau.lecture"
        fil.qualityOfService = .userInteractive
        fil.start()
    }

    func ecrire(_ octets: Data) {
        ecriture.async { [self] in
            if fermee { return }
            octets.withUnsafeBytes { p in
                var fait = 0
                while fait < p.count {
                    let n = write(prise, p.baseAddress! + fait, p.count - fait)
                    if n > 0 {
                        fait += n
                    } else if errno != EINTR {
                        return      // l'autre bout est parti : le fil qui lit le dira
                    }
                }
            }
        }
    }

    /// Raccroche. Plus rien n'arrive à la page ensuite.
    func finir() {
        etat.lock()
        fini = true
        attente = Data()
        etat.broadcast()
        etat.unlock()
        // Réveille le fil qui lit et une écriture en cours ; le premier ferme la prise.
        shutdown(prise, SHUT_RDWR)
    }

    private func lire() {
        let taille = 64 << 10
        let tampon = UnsafeMutableRawPointer.allocate(byteCount: taille, alignment: 16)
        defer { tampon.deallocate() }
        while true {
            etat.lock()
            while attente.count > Self.attenteMax && !fini { etat.wait() }
            let stop = fini
            etat.unlock()
            if stop { break }
            let n = read(prise, tampon, taille)
            if n < 0 && errno == EINTR { continue }
            if n <= 0 { break }
            etat.lock()
            if !fini { attente.append(tampon.assumingMemoryBound(to: UInt8.self), count: n) }
            etat.unlock()
            partir()
        }
        etat.lock()
        let voulu = fini
        etat.unlock()
        // Une écriture peut être en cours : la prise se ferme après elle.
        ecriture.async { [self] in
            fermee = true
            close(prise)
        }
        if !voulu { DispatchQueue.main.async(execute: ferme) }
    }

    /// Fait partir ce qui attend, s'il n'y a pas déjà un lot en route.
    private func partir() {
        etat.lock()
        guard !enRoute, !fini, !attente.isEmpty else { return etat.unlock() }
        enRoute = true
        let lot = Data(attente.prefix(Self.lotMax))
        attente = Data(attente.dropFirst(lot.count))
        etat.signal()
        etat.unlock()
        let texte = lot.base64EncodedString()
        DispatchQueue.main.async { [self] in
            livrer(texte) { [self] in
                etat.lock()
                enRoute = false
                etat.unlock()
                partir()
            }
        }
    }
}
