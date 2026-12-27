// Dans le simulateur seulement : un parcours, dicté par iphone.sh --simulateur (rien ne sait toucher l'écran d'un
// simulateur sans fenêtre). La variable ATELIER_ESSAI porte du JavaScript, lancé dans la page une fois l'interface
// dessinée ; ce qu'il dit par dire(…) s'écrit sur la sortie de l'app, avec ce que le moteur sait de lui-même.
// Rien de ceci n'entre dans l'app d'un iPhone.

#if targetEnvironment(simulator)
import WebKit

@MainActor
enum Essai {
    private static let script = ProcessInfo.processInfo.environment["ATELIER_ESSAI"]

    /// Avant que la page ne se charge : ses erreurs, et ce qu'une CSP refuse, sur notre sortie.
    static func ecouter(_ controleur: WKUserContentController) {
        guard script != nil else { return }
        controleur.add(Ecoute(), name: "essai")
        controleur.addUserScript(WKUserScript(source: """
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
        vue.callAsyncJavaScript(script, arguments: [:], in: nil, in: .page) { resultat in
            switch resultat {
            case .success(let dit): dire("essai", "\(dit)")
            case .failure(let erreur): dire("essai", "ÉCHEC : \(erreur)")
            }
            moteur.regarder { etat in
                if let e = etat {
                    dire("essai", "moteur \(Moteur.version) : \(e.modules) modules, sortie \(e.ouverte == 1 ? "ouverte" : "fermée"), "
                        + "\(Int(e.frequence)) Hz, bloc \(e.bloc), \(e.appels) appels, \(e.decrochages) décrochages")
                }
                dire("essai", "fini, \(etat == nil || (try? resultat.get()) == nil ? "échec" : "0 échec")")
            }
        }
    }

    private static func dire(_ qui: String, _ quoi: String) {
        for ligne in quoi.split(separator: "\n") { print("\(qui) : \(ligne)") }
        fflush(stdout)
    }

    private final class Ecoute: NSObject, WKScriptMessageHandler {
        func userContentController(_ controleur: WKUserContentController, didReceive message: WKScriptMessage) {
            dire("page", "\(message.body)")
        }
    }
}
#endif
