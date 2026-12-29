// Les essais du tuyau et du dossier, sur le Mac, sans app ni simulateur : iphone.sh --essais.
// (Atelier/Tuyau.swift, Atelier/Dossier.swift, Atelier/Maj/Versions.swift… compilés tels quels.) Doivent finir à 0 échec.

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
    let (a, b) = Tuyau.paire()!
    var recu = Data(), paquets = 0, pire = 0
    let tuyau = Tuyau(prise: a, livrer: { texte, pris in
        let octets = Data(base64Encoded: texte)!
        recu.append(octets)
        pire = max(pire, octets.count)
        paquets += 1
        // La page tarde : ce qui arrive entre-temps attend, et part en un paquet.
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.002, execute: pris)
    }, ferme: { _ in verifier(false, "l'autre bout n'est pas parti") })
    let tout = octets(3_000_000)
    let v = Verseur()
    v.verser(tout, dans: b)
    verifier(attendre { recu.count >= tout.count }, "trois méga-octets arrivent")
    verifier(recu == tout, "les octets sont les mêmes, dans l'ordre")
    verifier(paquets < 732, "une page lente reçoit moins de paquets que d'écritures (\(paquets))")
    verifier(pire <= 256 << 10, "jamais plus de 256 Ko par paquet (\(pire))")
    tuyau.finir()
    close(b)
}

func essai_la_vie_de_l_app() {
    typealias Loi = LoiDeLaVie
    // Devant : la page revient tout de suite, sur un moteur neuf. Derrière, elle attend ; et si l'on jouait, on joue encore.
    for joue in [false, true] {
        verifier(Loi.pageTombee(derriere: false, joue: joue) == Loi.Chute(garderLeMoteur: false, attendreLeRetour: false), "devant, joue \(joue)")
        verifier(Loi.pageTombee(derriere: true, joue: joue) == Loi.Chute(garderLeMoteur: joue, attendreLeRetour: true), "derrière, joue \(joue)")
    }
    verifier(Loi.sansFil(["BluetoothA2DPOutput"]) && Loi.sansFil(["Speaker", "BluetoothLE"]), "un casque sans fil")
    verifier(!Loi.sansFil(["Speaker"]) && !Loi.sansFil(["Headphones"]) && !Loi.sansFil([]), "ni le haut-parleur, ni un casque à fil")
    // L'écran verrouillé ne montre rien tant qu'on n'a rien lu ; ensuite il garde le morceau, arrêté ou non.
    var a = Loi.Affiche()
    a.titre = "Demo"
    a.lecture(false)
    verifier(!a.visible, "rien de lu, rien d'affiché")
    a.lecture(true)
    a.lecture(false)
    verifier(a.visible && !a.joue && a.titre == "Demo", "arrêté, il reste affiché")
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
    Commun.change = nil
    verifier((try? Commun.conflits())?.isEmpty == true, "un dossier ordinaire n'a pas de conflit")

    // Relancée, l'app le retrouve d'elle-même ; retiré, il n'y en a plus.
    try? gestion.removeItem(at: la)
    verifier(Commun.racine == nil && raison { _ = try Commun.poser("x.atelier", un, nil) } == "absent", "le dossier parti, rien ne s'y écrit")
}

func essai_un_seul_paquet_en_vol() {
    let (a, b) = Tuyau.paire()!
    var enVol = 0, pire = 0
    var reprendre: (() -> Void)?
    var recu = 0
    let tuyau = Tuyau(prise: a, livrer: { texte, pris in
        enVol += 1
        pire = max(pire, enVol)
        recu += Data(base64Encoded: texte)!.count
        reprendre = { enVol -= 1; pris() }
    }, ferme: { _ in })
    _ = "un".withCString { write(b, $0, 2) }
    verifier(attendre { recu == 2 }, "deux octets partent sans attendre un lot")
    _ = "deux".withCString { write(b, $0, 4) }
    _ = "trois".withCString { write(b, $0, 5) }
    RunLoop.main.run(until: Date(timeIntervalSinceNow: 0.05))
    verifier(recu == 2, "tant que la page n'a pas pris le premier, rien ne part")
    reprendre?()
    verifier(attendre { recu == 11 }, "la suite part d'un coup au retour du premier")
    verifier(pire == 1, "jamais deux paquets à la fois")
    tuyau.finir()
    close(b)
}

func essai_une_page_qui_tarde_n_est_pas_lue_d_avance() {
    let (a, b) = Tuyau.paire()!
    var recu = Data()
    var reprendre: (() -> Void)?
    let tuyau = Tuyau(prise: a, livrer: { texte, pris in
        recu.append(Data(base64Encoded: texte)!)
        if reprendre == nil { reprendre = pris } else { pris() }
    }, ferme: { _ in })
    let tout = octets(2_000_000)
    let v = Verseur()
    v.verser(tout, dans: b)
    verifier(attendre { reprendre != nil }, "le premier paquet arrive")
    // La page garde la main : on attend que le moteur n'écrive plus.
    var avant = -1
    while v.fait != avant {
        avant = v.fait
        RunLoop.main.run(until: Date(timeIntervalSinceNow: 0.2))
    }
    verifier(v.fait - recu.count <= 200_000, "le moteur ne peut plus écrire : \(v.fait - recu.count) octets retenus")
    reprendre?()
    verifier(attendre { recu.count >= tout.count }, "tout arrive quand la page revient")
    verifier(recu == tout, "et dans l'ordre")
    tuyau.finir()
    close(b)
}

func essai_la_page_ecrit() {
    let (a, b) = Tuyau.paire()!
    let tuyau = Tuyau(prise: a, livrer: { _, pris in pris() }, ferme: { _ in })
    let tout = octets(1_000_000)
    for i in stride(from: 0, to: tout.count, by: 7_001) {
        tuyau.ecrire(tout.subdata(in: i..<min(i + 7_001, tout.count)).base64EncodedString())
    }
    tuyau.ecrire("pas du base64 !")
    // Ce qui est écrit arrive, même si l'on raccroche aussitôt.
    tuyau.finir()
    var lu = Data()
    var tampon = [UInt8](repeating: 0, count: 65_536)
    while true {
        let n = read(b, &tampon, tampon.count)
        if n <= 0 { break }
        lu.append(contentsOf: tampon[0..<n])
    }
    verifier(lu == tout, "ce que la page écrit arrive entier, dans l'ordre (\(lu.count))")
    close(b)
}

func essai_le_moteur_part() {
    let (a, b) = Tuyau.paire()!
    var ferme = 0, recu = Data()
    let tuyau = Tuyau(prise: a, livrer: { texte, pris in recu.append(Data(base64Encoded: texte)!); pris() }, ferme: { _ in
        verifier(recu == Data("adieu".utf8), "la fin se dit après les derniers octets")
        ferme += 1
    })
    _ = "adieu".withCString { write(b, $0, 5) }
    close(b)
    verifier(attendre { ferme == 1 }, "la fin se dit")
    tuyau.ecrire(Data([1, 2, 3]).base64EncodedString())      // ni signal, ni plantage
    tuyau.finir()
    RunLoop.main.run(until: Date(timeIntervalSinceNow: 0.05))
    verifier(ferme == 1, "une seule fois")
}

func essai_raccrocher() {
    let (a, b) = Tuyau.paire()!
    var recu = 0, dit = false
    let tuyau = Tuyau(prise: a, livrer: { _, _ in recu += 1 }, ferme: { _ in dit = true })
    _ = "un".withCString { write(b, $0, 2) }
    verifier(attendre { recu == 1 }, "un paquet part, et la page ne le rend jamais")
    _ = "deux".withCString { write(b, $0, 4) }
    tuyau.finir()
    // La prise du moteur se ferme, bien que la page n'ait pas rendu la main.
    var o: UInt8 = 0
    verifier(read(b, &o, 1) == 0, "raccrocher ferme la prise du moteur")
    RunLoop.main.run(until: Date(timeIntervalSinceNow: 0.05))
    verifier(recu == 1 && !dit, "plus un octet ne vient ensuite, et rien ne se dit")
    close(b)
}

func raison(_ faire: () throws -> Void) -> String {
    do {
        try faire()
        return "fait"
    } catch {
        return (error as? Dossier.Refus)?.raison ?? "\(error)"
    }
}

/// Dans un dossier temporaire à lui.
func essai_le_dossier(_ racine: URL) throws {
    for mauvais in ["", "/etc/passwd", "../a", "a/../b", "a//b", "a/", "./a", "a\0b", "a\nb"] {
        verifier(raison { _ = try Dossier.lire(mauvais) } == "refuse", "lire « \(mauvais) » est refusé")
        verifier(raison { try Dossier.ecrire(mauvais, Data([1])) } == "refuse", "écrire « \(mauvais) » est refusé")
        verifier(raison { try Dossier.retirer(mauvais) } == "refuse", "retirer « \(mauvais) » est refusé")
    }
    verifier(raison { _ = try Dossier.lister("../..") } == "refuse", "lister au-dessus est refusé")
    verifier(try Dossier.lister("rien").isEmpty, "un dossier qui n'existe pas : une liste vide")
    verifier(raison { _ = try Dossier.lire("rien.atelier") } == "absent", "un fichier qui n'existe pas : absent")
    verifier(raison { try Dossier.retirer("rien.atelier") } == "fait", "le retirer : c'est fait")

    try Dossier.ecrire("Démo été.atelier", Data("un".utf8))
    try Dossier.ecrire("Démo été.atelier", Data("deux".utf8))
    try Dossier.ecrire("exports/pistes/1.wav", Data(count: 300))
    try Dossier.ecrire(".cache", Data([1]))
    verifier(try Dossier.lire("Démo été.atelier") == Data("deux".utf8), "le second remplace le premier")
    let liste = try Dossier.lister("").sorted { $0["nom"] as! String > $1["nom"] as! String }
    verifier(liste.map { $0["nom"] as! String } == ["exports", "Démo été.atelier"], "la liste, sans ce qui est caché : \(liste)")
    verifier(liste[0]["dossier"] as! Bool && !(liste[1]["dossier"] as! Bool), "un dossier se reconnaît")
    verifier(liste[1]["taille"] as! Int == 4 && (liste[1]["modifie"] as! Double) > 1.7e12, "sa taille, sa date en millisecondes")
    verifier(try Dossier.lister("exports/pistes")[0]["nom"] as! String == "1.wav", "lister plus bas")

    verifier(raison { _ = try Dossier.lire("exports") } == "refuse", "un dossier ne se lit pas")
    verifier(raison { try Dossier.retirer("exports") } == "ecriture", "un dossier plein ne se retire pas")
    verifier(try Dossier.lire("exports/pistes/1.wav").count == 300, "et garde ce qu'il contient")
    verifier(raison { try Dossier.retirer("exports/pistes/1.wav"); try Dossier.retirer("exports/pistes") } == "fait", "vide, il se retire")

    try FileManager.default.createSymbolicLink(at: racine.appendingPathComponent("lien"), withDestinationURL: URL(fileURLWithPath: "/etc"))
    verifier(raison { _ = try Dossier.lire("lien/hosts") } == "refuse", "un lien ne se suit pas")
    verifier(raison { _ = try Dossier.lister("lien") } == "refuse", "ni pour lister")

    // Renommer, faire un dossier (S411, Atelier/Fichiers/DossierDePlus.swift).
    try Dossier.ecrire("Song.atelier", Data("un".utf8))
    try Dossier.ecrire("Tune.atelier", Data("deux".utf8))
    verifier(raison { try Dossier.deplacer("Song.atelier", "Tune.atelier") } == "refuse", "renommer ne remplace rien")
    verifier(try Dossier.lire("Tune.atelier") == Data("deux".utf8), "et l'autre est intact")
    verifier(raison { try Dossier.deplacer("rien.atelier", "x.atelier") } == "absent", "renommer ce qui n'est pas là : absent")
    verifier(raison { try Dossier.deplacer("Song.atelier", "../x") } == "refuse", "ni hors du dossier")
    verifier(raison { try Dossier.deplacer("Song.atelier", "First take.atelier") } == "fait", "renommer")
    verifier(try Dossier.lire("First take.atelier") == Data("un".utf8) && raison { _ = try Dossier.lire("Song.atelier") } == "absent", "d'un coup")
    verifier(raison { try Dossier.deplacer("First take.atelier", "FIRST TAKE.atelier") } == "fait", "changer la casse d'un nom")
    verifier(try Dossier.lister("").contains { $0["nom"] as! String == "FIRST TAKE.atelier" }, "et il la prend")
    verifier(raison { try Dossier.faire("Song/.export-1"); try Dossier.faire("Song/.export-1") } == "fait", "faire un dossier, deux fois")
    try Dossier.ecrire("Song/.export-1/1 Chords.wav", Data(count: 10))
    verifier(raison { try Dossier.deplacer("Song/.export-1/1 Chords.wav", "Song/1 Accords.wav") } == "fait", "d'un dossier à l'autre")
    verifier(try Dossier.lister("Song").map { $0["nom"] as! String } == ["1 Accords.wav"], "le dossier caché ne se liste pas : \(try Dossier.lister("Song"))")
    verifier(raison { try Dossier.retirer("Song/.export-1") } == "fait", "vide, il se retire")
    verifier(raison { try Dossier.faire("../x") } == "refuse", "pas de dossier au-dehors")
    verifier(raison { _ = try Dossier.present("rien") } == "absent" && raison { _ = try Dossier.present("Song") } == "fait", "ce qui est là, ce qui n'y est pas")

    let gros = racine.appendingPathComponent("gros")
    FileManager.default.createFile(atPath: gros.path, contents: nil)
    let f = try FileHandle(forWritingTo: gros)
    try f.truncate(atOffset: UInt64(Dossier.octetsMax + 1))
    try f.close()
    verifier(raison { _ = try Dossier.lire("gros") } == "trop_grand", "au-delà de 64 Mo : trop grand")
}

/// La mise à jour (Atelier/Maj/Versions.swift) : la dernière release de l'Atelier, et le manifeste que publier.sh écrit.
func essai_la_mise_a_jour(_ manifeste: Data, _ identifiant: String) {
    func release(_ etiquette: String, _ fichiers: [String], brouillon: Bool = false, pre: Bool = false) -> String {
        let f = fichiers.map { "{\"name\":\"\($0)\",\"browser_download_url\":\"https://example.org/\(etiquette)/\($0)\"}" }
        return "{\"tag_name\":\"\(etiquette)\",\"draft\":\(brouillon),\"prerelease\":\(pre),\"assets\":[\(f.joined(separator: ","))]}"
    }
    let liste = [
        release("iphone-900", ["manifest.plist"]), release("atelier-iphone-12", ["Atelier.ipa", "manifest.plist"]),
        release("atelier-iphone-20", ["Atelier.ipa"]), release("atelier-iphone-30", ["manifest.plist"], brouillon: true),
        release("atelier-iphone-40", ["manifest.plist"], pre: true), release("atelier-iphone-x", ["manifest.plist"]),
        release("atelier-iphone-9", ["manifest.plist"]), release("3ds-1264", ["manifest.plist"]),
    ]
    let releases = Versions.lire(Data("[\(liste.joined(separator: ","))]".utf8))
    let derniere = releases.flatMap(Versions.derniere)
    verifier(derniere?.version == 12, "la plus haute des releases de l'Atelier qui ont un manifeste : \(String(describing: derniere))")
    verifier(derniere?.manifeste.absoluteString == "https://example.org/atelier-iphone-12/manifest.plist", "et le sien")
    verifier(Versions.derniere([]) == nil, "pas de release : rien")
    verifier(Versions.lire(Data("{\"message\":\"Not Found\"}".utf8)) == nil, "une réponse qui n'est pas une liste : un échec")
    verifier(Versions.apres(derniere: nil, installee: 5) == .aucune, "aucune publiée")
    verifier(Versions.apres(derniere: 12, installee: 12) == .aJour && Versions.apres(derniere: 12, installee: 15) == .aJour, "à jour")
    verifier(Versions.apres(derniere: 12, installee: 11) == .nouvelle(12), "une plus haute")
    verifier(Versions.apres(derniere: 12, installee: 0) == .nouvelle(12), "une copie de travail prend la publiée")

    verifier(Versions.estLeManifeste(manifeste, identifiant: identifiant), "le manifeste de publier.sh est reconnu")
    verifier(!Versions.estLeManifeste(manifeste, identifiant: "com.autre.app"), "pas celui d'une autre app")
    verifier(!Versions.estLeManifeste(Data("<html>".utf8), identifiant: identifiant), "ni une page")

    let lien = Versions.lienInstallation(URL(string: "https://example.org/m.plist?a=1&b=2%3D")!)?.absoluteString
    verifier(lien == "itms-services://?action=download-manifest&url=https%3A%2F%2Fexample.org%2Fm.plist%3Fa%3D1%26b%3D2%253D",
             "l'adresse entière est la valeur : \(lien ?? "rien")")
}

@main
enum Essais {
    static func main() throws {
        essai_la_vie_de_l_app()
        essai_la_mise_a_jour(try Data(contentsOf: URL(fileURLWithPath: CommandLine.arguments[1])), CommandLine.arguments[2])
        essai_tout_arrive_dans_l_ordre()
        essai_un_seul_paquet_en_vol()
        essai_une_page_qui_tarde_n_est_pas_lue_d_avance()
        essai_la_page_ecrit()
        essai_le_moteur_part()
        essai_raccrocher()

        let racine = FileManager.default.temporaryDirectory.appendingPathComponent("atelier-iphone-\(UUID().uuidString)")
        try FileManager.default.createDirectory(at: racine, withIntermediateDirectories: true)
        defer { try? FileManager.default.removeItem(at: racine) }
        Dossier.racine = racine.resolvingSymlinksInPath()
        try essai_le_dossier(Dossier.racine)
        essai_le_dossier_commun()

        print("\(verifies) vérifications, \(echecs) échecs")
        if echecs > 0 { throw CocoaError(.featureUnsupported) }
    }
}
