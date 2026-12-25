// Le micro de TakoTakt Lab : celui de l'iPhone.
//
// Le Lab l'ouvre en entrant dans sa page Record et le ferme en en sortant
// (ios/TakoTaktLab/micro.c demande, dans le fil de sa console). Ici, sur le
// fil principal : l'autorisation, demandée la première fois, puis le son
// (Son.swift) qui passe en « jouer et enregistrer » et donne ce que le micro
// entend à la fréquence de la prise du Lab. Refusée, le Lab l'apprend : sa
// page dit que le micro ne répond pas.

import AVFoundation

enum Micro {
    private static var voulu = false

    static func demarrer() {
        if AVAudioApplication.shared.recordPermission == .denied {
            lab_micro_refuse()
        }
        lab_micro_brancher { ouvrir in
            DispatchQueue.main.async {
                if ouvrir {
                    Micro.ouvrir()
                } else {
                    Micro.fermer()
                }
            }
        }
    }

    private static func ouvrir() {
        voulu = true
        switch AVAudioApplication.shared.recordPermission {
        case .granted:
            Son.micro(true)
        case .undetermined:
            AVAudioApplication.requestRecordPermission { accorde in
                DispatchQueue.main.async {
                    if !accorde {
                        lab_micro_refuse()
                    } else if voulu {
                        Son.micro(true)
                    }
                }
            }
        default:
            lab_micro_refuse()
        }
    }

    private static func fermer() {
        voulu = false
        Son.micro(false)
    }
}
