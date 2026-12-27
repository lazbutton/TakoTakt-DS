// Le tuyau : les octets entre la page et le moteur, par une prise déjà ouverte (un bout d'un socketpair). Ce qu'il promet
// est écrit dans app/src/pont-coque/coque.ts (« Tuyau », « Le fil »).
//
// Du moteur vers la page : un fil lit tout ce qui est lisible, le donne d'un coup, et ne relit rien avant que la page ne
// l'ait pris. Une nouvelle seule part donc aussitôt, et le retard ne grandit pas : quand la page tarde (ou dort, l'app
// derrière), la prise se remplit, et c'est le moteur qui jette sa position et ses niveaux (lien/serveur).
//
// De la page vers le moteur : une file, dans l'ordre, sans que le fil principal attende.

import Foundation

final class Tuyau {
    /// Un paquet ne dépasse pas cette taille.
    private static let paquetMax = 256 << 10
    /// Ce que la prise retient sans qu'on la lise : de quoi tenir une rafale, pas assez pour vieillir.
    private static let retenue: Int32 = 64 << 10

    /// Donne un paquet à la page (en base64) ; « pris » : elle a rendu la main. Toujours sur le fil principal.
    typealias Livrer = (_ base64: String, _ pris: @escaping () -> Void) -> Void

    private let prise: Int32
    private let livrer: Livrer
    private let ferme: (_ detail: String) -> Void
    private let ecriture = DispatchQueue(label: "atelier.tuyau.ecriture", qos: .userInteractive)
    /// La prise est fermée : son numéro peut déjà servir à un autre fichier. Sur la file d'écriture seulement.
    private var fermee = false

    // Sous « etat » : ce que se partagent le fil qui lit et le fil principal.
    private let etat = NSCondition()
    private var enVol = false
    private var fini = false

    /// Prend la prise à son compte et la ferme à la fin. « ferme » : l'autre bout est parti ; une fois, après ses derniers
    /// octets, et jamais après finir().
    init(prise: Int32, livrer: @escaping Livrer, ferme: @escaping (_ detail: String) -> Void) {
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

    /// Une paire de prises, un bout pour chacun ; nil : le système n'en donne plus (errno dit pourquoi).
    static func paire() -> (tuyau: Int32, moteur: Int32)? {
        var bouts: [Int32] = [-1, -1]
        guard socketpair(AF_UNIX, SOCK_STREAM, 0, &bouts) == 0 else { return nil }
        for bout in bouts {
            var taille = retenue
            setsockopt(bout, SOL_SOCKET, SO_SNDBUF, &taille, socklen_t(MemoryLayout<Int32>.size))
            setsockopt(bout, SOL_SOCKET, SO_RCVBUF, &taille, socklen_t(MemoryLayout<Int32>.size))
        }
        return (bouts[0], bouts[1])
    }

    /// Des octets en base64, tels que la page les donne.
    func ecrire(_ base64: String) {
        ecriture.async { [self] in
            guard !fermee, let octets = Data(base64Encoded: base64) else { return }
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

    /// Raccroche, une fois parti ce qui était écrit. Du fil principal ; plus rien n'arrive à la page ensuite.
    func finir() {
        etat.lock()
        fini = true
        etat.broadcast()
        etat.unlock()
        // Réveille le fil qui lit, qui ferme la prise. (Une écriture retenue par un moteur muet finit quand on l'arrête.)
        ecriture.async { [self] in
            if !fermee { shutdown(prise, SHUT_RDWR) }
        }
    }

    private func lire() {
        let tampon = UnsafeMutableRawPointer.allocate(byteCount: Self.paquetMax, alignment: 16)
        defer { tampon.deallocate() }
        while true {
            var n = recv(prise, tampon, Self.paquetMax, 0)
            if n < 0 && errno == EINTR { continue }
            if n <= 0 { break }
            // Le reste de ce qui est là, sans attendre.
            while n < Self.paquetMax {
                let suite = recv(prise, tampon + n, Self.paquetMax - n, MSG_DONTWAIT)
                if suite <= 0 { break }
                n += suite
            }
            donner(Data(bytes: tampon, count: n).base64EncodedString())
        }
        // Une écriture peut être en cours : la prise se ferme après elle.
        ecriture.async { [self] in
            fermee = true
            close(prise)
        }
        DispatchQueue.main.async { [self] in
            if !estFini { ferme("the engine closed its socket") }
        }
    }

    /// Donne un paquet, et attend que la page l'ait pris, ou qu'on raccroche.
    private func donner(_ texte: String) {
        etat.withLock { enVol = true }
        DispatchQueue.main.async { [self] in
            if estFini { return }
            livrer(texte) { [self] in
                etat.withLock {
                    enVol = false
                    etat.signal()
                }
            }
        }
        etat.withLock {
            while enVol && !fini { etat.wait() }
        }
    }

    private var estFini: Bool { etat.withLock { fini } }
}
