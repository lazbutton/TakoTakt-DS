// TakoTakt DS sur l'iPhone : l'app.
//
// Deux jeux : TakoTakt DS et TakoTakt Lab, chacun avec sa console (le code de
// la DS, en C) dans son propre fil ; celui qu'on avait laissé repart au
// lancement, l'autre dès qu'on y passe (Console.swift : glisser l'écran du
// haut). Ici, le son (Son.swift), le micro du Lab (Micro.swift), l'écran
// (Console.swift), la mise à jour depuis GitHub (MiseAJour.swift), importer et
// partager des fichiers, ceux qu'iOS confie à l'app compris, et la copie du
// dossier de l'app dans iCloud Drive (Coque.swift).
//
// Sur un iPhone neuf, la reprise d'iCloud passe avant les consoles : elles
// créent la carte en démarrant, et la reprise ne recouvre rien.

import SwiftUI

@main
struct TakoTaktDS: App {
    @State private var pret: Bool

    init() {
        Son.demarrer()
        MiseAJour.demarrer()    // avant la console : sa première image montre déjà la version
        Micro.demarrer()
        Coque.demarrer()
        let reprise = Nuage.aReprendre()
        if !reprise {
            Self.demarrerJeux()
        }
        _pret = State(initialValue: !reprise)
    }

    private static func demarrerJeux() {
        jeux_choisir(Jeu.garde)
        Nuage.veiller()
    }

    var body: some Scene {
        WindowGroup {
            Group {
                if pret {
                    ConsoleVue()
                        .ignoresSafeArea()
                        .statusBarHidden()
                        .persistentSystemOverlays(.hidden)
                        .defersSystemGestures(on: .bottom)
                } else {
                    RepriseVue {
                        Self.demarrerJeux()
                        pret = true
                    }
                }
            }
            .onOpenURL { Coque.ouvrir($0) }
        }
    }
}

/// Le temps de reprendre ce qu'un autre iPhone a laissé dans iCloud.
struct RepriseVue: View {
    let finie: () -> Void
    @StateObject private var reprise = Reprise()

    var body: some View {
        ZStack {
            Color.black.ignoresSafeArea()
            VStack(spacing: 24) {
                ProgressView()
                Text(reprise.total > 0 ? "Reprise d'iCloud : \(reprise.fait) sur \(reprise.total)" : "Reprise d'iCloud…")
                Button("Passer") { reprise.passer() }
                    .buttonStyle(.bordered)
            }
        }
        .preferredColorScheme(.dark)
        .onAppear { reprise.commencer(finie: finie) }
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
