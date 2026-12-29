// Les essais du dossier que les appareils partagent (S651), sur le Mac, sans app ni simulateur : essayer.sh --essais.
// (Atelier/Fichiers/Commun.swift et Atelier/Dossier.swift, compilés tels quels.) Doivent finir à 0 échec.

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

/// Le dossier commun (S651), qu'un autre écrit aussi : rien d'inconnu n'est écrasé. Un dossier ordinaire tient lieu d'iCloud.
func essai_le_dossier_commun() {
    let gestion = FileManager.default
    let racine = gestion.temporaryDirectory.appendingPathComponent("atelier-commun-\(UUID().uuidString)").resolvingSymlinksInPath()
    let la = racine.appendingPathComponent("TakoTakt", isDirectory: true)
    try! gestion.createDirectory(at: la, withIntermediateDirectories: true)
    defer {
        Commun.oublier()
        try? gestion.removeItem(at: racine)
    }
    func ailleurs(_ nom: String, _ texte: String) { try! Data(texte.utf8).write(to: la.appendingPathComponent(nom), options: .atomic) }
    func texte(_ nom: String) -> String? { (try? Commun.lire(nom)).map { String(decoding: $0, as: UTF8.self) } }
    func noms() -> [String] { ((try? Commun.lister()) ?? []).compactMap { $0["nom"] as? String }.sorted() }
    func raison(_ faire: () throws -> Void) -> String {
        do { try faire() } catch { return (error as? Dossier.Refus)?.raison ?? "\(error)" }
        return ""
    }

    Commun.oublier()
    verifier(Commun.racine == nil && raison { _ = try Commun.lister() } == "absent", "sans dossier choisi, il n'y a rien")
    verifier((try? Commun.choisir(la)) == "TakoTakt" && Commun.racine?.path == la.path, "choisi, il se nomme et s'ouvre")

    let (un, deux) = (Data("un".utf8), Data("deux".utf8))
    verifier(Commun.marque(Data()) == "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855", "une marque est un sha256")
    verifier((try? Commun.poser("Kelp.atelier", un, nil)) == .fait && texte("Kelp.atelier") == "un", "un neuf se pose")
    verifier((try? Commun.poser("Kelp.atelier", deux, nil)) == .pris && texte("Kelp.atelier") == "un", "la place est prise")
    verifier((try? Commun.poser("Kelp.atelier", deux, Commun.marque(un))) == .fait && texte("Kelp.atelier") == "deux", "on remplace ce qu'on connaît")
    ailleurs("Kelp.atelier", "du Mac")
    verifier((try? Commun.poser("Kelp.atelier", un, Commun.marque(deux))) == .change && texte("Kelp.atelier") == "du Mac", "changé ailleurs, on n'y touche pas")
    try? gestion.removeItem(at: la.appendingPathComponent("Kelp.atelier"))
    verifier((try? Commun.poser("Kelp.atelier", un, Commun.marque(deux))) == .absent && noms() == [], "effacé ailleurs, on le dit")

    ailleurs("a.atelier", "a")
    ailleurs("b.atelier", "b")
    ailleurs(".cache", "x")
    ailleurs(".Loin.atelier.icloud", "x")
    try? gestion.createDirectory(at: la.appendingPathComponent("sous"), withIntermediateDirectories: true)
    verifier(noms() == ["Loin.atelier", "a.atelier", "b.atelier"], "ni caché, ni dossier ; celui d'iCloud, sous son nom (\(noms()))")
    verifier((try? Commun.lister())?.first { $0["nom"] as? String == "Loin.atelier" }?["la"] as? Bool == false, "et il se dit pas encore là")
    verifier(raison { try Commun.deplacer("a.atelier", "b.atelier") } == "refuse" && texte("b.atelier") == "b", "renommer ne remplace rien")
    verifier(raison { try Commun.deplacer("a.atelier", "A.atelier") } == "" && noms().contains("A.atelier"), "une capitale de plus")
    verifier(raison { try Commun.deplacer("z.atelier", "y.atelier") } == "absent", "ce qui n'y est pas ne se renomme pas")
    for nom in ["../x.atelier", "sous/x.atelier", ".x.atelier", "", "a\u{0}b"] {
        verifier(raison { _ = try Commun.lire(nom) } == "refuse", "refusé : \(nom)")
    }

    // Quatre fils ajoutent chacun leurs lignes au même morceau, comme quatre appareils : aucune ne se perd.
    ailleurs("tous.atelier", "")
    DispatchQueue.concurrentPerform(iterations: 4) { fil in
        var fait = 0
        while fait < 25 {
            guard let lu = try? Commun.lire("tous.atelier") else { continue }
            let suite = lu + Data("\(fil).\(fait)\n".utf8)
            if (try? Commun.poser("tous.atelier", suite, Commun.marque(lu))) == .fait { fait += 1 }
        }
    }
    let lignes = Set((texte("tous.atelier") ?? "").split(separator: "\n").map(String.init))
    verifier(lignes.count == 100, "cent écritures de quatre fils, aucune perdue (\(lignes.count))")

    var avis = 0
    let verrou = NSLock()
    Commun.change = { verrou.withLock { avis += 1 } }
    NSFileCoordinator().coordinate(writingItemAt: la.appendingPathComponent("Arrivé.atelier"), options: .forReplacing, error: nil) { try? un.write(to: $0) }
    verifier(attendre { verrou.withLock { avis } > 0 }, "un morceau qui arrive se dit")
    // Derrière : plus rien ne se dit, et l'on y écrit encore. Un signal arrive en trois dixièmes : une seconde et demie le laisse passer.
    func laisserPasser() {
        let fin = Date(timeIntervalSinceNow: 1.5)
        _ = attendre { Date() > fin }
    }
    Commun.guetter(false)
    laisserPasser()
    verrou.withLock { avis = 0 }
    ailleurs("Derriere.atelier", "du Mac, l'app derrière")
    let ecrit = try? Commun.poser("Derriere-ici.atelier", un, nil)
    laisserPasser()
    verifier(verrou.withLock { avis } == 0 && ecrit == .fait, "derrière, on ne surveille plus, et l'on écrit encore")
    Commun.guetter(true)
    verifier(attendre { verrou.withLock { avis } > 0 }, "revenue devant, l'app relit")
    laisserPasser()
    verrou.withLock { avis = 0 }
    ailleurs("Devant.atelier", "du Mac, l'app devant")
    verifier(attendre { verrou.withLock { avis } > 0 }, "et surveille de nouveau")
    Commun.change = nil
    verifier((try? Commun.conflits())?.isEmpty == true, "un dossier ordinaire n'a pas de conflit")

    // Relancée, l'app le retrouve d'elle-même ; retiré, il n'y en a plus.
    try? gestion.removeItem(at: la)
    verifier(Commun.racine == nil && raison { _ = try Commun.poser("x.atelier", un, nil) } == "absent", "le dossier parti, rien ne s'y écrit")
}

/// iCloud retient le fichier : on répond à temps, et plus rien ne s'écrit après coup.
func essai_un_dossier_qui_ne_repond_pas() {
    let gestion = FileManager.default
    let la = gestion.temporaryDirectory.appendingPathComponent("atelier-muet-\(UUID().uuidString)").resolvingSymlinksInPath()
    try! gestion.createDirectory(at: la, withIntermediateDirectories: true)
    let avant = Commun.patience
    Commun.patience = (ecrire: 0.4, bouger: 0.4, lire: 0.4)
    defer {
        Commun.patience = avant
        Commun.oublier()
        try? gestion.removeItem(at: la)
    }
    _ = try! Commun.choisir(la)
    let (un, deux) = (Data("un".utf8), Data("deux".utf8))
    _ = try! Commun.poser("Kelp.atelier", un, nil)

    let (tenu, rendu) = (DispatchSemaphore(value: 0), DispatchSemaphore(value: 0))
    DispatchQueue.global().async {
        NSFileCoordinator().coordinate(writingItemAt: la.appendingPathComponent("Kelp.atelier"), options: .forReplacing, error: nil) { _ in
            tenu.signal()
            Thread.sleep(forTimeInterval: 2.5)
        }
        rendu.signal()
    }
    tenu.wait()
    func raison(_ faire: () throws -> Void) -> String {
        do { try faire() } catch { return (error as? Dossier.Refus)?.raison ?? "\(error)" }
        return ""
    }
    let depart = Date()
    verifier(raison { _ = try Commun.poser("Kelp.atelier", deux, Commun.marque(un)) } == "attend", "retenu, l'écriture dit « attend »")
    verifier(raison { _ = try Commun.lire("Kelp.atelier") } == "attend", "la lecture aussi")
    verifier(raison { try Commun.jeter("Kelp.atelier") } == "attend", "la corbeille aussi")
    verifier(Date().timeIntervalSince(depart) < 2.4, "sans attendre qu'on le rende")
    rendu.wait()
    Thread.sleep(forTimeInterval: 0.3)
    verifier((try? Commun.lire("Kelp.atelier")) == un, "rendu, rien de ce qu'on avait abandonné n'y est arrivé")
    verifier((try? Commun.poser("Kelp.atelier", deux, Commun.marque(un))) == .fait, "et l'on y écrit de nouveau")
}

/// Le signet ne vaut plus : cela se dit, sous le nom qu'il avait ; et il revient tout seul si le dossier revient.
func essai_un_dossier_perdu() {
    let gestion = FileManager.default
    let racine = gestion.temporaryDirectory.appendingPathComponent("atelier-perdu-\(UUID().uuidString)").resolvingSymlinksInPath()
    let la = racine.appendingPathComponent("TakoTakt", isDirectory: true)
    try! gestion.createDirectory(at: la, withIntermediateDirectories: true)
    defer {
        Commun.oublier()
        try? gestion.removeItem(at: racine)
    }
    func dit() -> String {
        let (nom, perdu) = Commun.ou()
        return "\(nom ?? "aucun")\(perdu ? ", perdu" : "")"
    }
    Commun.oublier()
    verifier(dit() == "aucun", "rien de choisi")
    _ = try! Commun.choisir(la)
    verifier(dit() == "TakoTakt", "choisi")
    Commun.repartir()
    verifier(dit() == "TakoTakt" && Commun.racine?.resolvingSymlinksInPath().path == la.path, "relancée, l'app le retrouve")

    // Déplacé dans Fichiers pendant que l'app était fermée : le signet le suit.
    let ailleurs = racine.appendingPathComponent("Morceaux", isDirectory: true)
    try! gestion.moveItem(at: la, to: ailleurs)
    Commun.repartir()
    verifier(dit() == "Morceaux", "renommé, il est suivi (\(dit()))")

    try! gestion.removeItem(at: ailleurs)
    verifier(dit() == "Morceaux, perdu", "effacé, il se dit perdu (\(dit()))")
    Commun.repartir()
    verifier(dit() == "Morceaux, perdu", "et au lancement d'après aussi (\(dit()))")
    var refus = ""
    do { _ = try Commun.poser("x.atelier", Data(), nil) } catch { refus = (error as? Dossier.Refus)?.raison ?? "" }
    verifier(refus == "absent", "rien ne s'y écrit")
    try! gestion.createDirectory(at: ailleurs, withIntermediateDirectories: true)
    verifier(dit() == "Morceaux", "revenu, il sert de nouveau (\(dit()))")
    try! gestion.removeItem(at: ailleurs)
    Commun.oublier()
    verifier(dit() == "aucun", "on y renonce")
}

@main
enum Essais {
    static func main() {
        essai_le_dossier_commun()
        essai_un_dossier_qui_ne_repond_pas()
        essai_un_dossier_perdu()
        print("\(verifies) vérifications, \(echecs) échecs")
        exit(echecs == 0 ? 0 : 1)
    }
}
