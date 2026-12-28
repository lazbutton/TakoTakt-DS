// La vibration sous le doigt : une par touche, courte. La page la demande (systeme.vibrer) après avoir envoyé la note, et
// c'est elle qui sait si l'utilisateur l'a coupée. Un iPad n'en fait pas : rien ne se passe.

import UIKit

@MainActor
final class Vibration {
    private let main: UIImpactFeedbackGenerator

    /// « vue » : celle qu'on touche ; iOS en déduit l'écran, donc l'appareil qui vibre (17.5 et après).
    init(vue: UIView) {
        if #available(iOS 17.5, *) {
            main = UIImpactFeedbackGenerator(style: .light, view: vue)
        } else {
            main = UIImpactFeedbackGenerator(style: .light)
        }
    }

    func coup() {
        main.impactOccurred()
        // iOS endort le moteur de vibration au bout de quelques secondes : prêt pour la touche d'après, qui suit souvent.
        main.prepare()
    }
}
