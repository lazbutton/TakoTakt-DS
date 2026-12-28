// La mise à jour de l'app, depuis les releases du dépôt, comme celle de TakoTakt DS sur iPhone (ios/TakoTaktDS/MiseAJour.swift).
//
// Elle s'ouvre par un appui long sur l'icône de l'app (« Update »), et ne demande rien à personne tant qu'on n'a pas touché
// « Check » : aucune recherche toute seule, aucune permission au lancement. Chercher lit les releases du dépôt
// (Info.plist : AtelierDepot) par l'API publique de GitHub ; installer ouvre le lien itms-services du manifeste de la
// release. iOS demande s'il faut installer l'app, la télécharge et la remplace en gardant ses documents (les morceaux).
// Elle ne s'installe que sur un appareil du profil de signature, en mode développeur.

import SwiftUI
import UIKit

@MainActor
final class Maj: ObservableObject {
    static let partage = Maj()

    let depot = Bundle.main.object(forInfoDictionaryKey: "AtelierDepot") as? String ?? "lazbutton/TakoTakt-DS"
    /// 0 : compilée à part (Xcode, iphone.sh), pas publiée.
    let version = Int(Bundle.main.object(forInfoDictionaryKey: "AtelierVersion") as? String ?? "") ?? 0

    @Published var ouvert = CommandLine.arguments.contains("--maj")
    @Published private(set) var etat = Versions.Etat.repos

    private var manifeste: URL?
    private var retour: NSObjectProtocol?

    func chercher() {
        guard etat != .recherche, etat != .installation else { return }
        etat = .recherche
        Task {
            var trouvee: (version: Int, manifeste: URL)?
            // Les releases les plus neuves d'abord : la première page qui en porte une de l'Atelier porte la dernière.
            for page in 1...5 {
                guard let url = URL(string: "https://api.github.com/repos/\(depot)/releases?per_page=100&page=\(page)"),
                      let (donnees, _) = await Self.prendre(url, json: true),
                      let releases = Versions.lire(donnees)
                else {
                    etat = .echec
                    return
                }
                trouvee = Versions.derniere(releases)
                if trouvee != nil || releases.count < 100 { break }
            }
            manifeste = trouvee?.manifeste
            etat = Versions.apres(derniere: trouvee?.version, installee: version)
        }
    }

    func installer() {
        guard case .nouvelle(let n) = etat, let manifeste else { return }
        etat = .installation
        Task { [self] in
            // Le lien d'une release mène au stockage de GitHub : iOS reçoit l'adresse où il arrive, celle d'un manifeste
            // vérifié (cette app).
            guard let (donnees, finale) = await Self.prendre(manifeste, json: false),
                  Versions.estLeManifeste(donnees, identifiant: Bundle.main.bundleIdentifier ?? ""),
                  let lien = Versions.lienInstallation(finale),
                  await UIApplication.shared.open(lien)
            else {
                etat = .echec
                return
            }
            // Annuler, ou iOS installe et fermera l'app quand la nouvelle sera là : « Install » revient dans les deux cas.
            // La question d'iOS ne fait pas toujours passer l'app derrière : sans retour, il revient au bout de cinq secondes.
            retour = NotificationCenter.default.addObserver(forName: UIApplication.didBecomeActiveNotification,
                                                            object: nil, queue: .main) { [weak self] _ in
                MainActor.assumeIsolated { self?.revenir(n) }
            }
            try? await Task.sleep(for: .seconds(5))
            revenir(n)
        }
    }

    func fermer() { ouvert = false }

    private func revenir(_ n: Int) {
        if let retour { NotificationCenter.default.removeObserver(retour) }
        retour = nil
        if etat == .installation { etat = .nouvelle(n) }
    }

    /// Les octets, et l'adresse où l'on est arrivé. Rien que du 200.
    private static func prendre(_ url: URL, json: Bool) async -> (Data, URL)? {
        var requete = URLRequest(url: url, cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: 20)
        if json { requete.setValue("application/vnd.github+json", forHTTPHeaderField: "Accept") }
        guard let (donnees, reponse) = try? await URLSession.shared.data(for: requete),
              (reponse as? HTTPURLResponse)?.statusCode == 200, let finale = reponse.url
        else { return nil }
        return (donnees, finale)
    }
}
