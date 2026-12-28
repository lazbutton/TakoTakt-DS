// Dans le simulateur seulement : un parcours, dicté par iphone.sh --simulateur (rien ne sait toucher l'écran d'un
// simulateur sans fenêtre). La variable ATELIER_ESSAI porte du JavaScript (essais/parcours.js), lancé dans la page chaque
// fois que l'interface est dessinée. Il reçoit « tour » (le lancement, ATELIER_TOUR) et « page » (1, puis 2 si la page est
// tombée), et trois fonctions : dire(texte), sur la sortie de l'app ; moteur(), où en est le moteur (atelier_regarder) ;
// tomber(), qui arrête le programme de la page comme iOS le ferait ; ouvrirAvec(nom), qui donne à l'app un fichier de son
// dossier comme le ferait Fichiers (S411) ; orienter(cote), qui couche l'appareil, l'encoche de ce côté, et photographier(nom),
// qui attend qu'iphone.sh ait pris la capture et posé tmp/capture-<nom> (S450). Rien de ceci n'entre dans l'app d'un iPhone.

#if targetEnvironment(simulator)
import WebKit

@MainActor
enum Essai {
    private static let script = ProcessInfo.processInfo.environment["ATELIER_ESSAI"]
    private static let tour = Int(ProcessInfo.processInfo.environment["ATELIER_TOUR"] ?? "") ?? 1
    private static var page = 0
    /// On vient d'arrêter la page exprès : ce que rend son parcours ne compte pas, la suivante finira.
    private static var tombe = false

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
        let corps = """
        const dire = (texte) => webkit.messageHandlers.essai.postMessage({ dire: texte });
        const moteur = () => webkit.messageHandlers.essaiMoteur.postMessage('');
        const tomber = () => { webkit.messageHandlers.essai.postMessage({ tomber: true }); return new Promise(() => {}); };
        const ouvrirAvec = (nom) => webkit.messageHandlers.essai.postMessage({ ouvrirAvec: nom });
        const orienter = (cote) => webkit.messageHandlers.essai.postMessage({ orienter: cote });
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

    private final class Regard: NSObject, WKScriptMessageHandlerWithReply {
        private let moteur: Moteur
        init(_ moteur: Moteur) { self.moteur = moteur }
        func userContentController(_ controleur: WKUserContentController, didReceive message: WKScriptMessage,
                                   replyHandler repondre: @escaping (Any?, String?) -> Void) {
            moteur.regarder { etat in
                guard let e = etat else { return repondre(nil, "pas de moteur") }
                repondre(["modules": e.modules, "ouverte": e.ouverte, "frequence": e.frequence, "bloc": e.bloc,
                          "appels": e.appels, "decrochages": e.decrochages], nil)
            }
        }
    }
}
#endif
