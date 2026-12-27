// Le dossier de l'app : Documents, que montre Fichiers. La page y nomme ses fichiers par un chemin relatif ; rien ne
// s'y lit ni ne s'y écrit au-dehors.

import Foundation

enum Dossier {
    static let racine = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0]

    /// Ce que la page apprend d'un refus.
    struct Refus: Error {
        let raison: String
        let detail: String
    }

    /// Le fichier que nomme la page. Refuse ce qui sortirait du dossier, et ce que le système cache.
    static func fichier(_ chemin: String) throws -> URL {
        let parts = chemin.split(separator: "/", omittingEmptySubsequences: false)
        guard !chemin.isEmpty, chemin.utf8.count <= 900, !chemin.contains("\0"),
              parts.allSatisfy({ !$0.isEmpty && !$0.hasPrefix(".") })
        else { throw Refus(raison: "refuse", detail: "chemin refusé : \(chemin)") }
        let url = parts.reduce(racine) { $0.appendingPathComponent(String($1)) }
        // Un lien posé dans le dossier n'en fait pas sortir.
        let vrai = url.deletingLastPathComponent().resolvingSymlinksInPath().path + "/"
        guard vrai.hasPrefix(racine.resolvingSymlinksInPath().path + "/") else {
            throw Refus(raison: "refuse", detail: "hors du dossier : \(chemin)")
        }
        return url
    }
}
