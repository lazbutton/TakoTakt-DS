// Les essais du tuyau et du dossier, sur le Mac, sans app ni simulateur : iphone.sh --essais.
// (Atelier/Tuyau.swift et Atelier/Dossier.swift compilés tels quels.) Doivent finir à 0 échec.

import Foundation

var echecs = 0
var verifies = 0
func verifier(_ oui: Bool, _ quoi: String) {
    verifies += 1
    if !oui {
        echecs += 1
        print("ÉCHEC : \(quoi)")
    }
}

/// Fait tourner le fil principal jusqu'à ce que « fini » soit vrai ; faux après dix secondes.
func attendre(_ fini: () -> Bool) -> Bool {
    let fin = Date(timeIntervalSinceNow: 10)
    while !fini() {
        if Date() > fin { return false }
        RunLoop.main.run(mode: .default, before: Date(timeIntervalSinceNow: 0.005))
    }
    return true
}

func paire() -> (Int32, Int32) {
    var p: [Int32] = [0, 0]
    precondition(socketpair(AF_UNIX, SOCK_STREAM, 0, &p) == 0)
    return (p[0], p[1])
}

/// Écrit tout, d'un autre fil ; rend un compteur de ce qui est passé.
final class Verseur: @unchecked Sendable {
    private let verrou = NSLock()
    private var n = 0
    var fait: Int { verrou.withLock { n } }
    func verser(_ octets: Data, dans prise: Int32) {
        Thread.detachNewThread { [self] in
            octets.withUnsafeBytes { p in
                while fait < p.count {
                    let e = write(prise, p.baseAddress! + fait, min(4096, p.count - fait))
                    if e <= 0 { return }
                    verrou.withLock { n += e }
                }
            }
        }
    }
}

func octets(_ n: Int) -> Data {
    var graine: UInt32 = 1
    return Data((0..<n).map { _ in
        graine = graine &* 1_664_525 &+ 1_013_904_223
        return UInt8(graine >> 24)
    })
}

func essai_tout_arrive_dans_l_ordre() {
    let (a, b) = paire()
    var recu = Data(), lots = 0
    let tuyau = Tuyau(prise: a, livrer: { texte, pris in
        recu.append(Data(base64Encoded: texte)!)
        lots += 1
        // La page tarde : ce qui arrive entre-temps attend, et part en un lot.
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.002, execute: pris)
    }, ferme: { verifier(false, "l'autre bout n'est pas parti") })
    let tout = octets(3_000_000)
    let v = Verseur()
    v.verser(tout, dans: b)
    verifier(attendre { recu.count >= tout.count }, "trois méga-octets arrivent")
    verifier(recu == tout, "les octets sont les mêmes, dans l'ordre")
    verifier(lots < 732, "une page lente reçoit moins de lots que d'écritures (\(lots))")
    tuyau.finir()
    close(b)
}

func essai_un_seul_lot_en_route() {
    let (a, b) = paire()
    var enRoute = 0, pire = 0
    var reprendre: (() -> Void)?
    var recu = 0
    let tuyau = Tuyau(prise: a, livrer: { texte, pris in
        enRoute += 1
        pire = max(pire, enRoute)
        recu += Data(base64Encoded: texte)!.count
        reprendre = { enRoute -= 1; pris() }
    }, ferme: {})
    _ = "un".withCString { write(b, $0, 2) }
    verifier(attendre { recu == 2 }, "deux octets partent sans attendre un lot")
    _ = "deux".withCString { write(b, $0, 4) }
    RunLoop.main.run(until: Date(timeIntervalSinceNow: 0.05))
    verifier(recu == 2, "tant que la page n'a pas pris le premier, rien ne part")
    reprendre?()
    verifier(attendre { recu == 6 }, "la suite part au retour du premier")
    verifier(pire == 1, "jamais deux lots à la fois")
    tuyau.finir()
    close(b)
}

func essai_une_page_suspendue_ne_remplit_pas_la_memoire() {
    let (a, b) = paire()
    var recu = Data()
    var reprendre: (() -> Void)?
    let tuyau = Tuyau(prise: a, livrer: { texte, pris in
        recu.append(Data(base64Encoded: texte)!)
        if reprendre == nil { reprendre = pris } else { pris() }
    }, ferme: {})
    let tout = octets(12_000_000)
    let v = Verseur()
    v.verser(tout, dans: b)
    // Il s'arrête quand ce qui attend déborde : on attend qu'il n'avance plus.
    var avant = -1
    while v.fait != avant || avant == 0 {
        avant = v.fait
        RunLoop.main.run(until: Date(timeIntervalSinceNow: 0.2))
    }
    verifier(v.fait < 6_000_000, "l'écriture du moteur s'arrête (\(v.fait) octets)")
    reprendre?()
    verifier(attendre { recu.count >= tout.count }, "tout arrive quand la page revient")
    verifier(recu == tout, "et dans l'ordre")
    tuyau.finir()
    close(b)
}

func essai_la_page_ecrit() {
    let (a, b) = paire()
    let tuyau = Tuyau(prise: a, livrer: { _, pris in pris() }, ferme: {})
    let tout = octets(1_000_000)
    for i in stride(from: 0, to: tout.count, by: 7_001) { tuyau.ecrire(tout.subdata(in: i..<min(i + 7_001, tout.count))) }
    var lu = Data()
    var tampon = [UInt8](repeating: 0, count: 65_536)
    while lu.count < tout.count {
        let n = read(b, &tampon, tampon.count)
        if n <= 0 { break }
        lu.append(contentsOf: tampon[0..<n])
    }
    verifier(lu == tout, "ce que la page écrit arrive entier, dans l'ordre")
    tuyau.finir()
    close(b)
}

func essai_le_moteur_part() {
    let (a, b) = paire()
    var ferme = 0, recu = Data()
    let tuyau = Tuyau(prise: a, livrer: { texte, pris in recu.append(Data(base64Encoded: texte)!); pris() }, ferme: { ferme += 1 })
    _ = "adieu".withCString { write(b, $0, 5) }
    close(b)
    verifier(attendre { ferme == 1 }, "la fin se dit")
    verifier(recu == Data("adieu".utf8), "après les derniers octets")
    tuyau.ecrire(Data([1, 2, 3]))      // ni signal, ni plantage
    tuyau.finir()
    RunLoop.main.run(until: Date(timeIntervalSinceNow: 0.05))
    verifier(ferme == 1, "une seule fois")

    let (c, d) = paire()
    var dit = false
    let autre = Tuyau(prise: c, livrer: { _, pris in pris() }, ferme: { dit = true })
    autre.finir()
    var o: UInt8 = 0
    verifier(read(d, &o, 1) == 0, "raccrocher ferme la prise du moteur")
    RunLoop.main.run(until: Date(timeIntervalSinceNow: 0.05))
    verifier(!dit, "et ne se dit pas")
    close(d)
}

func essai_le_dossier_ne_se_quitte_pas() {
    for mauvais in ["", "/etc/passwd", "../a", "a/../b", "a//b", ".cache", "a/.b", "a/", "a\0b", String(repeating: "é", count: 500)] {
        verifier((try? Dossier.fichier(mauvais)) == nil, "« \(mauvais.prefix(20)) » est refusé")
    }
    for bon in ["Démo.atelier", "Sons/Caisse 2.wav", "a..b"] {
        verifier((try? Dossier.fichier(bon))?.path.hasSuffix("/" + bon) == true, "« \(bon) » est permis")
    }
}

@main
enum Essais {
    static func main() {
        essai_tout_arrive_dans_l_ordre()
        essai_un_seul_lot_en_route()
        essai_une_page_suspendue_ne_remplit_pas_la_memoire()
        essai_la_page_ecrit()
        essai_le_moteur_part()
        essai_le_dossier_ne_se_quitte_pas()
        print("\(verifies) vérifications, \(echecs) échecs")
        exit(echecs == 0 ? 0 : 1)
    }
}
