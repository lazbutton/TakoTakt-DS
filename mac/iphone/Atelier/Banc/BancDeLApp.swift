// Le banc de l'app entière (S541) : le morceau plein, un doigt sur TOUCH, une boucle, le téléphone couché, une minute et demie
// chacun, sans personne devant. Il ouvre une page à lui, la même que celle de l'app, avec le vrai moteur. Ce qu'elle joue, ce
// qu'elle mesure et les mots du texte sont chez elle (app/src/interface/bras/banc/) ; ici, ce qu'elle ne peut pas savoir : la
// mémoire de l'app, la chaleur que dit iOS, la batterie ; et c'est l'app qui couche le téléphone.
//
// La page du banc n'écrit rien, ni morceau ni préférence : elle se jette à la fin.

import SwiftUI
import UIKit
import WebKit

@MainActor
final class BancDeLApp: ObservableObject {
    static let partage = BancDeLApp()
    /// La page du banc est celle d'un iPhone tenu debout ; un iPad n'a que le banc du moteur.
    static var ici: Bool { UIDevice.current.userInterfaceIdiom == .phone }
    private static let phases = ["song", "touch", "loop", "view"]

    /// Celle qu'on mesure ; nil : on ne mesure pas.
    @Published private(set) var page: Page?
    /// La ligne simple, et tout le reste.
    @Published private(set) var verdict = ""
    @Published private(set) var texte = ""
    @Published private(set) var fichier: URL?
    /// Les quatre phases ont eu lieu, et le fichier est écrit.
    private(set) var complet = false

    private var tour = 0
    private var quittee = false
    var mesure: Bool { page != nil }

    func mesurer() async {
        guard page == nil else { return }
        oublier()
        let ici = tour
        // L’écran éteint, iOS ralentit tout : la mesure ne vaudrait plus rien.
        UIApplication.shared.isIdleTimerDisabled = true
        UIDevice.current.isBatteryMonitoringEnabled = true
        let appel = NotificationCenter.default.addObserver(forName: UIApplication.didEnterBackgroundNotification, object: nil, queue: .main) { [weak self] _ in
            MainActor.assumeIsolated { self?.quittee = true }
        }
        let sienne = Page()
        page = sienne
        defer {
            NotificationCenter.default.removeObserver(appel)
            UIDevice.current.isBatteryMonitoringEnabled = false
            UIApplication.shared.isIdleTimerDisabled = false
            sienne.partir()
            if ici == tour { page = nil }
        }

        let debut = Date()
        let avant = Self.batterie
        var branche = Self.branche
        var releves: [[String: Any]] = []
        var rate = ""
        do {
            try await attendre(sienne)
            _ = try await dire(sienne, "await (await window.bancDeLApp()).preparer(); return null")
            let secondes = Banc.secondes > 0 ? Double(Banc.secondes) : 90
            for phase in Self.phases {
                guard ici == tour else { return }
                if phase == "view" { coucher(sienne, true) }
                let memoire = Sommet()
                var releve: [String: Any] = ["phase": phase, "mesure": NSNull()]
                do {
                    releve["mesure"] = try await dire(sienne, "return await (await window.bancDeLApp()).phase(phase, secondes)",
                                                     ["phase": phase, "secondes": secondes]) ?? NSNull()
                } catch {
                    rate = Self.pourquoi(error)
                }
                releve["memoire"] = memoire.finir()
                releve["chaleur"] = ProcessInfo.processInfo.thermalState.rawValue
                releves.append(releve)
                branche = branche || Self.branche
                // La page est tombée : la suite se ferait sur une autre, sans le morceau.
                if !rate.isEmpty { break }
            }
        } catch {
            rate = Self.pourquoi(error)
        }
        guard ici == tour else { return }
        coucher(sienne, false)

        let quand = DateFormatter()
        quand.locale = Locale(identifier: "en_US_POSIX")
        quand.dateFormat = "yyyy-MM-dd HH:mm"
        let date = quand.string(from: debut)
        #if targetEnvironment(simulator)
        let simulateur = true
        #else
        let simulateur = false
        #endif
        let tout: [String: Any] = [
            "appareil": Banc.appareil, "quand": date, "simulateur": simulateur, "phases": releves, "branche": branche,
            "quittee": quittee, "batterie": [avant ?? NSNull(), Self.batterie ?? NSNull()] as [Any],
            "minutes": Date().timeIntervalSince(debut) / 60,
        ]
        // Tombée, la page est déjà revenue : elle sait encore dire ce qu'on a relevé.
        try? await attendre(sienne)
        let dit = try? await dire(sienne, "return (await window.bancDeLApp()).dire(releves)", ["releves": tout]) as? [String: String]
        guard ici == tour else { return }
        verdict = dit?["verdict"] ?? "The page stopped."
        texte = (dit?["texte"] ?? "ATELIER APP BENCH\n\(Banc.appareil)\n\(date)\n\nThe page stopped.\n") + (rate.isEmpty ? "" : "\n\(rate)\n")
        let ou = Dossier.racine.appendingPathComponent("Bench \(date.replacingOccurrences(of: ":", with: "-")) app.txt")
        let ecrit = (try? texte.write(to: ou, atomically: true, encoding: .utf8)) != nil
        fichier = ecrit ? ou : nil
        // Une phase qui n'a pas eu lieu le dit dans son « rate ».
        let toutes = releves.allSatisfy { (($0["mesure"] as? [String: Any])?["rate"] as? String) == "" }
        complet = ecrit && rate.isEmpty && releves.count == Self.phases.count && toutes
        #if targetEnvironment(simulator)
        print(texte)
        print("banc de l'app : \(complet ? "écrit" : "ÉCHEC \(rate)")")
        fflush(stdout)
        #endif
    }

    /// On ferme, ou on recommence : ce qui se mesurait encore ne compte plus.
    func oublier() {
        tour += 1
        if let page { coucher(page, false) }
        page = nil
        verdict = ""
        texte = ""
        fichier = nil
        complet = false
        quittee = false
    }

    // ---- La page ----

    private func attendre(_ page: Page) async throws {
        for _ in 0..<300 {
            if try await page.vue.evaluateJavaScript("typeof window.bancDeLApp") as? String == "function" { return }
            try await Task.sleep(for: .milliseconds(100))
        }
        throw Dossier.Refus(raison: "absent", detail: "the page did not open")
    }

    private func dire(_ page: Page, _ corps: String, _ avec: [String: Any] = [:]) async throws -> Any? {
        try await page.vue.callAsyncJavaScript(corps, arguments: avec, in: nil, contentWorld: .page)
    }

    private static func pourquoi(_ erreur: Error) -> String {
        if let refus = erreur as? Dossier.Refus { return refus.detail }
        let e = erreur as NSError
        return e.userInfo["WKJavaScriptExceptionMessage"] as? String ?? e.localizedDescription
    }

    private func coucher(_ page: Page, _ oui: Bool) {
        page.vue.window?.windowScene?.requestGeometryUpdate(.iOS(interfaceOrientations: oui ? .landscapeRight : .portrait)) { _ in }
    }

    // ---- Le téléphone ----

    private static var batterie: Any? {
        let niveau = UIDevice.current.batteryLevel
        return niveau < 0 ? nil : Double(niveau)
    }
    private static var branche: Bool { [.charging, .full].contains(UIDevice.current.batteryState) }
}

/// Le plus de mémoire que l'app ait prise depuis qu'on regarde, en Mo : celle que compte iOS pour la fermer.
@MainActor
private final class Sommet {
    private var plus = 0.0
    private var horloge: Timer?

    init() {
        regarder()
        horloge = Timer.scheduledTimer(withTimeInterval: 1, repeats: true) { [weak self] _ in
            MainActor.assumeIsolated { self?.regarder() }
        }
    }
    func finir() -> Double {
        horloge?.invalidate()
        regarder()
        return plus
    }
    private func regarder() {
        var infos = task_vm_info_data_t()
        var taille = mach_msg_type_number_t(MemoryLayout<task_vm_info_data_t>.size / MemoryLayout<natural_t>.size)
        let bon = withUnsafeMutablePointer(to: &infos) {
            $0.withMemoryRebound(to: integer_t.self, capacity: Int(taille)) { task_info(mach_task_self_, task_flavor_t(TASK_VM_INFO), $0, &taille) }
        }
        if bon == KERN_SUCCESS { plus = max(plus, Double(infos.phys_footprint) / 1_048_576) }
    }
}

/// La page du banc, plein écran comme celle de l'app. Un doigt posé là ne règle rien : il demande s'il faut arrêter.
struct PageDuBanc: View {
    let page: Page
    @State private var demande = false

    var body: some View {
        Vue(vue: page.vue)
            .allowsHitTesting(false)
            .overlay { Color.clear.contentShape(Rectangle()).onTapGesture { demande = true } }
            .ignoresSafeArea()
            .background(.black)
            .statusBarHidden()
            .persistentSystemOverlays(.hidden)
            .confirmationDialog("Stop the bench?", isPresented: $demande, titleVisibility: .visible) {
                Button("Stop", role: .destructive) { BancDeLApp.partage.oublier() }
                Button("Go on", role: .cancel) {}
            }
    }

    private struct Vue: UIViewRepresentable {
        let vue: WKWebView
        func makeUIView(context: Context) -> WKWebView { vue }
        func updateUIView(_ vue: WKWebView, context: Context) {}
    }
}

/// Une ligne simple, le tableau, le fichier.
struct BilanDeLApp: View {
    @ObservedObject var app = BancDeLApp.partage

    var body: some View {
        VStack(alignment: .leading, spacing: 16) {
            HStack {
                Text("Bench").font(.title2.bold())
                Spacer()
                Button("Close") { Banc.partage.fermer() }.frame(minHeight: 44)
            }
            Text(app.verdict).font(.title3)
            ScrollView {
                Text(app.texte)
                    .font(.system(size: 13, design: .monospaced))
                    .textSelection(.enabled)
                    .frame(maxWidth: .infinity, alignment: .leading)
            }
            if let fichier = app.fichier {
                ShareLink(item: fichier) { Text("Share").frame(maxWidth: .infinity, minHeight: 44) }.buttonStyle(.bordered)
                Text("Also in Files, On My iPhone, Atelier: \(fichier.lastPathComponent)").font(.footnote).foregroundStyle(.secondary)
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
