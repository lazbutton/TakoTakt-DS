// TakoTakt DS sur l'iPhone : l'app.
//
// Deux jeux : TakoTakt DS et TakoTakt Lab, chacun avec sa console (le code de
// la DS, en C) dans son propre fil ; celui qu'on avait laissé repart au
// lancement, l'autre dès qu'on y passe (Console.swift : glisser l'écran du
// haut). Ici, le son (Son.swift), le micro du Lab (Micro.swift), l'écran
// (Console.swift), la mise à jour depuis GitHub (MiseAJour.swift), importer et
// partager des fichiers, ceux qu'iOS confie à l'app compris (Coque.swift).

import SwiftUI

@main
struct TakoTaktDS: App {
    init() {
        Son.demarrer()
        MiseAJour.demarrer()    // avant la console : sa première image montre déjà la version
        Micro.demarrer()
        Coque.demarrer()
        jeux_choisir(Jeu.garde)
    }

    var body: some Scene {
        WindowGroup {
            ConsoleVue()
                .ignoresSafeArea()
                .statusBarHidden()
                .persistentSystemOverlays(.hidden)
                .defersSystemGestures(on: .bottom)
                .onOpenURL { Coque.ouvrir($0) }
        }
    }
}

struct ConsoleVue: UIViewRepresentable {
    func makeUIView(context: Context) -> Console {
        Console()
    }

    func updateUIView(_ vue: Console, context: Context) {}
}

/// Le jeu en scène, gardé d'un lancement à l'autre.
enum Jeu {
    static let ds = Int32(JEU_DS), lab = Int32(JEU_LAB)

    static var garde: Int32 {
        UserDefaults.standard.integer(forKey: "jeu") == JEU_LAB ? lab : ds
    }

    static func garder(_ jeu: Int32) {
        UserDefaults.standard.set(Int(jeu), forKey: "jeu")
    }
}
