// Ce que l'app décide quand elle vit sa vie de téléphone (S452), sans rien d'iOS : les essais du Mac le compilent tel quel
// (iphone.sh --essais). Ce qui parle au système est à côté : Vie.swift, EcranVerrouille.swift, Casque.swift.

import Foundation

enum LoiDeLaVie {
    /// Le système a repris le programme de la page. Que devient le moteur, et quand la page revient-elle ?
    struct Chute: Equatable {
        /// La musique continue sans elle : c'est la page qui est tombée, pas le morceau.
        let garderLeMoteur: Bool
        /// Derrière, elle attend qu'on revienne : personne ne la regarde, et le système la reprendrait encore.
        let attendreLeRetour: Bool
    }

    static func pageTombee(derriere: Bool, joue: Bool) -> Chute {
        Chute(garderLeMoteur: derriere && joue, attendreLeRetour: derriere)
    }

    /// Un casque ou une enceinte sans fil, d'après les noms qu'AVAudioSession donne aux sorties (AVAudioSession.Port). AirPlay
    /// retarde aussi, mais ce n'est pas ce que dit l'écran.
    static func sansFil(_ sorties: [String]) -> Bool {
        sorties.contains { ["BluetoothA2DPOutput", "BluetoothLE", "BluetoothHFP"].contains($0) }
    }

    /// Ce que montre l'écran verrouillé. Rien tant qu'on n'a rien lu : l'app ne prend pas la place d'une autre pour s'être
    /// ouverte.
    struct Affiche: Equatable {
        var titre = ""
        var joue = false
        private(set) var aLu = false

        mutating func lecture(_ oui: Bool) {
            joue = oui
            aLu = aLu || oui
        }
        var visible: Bool { aLu }
    }
}
