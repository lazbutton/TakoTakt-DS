// L'écran de la mise à jour (Maj.swift), par-dessus la page : elle reste chargée dessous, son moteur aussi. En anglais,
// comme tout ce qui se lit.

import SwiftUI

struct MajVue: View {
    @ObservedObject var maj = Maj.partage

    var body: some View {
        ZStack {
            Color.black.ignoresSafeArea()
            VStack(alignment: .leading, spacing: 16) {
                HStack {
                    Text("Update").font(.title2.bold())
                    Spacer()
                    Button("Close") { maj.fermer() }.frame(minHeight: 44)
                }
                Text(maj.version == 0 ? "Working copy" : "Version \(maj.version)").font(.headline)
                Text(etat).foregroundStyle(.secondary)
                bouton
                Text("Your songs stay. Only on a device of the signing profile, in Developer Mode.")
                    .font(.footnote).foregroundStyle(.secondary)
                Spacer()
            }
            .padding(20)
            .frame(maxWidth: 560)
        }
        .foregroundStyle(.white)
        .tint(.white)
        #if targetEnvironment(simulator)
        // « --maj-chercher » : iphone.sh --maj lit ce qui en sort.
        .onAppear { if CommandLine.arguments.contains("--maj-chercher") { maj.chercher() } }
        .onChange(of: maj.etat) { _, neuf in
            guard CommandLine.arguments.contains("--maj-chercher"), neuf != .recherche else { return }
            print("maj : version \(maj.version), \(etat)")
            print("maj : fini")
            fflush(stdout)
        }
        #endif
    }

    private var etat: String {
        switch maj.etat {
        case .repos: "Updates come from GitHub."
        case .recherche: "Looking on GitHub…"
        case .aJour: "Up to date."
        case .aucune: "No published version yet."
        case .nouvelle(let n): "Version \(n) is out."
        case .installation: "iOS is installing it…"
        case .echec: "GitHub is not answering."
        }
    }

    @ViewBuilder private var bouton: some View {
        if case .nouvelle = maj.etat {
            Button { maj.installer() } label: { Text("Install").frame(maxWidth: .infinity, minHeight: 44) }
                .buttonStyle(.borderedProminent).foregroundStyle(.black)
        } else {
            Button { maj.chercher() } label: { Text("Check").frame(maxWidth: .infinity, minHeight: 44) }
                .buttonStyle(.bordered)
                .disabled(maj.etat == .recherche || maj.etat == .installation)
        }
    }
}
