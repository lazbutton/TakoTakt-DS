// TakoTakt Atelier sur l'iPhone et l'iPad : l'app.
//
// Une page, celle de l'Atelier (mac/app, construite dans mac/build/app/coque et embarquée), et le moteur du Mac, compilé
// en bibliothèque, dans le même programme. La page ne connaît de l'iPhone que « Coque » (app/src/pont-coque/coque.ts) :
//
//   Page.swift      la vue web, et ce qui lui sert ses fichiers
//   Coque.swift     ce que la page demande : le tuyau, le dossier, le système ; et ce qu'on lui dit : la vie de l'app
//   coque.js        l'autre moitié, dans la page : window.coque
//   Moteur.swift    le moteur, lancé sur un bout d'un socketpair
//   Tuyau.swift     l'autre bout : les octets, par lots
//   Dossier.swift   le dossier de l'app, que montre Fichiers

import SwiftUI

@main
struct Atelier: App {
    var body: some Scene {
        WindowGroup {
            PageVue()
                .ignoresSafeArea()
                .background(.black)
                .statusBarHidden()
                .persistentSystemOverlays(.hidden)
        }
    }
}
