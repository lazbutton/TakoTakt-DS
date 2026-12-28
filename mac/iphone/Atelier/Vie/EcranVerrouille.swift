// L'écran verrouillé, le centre de contrôle, les boutons d'un casque (S452) : lire, arrêter, et le nom du morceau. Il parle au
// moteur sans passer par la page, qui est figée quand on ne la voit pas ; elle l'apprend par la position, au retour.

import MediaPlayer

@MainActor
final class EcranVerrouille {
    private var affiche = LoiDeLaVie.Affiche()
    private let lire: (Bool) -> Void
    private var cibles: [(MPRemoteCommand, Any)] = []

    /// « lire » : lire (vrai) ou arrêter.
    init(lire: @escaping (Bool) -> Void) {
        self.lire = lire
        let c = MPRemoteCommandCenter.shared()
        brancher(c.playCommand) { _ in true }
        brancher(c.pauseCommand) { _ in false }
        brancher(c.stopCommand) { _ in false }
        brancher(c.togglePlayPauseCommand) { !$0 }
    }

    func titre(_ nom: String) { changer { $0.titre = nom } }
    func lecture(_ joue: Bool) { changer { $0.lecture(joue) } }

    /// Ce que ferait le bouton de l'écran verrouillé.
    func toucher(_ oui: Bool) { lire(oui) }

    func partir() {
        for (commande, cible) in cibles { commande.removeTarget(cible) }
        cibles = []
        MPNowPlayingInfoCenter.default().nowPlayingInfo = nil
    }

    private func brancher(_ commande: MPRemoteCommand, _ voulu: @escaping (_ joue: Bool) -> Bool) {
        cibles.append((commande, commande.addTarget { [weak self] _ in
            // Le système l'appelle sur le fil principal, sans le promettre.
            DispatchQueue.main.async { MainActor.assumeIsolated {
                guard let self else { return }
                self.toucher(voulu(self.affiche.joue))
            } }
            return .success
        }))
    }

    private func changer(_ faire: (inout LoiDeLaVie.Affiche) -> Void) {
        let avant = affiche
        faire(&affiche)
        guard affiche != avant, affiche.visible else { return }
        MPNowPlayingInfoCenter.default().nowPlayingInfo = [
            MPMediaItemPropertyTitle: affiche.titre,
            MPNowPlayingInfoPropertyPlaybackRate: affiche.joue ? 1.0 : 0.0,
            MPNowPlayingInfoPropertyMediaType: MPNowPlayingInfoMediaType.audio.rawValue,
        ]
    }
}
