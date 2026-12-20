// TakoTakt DS sur l'iPhone : l'app.
//
// La console (le code de la DS, en C) tourne dans son propre fil dès le
// lancement ; ici, le son (Son.swift), l'écran (Console.swift) et la mise à
// jour depuis GitHub (MiseAJour.swift).

import SwiftUI

@main
struct TakoTaktDS: App {
    init() {
        Son.demarrer()
        MiseAJour.demarrer()    // avant la console : sa première image montre déjà la version
        tako_demarrer()
    }

    var body: some Scene {
        WindowGroup {
            ConsoleVue()
                .ignoresSafeArea()
                .statusBarHidden()
                .persistentSystemOverlays(.hidden)
                .defersSystemGestures(on: .bottom)
        }
    }
}

struct ConsoleVue: UIViewRepresentable {
    func makeUIView(context: Context) -> Console {
        Console()
    }

    func updateUIView(_ vue: Console, context: Context) {}
}
