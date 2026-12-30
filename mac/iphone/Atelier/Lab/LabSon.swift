// Le son du Lab : AVAudioEngine joue l'anneau que remplit sa console (lab_son), à 32 728,5 trames par seconde comme la DS, et
// le passe à la fréquence de l'iPhone. D'après ios/TakoTaktDS/Son.swift et Micro.swift.
//
// LE MICRO, tant que sa page Record est ouverte : l'autorisation, demandée la première fois, puis l'iPhone joue et enregistre à
// la fois. Il a son moteur à lui, fait à l'ouverture et jeté à la fermeture : celui du son ne touche jamais à l'entrée (un
// moteur qui l'a ouverte ne repart plus une fois l'iPhone revenu à « jouer » seul). Refusé, le Lab l'apprend et le dit.
//
// Pas vérifié sans l'iPhone : ce qu'on entend, et ce que le micro enregistre.

import AVFoundation
import UIKit

@MainActor
enum LabSon {
    private static var moteur: AVAudioEngine?       // nil : le Lab est fermé
    private static var ecoute: AVAudioEngine?       // celui du micro, tant qu'il est ouvert
    private static var micro = false                // le Lab le veut
    private static var tour = 0                     // une ouverture plus récente annule ce qui attend
    /// Ce qu'il faut à la sortie de l'Atelier pour rendre la session (RENDRE_NS de sortie_ios.mm), et un peu plus.
    private static let apres = 0.75

    static var tourne: Bool { moteur?.isRunning ?? false }

    /// Une fois, avant que sa console ne parte.
    static func brancher() {
        // Appelée dans le fil de sa console : passer la main, sans attendre.
        lab_micro_brancher { ouvrir in DispatchQueue.main.async { LabSon.vouloirLeMicro(ouvrir) } }
        let centre = NotificationCenter.default, session = AVAudioSession.sharedInstance()
        func entendre(_ nom: Notification.Name, _ objet: Any?, _ faire: @escaping @MainActor (Notification) -> Void) {
            centre.addObserver(forName: nom, object: objet, queue: .main) { note in
                MainActor.assumeIsolated { if LabSon.moteur != nil { faire(note) } }
            }
        }
        entendre(.AVAudioEngineConfigurationChange, nil) { if $0.object as? AVAudioEngine === moteur { relancer() } }
        entendre(AVAudioSession.routeChangeNotification, session) { _ in relancer() }
        entendre(AVAudioSession.interruptionNotification, session) { note in
            let quoi = note.userInfo?[AVAudioSessionInterruptionTypeKey] as? UInt
            if quoi.flatMap(AVAudioSession.InterruptionType.init) == .ended { relancer() }
        }
        // L'écran verrouillé, iOS tire le son par gros morceaux : l'anneau prend de l'avance.
        entendre(UIApplication.willResignActiveNotification, nil) { _ in lab_avance(0.15) }
        entendre(UIApplication.didBecomeActiveNotification, nil) { _ in
            lab_avance(0)
            relancer()
        }
    }

    static func demarrer() {
        tour += 1
        let ici = tour
        DispatchQueue.main.asyncAfter(deadline: .now() + apres) {
            guard ici == tour else { return }
            let session = AVAudioSession.sharedInstance()
            try? session.setCategory(.playback, mode: .default)
            try? session.setPreferredIOBufferDuration(0.005)
            monter()
            relancer()
            if micro { vouloirLeMicro(true) }
        }
    }

    static func arreter() {
        tour += 1
        fermerLeMicro()
        moteur?.stop()
        moteur = nil
    }

    /// Un moteur neuf : l'anneau du Lab vers la sortie.
    private static func monter() {
        moteur?.stop()
        let neuf = AVAudioEngine()
        moteur = neuf
        guard let format = AVAudioFormat(standardFormatWithSampleRate: TAKO_FREQ, channels: 2) else { return }
        let muet = Moteur.drapeaux != 0
        let source = AVAudioSourceNode(format: format) { _, _, trames, liste -> OSStatus in
            let tampons = UnsafeMutableAudioBufferListPointer(liste)
            guard tampons.count >= 2, let gauche = tampons[0].mData?.assumingMemoryBound(to: Float.self),
                  let droite = tampons[1].mData?.assumingMemoryBound(to: Float.self)
            else { return noErr }
            lab_son(gauche, droite, Int32(trames))
            // Le simulateur joue sur les haut-parleurs du Mac : tout s'y calcule, et rien n'en sort (Moteur.drapeaux).
            if muet {
                gauche.update(repeating: 0, count: Int(trames))
                droite.update(repeating: 0, count: Int(trames))
            }
            return noErr
        }
        neuf.attach(source)
        neuf.connect(source, to: neuf.mainMixerNode, format: format)
    }

    /// Fait repartir le son s'il s'est arrêté. Un refus : on réessaie un quart de seconde plus tard, la deuxième fois avec un
    /// moteur neuf, quatre fois au plus.
    private static func relancer(essai: Int = 0) {
        guard let m = moteur else { return }
        let ici = tour, session = AVAudioSession.sharedInstance()
        if !m.isRunning {
            do {
                try session.setActive(true)
                try m.start()
            } catch {
                print("lab : le son ne part pas (essai \(essai + 1)) : \(error.localizedDescription)")
                guard essai < 4 else { return }
                DispatchQueue.main.asyncAfter(deadline: .now() + 0.25) {
                    guard ici == tour, moteur != nil else { return }
                    if essai >= 1 { monter() }
                    relancer(essai: essai + 1)
                }
                return
            }
        }
        // Le son ne revient pas dans le micro s'il sort d'un casque. iOS n'en distingue ni une enceinte Bluetooth, ni une
        // interface USB.
        let casques: Set<AVAudioSession.Port> = [.headphones, .bluetoothA2DP, .bluetoothLE, .bluetoothHFP, .usbAudio]
        let sorties = session.currentRoute.outputs
        lab_casque(!sorties.isEmpty && sorties.allSatisfy { casques.contains($0.portType) })
    }

    // ---- Le micro ----

    private static func vouloirLeMicro(_ oui: Bool) {
        micro = oui
        guard oui else { return fermerLeMicro(relance: true) }
        // Le Lab s'ouvre sur sa page Record : le son d'abord, il y reviendra.
        guard moteur != nil else { return }
        switch AVAudioApplication.shared.recordPermission {
        case .granted: ouvrirLeMicro()
        case .undetermined:
            AVAudioApplication.requestRecordPermission { accorde in
                DispatchQueue.main.async {
                    if !accorde { lab_micro_refuse() } else if micro, moteur != nil { ouvrirLeMicro() }
                }
            }
        default: lab_micro_refuse()
        }
    }

    private static func ouvrirLeMicro() {
        guard ecoute == nil else { return }
        let session = AVAudioSession.sharedInstance()
        moteur?.stop()
        do {
            // Le haut-parleur plutôt que l'écouteur ; un casque Bluetooth reste un casque (son micro n'est pas pris).
            try session.setCategory(.playAndRecord, mode: .default, options: [.defaultToSpeaker, .allowBluetoothA2DP])
            try session.setActive(true)
            let e = AVAudioEngine(), entree = e.inputNode, format = entree.outputFormat(forBus: 0)
            guard format.sampleRate > 0, format.channelCount > 0,
                  let prise = AVAudioFormat(commonFormat: .pcmFormatFloat32, sampleRate: lab_micro_freq(), channels: 1, interleaved: false),
                  let c = AVAudioConverter(from: format, to: prise)
            else { throw CocoaError(.featureUnsupported) }
            entree.installTap(onBus: 0, bufferSize: 1024, format: format) { tampon, _ in donner(tampon, c) }
            e.prepare()
            try e.start()
            ecoute = e
        } catch {
            print("lab : le micro ne s'ouvre pas : \(error.localizedDescription)")
            lab_micro_refuse()
            fermerLeMicro(relance: true, force: true)
        }
        relancer()
    }

    private static func fermerLeMicro(relance: Bool = false, force: Bool = false) {
        guard ecoute != nil || force else { return }
        ecoute?.inputNode.removeTap(onBus: 0)
        ecoute?.stop()
        ecoute = nil
        moteur?.stop()
        try? AVAudioSession.sharedInstance().setCategory(.playback, mode: .default)
        if relance { relancer() }
    }

    /// Ce que le micro vient d'entendre, à la fréquence de la prise du Lab (dans le fil du micro).
    private nonisolated static func donner(_ tampon: AVAudioPCMBuffer, _ c: AVAudioConverter) {
        let place = AVAudioFrameCount(Double(tampon.frameLength) * c.outputFormat.sampleRate / tampon.format.sampleRate) + 16
        guard let sortie = AVAudioPCMBuffer(pcmFormat: c.outputFormat, frameCapacity: place) else { return }
        var donne = false
        c.convert(to: sortie, error: nil) { _, etat in
            etat.pointee = donne ? .noDataNow : .haveData
            defer { donne = true }
            return donne ? nil : tampon
        }
        if let trames = sortie.floatChannelData?[0], sortie.frameLength > 0 { lab_micro_trames(trames, Int32(sortie.frameLength)) }
    }
}
