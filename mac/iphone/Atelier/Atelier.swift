// TakoTakt Atelier sur l'iPhone et l'iPad : l'app.
//
// Une page, celle de l'Atelier (mac/app, construite dans mac/build/app/coque et embarquée), et le moteur du Mac, compilé
// en bibliothèque, dans le même programme. La page ne connaît de l'iPhone que « Coque » (app/src/pont-coque/coque.ts) :
//
//   Page.swift      la vue web, et ce qui lui sert ses fichiers
//   Coque.swift     ce que la page demande, et ce qu'on lui dit
//   Moteur.swift    le moteur, lancé sur un bout d'un socketpair
//   Tuyau.swift     l'autre bout : les octets, par lots
//   Dossier.swift   le dossier de l'app, que montre Fichiers
//   Vibration.swift une vibration courte par touche
//   Fichiers/       ce qui passe par le système (S411) : le sélecteur, le partage, « Ouvrir avec », l'import d'un .sds
//   Vie/            derrière, l'écran verrouillé, un casque (S452) : ce qui marche page figée
//   Banc/           le banc (S404) : ce téléphone tient-il un morceau ? À la place de la page, moteur arrêté
//   Essai.swift     dans le simulateur seulement : un parcours dicté par iphone.sh

import SwiftUI

@main
struct Atelier: App {
    @UIApplicationDelegateAdaptor(Raccourci.self) private var raccourci
    @ObservedObject private var banc = Banc.partage

    init() { Dossier.poserLaDemo() }

    var body: some Scene {
        WindowGroup {
            if banc.ouvert {
                BancVue()
            } else {
                PageVue()
                    .ignoresSafeArea()
                    .background(.black)
                    .statusBarHidden()
                    .persistentSystemOverlays(.hidden)
                    // Un glissé parti d'un bord règle d'abord une molette ou joue une note : le système attend un second
                    // glissé pour ouvrir son centre de notifications ou rentrer à l'accueil.
                    .defersSystemGestures(on: .all)
                    // « Ouvrir avec » : un morceau ou un projet de la DS donné par une autre app (Fichiers/Recus.swift).
                    .onOpenURL { Recus.partage.recevoir($0) }
            }
        }
    }
}
