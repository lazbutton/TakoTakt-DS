// « Coque » côté Swift : ce que la page demande, ce qu'on lui dit. Le contrat est app/src/pont-coque/coque.ts, sa seconde
// moitié surtout (« Le fil ») : la page poste un texte JSON sous le nom « coque » ; on lui répond par coque.dire(…).
//
// Tout passe par le fil principal, donc dans l'ordre. Le dossier travaille dans une file à lui.

import UIKit
import WebKit

@MainActor
final class Coque: NSObject, WKScriptMessageHandler {
    private unowned let vue: WKWebView
    private let moteur = Moteur()
    private let vibration: Vibration
    private let dossier = DispatchQueue(label: "atelier.dossier", qos: .userInitiated)
    /// Devant, derrière, l'écran verrouillé, un casque (S452, Atelier/Vie/).
    private var vie: Vie!
    /// Change quand la page se recharge : ce qu'on préparait pour celle d'avant ne lui est pas dit.
    private var page = 0
    /// Les fichiers et les feuilles du système (S411, Atelier/Fichiers/).
    private lazy var fichiers = Aiguillage(vue: vue, file: dossier) { [weak self] in self?.dire($0) }

    /// « vue » : pas encore chargée. Elle garde la coque (userContentController), qui ne la garde pas.
    init(vue: WKWebView) {
        self.vue = vue
        vibration = Vibration(vue: vue)
        super.init()
        vue.configuration.userContentController.add(self, name: "coque")
        vie = Vie(moteur: moteur) { [weak self] in self?.dire(["quoi": "vie", "moment": $0]) }
    }

    /// Le programme de la page est tombé. « relever » : la charge à neuf ; tout de suite, ou au retour si l'app est derrière. Son
    /// moteur n'a plus personne à qui parler, mais s'il joue derrière, il continue (Vie/Loi.swift).
    func pageTombee(_ relever: @escaping () -> Void) {
        oublierLaPage()
        vie.pageTombee(relever)
    }

    var derriere: Bool { vie.derriere }

    /// La page s'en va pour de bon : le banc prend sa place.
    func partir() {
        oublierLaPage()
        vie.partir()
    }

    private func oublierLaPage() {
        page += 1
        fichiers.pageTombee()
    }

    // ---- De la page vers nous ----

    func userContentController(_ controleur: WKUserContentController, didReceive message: WKScriptMessage) {
        guard message.frameInfo.isMainFrame, let texte = message.body as? String,
              let demande = try? JSONSerialization.jsonObject(with: Data(texte.utf8)) as? [String: Any],
              let quoi = demande["quoi"] as? String
        else { return }
        let n = demande["n"] as? Int
        func mot(_ nom: String) -> String { demande[nom] as? String ?? "" }

        switch quoi {
        case "tuyau.ecrire":
            moteur.ecrire(mot("octets"))
        case "tuyau.ouvrir":
            ouvrir(n)
        case "dossier.lister":
            servir(n) { ["entrees": try Dossier.lister(mot("ou"))] }
        case "dossier.lire":
            servir(n) { ["octets": try Dossier.lire(mot("nom")).base64EncodedString()] }
        case "dossier.ecrire":
            servir(n) {
                guard let octets = Data(base64Encoded: mot("octets")) else {
                    throw Dossier.Refus(raison: "refuse", detail: "pas du base64")
                }
                try Dossier.ecrire(mot("nom"), octets)
                return [:]
            }
        case "dossier.retirer":
            servir(n) {
                try Dossier.retirer(mot("nom"))
                return [:]
            }
        case "systeme.vibrer":
            vibration.coup()
        case "systeme.micro":
            let ici = page
            Micro.permission(demander: demande["demander"] as? Bool ?? false) { [weak self] dite in
                guard let self, page == ici else { return }
                repondre(n, ["permission": dite])
            }
        case "systeme.lab":
            let ici = page
            let ouvert = Lab.ouvrir(depuis: vue) { [weak self] in
                guard let self else { return }
                vie.auLab = false
                if page == ici { repondre(n, [:]) }
            }
            if ouvert { vie.auLab = true } else { refuser(n, "refuse", "une feuille est déjà ouverte") }
        case "vie.suivre":
            vie.suivre()
        case "vie.titre":
            vie.titre(mot("nom"))
        case "vie.prete":
            #if targetEnvironment(simulator)
            Essai.commencer(vue, moteur)
            #endif
        default:
            // Les fichiers et les feuilles du système : Atelier/Fichiers/ (S411).
            let ici = page
            let servi = fichiers.servir(quoi, demande) { [weak self] reponse in
                guard let self, page == ici else { return }
                switch reponse {
                case .success(let champs): repondre(n, champs)
                case .failure(let refus): refuser(n, refus.raison, refus.detail)
                }
            }
            if !servi { refuser(n, "refuse", "pas encore servi : \(quoi)") }
        }
    }

    private func ouvrir(_ n: Int?) {
        let ici = page
        moteur.lancer(livrer: { [weak self] base64, pris in
            // La page est partie, et le moteur joue encore derrière : ce qu'il dit n'est plus à personne.
            guard let self, page == ici else { return pris() }
            // Du base64 ne porte rien à échapper.
            executer("coque.dire({quoi:'tuyau.recu',octets:'\(base64)'})", pris)
        }, ferme: { [weak self] detail in
            guard let self, page == ici else { return }
            dire(["quoi": "tuyau.ferme", "detail": detail])
        }, suite: { [weak self] resultat in
            guard let self, page == ici else { return }
            switch resultat {
            case .success: repondre(n, ["secret": ""])
            case .failure(let refus): refuser(n, "moteur", refus.detail)
            }
        })
    }

    /// Fait une demande du dossier dans sa file, et y répond.
    private func servir(_ n: Int?, _ faire: @escaping () throws -> [String: Any]) {
        let ici = page
        dossier.async { [weak self] in
            var reponse: [String: Any]
            do {
                reponse = try faire()
                reponse["ok"] = true
            } catch {
                let refus = error as? Dossier.Refus ?? Dossier.Refus(raison: "refuse", detail: String(describing: error))
                reponse = ["ok": false, "raison": refus.raison, "detail": refus.detail]
            }
            reponse["n"] = n
            let texte = Self.enJson(reponse)
            DispatchQueue.main.async {
                guard let self, self.page == ici, n != nil else { return }
                self.executer("coque.dire(\(texte))")
            }
        }
    }

    // ---- De nous vers la page ----

    private func repondre(_ n: Int?, _ champs: [String: Any]) {
        guard let n else { return }
        dire(champs.merging(["n": n, "ok": true]) { $1 })
    }

    private func refuser(_ n: Int?, _ raison: String, _ detail: String) {
        guard let n else { return }
        dire(["n": n, "ok": false, "raison": raison, "detail": detail])
    }

    private func dire(_ nouvelle: [String: Any]) { executer("coque.dire(\(Self.enJson(nouvelle)))") }

    /// « fait » : la page a rendu la main (ou elle n'est plus là).
    private func executer(_ script: String, _ fait: (() -> Void)? = nil) {
        // « void 0 » : rien à rapporter de la page.
        vue.evaluateJavaScript(script + ";void 0") { _, erreur in
            #if DEBUG
            if let erreur { print("coque : \(script.prefix(80)) : \(erreur)") }
            #endif
            fait?()
        }
    }

    /// Du JSON est du JavaScript.
    private nonisolated static func enJson(_ objet: [String: Any]) -> String {
        guard let octets = try? JSONSerialization.data(withJSONObject: objet) else { return "{}" }
        return String(decoding: octets, as: UTF8.self)
    }
}
