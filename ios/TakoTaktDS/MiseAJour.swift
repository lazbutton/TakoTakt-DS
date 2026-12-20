// TakoTakt DS sur l'iPhone : la mise à jour de l'app, depuis GitHub.
//
// L'interface de la DS (Réglages › Écran) demande, par maj.c, de chercher
// la dernière version ou de l'installer. Chercher : lire les releases du
// dépôt (Info.plist : TakoDepot) ; celles de l'app s'appellent « iphone-N »,
// N la version (outils/publier_iphone.sh), et portent le manifeste d'iOS.
// Installer : ouvrir le lien itms-services de ce manifeste. iOS demande s'il
// faut installer l'app, la télécharge et la remplace en gardant ses
// documents (les projets, les réglages). Elle ne s'installe que sur un
// appareil de son profil de signature.

import UIKit

enum MiseAJour {
    // Le dépôt des versions, et celle de l'app (0 : compilée à part).
    static let depot = Bundle.main.object(forInfoDictionaryKey: "TakoDepot") as? String ?? "lazbutton/TakoTakt-DS"
    static let version = UInt32(Bundle.main.object(forInfoDictionaryKey: "TakoVersion") as? String ?? "") ?? 0

    private static var manifeste: URL?          // celui de la dernière version trouvée
    private static var attendreRetour = false   // iOS a reçu le lien : il demande s'il faut installer

    static func demarrer() {
        // Appelée dans le fil de la console : passer la main, sans attendre.
        tako_maj_brancher(version) { action in
            DispatchQueue.main.async {
                if action == Int32(TAKO_MAJ_INSTALLER) {
                    MiseAJour.installer()
                } else {
                    MiseAJour.chercher()
                }
            }
        }
        // De retour dans l'app après la question d'iOS : Annuler, ou iOS
        // installe et fermera l'app quand la nouvelle sera là. Le bouton
        // Installer revient.
        NotificationCenter.default.addObserver(forName: UIApplication.didBecomeActiveNotification,
                                               object: nil, queue: .main) { _ in
            if attendreRetour {
                attendreRetour = false
                tako_maj_revenue()
            }
        }
    }

    private struct Release: Decodable {
        let tagName: String
        let draft: Bool
        let prerelease: Bool
        let assets: [Fichier]
    }

    private struct Fichier: Decodable {
        let name: String
        let browserDownloadUrl: URL
    }

    private static func requete(_ url: URL, json: Bool) -> URLRequest {
        var r = URLRequest(url: url, cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: 20)
        if json {
            r.setValue("application/vnd.github+json", forHTTPHeaderField: "Accept")
        }
        return r
    }

    // La plus haute des versions publiées, et son manifeste.
    private static func chercher() {
        guard let url = URL(string: "https://api.github.com/repos/\(depot)/releases?per_page=100") else {
            tako_maj_echec()
            return
        }
        URLSession.shared.dataTask(with: requete(url, json: true)) { donnees, reponse, _ in
            let decodeur = JSONDecoder()
            decodeur.keyDecodingStrategy = .convertFromSnakeCase
            guard (reponse as? HTTPURLResponse)?.statusCode == 200, let donnees,
                  let releases = try? decodeur.decode([Release].self, from: donnees) else {
                DispatchQueue.main.async { tako_maj_echec() }
                return
            }
            var derniere: UInt32 = 0
            var lien: URL?
            for r in releases where !r.draft && !r.prerelease && r.tagName.hasPrefix("iphone-") {
                guard let n = UInt32(r.tagName.dropFirst("iphone-".count)), n > derniere,
                      let m = r.assets.first(where: { $0.name == "manifest.plist" }) else { continue }
                derniere = n
                lien = m.browserDownloadUrl
            }
            DispatchQueue.main.async {
                manifeste = lien
                tako_maj_trouvee(derniere)
            }
        }.resume()
    }

    // Le lien d'une release mène au stockage de GitHub : iOS reçoit
    // l'adresse où il arrive, celle d'un manifeste vérifié (cette app).
    private static func installer() {
        guard let manifeste else {
            tako_maj_echec()
            return
        }
        URLSession.shared.dataTask(with: requete(manifeste, json: false)) { donnees, reponse, _ in
            let lu = (reponse as? HTTPURLResponse)?.statusCode == 200 && donnees.map(estLeManifeste) == true
            let finale = reponse?.url
            DispatchQueue.main.async {
                guard lu, let finale, let lien = lienInstallation(finale) else {
                    tako_maj_echec()
                    return
                }
                attendreRetour = true
                UIApplication.shared.open(lien, options: [:]) { ouvert in
                    if !ouvert {
                        attendreRetour = false
                        tako_maj_echec()
                        return
                    }
                    // La question d'iOS ne fait pas toujours passer l'app
                    // derrière : le bouton Installer revient de lui-même
                    // (si iOS installe, il fermera l'app de toute façon).
                    DispatchQueue.main.asyncAfter(deadline: .now() + 5) {
                        if attendreRetour {
                            attendreRetour = false
                            tako_maj_revenue()
                        }
                    }
                }
            }
        }.resume()
    }

    // Un manifeste d'iOS pour cette app.
    private static func estLeManifeste(_ d: Data) -> Bool {
        guard let p = try? PropertyListSerialization.propertyList(from: d, format: nil) as? [String: Any],
              let items = p["items"] as? [[String: Any]],
              let meta = items.first?["metadata"] as? [String: Any] else { return false }
        return meta["bundle-identifier"] as? String == Bundle.main.bundleIdentifier
    }

    // itms-services://?action=download-manifest&url=… : l'adresse entière en
    // valeur, ses « & » et ses « = » encodés.
    private static func lienInstallation(_ adresse: URL) -> URL? {
        var permis = CharacterSet(charactersIn: "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789")
        permis.insert(charactersIn: "-._~")
        guard let valeur = adresse.absoluteString.addingPercentEncoding(withAllowedCharacters: permis) else {
            return nil
        }
        return URL(string: "itms-services://?action=download-manifest&url=" + valeur)
    }
}
