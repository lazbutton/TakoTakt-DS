// Ce que la mise à jour lit et décide, sans rien d'iOS : la dernière version parmi les releases du dépôt, le manifeste
// qu'iOS doit recevoir, le lien qui le lui donne. Essayé sur le Mac (essais/essais.swift).
//
// Les releases de l'app s'appellent « atelier-iphone-N », N la version (mac/iphone/publier.sh), et portent le manifeste
// d'iOS. Celles de la DS sur iPhone (« iphone-N »), de la 3DS et des ROM sont dans le même dépôt : elles ne comptent pas.

import Foundation

enum Versions {
    static let prefixe = "atelier-iphone-"

    struct Release: Decodable {
        let tagName: String
        let draft: Bool
        let prerelease: Bool
        let assets: [Fichier]
    }

    struct Fichier: Decodable {
        let name: String
        let browserDownloadUrl: URL
    }

    enum Etat: Equatable {
        case repos, recherche, aJour, aucune, nouvelle(Int), installation, echec
    }

    /// Ce que rend l'API de GitHub (« /repos/…/releases »). nil : ce n'est pas une liste de releases.
    static func lire(_ donnees: Data) -> [Release]? {
        let decodeur = JSONDecoder()
        decodeur.keyDecodingStrategy = .convertFromSnakeCase
        return try? decodeur.decode([Release].self, from: donnees)
    }

    /// La plus haute des versions publiées, et son manifeste.
    static func derniere(_ releases: [Release]) -> (version: Int, manifeste: URL)? {
        var trouvee: (version: Int, manifeste: URL)?
        for r in releases where !r.draft && !r.prerelease && r.tagName.hasPrefix(prefixe) {
            guard let n = Int(r.tagName.dropFirst(prefixe.count)), n > trouvee?.version ?? 0,
                  let m = r.assets.first(where: { $0.name == "manifest.plist" }) else { continue }
            trouvee = (n, m.browserDownloadUrl)
        }
        return trouvee
    }

    /// « installee » : 0 pour une copie de travail, à laquelle toute version publiée s'offre.
    static func apres(derniere: Int?, installee: Int) -> Etat {
        guard let derniere else { return .aucune }
        return derniere > installee ? .nouvelle(derniere) : .aJour
    }

    /// Un manifeste d'iOS pour cette app, et pas pour une autre.
    static func estLeManifeste(_ donnees: Data, identifiant: String) -> Bool {
        guard let p = try? PropertyListSerialization.propertyList(from: donnees, format: nil) as? [String: Any],
              let items = p["items"] as? [[String: Any]],
              let meta = items.first?["metadata"] as? [String: Any] else { return false }
        return meta["bundle-identifier"] as? String == identifiant
    }

    /// itms-services://?action=download-manifest&url=… : l'adresse entière en valeur, ses « & » et ses « = » encodés.
    static func lienInstallation(_ adresse: URL) -> URL? {
        var permis = CharacterSet(charactersIn: "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789")
        permis.insert(charactersIn: "-._~")
        guard let valeur = adresse.absoluteString.addingPercentEncoding(withAllowedCharacters: permis) else { return nil }
        return URL(string: "itms-services://?action=download-manifest&url=" + valeur)
    }
}
