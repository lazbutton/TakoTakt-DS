// Le banc : ce téléphone tient-il un morceau de l'Atelier ? Deux mesures, chacune son fichier dans le dossier de l'app :
//
//   l'app entière (S541, BancDeLApp.swift)   le son, la page, la mémoire, la chaleur, la batterie : « Start »
//   le moteur seul (S404, ici)               cinq morceaux par la vraie sortie, chaque bloc chronométré ; ce qu'il mesure et
//                                            comment : moteur/src/embarque/banc.h
//
// Il s'ouvre par un appui long sur l'icône de l'app (« Bench »), ou par « --banc » au lancement, qui passe les deux. La page de
// l'utilisateur n'est pas là pendant ce temps : son moteur doit être arrêté, il n'y en a qu'un par app.

import SwiftUI
import UIKit

@MainActor
final class Banc: ObservableObject {
    static let partage = Banc()
    /// Les fils que le banc a retenus pour cet appareil ; 0 : il n'a pas encore tourné.
    nonisolated static let fils = "moteur.fils"

    @Published var ouvert = CommandLine.arguments.contains("--banc")
    @Published private(set) var texte = ""
    @Published private(set) var part: Float = 0
    @Published private(set) var reste: Float = 0
    @Published private(set) var mesure = false
    @Published private(set) var fichier: URL?

    private var banc: OpaquePointer?
    private var horloge: Timer?

    func commencer(essais: Int = 20) {
        guard banc == nil else { return }
        let quand = DateFormatter()
        quand.locale = Locale(identifier: "en_US_POSIX")
        quand.dateFormat = "yyyy-MM-dd HH-mm"
        let ou = Dossier.racine.appendingPathComponent("Bench \(quand.string(from: Date())).txt")
        var pourquoi = [CChar](repeating: 0, count: 256)
        let lance = Self.appareil.withCString { appareil in
            ou.path.withCString { chemin in
                var o = atelier_banc_neuves()
                o.drapeaux = Moteur.drapeaux
                o.secondes = Self.secondes
                o.appareil = appareil
                o.fichier = chemin
                o.chaleur = { Int32(ProcessInfo.processInfo.thermalState.rawValue) }
                return atelier_banc_lancer(&o, &pourquoi, pourquoi.count)
            }
        }
        guard let lance else {
            // Le moteur de la page finit de s'arrêter.
            if essais > 0 {
                DispatchQueue.main.asyncAfter(deadline: .now() + 0.25) { [self] in commencer(essais: essais - 1) }
            } else {
                texte = String(cString: pourquoi)
            }
            return
        }
        banc = lance
        fichier = ou
        mesure = true
        // L'écran éteint, iOS ralentit tout : la mesure ne vaudrait plus rien.
        UIApplication.shared.isIdleTimerDisabled = true
        horloge = Timer.scheduledTimer(withTimeInterval: 0.5, repeats: true) { [weak self] _ in
            MainActor.assumeIsolated { self?.regarder() }
        }
    }

    func arreter() {
        horloge?.invalidate()
        horloge = nil
        if let banc { atelier_banc_arreter(banc) }
        banc = nil
        mesure = false
        UIApplication.shared.isIdleTimerDisabled = false
    }

    func fermer() {
        arreter()
        BancDeLApp.partage.oublier()
        ouvert = false
    }

    private func regarder() {
        guard let banc else { return }
        let encore = atelier_banc_regarder(banc, &part, &reste) == 1
        if let t = atelier_banc_texte(banc) {
            texte = String(cString: t)
            atelier_liberer(t)
        }
        guard !encore else { return }
        #if !targetEnvironment(simulator)
        // Ceux de cet appareil, désormais (Moteur.swift). La puissance, elle, ne change pas seule : c'est à l'oreille aussi
        // qu'elle se choisit.
        if atelier_banc_fils(banc) > 0 { UserDefaults.standard.set(Int(atelier_banc_fils(banc)), forKey: Self.fils) }
        #endif
        arreter()
        #if targetEnvironment(simulator)
        // iphone.sh lit ce qu'on dit ici, et le fichier.
        print(texte)
        let deux = fichier.map { FileManager.default.fileExists(atPath: $0.path) } == true && BancDeLApp.partage.complet
        print("banc : fini, \(deux ? "écrit" : "ÉCHEC : il manque un fichier, ou une phase")")
        fflush(stdout)
        #endif
    }

    /// « --secondes 2 » : pour l'essayer dans le simulateur. Sinon, celles du banc : une minute par morceau.
    static var secondes: Float {
        let mots = CommandLine.arguments
        guard let k = mots.firstIndex(of: "--secondes"), k + 1 < mots.count else { return 0 }
        return Float(mots[k + 1]) ?? 0
    }

    static var appareil: String {
        var u = utsname()
        uname(&u)
        let modele = withUnsafeBytes(of: &u.machine) { String(decoding: $0.prefix { $0 != 0 }, as: UTF8.self) }
        let economie = ProcessInfo.processInfo.isLowPowerModeEnabled ? "\nLOW POWER MODE IS ON: turn it off, start over" : ""
        return "\(modele), iOS \(UIDevice.current.systemVersion)\(economie)"
    }
}

struct BancVue: View {
    @ObservedObject var banc = Banc.partage
    @ObservedObject var app = BancDeLApp.partage

    var body: some View {
        ZStack {
            if let page = app.page {
                PageDuBanc(page: page)
            } else if app.texte.isEmpty || !banc.texte.isEmpty {
                leMoteur
            } else {
                BilanDeLApp()
            }
        }
        .onAppear {
            guard CommandLine.arguments.contains("--banc"), !app.mesure else { return }
            Task {
                await app.mesurer()
                // Le temps de le voir, et que le moteur de sa page s'arrête.
                try? await Task.sleep(for: .seconds(3))
                banc.commencer()
            }
        }
    }

    private var leMoteur: some View {
        VStack(alignment: .leading, spacing: 16) {
            HStack {
                Text("Bench").font(.title2.bold())
                Spacer()
                Button("Close") { banc.fermer() }.frame(minHeight: 44)
            }
            if banc.texte.isEmpty {
                Text(BancDeLApp.ici
                    ? "Can this phone play a full song? Press Start, put the phone down, and come back in seven minutes. It plays out loud, and its screen moves by itself.\n\nUnplug the charger, turn Low Power Mode off, and leave the app in front. Your songs are not touched."
                    : "Can this iPad play a full song? It plays five of them, out loud, and times the sound engine. It takes about twelve minutes.\n\nUnplug the charger, turn Low Power Mode off, and leave the app in front.")
                    .foregroundStyle(.secondary)
                if BancDeLApp.ici {
                    Button { Task { await app.mesurer() } } label: { Text("Start").frame(maxWidth: .infinity, minHeight: 44) }
                        .buttonStyle(.borderedProminent)
                    Button { banc.commencer() } label: { Text("Sound engine only (twelve minutes)").frame(maxWidth: .infinity, minHeight: 44) }
                        .buttonStyle(.bordered)
                } else {
                    Button { banc.commencer() } label: { Text("Start").frame(maxWidth: .infinity, minHeight: 44) }
                        .buttonStyle(.borderedProminent)
                }
                Spacer()
            } else {
                if banc.mesure {
                    ProgressView(value: banc.part)
                    Text("\(Int(banc.reste / 60)) min \(Int(banc.reste) % 60) s left").font(.footnote).foregroundStyle(.secondary)
                }
                ScrollView {
                    // Quarante-deux signes de large : à cette taille, ils tiennent sur le plus étroit des téléphones.
                    Text(banc.texte)
                        .font(.system(size: 13, design: .monospaced))
                        .textSelection(.enabled)
                        .frame(maxWidth: .infinity, alignment: .leading)
                }
                if !banc.mesure, let fichier = banc.fichier {
                    ShareLink(item: fichier) { Text("Share").frame(maxWidth: .infinity, minHeight: 44) }.buttonStyle(.bordered)
                    Text("Also in Files, On My iPhone, Atelier: \(fichier.lastPathComponent)").font(.footnote).foregroundStyle(.secondary)
                }
            }
        }
        .padding(20)
        .frame(maxWidth: 560, maxHeight: .infinity)
        .frame(maxWidth: .infinity)
        .background(.black)
        .foregroundStyle(.white)
        .tint(.white)
    }
}
