// Le son : AVAudioEngine joue l'anneau que remplit la console (son.c), à
// 32 728,5 trames par seconde comme la DS, et le passe à la fréquence de la
// sortie de l'iPhone. Une sortie changée (un casque branché) ou un appel fini,
// il repart. L'app derrière (l'écran verrouillé), iOS tire le son par gros
// morceaux : l'anneau prend de l'avance dès qu'elle y passe.

import AVFoundation
import UIKit

enum Son {
    private static let moteur = AVAudioEngine()

    static func demarrer() {
        let session = AVAudioSession.sharedInstance()
        try? session.setCategory(.playback, mode: .default)
        try? session.setPreferredIOBufferDuration(0.005)
        try? session.setActive(true)

        guard let format = AVAudioFormat(standardFormatWithSampleRate: TAKO_FREQ, channels: 2) else { return }
        let source = AVAudioSourceNode(format: format) { _, _, trames, liste -> OSStatus in
            let tampons = UnsafeMutableAudioBufferListPointer(liste)
            guard tampons.count >= 2,
                  let gauche = tampons[0].mData?.assumingMemoryBound(to: Float.self),
                  let droite = tampons[1].mData?.assumingMemoryBound(to: Float.self)
            else { return noErr }
            tako_son(gauche, droite, Int32(trames))
            return noErr
        }
        moteur.attach(source)
        moteur.connect(source, to: moteur.mainMixerNode, format: format)
        relancer()

        let centre = NotificationCenter.default
        centre.addObserver(forName: .AVAudioEngineConfigurationChange, object: moteur, queue: .main) { _ in
            relancer()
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
            tako_avance(0.15)
        }
        centre.addObserver(forName: UIApplication.didBecomeActiveNotification, object: nil, queue: .main) { _ in
            tako_avance(0)
        }
    }

    private static func relancer() {
        if !moteur.isRunning {
            try? moteur.start()
        }
        let session = AVAudioSession.sharedInstance()
        tako_latence(session.outputLatency + session.ioBufferDuration)
    }
}
