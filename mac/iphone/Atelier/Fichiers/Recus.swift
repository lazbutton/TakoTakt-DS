// « Ouvrir avec » : le fichier qu'une autre app donne à celle-ci (Fichiers, AirDrop, un message), ou qu'on touche dans son
// dossier. iOS le dit par une adresse, parfois avant que la page ne soit là : elle attend ici, une seule à la fois (la
// dernière venue). La page n'en apprend que le nom et les octets (coque.ts, « Systeme »).

import Foundation

@MainActor
final class Recus {
    static let partage = Recus()

    private var adresse: URL?
    /// Appelé quand un fichier arrive (Aiguillage le dit à la page, si elle suit).
    var prevenir: (() -> Void)?

    var attend: Bool { adresse != nil }

    /// iOS donne ce fichier à l'app (Atelier.swift, « onOpenURL »).
    func recevoir(_ url: URL) {
        guard url.isFileURL else { return }
        adresse = url
        prevenir?()
    }

    /// Le fichier qui attend, une fois : pris, il est oublié.
    func prendre() -> URL? {
        defer { adresse = nil }
        return adresse
    }

    /// Le nom et les octets d'un fichier donné par le système, pour la page. « retirer » : c'est une copie faite pour
    /// nous, on ne la garde pas. De même pour ce qu'iOS pose dans Documents/Inbox, où Fichiers le montrerait.
    nonisolated static func donner(_ url: URL, retirer: Bool) throws -> [String: Any] {
        // Un fichier ouvert sur place, hors de notre dossier, ne se lit qu'entre ces deux appels.
        let permis = url.startAccessingSecurityScopedResource()
        defer { if permis { url.stopAccessingSecurityScopedResource() } }
        let fichier = url.resolvingSymlinksInPath()
        let boite = Dossier.racine.appendingPathComponent("Inbox", isDirectory: true).path + "/"
        defer { if retirer || fichier.path.hasPrefix(boite) { try? FileManager.default.removeItem(at: fichier) } }
        do {
            let v = try fichier.resourceValues(forKeys: [.fileSizeKey, .isRegularFileKey])
            guard v.isRegularFile == true else { throw Dossier.Refus(raison: "refuse", detail: "pas un fichier") }
            guard v.fileSize ?? 0 <= Dossier.octetsMax else {
                throw Dossier.Refus(raison: "trop_grand", detail: "\(v.fileSize ?? 0) octets : \(fichier.lastPathComponent)")
            }
            return ["nom": fichier.lastPathComponent, "octets": try Data(contentsOf: fichier).base64EncodedString()]
        } catch let refus as Dossier.Refus {
            throw refus
        } catch {
            throw Dossier.Refus(raison: "lecture", detail: String(describing: error))
        }
    }
}
