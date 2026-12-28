// Les fichiers d'une coque (S411) : ce que la page demande au-delà du dossier nu. Coque.swift lui passe ce qu'il ne sert
// pas lui-même ; le contrat est app/src/pont-coque/coque.ts.
//
//   dossier.deplacer, faire, chemin      DossierDePlus.swift
//   systeme.demander, proposer, partager Feuilles.swift : le sélecteur de Fichiers, la feuille de partage
//   systeme.suivre, systeme.prendre      Recus.swift : « Ouvrir avec »
//   moteur.importer                      relire un projet de la DS (atelier_importer), hors du tuyau
//
// Il fait aussi une chose que la page ne demande pas : l'app qui passe derrière garde quelques secondes, pour que la page
// écrive son morceau.

import UIKit
import WebKit

@MainActor
final class Aiguillage {
    typealias Reponse = (Result<[String: Any], Dossier.Refus>) -> Void

    private let feuilles: Feuilles
    private let file: DispatchQueue
    /// Dit une nouvelle à la page de ce moment.
    private let dire: ([String: Any]) -> Void
    private var suitLesRecus = false
    private var derriere = UIBackgroundTaskIdentifier.invalid

    /// « file » : celle du dossier, où se lit et s'écrit tout ce qui touche au disque.
    init(vue: WKWebView, file: DispatchQueue, dire: @escaping ([String: Any]) -> Void) {
        feuilles = Feuilles(vue: vue)
        self.file = file
        self.dire = dire
        Recus.partage.prevenir = { [weak self] in
            guard let self, suitLesRecus else { return }
            dire(["quoi": "systeme.recu"])
        }
        NotificationCenter.default.addObserver(forName: UIApplication.didEnterBackgroundNotification, object: nil, queue: .main) { [weak self] _ in
            MainActor.assumeIsolated { self?.garderLaMain() }
        }
    }

    /// La page s'est rechargée : elle redira ce qu'elle veut entendre.
    func pageTombee() { suitLesRecus = false }

    /// Sert la demande si elle est des siennes ; faux : ce n'est pas à lui.
    func servir(_ quoi: String, _ demande: [String: Any], _ repondre: @escaping Reponse) -> Bool {
        func mot(_ nom: String) -> String { demande[nom] as? String ?? "" }
        switch quoi {
        case "dossier.deplacer":
            dansLaFile(repondre) {
                try Dossier.deplacer(mot("de"), mot("vers"))
                return [:]
            }
        case "dossier.faire":
            dansLaFile(repondre) {
                try Dossier.faire(mot("nom"))
                return [:]
            }
        case "dossier.chemin":
            // Pour le moteur, qui écrit lui-même ses exports et veut un chemin entier.
            dansLaFile(repondre) { ["chemin": try Dossier.fichier(mot("nom")).path] }
        case "systeme.demander":
            let extensions = demande["extensions"] as? [String] ?? []
            feuilles.demander(extensions, plusieurs: demande["plusieurs"] as? Bool ?? false) { [file] choisis in
                switch choisis {
                case .failure(let refus): repondre(.failure(refus))
                case .success(let urls):
                    // Des copies, posées pour nous par le système : lues, puis retirées.
                    file.async {
                        let lus = Result { ["fichiers": try urls.map { try Recus.donner($0, retirer: true) }] as [String: Any] }
                        DispatchQueue.main.async { repondre(lus.mapError { $0 as? Dossier.Refus ?? Dossier.Refus(raison: "lecture", detail: "\($0)") }) }
                    }
                }
            }
        case "systeme.proposer", "systeme.partager":
            let fichier: URL
            do {
                fichier = try Dossier.present(mot("nom"))
            } catch {
                repondre(.failure(error as? Dossier.Refus ?? Dossier.Refus(raison: "refuse", detail: "\(error)")))
                return true
            }
            let fini: (Result<Void, Dossier.Refus>) -> Void = { repondre($0.map { [:] }) }
            if quoi == "systeme.proposer" { feuilles.proposer(fichier, fini) } else { feuilles.partager(fichier, fini) }
        case "systeme.suivre":
            suitLesRecus = true
            if Recus.partage.attend { dire(["quoi": "systeme.recu"]) }
        case "systeme.prendre":
            guard let recu = Recus.partage.prendre() else {
                repondre(.failure(Dossier.Refus(raison: "absent", detail: "aucun fichier n'attend")))
                return true
            }
            dansLaFile(repondre) { ["fichier": try Recus.donner(recu, retirer: false)] }
        case "moteur.importer":
            dansLaFile(repondre) {
                guard let sds = Data(base64Encoded: mot("octets")) else {
                    throw Dossier.Refus(raison: "refuse", detail: "pas du base64")
                }
                return ["json": try Self.importer(sds, mot("fichier"))]
            }
        default:
            return false
        }
        return true
    }

    /// Ce que rend, sur le Mac, « atelier-moteur --importer ». Sans toucher au moteur qui joue.
    private nonisolated static func importer(_ sds: Data, _ fichier: String) throws -> String {
        var longueur = 0
        let rendu = sds.withUnsafeBytes { octets in
            atelier_importer(octets.bindMemory(to: UInt8.self).baseAddress, sds.count, fichier, &longueur)
        }
        guard let rendu else { throw Dossier.Refus(raison: "illisible", detail: "pas un projet de la DS : \(fichier)") }
        defer { atelier_liberer(rendu) }
        return String(decoding: UnsafeRawBufferPointer(start: rendu, count: longueur), as: UTF8.self)
    }

    private func dansLaFile(_ repondre: @escaping Reponse, _ faire: @escaping () throws -> [String: Any]) {
        file.async {
            let fait = Result(catching: faire).mapError { $0 as? Dossier.Refus ?? Dossier.Refus(raison: "refuse", detail: "\($0)") }
            DispatchQueue.main.async { repondre(fait) }
        }
    }

    /// L'app passe derrière : iOS peut la figer dans l'instant. Quelques secondes de plus, pour que la page écrive le morceau
    /// qui a changé (pont-coque/poser.ts l'enregistre à ce moment-là).
    private func garderLaMain() {
        guard derriere == .invalid else { return }
        derriere = UIApplication.shared.beginBackgroundTask(withName: "atelier.enregistrer") { [weak self] in
            MainActor.assumeIsolated { self?.rendreLaMain() }
        }
        DispatchQueue.main.asyncAfter(deadline: .now() + 5) { [weak self] in self?.rendreLaMain() }
    }

    private func rendreLaMain() {
        guard derriere != .invalid else { return }
        UIApplication.shared.endBackgroundTask(derriere)
        derriere = .invalid
    }
}
