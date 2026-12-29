// Le dossier que les appareils partagent (S651) : « TakoTakt » d'iCloud Drive, où le Mac range ses morceaux. On le choisit une
// fois dans Fichiers (Feuilles.swift) ; l'app en garde un signet, et le rouvre à chaque lancement sans rien demander. Aucun
// droit iCloud : c'est l'utilisateur qui donne ce dossier. Ce que chaque fonction promet : app/src/pont-coque/coque.ts
// (« DossierCommun ») ; la loi, à qui va le nom quand deux appareils ont changé le même morceau, est à la page.
//
// Un autre y écrit : le Mac, par iCloud. Tout passe donc par NSFileCoordinator, qui fait attendre iCloud le temps qu'on
// vérifie puis qu'on remplace. Sans UIKit : commun/essayer.sh --essais l'essaie sur le Mac.

import CryptoKit
import Foundation

enum Commun {
    private static let cle = "commun.signet"
    /// Son nom, pour le dire même quand il n'est plus là.
    private static let cleDuNom = "commun.nom"
    /// Ce qu'on laisse à iCloud, en secondes : pour écrire, une app qui passe derrière n'en a que quelques-unes ; pour lire, un
    /// morceau descend d'abord. Au-delà, on répond « attend », et rien ne s'écrit plus.
    static var patience = (ecrire: 3.0, bouger: 8.0, lire: 60.0)
    private static let verrou = NSLock()
    private static var ouvert: URL?
    private static var cherche = false
    /// Appelé, d'un fil quelconque, quand quelque chose y a bougé.
    static var change: (() -> Void)? {
        get { guet.change }
        set { guet.change = newValue }
    }
    private static let guet = Guet()
    private static var devant = true
    private static let ordre = DispatchQueue(label: "atelier.commun.guet")

    /// L'app passe derrière : elle ne surveille plus le dossier. Figée, elle ne répondrait pas à iCloud, qui l'attendrait pour y
    /// toucher (NSFilePresenter le demande sur iOS). Revenue devant, elle surveille de nouveau, et dit que cela a pu bouger. Écrire,
    /// là-bas, marche toujours : la coordination n'en dépend pas.
    static func guetter(_ oui: Bool) {
        // Dans l'ordre, et pas sur le fil principal : le verrou peut attendre le disque.
        ordre.async {
            verrou.withLock {
                guard devant != oui else { return }
                devant = oui
                guet.suivre(oui ? ouvert : nil)
            }
            if oui { change?() }
        }
    }

    /// sha256, en hexadécimal.
    static func marque(_ octets: Data) -> String {
        SHA256.hash(data: octets).map { String(format: "%02x", $0) }.joined()
    }

    // ---- Lequel ----

    /// Celui qu'on a choisi, ouvert ; nul : aucun, ou il n'est plus là.
    static var racine: URL? {
        verrou.lock()
        defer { verrou.unlock() }
        if !cherche {
            cherche = true
            ouvert = retrouver()
            guet.suivre(devant ? ouvert : nil)
        }
        guard let url = ouvert else { return nil }
        // Retiré depuis dans Fichiers : la page le voit comme « aucun », et ses morceaux continuent dans l'app.
        var estDossier: ObjCBool = false
        return FileManager.default.fileExists(atPath: url.path, isDirectory: &estDossier) && estDossier.boolValue ? url : nil
    }

    private static func retrouver() -> URL? {
        #if targetEnvironment(simulator)
        // Le parcours de commun/essayer.sh --simulateur : aucun doigt n'y touche le sélecteur de Fichiers, il rend ce dossier.
        let mots = CommandLine.arguments
        if let i = mots.firstIndex(of: "--commun"), i + 1 < mots.count {
            UserDefaults.standard.set(try? URL(fileURLWithPath: mots[i + 1], isDirectory: true).bookmarkData(), forKey: cle)
        }
        #endif
        guard let signet = UserDefaults.standard.data(forKey: cle) else { return nil }
        var perime = false
        guard let url = try? URL(resolvingBookmarkData: signet, bookmarkDataIsStale: &perime) else { return nil }
        // Faux pour un dossier qui n'a pas d'accès à demander (« Sur mon iPhone › Atelier ») : c'est le lire qui dit la vérité.
        _ = url.startAccessingSecurityScopedResource()
        // Déplacé ou renommé : iOS le retrouve, et veut un signet neuf.
        if perime, let neuf = try? url.bookmarkData() { UserDefaults.standard.set(neuf, forKey: cle) }
        return url
    }

    /// Prend ce dossier, que le sélecteur vient de rendre ; rend son nom.
    static func choisir(_ url: URL) throws -> String {
        let permis = url.startAccessingSecurityScopedResource()
        do {
            _ = try FileManager.default.contentsOfDirectory(atPath: url.path)
            UserDefaults.standard.set(try url.bookmarkData(), forKey: cle)
            UserDefaults.standard.set(url.lastPathComponent, forKey: cleDuNom)
        } catch {
            if permis { url.stopAccessingSecurityScopedResource() }
            throw Dossier.refus(error, "interdit")
        }
        prendre(url)
        return url.lastPathComponent
    }
    /// Le nom de celui qu'on a choisi (nul : aucun), et s'il est perdu : déplacé, effacé, ou l'app réinstallée. Perdu, on le
    /// cherche de nouveau à chaque fois : il peut revenir (iCloud rallumé).
    static func ou() -> (nom: String?, perdu: Bool) {
        if let racine {
            UserDefaults.standard.set(racine.lastPathComponent, forKey: cleDuNom)
            return (racine.lastPathComponent, false)
        }
        guard UserDefaults.standard.data(forKey: cle) != nil else { return (nil, false) }
        verrou.withLock {
            ouvert?.stopAccessingSecurityScopedResource()
            cherche = false
        }
        if let racine { return (racine.lastPathComponent, false) }
        return (UserDefaults.standard.string(forKey: cleDuNom) ?? "TakoTakt", true)
    }
    /// L'app relancée : elle ne sait plus que ce que ses réglages ont gardé. Pour les essais.
    static func repartir() {
        verrou.withLock {
            ouvert?.stopAccessingSecurityScopedResource()
            (ouvert, cherche) = (nil, false)
            guet.suivre(nil)
        }
    }
    static func oublier() {
        UserDefaults.standard.removeObject(forKey: cle)
        UserDefaults.standard.removeObject(forKey: cleDuNom)
        prendre(nil)
    }
    private static func prendre(_ url: URL?) {
        verrou.withLock {
            cherche = true
            ouvert?.stopAccessingSecurityScopedResource()
            ouvert = url
            guet.suivre(devant ? url : nil)
        }
    }

    // ---- Ses fichiers ----

    /// À plat, et rien de caché.
    static func fichier(_ nom: String) throws -> URL {
        guard let racine else { throw Dossier.Refus(raison: "absent", detail: "pas de dossier commun") }
        guard !nom.isEmpty, !nom.contains("/"), !nom.hasPrefix("."), nom.unicodeScalars.allSatisfy({ $0.properties.generalCategory != .control })
        else { throw Dossier.Refus(raison: "refuse", detail: "nom refusé : \(nom)") }
        return racine.appendingPathComponent(nom, isDirectory: false)
    }

    static func lister() throws -> [[String: Any]] {
        guard let racine else { throw Dossier.Refus(raison: "absent", detail: "pas de dossier commun") }
        let cles: Set<URLResourceKey> = [.isRegularFileKey, .fileSizeKey, .contentModificationDateKey, .ubiquitousItemDownloadingStatusKey]
        let tous: [URL]
        do {
            tous = try FileManager.default.contentsOfDirectory(at: racine, includingPropertiesForKeys: Array(cles))
        } catch {
            throw Dossier.refus(error, "lecture")
        }
        return tous.compactMap { url in
            let nom = url.lastPathComponent
            let v = try? url.resourceValues(forKeys: cles)
            let modifie = ((v?.contentModificationDate?.timeIntervalSince1970 ?? 0) * 1000).rounded()
            // Pas encore descendu, avant iOS 18 : un petit fichier caché, « .Kelp.atelier.icloud ».
            if nom.hasPrefix("."), nom.hasSuffix(".icloud") {
                return ["nom": String(nom.dropFirst().dropLast(7)), "taille": 0, "modifie": modifie, "la": false]
            }
            guard !nom.hasPrefix("."), v?.isRegularFile == true else { return nil }
            return ["nom": nom, "taille": v?.fileSize ?? 0, "modifie": modifie, "la": v?.ubiquitousItemDownloadingStatus != .notDownloaded]
        }
    }

    /// Les octets d'un fichier ; pas encore là, il descend d'abord : cela prend le temps qu'il faut.
    static func lire(_ nom: String) throws -> Data {
        let url = try fichier(nom)
        return try coordonner(patience.lire) { coordination, _, fait, refus in
            coordination.coordinate(readingItemAt: url, error: refus) { ici in fait { try octets(ici) } }
        }
    }
    private static func octets(_ url: URL) throws -> Data {
        let v = try url.resourceValues(forKeys: [.fileSizeKey, .isRegularFileKey])
        guard v.isRegularFile == true else { throw Dossier.Refus(raison: "refuse", detail: "pas un fichier : \(url.lastPathComponent)") }
        guard v.fileSize ?? 0 <= Dossier.octetsMax else { throw Dossier.Refus(raison: "trop_grand", detail: "\(v.fileSize ?? 0) octets") }
        return try Data(contentsOf: url)
    }

    enum Pose: String { case fait, change, absent, pris }

    /// Met ces octets à la place du fichier qui a cette marque ; nulle : la place doit être libre. Vérifier et remplacer sont
    /// d'un seul tenant : iCloud attend.
    static func poser(_ nom: String, _ octets: Data, _ marque: String?) throws -> Pose {
        let url = try fichier(nom)
        guard octets.count <= Dossier.octetsMax else { throw Dossier.Refus(raison: "trop_grand", detail: "\(octets.count) octets : \(nom)") }
        return try coordonner(patience.ecrire) { coordination, encore, fait, refus in
            coordination.coordinate(writingItemAt: url, options: .forReplacing, error: refus) { ici in
                fait {
                    let la = FileManager.default.fileExists(atPath: ici.path)
                    if marque == nil, la { return .pris }
                    if let marque {
                        guard la else { return .absent }
                        guard try Self.marque(Self.octets(ici)) == marque else { return .change }
                    }
                    // Lire l'ancien a pu prendre longtemps : la page n'attend plus, et a mis le morceau ailleurs.
                    try encore()
                    // À côté, puis à la place de l'ancien.
                    try octets.write(to: ici, options: .atomic)
                    return .fait
                }
            }
        }
    }

    static func deplacer(_ de: String, _ vers: String) throws {
        let (source, cible) = (try fichier(de), try fichier(vers))
        let memes = de.lowercased() == vers.lowercased()
        try coordonner(patience.bouger) { coordination, _, fait, refus in
            coordination.coordinate(writingItemAt: source, options: .forMoving, writingItemAt: cible, options: .forReplacing, error: refus) { d, v in
                fait {
                    guard FileManager.default.fileExists(atPath: d.path) else { throw Dossier.Refus(raison: "absent", detail: de) }
                    if !memes, FileManager.default.fileExists(atPath: v.path) { throw Dossier.Refus(raison: "refuse", detail: "ce nom est pris : \(vers)") }
                    guard rename(d.path, v.path) == 0 else {
                        throw Dossier.Refus(raison: errno == EACCES || errno == EPERM ? "interdit" : "ecriture", detail: "\(de) : \(String(cString: strerror(errno)))")
                    }
                    coordination.item(at: d, didMoveTo: v)
                }
            }
        }
    }

    /// À la corbeille d'iCloud Drive (« Supprimés récemment »), d'où il se reprend. Ce qui n'y était pas : c'est fait aussi.
    static func jeter(_ nom: String) throws {
        let url = try fichier(nom)
        try coordonner(patience.bouger) { coordination, _, fait, refus in
            coordination.coordinate(writingItemAt: url, options: .forDeleting, error: refus) { ici in
                fait {
                    guard FileManager.default.fileExists(atPath: ici.path) else { return }
                    do {
                        try FileManager.default.trashItem(at: ici, resultingItemURL: nil)
                    } catch let erreur as CocoaError where erreur.code == .featureUnsupported {
                        // Un dossier sans corbeille (« Sur mon iPhone »).
                        try FileManager.default.removeItem(at: ici)
                    }
                }
            }
        }
    }

    // ---- Ce qu'iCloud met de côté ----

    /// Deux appareils ont changé le même fichier sans se voir : iCloud en garde un sous son nom, et ne montre pas l'autre.
    static func conflits() throws -> [[String: Any]] {
        guard let racine else { return [] }
        let tous = (try? FileManager.default.contentsOfDirectory(at: racine, includingPropertiesForKeys: nil, options: .skipsHiddenFiles)) ?? []
        return tous.flatMap { url in
            (NSFileVersion.unresolvedConflictVersionsOfItem(at: url) ?? []).compactMap { version -> [String: Any]? in
                // Pas encore descendue : la prochaine fois.
                guard let octets = try? Data(contentsOf: version.url), octets.count <= Dossier.octetsMax else { return nil }
                return ["nom": url.lastPathComponent, "appareil": version.localizedNameOfSavingComputer ?? "",
                        "octets": octets.base64EncodedString(), "marque": marque(octets)]
            }
        }
    }
    /// Cette version a sa place : iCloud peut l'oublier.
    static func resoudre(_ nom: String, _ marque: String) throws {
        for version in NSFileVersion.unresolvedConflictVersionsOfItem(at: try fichier(nom)) ?? [] {
            guard let octets = try? Data(contentsOf: version.url), Self.marque(octets) == marque else { continue }
            version.isResolved = true
            try? version.remove()
        }
    }

    // ---- ----

    /// Un travail sous coordination, chacun la sienne : à notre nom (filePresenter), deux de nos écritures ne s'attendraient plus
    /// l'une l'autre, et la seconde effacerait la première. En échange, ce que nous écrivons nous est redit : la page relit, et
    /// n'y trouve rien de neuf. « appeler » reçoit de quoi vérifier qu'il est encore temps, de quoi faire le travail, et où
    /// dire que le système a refusé d'attendre.
    private static func coordonner<T>(
        _ secondes: Double,
        _ appeler: (NSFileCoordinator, @escaping () throws -> Void, (@escaping () throws -> T) -> Void, NSErrorPointer) -> Void
    ) throws -> T {
        let coordination = NSFileCoordinator()
        let limite = DispatchTime.now() + secondes
        let trop = Dossier.Refus(raison: "attend", detail: "le dossier ne répond pas")
        let assez = DispatchWorkItem { coordination.cancel() }
        DispatchQueue.global().asyncAfter(deadline: limite, execute: assez)
        defer { assez.cancel() }
        var rendu: Result<T, any Error>?
        var refus: NSError?
        appeler(coordination, { if DispatchTime.now() > limite { throw trop } }, { travail in rendu = Result(catching: travail) }, &refus)
        do {
            if let refus { throw refus.code == NSUserCancelledError ? trop : refus }
            guard let rendu else { throw Dossier.Refus(raison: "lecture", detail: "la coordination n'a rien rendu") }
            return try rendu.get()
        } catch {
            throw Dossier.refus(error, "ecriture")
        }
    }

    /// Ce que le système dit du dossier : un fichier y arrive, y change, s'en va.
    private final class Guet: NSObject, NSFilePresenter {
        var presentedItemURL: URL?
        let presentedItemOperationQueue = OperationQueue()
        var change: (() -> Void)?
        private var attend = false

        func suivre(_ url: URL?) {
            if presentedItemURL != nil { NSFileCoordinator.removeFilePresenter(self) }
            presentedItemURL = url
            presentedItemOperationQueue.maxConcurrentOperationCount = 1
            if url != nil { NSFileCoordinator.addFilePresenter(self) }
        }
        func presentedSubitemDidChange(at url: URL) { dire() }
        func presentedSubitemDidAppear(at url: URL) { dire() }
        func presentedItemDidChange() { dire() }
        /// Un fichier qui arrive fait plusieurs signaux : un seul avis, une fois posé.
        private func dire() {
            guard !attend else { return }
            attend = true
            DispatchQueue.global().asyncAfter(deadline: .now() + 0.3) { [weak self] in
                self?.presentedItemOperationQueue.addOperation {
                    self?.attend = false
                    self?.change?()
                }
            }
        }
    }
}
