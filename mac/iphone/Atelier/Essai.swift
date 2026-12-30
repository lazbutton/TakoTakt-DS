// Dans le simulateur seulement : un parcours, dicté par iphone.sh --simulateur (rien ne sait toucher l'écran d'un
// simulateur sans fenêtre). La variable ATELIER_ESSAI porte du JavaScript (essais/parcours.js), lancé dans la page chaque
// fois que l'interface est dessinée. Il reçoit « tour » (le lancement, ATELIER_TOUR) et « page » (1, puis 2 si la page est
// tombée), et trois fonctions : dire(texte), sur la sortie de l'app ; moteur(), où en est le moteur (atelier_regarder) ;
// tomber(), qui arrête le programme de la page comme iOS le ferait ; ouvrirAvec(nom), qui donne à l'app un fichier de son
// dossier comme le ferait Fichiers (S411) ; orienter(cote), qui couche l'appareil, l'encoche de ce côté, et photographier(nom),
// qui attend qu'iphone.sh ait pris la capture et posé tmp/capture-<nom> (S450) ; appel(commence), qui annonce un appel comme
// iOS ; verrouiller(), qui touchera l'écran verrouillé une fois l'app derrière, tomberDerriere(), qui y arrêtera la page, et
// derriere(), ce qui s'y est passé (S452) ; auLab(quoi), ce qu'un doigt ferait au Lab ouvert, et où il en est (S711). Rien de ceci n'entre dans l'app d'un iPhone.

#if targetEnvironment(simulator)
import AVFAudio
import MediaPlayer
import WebKit

@MainActor
enum Essai {
    private static let script = ProcessInfo.processInfo.environment["ATELIER_ESSAI"]
    private static let tour = Int(ProcessInfo.processInfo.environment["ATELIER_TOUR"] ?? "") ?? 1
    private static var page = 0
    /// On vient d'arrêter la page exprès : ce que rend son parcours ne compte pas, la suivante finira.
    private static var tombe = false
    /// Ce que commande l'écran verrouillé (Vie/Vie.swift).
    static var vie: (moteur: Moteur, ecran: EcranVerrouille)?
    /// Ce qui s'est passé derrière : la page, figée, ne pouvait pas le voir.
    private static var derriere: [String] = []

    /// Avant que la page ne se charge : ses erreurs, et ce que sa politique (CSP) refuse, sur notre sortie.
    static func ecouter(_ reglages: WKWebViewConfiguration) {
        guard script != nil else { return }
        reglages.userContentController.add(Ecoute(), name: "essai")
        reglages.userContentController.addUserScript(WKUserScript(source: """
        (() => {
          const dire = (...mots) => webkit.messageHandlers.essai.postMessage(mots.map(String).join(' '));
          addEventListener('error', (e) => dire('erreur', e.message ?? `pas chargé ${e.target?.src ?? e.target?.href}`, e.filename ?? '', e.lineno ?? ''), true);
          addEventListener('unhandledrejection', (e) => dire('rejet', e.reason?.stack ?? e.reason));
          addEventListener('securitypolicyviolation', (e) => dire('csp', e.violatedDirective, e.blockedURI));
          for (const sorte of ['error', 'warn']) {
            const avant = console[sorte];
            console[sorte] = (...mots) => { dire(sorte, ...mots); avant.apply(console, mots); };
          }
        })();
        """, injectionTime: .atDocumentStart, forMainFrameOnly: true))
    }

    static func commencer(_ vue: WKWebView, _ moteur: Moteur) {
        guard let script else { return }
        page += 1
        // Couché, au second lancement.
        if tour == 2, page == 1 {
            vue.window?.windowScene?.requestGeometryUpdate(.iOS(interfaceOrientations: .landscapeRight)) { dire("essai", "couché : \($0)") }
        }
        let outils = vue.configuration.userContentController
        outils.removeScriptMessageHandler(forName: "essaiMoteur", contentWorld: .page)
        outils.addScriptMessageHandler(Regard(moteur), contentWorld: .page, name: "essaiMoteur")
        outils.removeScriptMessageHandler(forName: "essaiPhoto", contentWorld: .page)
        outils.addScriptMessageHandler(Photo(), contentWorld: .page, name: "essaiPhoto")
        outils.removeScriptMessageHandler(forName: "essaiLab", contentWorld: .page)
        outils.addScriptMessageHandler(AuLab(), contentWorld: .page, name: "essaiLab")
        let corps = """
        const dire = (texte) => webkit.messageHandlers.essai.postMessage({ dire: texte });
        const moteur = () => webkit.messageHandlers.essaiMoteur.postMessage('');
        const tomber = () => { webkit.messageHandlers.essai.postMessage({ tomber: true }); return new Promise(() => {}); };
        const appel = (commence) => webkit.messageHandlers.essai.postMessage({ appel: commence });
        const verrouiller = () => webkit.messageHandlers.essai.postMessage({ verrouiller: true });
        const tomberDerriere = () => { webkit.messageHandlers.essai.postMessage({ tomberDerriere: true }); return new Promise((ok) => (window.jamais = ok)); };
        const derriere = async () => (await moteur()).derriere;
        const ouvrirAvec = (nom) => webkit.messageHandlers.essai.postMessage({ ouvrirAvec: nom });
        const orienter = (cote) => webkit.messageHandlers.essai.postMessage({ orienter: cote });
        const auLab = (quoi) => webkit.messageHandlers.essaiLab.postMessage(quoi);
        const photographier = (nom) => webkit.messageHandlers.essaiPhoto.postMessage(nom);
        \(script)
        """
        vue.callAsyncJavaScript(corps, arguments: ["tour": tour, "page": page], in: nil, in: .page) { resultat in
            if tombe {
                tombe = false
                return
            }
            switch resultat {
            case .success: dire("essai", "fini, 0 échec")
            case .failure(let erreur):
                let quoi = (erreur as NSError).userInfo["WKJavaScriptExceptionMessage"] ?? erreur
                dire("essai", "ÉCHEC : \(quoi)")
                dire("essai", "fini, 1 échec")
            }
        }
    }

    private static func etat() async -> atelier_etat? {
        guard let moteur = vie?.moteur else { return nil }
        return await withCheckedContinuation { c in moteur.regarder { c.resume(returning: $0) } }
    }
    /// Note où en est le moteur, et ce qu'affiche l'écran verrouillé ; rend ses appels.
    private static func noter(_ quoi: String, _ avant: UInt64 = 0) async -> UInt64 {
        guard let e = await etat() else { return 0 }
        let rythme = MPNowPlayingInfoCenter.default().nowPlayingInfo?[MPNowPlayingInfoPropertyPlaybackRate] as? Double ?? -1
        derriere.append("\(quoi) : lecture \(e.lecture), dort \(e.dort), ouverte \(e.ouverte), \(e.appels > avant ? "avance" : "arrêté"), affiche \(Int(rythme))")
        return e.appels
    }

    /// L'app derrière, sans la page : on joue encore ; arrêté de l'écran verrouillé, le moteur s'endort ; relancé, il rejoue.
    private static func verrouiller() async {
        guard let ecran = vie?.ecran else { return }
        derriere = []
        while UIApplication.shared.applicationState != .background { try? await Task.sleep(nanoseconds: 100_000_000) }
        var appels = await noter("derrière")
        try? await Task.sleep(nanoseconds: 1_000_000_000)
        appels = await noter("une seconde après", appels)
        // La pause laisse à l'app quelques secondes avant qu'iOS ne la fige, comme un vrai bouton.
        let main = UIApplication.shared.beginBackgroundTask()
        ecran.toucher(false)
        // Le son finit de s'éteindre, puis une seconde de silence.
        for _ in 0..<60 {
            if await etat()?.dort == 1 { break }
            try? await Task.sleep(nanoseconds: 250_000_000)
        }
        appels = await noter("arrêté de l'écran verrouillé", appels)
        try? await Task.sleep(nanoseconds: 500_000_000)
        appels = await noter("une demi-seconde après", appels)
        ecran.toucher(true)
        try? await Task.sleep(nanoseconds: 1_000_000_000)
        _ = await noter("relancé de l'écran verrouillé", appels)
        UIApplication.shared.endBackgroundTask(main)
        dire("essai", "verrouillé, vu")
    }

    /// iOS reprend le programme de la page pendant que l'app joue derrière : la musique continue sans elle, et la page se relève
    /// au retour, pas avant.
    private static func tomberDerriere(_ vue: WKWebView) async {
        derriere = []
        while UIApplication.shared.applicationState != .background { try? await Task.sleep(nanoseconds: 100_000_000) }
        try? await Task.sleep(nanoseconds: 1_000_000_000)
        let pages = page
        tombe = true
        vue.perform(NSSelectorFromString("_killWebContentProcess"))
        try? await Task.sleep(nanoseconds: 1_500_000_000)
        let appels = await noter("la page tombée")
        try? await Task.sleep(nanoseconds: 1_500_000_000)
        _ = await noter("une seconde et demie après", appels)
        derriere.append(page == pages ? "la page attend le retour" : "la page est revenue seule")
        dire("essai", "tombée derrière, vue")
    }

    private static func dire(_ qui: String, _ quoi: String) {
        for ligne in quoi.split(separator: "\n") { print("\(qui) : \(ligne)") }
        fflush(stdout)
    }

    private final class Ecoute: NSObject, WKScriptMessageHandler {
        func userContentController(_ controleur: WKUserContentController, didReceive message: WKScriptMessage) {
            guard let mots = message.body as? [String: Any] else { return dire("page", "\(message.body)") }
            if let texte = mots["dire"] as? String { dire("essai", texte) }
            // Ce que fait iOS quand on touche un fichier dans Fichiers : la même porte que « onOpenURL ».
            if let nom = mots["ouvrirAvec"] as? String { Recus.partage.recevoir(Dossier.racine.appendingPathComponent(nom)) }
            // L'encoche à gauche : l'iPhone tourné vers la gauche, que UIKit nomme « landscapeRight » ; et l'inverse.
            if let cote = mots["orienter"] as? String {
                let sens: UIInterfaceOrientationMask = cote == "gauche" ? .landscapeRight : .landscapeLeft
                message.webView?.window?.windowScene?.requestGeometryUpdate(.iOS(interfaceOrientations: sens)) {
                    dire("essai", "orientation refusée : \($0)")
                }
            }
            if let commence = mots["appel"] as? Bool {
                let sorte = commence ? AVAudioSession.InterruptionType.began : .ended
                // Ce qu'iOS conseille à la fin : reprendre. On n'en fait rien.
                NotificationCenter.default.post(name: AVAudioSession.interruptionNotification, object: AVAudioSession.sharedInstance(), userInfo: [
                    AVAudioSessionInterruptionTypeKey: sorte.rawValue,
                    AVAudioSessionInterruptionOptionKey: AVAudioSession.InterruptionOptions.shouldResume.rawValue,
                ])
            }
            if mots["verrouiller"] != nil { Task { await verrouiller() } }
            if mots["tomberDerriere"] != nil, let vue = message.webView { Task { await tomberDerriere(vue) } }
            if mots["tomber"] != nil {
                tombe = true
                message.webView?.perform(NSSelectorFromString("_killWebContentProcess"))
            }
        }
    }

    /// La capture se demande au-dehors, et la page ne bouge plus tant qu'elle n'est pas prise : sur une machine chargée,
    /// elle prend des dizaines de secondes.
    private final class Photo: NSObject, WKScriptMessageHandlerWithReply {
        func userContentController(_ controleur: WKUserContentController, didReceive message: WKScriptMessage) async -> (Any?, String?) {
            dire("essai", "capture \(message.body) ?")
            let prise = FileManager.default.temporaryDirectory.appendingPathComponent("capture-\(message.body)")
            for _ in 0..<1200 {
                if FileManager.default.fileExists(atPath: prise.path) { return (nil, nil) }
                try? await Task.sleep(for: .milliseconds(100))
            }
            return (nil, "pas de capture \(message.body)")
        }
    }

    /// « touche:<masque> », « stylet:<x>,<y> », « leve », « revenir » (le bouton TAKOTAKT), « importer:<nom du dossier de l'app> » ;
    /// toujours rendu : ouvert, le son tourne, sa hauteur et sa largeur.
    private final class AuLab: NSObject, WKScriptMessageHandlerWithReply {
        func userContentController(_ controleur: WKUserContentController, didReceive message: WKScriptMessage) async -> (Any?, String?) {
            let mots = "\(message.body)".split(separator: ":", maxSplits: 1).map(String.init)
            let suite = mots.count > 1 ? mots[1] : ""
            let lab = message.webView?.window?.rootViewController?.presentedViewController
            var rates: [String] = []
            switch mots.first {
            case "touche": lab_touches(UInt32(suite) ?? 0)
            case "stylet":
                let p = suite.split(separator: ",").compactMap { Int32($0) }
                if p.count == 2 { lab_stylet(true, p[0], p[1]) }
            case "leve": lab_stylet(false, 0, 0)
            case "revenir":
                let bouton = lab?.view.subviews.compactMap { $0 as? UIButton }.first
                bouton?.sendActions(for: .touchUpInside)
            case "importer":
                let url = Dossier.racine.appendingPathComponent(suite)
                rates = await Task.detached { LabFichiers.importer([url]) }.value
            default: break
            }
            let ici = lab?.view.bounds.size ?? .zero
            return (["ouvert": Lab.ouvert, "sonne": LabSon.tourne, "l": ici.width, "h": ici.height, "rates": rates], nil)
        }
    }

    private final class Regard: NSObject, WKScriptMessageHandlerWithReply {
        private let moteur: Moteur
        init(_ moteur: Moteur) { self.moteur = moteur }
        func userContentController(_ controleur: WKUserContentController, didReceive message: WKScriptMessage,
                                   replyHandler repondre: @escaping (Any?, String?) -> Void) {
            moteur.regarder { etat in
                guard let e = etat else { return repondre(nil, "pas de moteur") }
                repondre(["modules": e.modules, "ouverte": e.ouverte, "frequence": e.frequence, "bloc": e.bloc,
                          "appels": e.appels, "decrochages": e.decrochages, "dort": e.dort, "lecture": e.lecture,
                          "derriere": derriere], nil)
            }
        }
    }
}
#endif
