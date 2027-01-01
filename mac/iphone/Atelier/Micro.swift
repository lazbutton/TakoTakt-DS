// Le micro de l'app, pour le moteur de l'Atelier (materiel/entree_poussee.h, côté moteur). C'est lui qui le demande et qui le rend
// (atelier_options.micro) ; la page, elle, ne demande que la permission (« systeme.micro »).
//
// Un moteur de son à part, fait à l'ouverture et jeté à la fermeture. L'unité qui joue ne touche jamais à l'entrée : sur un vrai
// iPhone, un moteur qui l'a ouverte ne repart plus une fois revenu à « jouer » seul, et l'app reste muette. La session est au
// moteur de l'Atelier (sortie_ios.mm) : elle est déjà « jouer et enregistrer » quand il appelle ici.
//
// Chaque tampon va droit au moteur, depuis le fil du son de l'entrée, avec l'heure où il est entré : c'est elle qui met une prise à
// sa place. AVAudioSinkNode et non installTap, qui rend le son par dixièmes de seconde.
//
// Pas vérifié sans l'iPhone : ce qu'on entend, avec et sans casque, et le retard que dit la session.

import AVFoundation

enum Micro {
    /// Le moteur à qui vont les tampons ; posé par Moteur.lancer, avant que la page ne puisse rien demander.
    nonisolated(unsafe) static var moteur: OpaquePointer?

    private static let file = DispatchQueue(label: "atelier.micro", qos: .userInitiated)
    // Sur la file seulement.
    nonisolated(unsafe) private static var ecoute: AVAudioEngine?
    nonisolated(unsafe) private static var guet: NSObjectProtocol?

    /// Une PermissionMicro (app/src/pont/api.ts). « demander » : le système pose sa question, s'il ne l'a jamais posée.
    static func permission(demander: Bool, _ suite: @escaping @MainActor (String) -> Void) {
        func dire(_ quoi: String) { DispatchQueue.main.async { suite(quoi) } }
        switch AVAudioApplication.shared.recordPermission {
        case .granted: dire("accordee")
        case .undetermined where demander:
            AVAudioApplication.requestRecordPermission { dire($0 ? "accordee" : "refusee") }
        case .undetermined: dire("a_demander")
        default: dire("refusee")
        }
    }

    /// Appelés d'un fil du moteur, qui attend la réponse.
    static func ouvrir() -> Bool {
        file.sync {
            guard AVAudioApplication.shared.recordPermission == .granted, monter() else { return false }
            // Un casque branché, un autre micro : iOS arrête le moteur. Le nôtre repart avec le micro d'après ; s'il n'a plus la même
            // fréquence, celui de l'Atelier le voit et rouvre tout.
            guet = NotificationCenter.default.addObserver(forName: .AVAudioEngineConfigurationChange, object: nil, queue: nil) { note in
                let qui = note.object as? AVAudioEngine
                file.async { if let qui, qui === ecoute { _ = monter() } }
            }
            return true
        }
    }

    /// Au retour, plus aucun tampon n'est en route.
    static func fermer() {
        file.sync {
            if let guet { NotificationCenter.default.removeObserver(guet) }
            guet = nil
            ecoute?.stop()
            ecoute = nil
        }
    }

    /// Un moteur neuf, du micro au moteur de l'Atelier.
    private static func monter() -> Bool {
        ecoute?.stop()
        ecoute = nil
        guard let vers = moteur else { return false }
        let e = AVAudioEngine(), format = e.inputNode.outputFormat(forBus: 0)
        guard format.sampleRate > 0, format.channelCount > 0 else { return false }
        let frequence = format.sampleRate, canaux = min(format.channelCount, 2)
        let puits = AVAudioSinkNode { heure, n, liste -> OSStatus in
            let tampons = UnsafeMutableAudioBufferListPointer(UnsafeMutablePointer(mutating: liste))
            guard tampons.count > 0, let premier = tampons[0].mData else { return noErr }
            let gauche = UnsafePointer(premier.assumingMemoryBound(to: Float.self))
            let droite = tampons.count > 1 ? tampons[1].mData.map { UnsafePointer($0.assumingMemoryBound(to: Float.self)) } : nil
            let dite = heure.pointee.mFlags.contains(.hostTimeValid) ? heure.pointee.mHostTime : 0
            var trames: (UnsafePointer<Float>?, UnsafePointer<Float>?) = (gauche, droite ?? gauche)
            withUnsafePointer(to: &trames) {
                $0.withMemoryRebound(to: UnsafePointer<Float>?.self, capacity: 2) {
                    atelier_entree(vers, $0, n, droite == nil ? 1 : canaux, frequence, dite)
                }
            }
            return noErr
        }
        e.attach(puits)
        e.connect(e.inputNode, to: puits, format: format)
        e.prepare()
        do { try e.start() } catch {
            print("micro : il ne s'ouvre pas : \(error.localizedDescription)")
            return false
        }
        ecoute = e
        return true
    }
}
