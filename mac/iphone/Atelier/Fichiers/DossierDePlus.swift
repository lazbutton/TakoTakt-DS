// Le dossier de l'app, ce que S411 y ajoute : renommer d'un coup, faire un dossier, et le chemin d'un fichier qu'une feuille
// du système va montrer. Ce que chacun promet : app/src/pont-coque/coque.ts (« Dossier »).

import Foundation

extension Dossier {
    /// Donne un autre nom à un fichier ou à un dossier. Rien n'est remplacé.
    static func deplacer(_ de: String, _ vers: String) throws {
        let (source, cible) = (try fichier(de), try fichier(vers))
        let gestion = FileManager.default
        guard gestion.fileExists(atPath: source.path) else { throw Refus(raison: "absent", detail: de) }
        // Le même fichier sous une autre casse n'est pas un autre : le disque d'un iPhone ne les distingue pas.
        if source.path.lowercased() != cible.path.lowercased(), gestion.fileExists(atPath: cible.path) {
            throw Refus(raison: "refuse", detail: "ce nom est pris : \(vers)")
        }
        do {
            try gestion.createDirectory(at: cible.deletingLastPathComponent(), withIntermediateDirectories: true)
        } catch {
            throw refus(error, "ecriture")
        }
        // rename(2) : d'un coup, et il sait changer la casse d'un nom.
        guard rename(source.path, cible.path) == 0 else {
            throw Refus(raison: errno == EACCES || errno == EPERM ? "interdit" : "ecriture", detail: "\(de) : \(String(cString: strerror(errno)))")
        }
    }

    /// Fait ce dossier, et ceux de son chemin. Déjà là : c'est fait aussi.
    static func faire(_ nom: String) throws {
        do {
            try FileManager.default.createDirectory(at: try fichier(nom), withIntermediateDirectories: true)
        } catch {
            throw refus(error, "ecriture")
        }
    }

    /// Un fichier ou un dossier qui est là : ce qu'une feuille du système montrera.
    static func present(_ nom: String) throws -> URL {
        let url = try fichier(nom)
        guard FileManager.default.fileExists(atPath: url.path) else { throw Refus(raison: "absent", detail: nom) }
        return url
    }
}
