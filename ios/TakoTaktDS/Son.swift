// Le son : AVAudioEngine joue l'anneau que remplit la console du jeu en scène
// (son.c, par jeux.c), à 32 728,5 trames par seconde comme la DS, et le passe
// à la fréquence de la sortie de l'iPhone. Une sortie changée (un casque branché) ou un appel fini,
// il repart. L'app derrière (l'écran verrouillé), iOS tire le son par gros
// morceaux : l'anneau prend de l'avance dès qu'elle y passe.
//
// Le micro du Lab (Micro.swift) : tant qu'il est ouvert, l'iPhone joue et
// enregistre à la fois, et ce qu'il entend est donné au Lab à la fréquence
// qu'il demande (lab_micro_freq, lue à chaque ouverture). Fermé, l'iPhone ne fait plus que jouer (pas de micro allumé pour
// rien). Le micro a son moteur à lui, fait à l'ouverture et jeté à la
// fermeture : celui du son ne touche jamais à l'entrée. (Un moteur qui a
// ouvert l'entrée la garde, et ne repart plus une fois l'iPhone revenu à
// « jouer » seul : après une prise, l'app restait muette.) Et si le moteur du
// son ne repart pas malgré tout, il est refait à neuf.
//
// Le Lab sait si le son sort d'un casque (lab_casque) : dit au lancement et à
// chaque sortie changée.

import AVFoundation
import UIKit

enum Son {
    private static var moteur = AVAudioEngine()
    private static var ecoute: AVAudioEngine?       // le moteur du micro, tant qu'il est ouvert
    private static var relance = 0                  // la relance en cours : une plus récente l'annule

    static func demarrer() {
        let session = AVAudioSession.sharedInstance()
        try? session.setCategory(.playback, mode: .default)
        try? session.setPreferredIOBufferDuration(0.005)
        try? session.setActive(true)

        monter()
        relancer()

        let centre = NotificationCenter.default
        centre.addObserver(forName: .AVAudioEngineConfigurationChange, object: nil, queue: .main) { note in
            if note.object as? AVAudioEngine === moteur {
                relancer()
            }
        }
        centre.addObserver(forName: AVAudioSession.routeChangeNotification, object: session, queue: .main) { _ in
            relancer()
        }
        centre.addObserver(forName: AVAudioSession.interruptionNotification, object: session, queue: .main) { note in
            guard let valeur = note.userInfo?[AVAudioSessionInterruptionTypeKey] as? UInt,
                  AVAudioSession.InterruptionType(rawValue: valeur) == .ended
            else { return }
            try? session.setActive(true)
            relancer()
        }
        centre.addObserver(forName: UIApplication.willResignActiveNotification, object: nil, queue: .main) { _ in
            jeux_avance(0.15)
        }
        centre.addObserver(forName: UIApplication.didBecomeActiveNotification, object: nil, queue: .main) { _ in
            jeux_avance(0)
            relancer()
        }
    }

    /// Un moteur neuf : la source (l'anneau du jeu en scène) vers la sortie.
    private static func monter() {
        moteur.stop()
        moteur = AVAudioEngine()
        guard let format = AVAudioFormat(standardFormatWithSampleRate: TAKO_FREQ, channels: 2) else { return }
        let source = AVAudioSourceNode(format: format) { _, _, trames, liste -> OSStatus in
            let tampons = UnsafeMutableAudioBufferListPointer(liste)
            guard tampons.count >= 2,
                  let gauche = tampons[0].mData?.assumingMemoryBound(to: Float.self),
                  let droite = tampons[1].mData?.assumingMemoryBound(to: Float.self)
            else { return noErr }
            jeux_son(gauche, droite, Int32(trames))
            return noErr
        }
        moteur.attach(source)
        moteur.connect(source, to: moteur.mainMixerNode, format: format)
    }

    /// Fait repartir le son s'il s'est arrêté. Un refus : on réessaie un quart de seconde plus tard, la
    /// deuxième fois avec un moteur neuf, quatre fois au plus.
    private static func relancer(essai: Int = 0) {
        relance += 1
        let celleCi = relance
        if !moteur.isRunning {
            do {
                try moteur.start()
            } catch {
                NSLog("TakoTakt : le son ne repart pas (essai %d) : %@", essai + 1, error.localizedDescription)
                guard essai < 4 else { return }
                DispatchQueue.main.asyncAfter(deadline: .now() + 0.25) {
                    guard celleCi == relance else { return }
                    if essai >= 1 {
                        try? AVAudioSession.sharedInstance().setActive(true)
                        monter()
                    }
                    relancer(essai: essai + 1)
                }
                return
            }
        }
        let session = AVAudioSession.sharedInstance()
        tako_latence(session.outputLatency + session.ioBufferDuration)
        lab_casque(casque(session.currentRoute.outputs))
    }

    /// Le son sort-il d'un casque ? iOS ne distingue pas une enceinte Bluetooth d'un casque, ni une interface USB
    /// d'un casque USB-C : les deux comptent pour un casque. Le haut-parleur, AirPlay, HDMI, la voiture : non.
    private static func casque(_ sorties: [AVAudioSessionPortDescription]) -> Bool {
        let casques: Set<AVAudioSession.Port> = [.headphones, .bluetoothA2DP, .bluetoothLE, .bluetoothHFP, .usbAudio]
        return !sorties.isEmpty && sorties.allSatisfy { casques.contains($0.portType) }
    }

    /// Ouvre ou ferme le micro (l'autorisation est déjà donnée : Micro.swift). Le son s'arrête le temps que
    /// l'iPhone change de rôle, puis repart.
    static func micro(_ ouvrir: Bool) {
        guard ouvrir != (ecoute != nil) else { return }
        let session = AVAudioSession.sharedInstance()
        moteur.stop()
        if ouvrir {
            do {
                // Le haut-parleur plutôt que l'écouteur ; un casque Bluetooth reste un casque (son micro n'est pas pris).
                try session.setCategory(.playAndRecord, mode: .default, options: [.defaultToSpeaker, .allowBluetoothA2DP])
                try session.setActive(true)
                let e = AVAudioEngine()
                let entree = e.inputNode
                let format = entree.outputFormat(forBus: 0)
                guard format.sampleRate > 0, format.channelCount > 0,
                      let prise = AVAudioFormat(commonFormat: .pcmFormatFloat32, sampleRate: lab_micro_freq(), channels: 1, interleaved: false),
                      let c = AVAudioConverter(from: format, to: prise)
                else { throw NSError(domain: "TakoTakt", code: 1, userInfo: [NSLocalizedDescriptionKey: "pas d'entrée"]) }
                entree.installTap(onBus: 0, bufferSize: 1024, format: format) { tampon, _ in
                    donner(tampon, c)
                }
                e.prepare()
                try e.start()
                ecoute = e
            } catch {
                NSLog("TakoTakt : le micro ne s'ouvre pas : %@", error.localizedDescription)
                lab_micro_refuse()
            }
        }
        if !ouvrir || ecoute == nil {
            ecoute?.inputNode.removeTap(onBus: 0)
            ecoute?.stop()
            ecoute = nil
            try? session.setCategory(.playback, mode: .default)
            try? session.setActive(true)
        }
        relancer()
    }

    /// Ce que le micro vient d'entendre, à la fréquence de la prise du Lab (dans le fil du micro).
    private static func donner(_ tampon: AVAudioPCMBuffer, _ c: AVAudioConverter) {
        let place = AVAudioFrameCount(Double(tampon.frameLength) * c.outputFormat.sampleRate / tampon.format.sampleRate) + 16
        guard let sortie = AVAudioPCMBuffer(pcmFormat: c.outputFormat, frameCapacity: place) else { return }
        var donne = false
        var erreur: NSError?
        c.convert(to: sortie, error: &erreur) { _, etat in
            if donne {
                etat.pointee = .noDataNow
                return nil
            }
            donne = true
            etat.pointee = .haveData
            return tampon
        }
        if let trames = sortie.floatChannelData?[0], sortie.frameLength > 0 {
            lab_micro_trames(trames, Int32(sortie.frameLength))
        }
    }
}
