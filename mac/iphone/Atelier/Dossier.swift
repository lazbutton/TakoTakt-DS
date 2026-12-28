// Le dossier de l'app : Documents, que montre Fichiers. La page y nomme ses fichiers par un chemin relatif ; rien ne
// s'y lit ni ne s'y écrit au-dehors. Ce que chaque fonction promet : app/src/pont-coque/coque.ts (« Dossier »).

import Foundation

enum Dossier {
    /// Changée par les essais seulement.
    static var racine = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0].resolvingSymlinksInPath()
    /// DOSSIER_OCTETS_MAX de coque.ts.
    static let octetsMax = 64 << 20

    /// Un refus : « raison » est une RaisonFichier de pont/api.ts, « detail » va au journal.
    struct Refus: Error {
        let raison: String
        let detail: String
    }

    static func lister(_ ou: String) throws -> [[String: Any]] {
        let dossier = ou.isEmpty ? racine : try fichier(ou)
        let cles: Set<URLResourceKey> = [.isDirectoryKey, .fileSizeKey, .contentModificationDateKey]
        let trouves: [URL]
        do {
            trouves = try FileManager.default.contentsOfDirectory(at: dossier, includingPropertiesForKeys: Array(cles), options: .skipsHiddenFiles)
        } catch {
            if !FileManager.default.fileExists(atPath: dossier.path) { return [] }
            throw refus(error, "lecture")
        }
        return trouves.compactMap { url in
            guard let v = try? url.resourceValues(forKeys: cles) else { return nil }
            let estDossier = v.isDirectory ?? false
            return [
                "nom": url.lastPathComponent, "dossier": estDossier, "taille": estDossier ? 0 : v.fileSize ?? 0,
                "modifie": ((v.contentModificationDate?.timeIntervalSince1970 ?? 0) * 1000).rounded(),
            ]
        }
    }

    static func lire(_ nom: String) throws -> Data {
        let url = try fichier(nom)
        do {
            let v = try url.resourceValues(forKeys: [.fileSizeKey, .isRegularFileKey])
            guard v.isRegularFile == true else { throw Refus(raison: "refuse", detail: "pas un fichier : \(nom)") }
            guard v.fileSize ?? 0 <= octetsMax else { throw Refus(raison: "trop_grand", detail: "\(v.fileSize ?? 0) octets : \(nom)") }
            return try Data(contentsOf: url)
        } catch {
            throw refus(error, "lecture")
        }
    }

    static func ecrire(_ nom: String, _ octets: Data) throws {
        let url = try fichier(nom)
        guard octets.count <= octetsMax else { throw Refus(raison: "trop_grand", detail: "\(octets.count) octets : \(nom)") }
        do {
            try FileManager.default.createDirectory(at: url.deletingLastPathComponent(), withIntermediateDirectories: true)
            // À côté, puis à la place de l'ancien.
            try octets.write(to: url, options: .atomic)
        } catch {
            throw refus(error, "ecriture")
        }
    }

    static func retirer(_ nom: String) throws {
        let url = try fichier(nom)
        // rmdir refuse un dossier plein ; removeItem l'emporterait avec tout ce qu'il contient.
        var estDossier: ObjCBool = false
        let la = FileManager.default.fileExists(atPath: url.path, isDirectory: &estDossier)
        if !la || (estDossier.boolValue ? rmdir(url.path) : unlink(url.path)) == 0 || errno == ENOENT { return }
        throw Refus(raison: errno == EACCES || errno == EPERM ? "interdit" : "ecriture", detail: "\(nom) : \(String(cString: strerror(errno)))")
    }

    /// Au tout premier lancement, la démo dans le dossier : de quoi jouer sans rien aller chercher. Une fois seulement : une
    /// démo jetée ne revient pas.
    static func poserLaDemo() {
        let cle = "demo.posee"
        guard !UserDefaults.standard.bool(forKey: cle), let demo = Bundle.main.url(forResource: "Demo", withExtension: "atelier") else { return }
        let la = racine.appendingPathComponent("Démo.atelier")
        if !FileManager.default.fileExists(atPath: la.path) { try? FileManager.default.copyItem(at: demo, to: la) }
        UserDefaults.standard.set(true, forKey: cle)
    }

    /// Le fichier que nomme la page. Refuse ce qui sortirait du dossier. (Aussi pour Fichiers/DossierDePlus.swift.)
    static func fichier(_ nom: String) throws -> URL {
        let parts = nom.split(separator: "/", omittingEmptySubsequences: false)
        guard parts.allSatisfy({ !$0.isEmpty && $0 != "." && $0 != ".." }),
              nom.unicodeScalars.allSatisfy({ $0.properties.generalCategory != .control })
        else { throw Refus(raison: "refuse", detail: "nom refusé : \(nom)") }
        var url = racine
        for part in parts {
            url.appendPathComponent(String(part), isDirectory: false)
            // Un lien ne se suit pas.
            if (try? url.resourceValues(forKeys: [.isSymbolicLinkKey]))?.isSymbolicLink == true {
                throw Refus(raison: "refuse", detail: "un lien : \(nom)")
            }
        }
        return url
    }

    static func refus(_ erreur: any Error, _ sinon: String) -> Refus {
        if let deja = erreur as? Refus { return deja }
        let raison = switch (erreur as? CocoaError)?.code {
        case .fileReadNoSuchFile, .fileNoSuchFile: "absent"
        case .fileReadNoPermission, .fileWriteNoPermission: "interdit"
        default: sinon
        }
        return Refus(raison: raison, detail: String(describing: erreur))
    }
}
