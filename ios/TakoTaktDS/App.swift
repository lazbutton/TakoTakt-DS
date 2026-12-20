// TakoTakt DS sur l'iPhone : l'app.
//
// La console (le code de la DS, en C) tourne dans son propre fil dès le
// lancement ; ici, le son (Son.swift) et l'écran (Console.swift).

import SwiftUI

@main
struct TakoTaktDS: App {
    init() {
        Son.demarrer()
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
