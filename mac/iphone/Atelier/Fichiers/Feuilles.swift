// Les feuilles du système : le sélecteur de Fichiers (iCloud Drive y est) pour prendre un fichier ou en poser une copie
// ailleurs, et la feuille de partage. Une seule à la fois ; refermée sans rien choisir : « annule ». Elles s'ouvrent dans
// le sens où se tient l'app : debout ou couchée.
//
// Pas vérifié sans l'iPhone : rien ne sait toucher ces feuilles dans un simulateur sans fenêtre.

import UIKit
import UniformTypeIdentifiers
import WebKit

@MainActor
final class Feuilles: NSObject, UIDocumentPickerDelegate, UIAdaptivePresentationControllerDelegate {
    private unowned let vue: WKWebView
    /// La feuille ouverte attend : ce qu'on y a choisi, ou rien.
    private var suite: ((Result<[URL], Dossier.Refus>) -> Void)?

    init(vue: WKWebView) {
        self.vue = vue
    }

    /// Les sortes de fichier de l'app (Info.plist), et celles que le système connaît par leur extension.
    private static func sorte(_ ext: String) -> UTType? {
        switch ext {
        case "atelier": UTType("com.takotakt.atelier.morceau")
        case "sds": UTType("com.takotakt.ds.projet")
        case "son": UTType("com.takotakt.ds.son")
        default: UTType(filenameExtension: ext)
        }
    }

    /// Demande des fichiers : des copies, que l'app lit puis retire.
    func demander(_ extensions: [String], plusieurs: Bool, _ fini: @escaping (Result<[URL], Dossier.Refus>) -> Void) {
        let sortes = extensions.compactMap(Self.sorte)
        let selecteur = UIDocumentPickerViewController(forOpeningContentTypes: sortes.isEmpty ? [.data] : sortes, asCopy: true)
        selecteur.allowsMultipleSelection = plusieurs
        ouvrir(selecteur, fini)
    }

    /// Demande un dossier, sur place : celui que les appareils partagent (S651). Le sélecteur s'ouvre sur iCloud Drive.
    func choisirUnDossier(_ fini: @escaping (Result<URL, Dossier.Refus>) -> Void) {
        ouvrir(UIDocumentPickerViewController(forOpeningContentTypes: [.folder])) { choisis in
            fini(choisis.flatMap { $0.first.map(Result.success) ?? .failure(Dossier.Refus(raison: "annule", detail: "")) })
        }
    }

    /// Propose de poser ailleurs une copie de ce fichier du dossier.
    func proposer(_ fichier: URL, _ fini: @escaping (Result<Void, Dossier.Refus>) -> Void) {
        ouvrir(UIDocumentPickerViewController(forExporting: [fichier], asCopy: true)) { fini($0.map { _ in }) }
    }

    /// La feuille de partage ; pour un dossier, les fichiers qu'il contient. Réussi quand elle se referme, partagé ou non.
    func partager(_ fichier: URL, _ fini: @escaping (Result<Void, Dossier.Refus>) -> Void) {
        var estDossier: ObjCBool = false
        FileManager.default.fileExists(atPath: fichier.path, isDirectory: &estDossier)
        let dedans = try? FileManager.default.contentsOfDirectory(at: fichier, includingPropertiesForKeys: nil, options: .skipsHiddenFiles)
        let quoi = estDossier.boolValue ? (dedans ?? []).sorted { $0.lastPathComponent < $1.lastPathComponent } : [fichier]
        guard !quoi.isEmpty else { return fini(.failure(Dossier.Refus(raison: "absent", detail: "rien à partager"))) }
        guard suite == nil, let hote = hote() else { return fini(.failure(Dossier.Refus(raison: "refuse", detail: "une feuille est déjà ouverte"))) }
        let feuille = UIActivityViewController(activityItems: quoi, applicationActivities: nil)
        suite = { _ in fini(.success(())) }
        feuille.completionWithItemsHandler = { [weak self] _, _, _, _ in self?.rendre(.success([])) }
        // Sur un iPad, elle sort d'un point : le milieu de la page.
        feuille.popoverPresentationController?.sourceView = vue
        feuille.popoverPresentationController?.sourceRect = CGRect(x: vue.bounds.midX, y: vue.bounds.midY, width: 0, height: 0)
        feuille.popoverPresentationController?.permittedArrowDirections = []
        hote.present(feuille, animated: true)
    }

    private func ouvrir(_ selecteur: UIDocumentPickerViewController, _ fini: @escaping (Result<[URL], Dossier.Refus>) -> Void) {
        guard suite == nil, let hote = hote() else { return fini(.failure(Dossier.Refus(raison: "refuse", detail: "une feuille est déjà ouverte"))) }
        suite = fini
        selecteur.delegate = self
        selecteur.presentationController?.delegate = self
        hote.present(selecteur, animated: true)
    }

    /// Ce qui montre la page, s'il ne montre rien d'autre.
    private func hote() -> UIViewController? {
        guard let racine = vue.window?.rootViewController, racine.presentedViewController == nil else { return nil }
        return racine
    }

    private func rendre(_ resultat: Result<[URL], Dossier.Refus>) {
        let fini = suite
        suite = nil
        fini?(resultat)
    }

    func documentPicker(_ selecteur: UIDocumentPickerViewController, didPickDocumentsAt urls: [URL]) { rendre(.success(urls)) }
    func documentPickerWasCancelled(_ selecteur: UIDocumentPickerViewController) { rendre(.failure(Dossier.Refus(raison: "annule", detail: ""))) }
    /// Glissée vers le bas : refermée sans rien choisir.
    func presentationControllerDidDismiss(_ presentation: UIPresentationController) { rendre(.failure(Dossier.Refus(raison: "annule", detail: ""))) }
}
