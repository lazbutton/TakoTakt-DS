// Importer des sons et partager un fichier : ce qu'iOS fait pour les deux jeux.
//
// Un jeu demande par coque_demander (coque.c), dans le fil de sa console ; ici,
// sur le fil principal, le sélecteur de fichiers d'iOS ou sa feuille de partage.
// Un son peut aussi arriver sans qu'on le demande : « Ouvrir avec », AirDrop ou
// Fichiers (Info.plist annonce les sons et les zips ; App.swift les passe à
// « ouvrir »). Un zip se déplie : ses sons seuls, à plat (Zip, plus bas).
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
// d'iOS, en français pour TakoTakt DS, en anglais pour le Lab. Un son arrivé
// sans demande en a une aussi : sans elle, rien ne le dirait.

import AVFoundation
import Compression
import UIKit
import UniformTypeIdentifiers
import zlib

enum Coque {
    private static let fil = DispatchQueue(label: "takotakt.import", qos: .userInitiated)
    private static let choix = Choix()
    private static var attente: [URL] = []      // les fichiers qu'iOS confie, le temps d'en réunir plusieurs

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
            let s = UIDocumentPickerViewController(forOpeningContentTypes: dossier ? [.folder] : [.audio, .zip])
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
            Coque.importer(urls) { bilan in
                Coque.annoncer(bilan, urls, lab: lab, arrivee: false)
            }
        }
    }

    /// Un fichier qu'iOS confie à l'app (« Ouvrir avec », AirDrop, Fichiers). Plusieurs arrivent un à un : ils
    /// s'attendent un instant, pour s'importer d'un coup et n'être dits qu'une fois. La fenêtre a aussi le temps de
    /// se faire quand c'est ce fichier qui lance l'app.
    static func ouvrir(_ url: URL) {
        guard url.isFileURL else { return }
        attente.append(url)
        guard attente.count == 1 else { return }
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.6) {
            let urls = attente
            attente = []
            let lab = Jeu.garde == Jeu.lab
            importer(urls, jeterBoite: true) { bilan in
                annoncer(bilan, urls, lab: lab, arrivee: true)
            }
        }
    }

    /// Dit ce qui n'a pas marché ; et, pour des sons arrivés sans qu'on les demande, qu'ils sont là.
    private static func annoncer(_ b: Bilan, _ urls: [URL], lab: Bool, arrivee: Bool) {
        func liste(_ noms: [String]) -> String {
            noms.prefix(3).joined(separator: "\n") + (noms.count > 3 ? "\n…" : "")
        }
        if b.plein {
            dire(lab ? "Import stopped" : "Import arrêté",
                 lab ? "A file could not be written. Is the iPhone full?"
                     : "Un fichier n'a pas pu s'écrire. L'iPhone est-il plein ?")
        } else if !b.refus.isEmpty {
            let noms = b.refus.map { $0.nom + (lab ? ": " : " : ") + $0.motif.texte(lab: lab) }
            dire(lab ? "Archive not imported" : "Archive refusée", liste(noms))
        } else if !b.rates.isEmpty {
            dire(lab ? "\(b.rates.count) of \(b.sons) not imported" : "\(b.rates.count) sur \(b.sons) non importés",
                 liste(b.rates))
        } else if b.sons == 0 {
            let zip = urls.first.map(estUnZip) == true
            dire(lab ? (zip ? "No sound in this archive" : "No sound in this folder")
                     : (zip ? "Aucun son dans cette archive" : "Aucun son dans ce dossier"),
                 urls.first?.lastPathComponent ?? "")
        } else if arrivee {
            let titre = b.arrives.count > 1 ? (lab ? "\(b.arrives.count) sounds imported" : "\(b.arrives.count) sons importés")
                                            : (lab ? "Sound imported" : "Son importé")
            dire(titre, liste(b.arrives) + "\n\n" + (lab ? "In NEW › IMPORT." : "Dans le Lab : NEW › IMPORT."))
        }
    }

    // Importer

    fileprivate enum Refus: Error { case illisible, ecriture }

    /// Ce qu'un import a donné.
    struct Bilan {
        var sons = 0                                        // les sons rencontrés
        var arrives: [String] = []                          // ceux qui sont dans import/, sous leur nom
        var rates: [String] = []                            // ceux qui n'ont pas pu se lire
        var refus: [(nom: String, motif: MotifZip)] = []    // les archives qu'on ne déplie pas
        var plein = false                                   // une écriture a échoué : tout s'est arrêté
    }

    /// Récrit ces sons (ceux de ces dossiers et de ces zips) dans takotakt/import/, hors du fil principal ; « fini »
    /// y revient. jeterBoite : les copies qu'iOS a posées dans Documents/Inbox s'effacent une fois importées.
    static func importer(_ urls: [URL], jeterBoite: Bool = false, fini: @escaping (Bilan) -> Void) {
        fil.async {
            var bilan = Bilan()
            for url in urls where !bilan.plein {
                // Hors de l'app : iOS prête le fichier (ou tout le dossier) le temps de le lire.
                let prete = url.startAccessingSecurityScopedResource()
                defer { if prete { url.stopAccessingSecurityScopedResource() } }
                let avant = bilan.rates.count + bilan.refus.count
                if estUnZip(url) {
                    deplier(url, &bilan)
                } else {
                    for son in sons(de: url) {
                        essayer(son.lastPathComponent, &bilan) { try importer(un: son) }
                        if bilan.plein { break }
                    }
                }
                if jeterBoite, !bilan.plein, bilan.rates.count + bilan.refus.count == avant, dansLaBoite(url) {
                    try? FileManager.default.removeItem(at: url)
                }
            }
            DispatchQueue.main.async { fini(bilan) }
        }
    }

    /// Compte un son, et ce qu'il est devenu.
    private static func essayer(_ nom: String, _ bilan: inout Bilan, _ faire: () throws -> String) {
        bilan.sons += 1
        do {
            bilan.arrives.append(try faire())
        } catch Refus.ecriture {
            bilan.plein = true
        } catch {
            NSLog("TakoTakt : %@ ne s'importe pas : %@", nom, "\(error)")
            bilan.rates.append(nom)
        }
    }

    /// Une copie qu'iOS a posée dans Documents/Inbox (AirDrop, certaines apps) : à nous de l'effacer. Jamais un
    /// fichier ouvert là où il est (LSSupportsOpeningDocumentsInPlace).
    private static func dansLaBoite(_ url: URL) -> Bool {
        let boite = URL.documentsDirectory.appending(path: "Inbox", directoryHint: .isDirectory)
        return url.deletingLastPathComponent().resolvingSymlinksInPath().path == boite.resolvingSymlinksInPath().path
    }

    private static func estUnZip(_ url: URL) -> Bool {
        url.pathExtension.lowercased() == "zip"
            && (try? url.resourceValues(forKeys: [.isDirectoryKey]))?.isDirectory != true
    }

    /// Les sons d'un zip, un à la fois (dépliés à part, puis récrits), par ordre de chemin. Les chemins de l'archive ne
    /// servent qu'à trier et à nommer : rien ne s'écrit ailleurs que dans import/, à plat.
    private static func deplier(_ url: URL, _ bilan: inout Bilan) {
        var resultat: Result<Void, Error> = .failure(MotifZip.abime)
        var erreur: NSError?
        NSFileCoordinator().coordinate(readingItemAt: url, options: .withoutChanges, error: &erreur) { lu in
            resultat = Result {
                let donnees = try Data(contentsOf: lu, options: .mappedIfSafe)
                let entrees = try Zip.entrees(donnees)
                    .sorted { $0.chemin.localizedStandardCompare($1.chemin) == .orderedAscending }
                for entree in entrees {
                    let parts = entree.chemin.split(whereSeparator: { $0 == "/" || $0 == "\\" }).map(String.init)
                    // Ni dossier, ni fichier caché, ni l'ombre que macOS ajoute (« __MACOSX/._kick.wav »).
                    guard let nom = parts.last, !entree.chemin.hasSuffix("/"), !entree.chemin.hasSuffix("\\"),
                          !parts.contains("__MACOSX"), !nom.hasPrefix("."),
                          UTType(filenameExtension: (nom as NSString).pathExtension)?.conforms(to: .audio) == true
                    else { continue }
                    essayer(nom, &bilan) {
                        // Un chemin qui veut sortir de l'archive n'est pas de bonne foi : l'entrée est refusée.
                        guard !entree.chemin.hasPrefix("/"), !parts.contains("..") else { throw MotifZip.abime }
                        let copie = FileManager.default.temporaryDirectory
                            .appending(path: UUID().uuidString + "." + (nom as NSString).pathExtension)
                        defer { try? FileManager.default.removeItem(at: copie) }
                        try Zip.deplier(entree, de: donnees, vers: copie)
                        return try ranger(copie, nom: (nom as NSString).deletingPathExtension)
                    }
                    if bilan.plein { break }
                }
            }
        }
        if case .failure(let e) = resultat {
            NSLog("TakoTakt : %@ ne se déplie pas : %@", url.lastPathComponent, "\(e)")
            bilan.refus.append((url.lastPathComponent, e as? MotifZip ?? .abime))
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

    private static func importer(un son: URL) throws -> String {
        // Coordonnée, la lecture attend un fichier d'iCloud qui n'est pas encore sur l'iPhone.
        var resultat: Result<String, Error> = .failure(Refus.illisible)
        var erreur: NSError?
        NSFileCoordinator().coordinate(readingItemAt: son, options: .withoutChanges, error: &erreur) { lu in
            resultat = Result { try ranger(lu, nom: son.deletingPathExtension().lastPathComponent) }
        }
        return try resultat.get()
    }

    /// Récrit un son dans import/ sous son nom, ou le premier libre ; rend le nom qu'il y porte.
    private static func ranger(_ son: URL, nom: String) throws -> String {
        let fm = FileManager.default
        let essai = fm.temporaryDirectory.appending(path: UUID().uuidString + ".wav")
        defer { try? fm.removeItem(at: essai) }
        try convertir(son, vers: essai)
        let dossier = carte.appending(path: "import", directoryHint: .isDirectory)
        do { try fm.createDirectory(at: dossier, withIntermediateDirectories: true) } catch { throw Refus.ecriture }
        var n = 1
        while true {
            // Le rename du système, sans rien recouvrir : FileManager décomposerait les accents du nom.
            let final = nomDeCarte(nom, n)
            let place = dossier.path + "/" + final
            if renamex_np(essai.path, place, UInt32(RENAME_EXCL)) == 0 || fm.contentsEqual(atPath: essai.path, andPath: place) {
                return final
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

/// Pourquoi une archive (ou une entrée) ne se déplie pas.
enum MotifZip: Error {
    case abime, chiffre, zip64

    func texte(lab: Bool) -> String {
        switch self {
        case .abime: lab ? "damaged or not a zip" : "abîmée, ou pas un zip"
        case .chiffre: lab ? "password protected" : "protégée par un mot de passe"
        case .zip64: lab ? "zip64, not supported" : "au format zip64"
        }
    }
}

/// Ce qu'il faut d'un zip pour en tirer des sons : son répertoire central, et les entrées telles quelles ou en deflate
/// (la bibliothèque Compression d'Apple). Le chiffré et le zip64 sont refusés ; chaque entrée est tenue à la taille et
/// au CRC annoncés.
private enum Zip {
    struct Entree {
        let chemin: String
        let methode: Int        // 0 : telle quelle ; 8 : deflate
        let crc: UInt32
        let compresse: Int
        let taille: Int         // dépliée
        let enTete: Int         // la place de son en-tête local
    }

    private static func u16(_ d: Data, _ i: Int) -> Int {
        Int(d[i]) | Int(d[i + 1]) << 8
    }

    private static func u32(_ d: Data, _ i: Int) -> Int {
        u16(d, i) | u16(d, i + 2) << 16
    }

    static func entrees(_ d: Data) throws -> [Entree] {
        // La fin du répertoire central : dans les 22 derniers octets et un commentaire de 65 535 au plus.
        guard d.count >= 22 else { throw MotifZip.abime }
        let bas = max(0, d.count - 22 - 0xFFFF)
        var fin = d.count - 22
        while fin >= bas, u32(d, fin) != 0x0605_4B50 {
            fin -= 1
        }
        guard fin >= bas else { throw MotifZip.abime }
        let nb = u16(d, fin + 10)
        var p = u32(d, fin + 16)
        if nb == 0xFFFF || u32(d, fin + 12) == 0xFFFF_FFFF || p == 0xFFFF_FFFF { throw MotifZip.zip64 }
        // Une archive en plusieurs volumes n'est pas là tout entière.
        guard u16(d, fin + 4) == 0, u16(d, fin + 6) == 0, u16(d, fin + 8) == nb else { throw MotifZip.abime }
        var lues: [Entree] = []
        for _ in 0..<nb {
            guard p + 46 <= d.count, u32(d, p) == 0x0201_4B50 else { throw MotifZip.abime }
            let drapeaux = u16(d, p + 8), methode = u16(d, p + 10)
            let compresse = u32(d, p + 20), taille = u32(d, p + 24), local = u32(d, p + 42)
            let nom = u16(d, p + 28), suite = u16(d, p + 30) + u16(d, p + 32)
            guard p + 46 + nom + suite <= d.count else { throw MotifZip.abime }
            if compresse == 0xFFFF_FFFF || taille == 0xFFFF_FFFF || local == 0xFFFF_FFFF { throw MotifZip.zip64 }
            // Bits 0 et 6 : chiffré ; méthode 99 : AES.
            if drapeaux & 0x41 != 0 || methode == 99 { throw MotifZip.chiffre }
            lues.append(Entree(chemin: texte(d.subdata(in: p + 46..<p + 46 + nom)), methode: methode,
                               crc: UInt32(u32(d, p + 16)), compresse: compresse, taille: taille, enTete: local))
            p += 46 + nom + suite
        }
        return lues
    }

    /// Le nom d'une entrée : en UTF-8 (macOS l'écrit sans le dire), sinon dans la page de codes d'origine du zip.
    private static func texte(_ octets: Data) -> String {
        if let s = String(data: octets, encoding: .utf8) { return s }
        let page = CFStringConvertEncodingToNSStringEncoding(CFStringEncoding(CFStringEncodings.dosLatinUS.rawValue))
        return String(data: octets, encoding: String.Encoding(rawValue: page)) ?? String(decoding: octets, as: UTF8.self)
    }

    static func deplier(_ e: Entree, de d: Data, vers sortie: URL) throws {
        let p = e.enTete
        guard p + 30 <= d.count, u32(d, p) == 0x0403_4B50 else { throw MotifZip.abime }
        // Les longueurs de l'en-tête local ne sont pas toujours celles du répertoire central.
        let debut = p + 30 + u16(d, p + 26) + u16(d, p + 28)
        let fin = debut + e.compresse
        guard fin <= d.count, e.methode == 0 || e.methode == 8 else { throw MotifZip.abime }
        guard FileManager.default.createFile(atPath: sortie.path, contents: nil),
              let f = try? FileHandle(forWritingTo: sortie)
        else { throw Coque.Refus.ecriture }
        defer { try? f.close() }
        var ecrits = 0
        var somme = crc32(0, nil, 0)
        let ecrire: (Data) throws -> Void = { bloc in
            ecrits += bloc.count
            // Jamais plus que ce qui est annoncé : une archive piégée ne remplit pas l'iPhone.
            guard ecrits <= e.taille else { throw MotifZip.abime }
            somme = bloc.withUnsafeBytes { crc32(somme, $0.bindMemory(to: Bytef.self).baseAddress, uInt($0.count)) }
            do { try f.write(contentsOf: bloc) } catch { throw Coque.Refus.ecriture }
        }
        let pas = 65536
        if e.methode == 0 {
            for a in stride(from: debut, to: fin, by: pas) {
                try ecrire(d.subdata(in: a..<min(a + pas, fin)))
            }
        } else {
            // COMPRESSION_ZLIB est le deflate nu, celui des zips.
            let filtre = try OutputFilter(.decompress, using: .zlib) { bloc in
                if let bloc { try ecrire(bloc) }
            }
            for a in stride(from: debut, to: fin, by: pas) {
                try filtre.write(d.subdata(in: a..<min(a + pas, fin)))
            }
            try filtre.finalize()
        }
        guard ecrits == e.taille, UInt32(truncatingIfNeeded: somme) == e.crc else { throw MotifZip.abime }
    }
}
