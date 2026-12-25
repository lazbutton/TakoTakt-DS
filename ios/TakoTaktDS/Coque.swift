// Importer des sons et partager un fichier : ce qu'iOS fait pour les deux jeux.
//
// Un jeu demande par coque_demander (coque.c), dans le fil de sa console ; ici,
// sur le fil principal, le sélecteur de fichiers d'iOS ou sa feuille de partage.
//
// Un son choisi (WAV, AIFF, MP3, M4A : tout ce qu'iOS sait lire), ou tous ceux
// d'un dossier et de ses sous-dossiers, est récrit en WAV 16 bits dans
// takotakt/import/, à sa fréquence, un ou deux canaux (les deux premiers d'un
// son qui en a plus). Il s'écrit à côté, puis prend sa place d'un coup : un
// fichier d'import/ est toujours entier. Il garde son nom, ramené aux règles de
// la carte (stockage_chemin : 63 octets) ; pris par un autre son, « kick 2 » ;
// déjà là à l'identique, il n'y revient pas.
//
// Rien ne revient au jeu : il relit le dossier. Un échec, c'est une alerte
// d'iOS, en français pour TakoTakt DS, en anglais pour le Lab.

import AVFoundation
import UIKit
import UniformTypeIdentifiers

enum Coque {
    private static let fil = DispatchQueue(label: "takotakt.import", qos: .userInitiated)
    private static let choix = Choix()

    /// La carte des deux jeux (console.c : le dossier Documents de l'app).
    private static var carte: URL {
        URL.documentsDirectory.appending(path: "takotakt", directoryHint: .isDirectory)
    }

    static func demarrer() {
        // Appelées dans le fil d'une console : recopier le nom, passer la main, sans attendre.
        tako_coque_brancher { quoi, fichier in
            let nom = fichier.map { String(cString: $0) }
            DispatchQueue.main.async { Coque.faire(quoi, nom, lab: false) }
        }
        lab_coque_brancher { quoi, fichier in
            let nom = fichier.map { String(cString: $0) }
            DispatchQueue.main.async { Coque.faire(quoi, nom, lab: true) }
        }
    }

    private static func faire(_ quoi: Int32, _ fichier: String?, lab: Bool) {
        // Une feuille est déjà ouverte (un bouton touché deux fois) : celle-là suffit.
        guard let ecran = racine, ecran.presentedViewController == nil else { return }
        switch Int(quoi) {
        case TAKO_COQUE_IMPORTER, TAKO_COQUE_IMPORTER_DOSSIER:
            let dossier = Int(quoi) == TAKO_COQUE_IMPORTER_DOSSIER
            let s = UIDocumentPickerViewController(forOpeningContentTypes: dossier ? [.folder] : [.audio])
            choix.lab = lab
            s.delegate = choix
            ecran.present(s, animated: true)
        case TAKO_COQUE_PARTAGER:
            guard let fichier else { return }
            let url = carte.appending(path: fichier, directoryHint: .notDirectory)
            guard FileManager.default.fileExists(atPath: url.path) else {
                dire(lab ? "File not found" : "Fichier introuvable", url.lastPathComponent)
                return
            }
            ecran.present(UIActivityViewController(activityItems: [url], applicationActivities: nil), animated: true)
        default:
            break
        }
    }

    private static var racine: UIViewController? {
        let scenes = UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }
        return scenes.flatMap(\.windows).first(where: \.isKeyWindow)?.rootViewController
    }

    private static func dire(_ titre: String, _ texte: String) {
        guard let ecran = racine, ecran.presentedViewController == nil else {
            NSLog("TakoTakt : %@ : %@", titre, texte)
            return
        }
        let a = UIAlertController(title: titre, message: texte, preferredStyle: .alert)
        a.addAction(UIAlertAction(title: "OK", style: .default))
        ecran.present(a, animated: true)
    }

    /// La réponse du sélecteur de fichiers.
    private final class Choix: NSObject, UIDocumentPickerDelegate {
        var lab = false

        func documentPicker(_ s: UIDocumentPickerViewController, didPickDocumentsAt urls: [URL]) {
            let lab = lab
            Coque.importer(urls) { sons, rates, plein in
                if plein {
                    Coque.dire(lab ? "Import stopped" : "Import arrêté",
                               lab ? "A file could not be written. Is the iPhone full?"
                                   : "Un fichier n'a pas pu s'écrire. L'iPhone est-il plein ?")
                } else if !rates.isEmpty {
                    let noms = rates.prefix(3).joined(separator: "\n") + (rates.count > 3 ? "\n…" : "")
                    Coque.dire(lab ? "\(rates.count) of \(sons) not imported" : "\(rates.count) sur \(sons) non importés", noms)
                } else if sons == 0 {
                    Coque.dire(lab ? "No sound in this folder" : "Aucun son dans ce dossier",
                               urls.first?.lastPathComponent ?? "")
                }
            }
        }
    }

    // Importer

    private enum Refus: Error { case illisible, ecriture }

    /// Récrit ces sons (et ceux de ces dossiers) dans takotakt/import/, hors du fil principal ; « fini » y revient,
    /// avec le nombre de sons, les noms de ceux qui n'ont pas pu se lire, et si l'écriture a échoué (tout s'arrête).
    static func importer(_ urls: [URL], fini: @escaping (_ sons: Int, _ rates: [String], _ plein: Bool) -> Void) {
        fil.async {
            var nb = 0
            var rates: [String] = []
            var plein = false
            for url in urls where !plein {
                // Hors de l'app : iOS prête le fichier (ou tout le dossier) le temps de le lire.
                let prete = url.startAccessingSecurityScopedResource()
                defer { if prete { url.stopAccessingSecurityScopedResource() } }
                for son in sons(de: url) {
                    nb += 1
                    do {
                        try importer(un: son)
                    } catch Refus.ecriture {
                        plein = true
                        break
                    } catch {
                        NSLog("TakoTakt : %@ ne s'importe pas : %@", son.lastPathComponent, "\(error)")
                        rates.append(son.lastPathComponent)
                    }
                }
            }
            DispatchQueue.main.async { fini(nb, rates, plein) }
        }
    }

    /// Un son, ou ceux d'un dossier et de ses sous-dossiers, par ordre de nom.
    private static func sons(de url: URL) -> [URL] {
        guard (try? url.resourceValues(forKeys: [.isDirectoryKey]))?.isDirectory == true else { return [url] }
        let parcours = FileManager.default.enumerator(at: url, includingPropertiesForKeys: [.contentTypeKey, .isRegularFileKey],
                                                      options: [.skipsHiddenFiles, .skipsPackageDescendants])
        var trouves: [URL] = []
        while let u = parcours?.nextObject() as? URL {
            let v = try? u.resourceValues(forKeys: [.contentTypeKey, .isRegularFileKey])
            if v?.isRegularFile == true, v?.contentType?.conforms(to: .audio) == true {
                trouves.append(u)
            }
        }
        return trouves.sorted { $0.path.localizedStandardCompare($1.path) == .orderedAscending }
    }

    private static func importer(un son: URL) throws {
        // Coordonnée, la lecture attend un fichier d'iCloud qui n'est pas encore sur l'iPhone.
        var resultat: Result<Void, Error> = .failure(Refus.illisible)
        var erreur: NSError?
        NSFileCoordinator().coordinate(readingItemAt: son, options: .withoutChanges, error: &erreur) { lu in
            resultat = Result { try ranger(lu, nom: son.deletingPathExtension().lastPathComponent) }
        }
        try resultat.get()
    }

    private static func ranger(_ son: URL, nom: String) throws {
        let fm = FileManager.default
        let essai = fm.temporaryDirectory.appending(path: UUID().uuidString + ".wav")
        defer { try? fm.removeItem(at: essai) }
        try convertir(son, vers: essai)
        let dossier = carte.appending(path: "import", directoryHint: .isDirectory)
        do { try fm.createDirectory(at: dossier, withIntermediateDirectories: true) } catch { throw Refus.ecriture }
        var n = 1
        while true {
            // Le rename du système, sans rien recouvrir : FileManager décomposerait les accents du nom.
            let place = dossier.path + "/" + nomDeCarte(nom, n)
            if renamex_np(essai.path, place, UInt32(RENAME_EXCL)) == 0 || fm.contentsEqual(atPath: essai.path, andPath: place) {
                return
            }
            guard fm.fileExists(atPath: place) else { throw Refus.ecriture }
            n += 1
        }
    }

    /// Un nom que stockage_chemin accepte (nom_simple de stockage.c) : ni « / », ni « \ », ni « : », ni caractère de
    /// contrôle, pas de point au début, 63 octets au plus, extension comprise. Les accents composés, comme les
    /// polices de la DS les attendent.
    private static func nomDeCarte(_ nom: String, _ n: Int) -> String {
        let suite = (n > 1 ? " \(n)" : "") + ".wav"
        let interdits = CharacterSet(charactersIn: "/\\:").union(.controlCharacters)
        var s = nom.precomposedStringWithCanonicalMapping.components(separatedBy: interdits).joined(separator: "_")
        s = String(s.drop { $0 == "." || $0 == " " })
        while s.utf8.count + suite.utf8.count > 63 {
            s.removeLast()
        }
        s = s.trimmingCharacters(in: .whitespaces)
        return (s.isEmpty ? "son" : s) + suite
    }

    /// Récrit un son en WAV 16 bits, par blocs : sa fréquence, un ou deux canaux. Un son déjà en 16 bits en ressort
    /// à l'échantillon près.
    private static func convertir(_ son: URL, vers sortie: URL) throws {
        guard let lu = try? AVAudioFile(forReading: son) else { throw Refus.illisible }
        let format = lu.processingFormat
        let canaux = min(Int(format.channelCount), 2)
        let frequence = UInt32(format.sampleRate.rounded())
        guard canaux > 0, frequence > 0, lu.length > 0,
              let tampon = AVAudioPCMBuffer(pcmFormat: format, frameCapacity: 32768)
        else { throw Refus.illisible }
        guard FileManager.default.createFile(atPath: sortie.path, contents: nil),
              let f = try? FileHandle(forWritingTo: sortie)
        else { throw Refus.ecriture }
        defer { try? f.close() }
        func ecrire(_ d: Data) throws {
            do { try f.write(contentsOf: d) } catch { throw Refus.ecriture }
        }
        // L'en-tête se récrit à la fin : la longueur annoncée d'un MP3 n'est qu'une estimation.
        try ecrire(entete(octets: 0, frequence: frequence, canaux: canaux))
        var octets = 0
        var bloc: [Int16] = []
        while lu.framePosition < lu.length {
            do {
                try lu.read(into: tampon)
            } catch {
                // Un fichier coupé net : ce qui a pu se lire est gardé.
                if octets == 0 { throw Refus.illisible }
                break
            }
            let n = Int(tampon.frameLength)
            guard n > 0, let voies = tampon.floatChannelData else { break }
            bloc.removeAll(keepingCapacity: true)
            for i in 0..<n {
                for c in 0..<canaux {
                    let v = voies[c][i]
                    bloc.append(v.isFinite ? Int16(max(-32768, min(32767, (v * 32768).rounded()))) : 0)
                }
            }
            octets += bloc.count * 2
            // La taille d'un WAV tient sur 32 bits.
            guard octets < Int(UInt32.max) - 64 else { throw Refus.illisible }
            try ecrire(bloc.withUnsafeBytes { Data($0) })
        }
        guard octets > 0 else { throw Refus.illisible }
        do { try f.seek(toOffset: 0) } catch { throw Refus.ecriture }
        try ecrire(entete(octets: UInt32(octets), frequence: frequence, canaux: canaux))
    }

    /// Les 44 octets d'un WAV 16 bits (petit-boutiste, comme l'iPhone).
    private static func entete(octets: UInt32, frequence: UInt32, canaux: Int) -> Data {
        var d = Data()
        func u32(_ v: UInt32) { withUnsafeBytes(of: v.littleEndian) { d.append(contentsOf: $0) } }
        func u16(_ v: UInt16) { withUnsafeBytes(of: v.littleEndian) { d.append(contentsOf: $0) } }
        d.append(contentsOf: "RIFF".utf8)
        u32(36 + octets)
        d.append(contentsOf: "WAVEfmt ".utf8)
        u32(16)
        u16(1)
        u16(UInt16(canaux))
        u32(frequence)
        u32(frequence * UInt32(canaux) * 2)
        u16(UInt16(canaux * 2))
        u16(16)
        d.append(contentsOf: "data".utf8)
        u32(octets)
        return d
    }
}
