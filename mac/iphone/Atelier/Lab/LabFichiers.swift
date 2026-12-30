// Ce que le Lab demande au système (coque_demander de la DS) : importer des sons, partager un fichier. Un son choisi est récrit
// en WAV 16 bits dans « takotakt/import », que sa page IMPORT relit d'elle-même : rien ne lui revient autrement. D'après
// ios/TakoTaktDS/Coque.swift, sans les archives : un zip se déplie dans Fichiers.

import AVFoundation
import UIKit
import UniformTypeIdentifiers

@MainActor
enum LabFichiers {
    private static let choix = Choix()
    private nonisolated static var carte: URL { URL.documentsDirectory.appending(path: "takotakt", directoryHint: .isDirectory) }

    static func brancher() {
        // Appelée dans le fil de sa console : recopier le nom, passer la main, sans attendre.
        lab_coque_brancher { quoi, fichier in
            let nom = fichier.map { String(cString: $0) }
            DispatchQueue.main.async { LabFichiers.faire(Int(quoi), nom) }
        }
    }

    private static func faire(_ quoi: Int, _ fichier: String?) {
        // Une feuille est déjà ouverte (un bouton touché deux fois) : celle-là suffit.
        guard let lab, lab.presentedViewController == nil else { return }
        switch quoi {
        case TAKO_COQUE_IMPORTER, TAKO_COQUE_IMPORTER_DOSSIER:
            let s = UIDocumentPickerViewController(forOpeningContentTypes: [quoi == TAKO_COQUE_IMPORTER_DOSSIER ? .folder : .audio])
            s.allowsMultipleSelection = quoi == TAKO_COQUE_IMPORTER
            s.delegate = choix
            lab.present(s, animated: true)
        case TAKO_COQUE_PARTAGER:
            guard let fichier else { return }
            let url = carte.appending(path: fichier, directoryHint: .notDirectory)
            guard FileManager.default.fileExists(atPath: url.path) else { return }
            let feuille = UIActivityViewController(activityItems: [url], applicationActivities: nil)
            // Sur un iPad, elle part de quelque part.
            feuille.popoverPresentationController?.sourceView = lab.view
            feuille.popoverPresentationController?.sourceRect = CGRect(x: lab.view.bounds.midX, y: lab.view.bounds.midY, width: 1, height: 1)
            lab.present(feuille, animated: true)
        default: break
        }
    }

    /// Le Lab, tant qu'il est ouvert.
    private static var lab: UIViewController? {
        let scenes = UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }
        return scenes.flatMap(\.windows).compactMap(\.rootViewController?.presentedViewController).first { $0 is LabControleur }
    }

    private final class Choix: NSObject, UIDocumentPickerDelegate {
        func documentPicker(_ s: UIDocumentPickerViewController, didPickDocumentsAt urls: [URL]) {
            DispatchQueue.global(qos: .userInitiated).async {
                let rates = LabFichiers.importer(urls)
                guard !rates.isEmpty else { return }
                DispatchQueue.main.async { LabFichiers.dire("Cannot read", rates.prefix(5).joined(separator: "\n")) }
            }
        }
    }

    private static func dire(_ titre: String, _ texte: String) {
        guard let lab, lab.presentedViewController == nil else { return }
        let a = UIAlertController(title: titre, message: texte, preferredStyle: .alert)
        a.addAction(UIAlertAction(title: "OK", style: .default))
        lab.present(a, animated: true)
    }

    /// Récrit ces sons, ceux de ces dossiers compris ; rend les noms de ceux qui ne se lisent pas.
    nonisolated static func importer(_ urls: [URL]) -> [String] {
        var rates: [String] = []
        for url in urls {
            // Hors de l'app : iOS prête le fichier, ou tout le dossier, le temps de le lire.
            let prete = url.startAccessingSecurityScopedResource()
            defer { if prete { url.stopAccessingSecurityScopedResource() } }
            for son in sons(de: url) {
                var fait = false
                // Coordonnée, la lecture attend un fichier d'iCloud qui n'est pas encore sur l'iPhone.
                NSFileCoordinator().coordinate(readingItemAt: son, options: .withoutChanges, error: nil) { fait = ranger($0, son.deletingPathExtension().lastPathComponent) }
                if !fait { rates.append(son.lastPathComponent) }
            }
        }
        return rates
    }

    private nonisolated static func sons(de url: URL) -> [URL] {
        guard (try? url.resourceValues(forKeys: [.isDirectoryKey]))?.isDirectory == true else { return [url] }
        let dedans = FileManager.default.enumerator(at: url, includingPropertiesForKeys: [.contentTypeKey], options: [.skipsHiddenFiles, .skipsPackageDescendants])
        return (dedans?.compactMap { $0 as? URL } ?? [])
            .filter { (try? $0.resourceValues(forKeys: [.contentTypeKey]))?.contentType?.conforms(to: .audio) == true }
            .sorted { $0.path.localizedStandardCompare($1.path) == .orderedAscending }
    }

    /// Un nom libre d'« import », récrit à côté puis posé d'un coup : le Lab ne voit jamais une moitié de fichier.
    private nonisolated static func ranger(_ son: URL, _ nom: String) -> Bool {
        let fm = FileManager.default
        let dossier = carte.appending(path: "import", directoryHint: .isDirectory)
        let essai = fm.temporaryDirectory.appending(path: "\(UUID().uuidString).wav")
        defer { try? fm.removeItem(at: essai) }
        guard let octets = enWav(son), (try? octets.write(to: essai)) != nil,
              (try? fm.createDirectory(at: dossier, withIntermediateDirectories: true)) != nil
        else { return false }
        for n in 1 ... 999 {
            // renamex_np ne recouvre rien, et garde les accents composés que la DS attend.
            let place = dossier.path + "/" + nomDeCarte(nom, n)
            if renamex_np(essai.path, place, UInt32(RENAME_EXCL)) == 0 || fm.contentsEqual(atPath: essai.path, andPath: place) { return true }
            guard fm.fileExists(atPath: place) else { return false }
        }
        return false
    }

    /// Ce qu'accepte la carte de la DS (nom_simple, source/ds/stockage.c) : 63 octets au plus, extension comprise.
    private nonisolated static func nomDeCarte(_ nom: String, _ n: Int) -> String {
        let suite = (n > 1 ? " \(n)" : "") + ".wav"
        let interdits = CharacterSet(charactersIn: "/\\:").union(.controlCharacters)
        var s = nom.precomposedStringWithCanonicalMapping.components(separatedBy: interdits).joined(separator: "_")
        s = String(s.drop { $0 == "." || $0 == " " })
        while s.utf8.count + suite.utf8.count > 63 { s.removeLast() }
        s = s.trimmingCharacters(in: .whitespaces)
        return (s.isEmpty ? "Sound" : s) + suite
    }

    /// Ce son en WAV 16 bits, à sa fréquence, un ou deux canaux ; nil : il ne se lit pas. Dix minutes au plus : au-delà, ce
    /// n'est plus un sample, et l'app n'a pas la mémoire de le déplier.
    nonisolated static func enWav(_ son: URL) -> Data? {
        guard let lu = try? AVAudioFile(forReading: son), lu.length > 0 else { return nil }
        let format = lu.processingFormat
        let canaux = min(Int(format.channelCount), 2), frequence = UInt32(format.sampleRate.rounded())
        guard canaux > 0, frequence > 0, Double(lu.length) / format.sampleRate < 600,
              let tampon = AVAudioPCMBuffer(pcmFormat: format, frameCapacity: 32768)
        else { return nil }
        var pcm = Data()
        // Un fichier coupé net : ce qui a pu se lire est gardé.
        while lu.framePosition < lu.length, (try? lu.read(into: tampon)) != nil, tampon.frameLength > 0, let voies = tampon.floatChannelData {
            var bloc: [Int16] = []
            bloc.reserveCapacity(Int(tampon.frameLength) * canaux)
            for i in 0 ..< Int(tampon.frameLength) {
                for c in 0 ..< canaux {
                    let v = voies[c][i]
                    bloc.append(v.isFinite ? Int16(max(-32768, min(32767, (v * 32768).rounded()))) : 0)
                }
            }
            bloc.withUnsafeBytes { pcm.append(contentsOf: $0) }
        }
        guard !pcm.isEmpty else { return nil }
        var o = Data("RIFF".utf8)
        func u32(_ v: UInt32) { withUnsafeBytes(of: v.littleEndian) { o.append(contentsOf: $0) } }
        func u16(_ v: Int) { withUnsafeBytes(of: UInt16(v).littleEndian) { o.append(contentsOf: $0) } }
        u32(36 + UInt32(pcm.count))
        o.append(contentsOf: "WAVEfmt ".utf8)
        u32(16)
        u16(1)
        u16(canaux)
        u32(frequence)
        u32(frequence * UInt32(canaux) * 2)
        u16(canaux * 2)
        u16(16)
        o.append(contentsOf: "data".utf8)
        u32(UInt32(pcm.count))
        return o + pcm
    }
}
