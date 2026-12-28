// La vue web, plein écran, sur la page embarquée.
//
// La page ne se charge pas du disque : elle est faite de modules, et WebKit refuse un module de « file: » (son origine y
// est nulle). Elle vient donc d'un schéma à nous, atelier://app/, que « Fichiers » sert depuis le paquet de l'app. Son
// origine tient d'un lancement à l'autre : ce qu'elle garde (localStorage) aussi. Rien d'autre ne s'y charge.

import SwiftUI
import WebKit

struct PageVue: UIViewRepresentable {
    func makeUIView(context: Context) -> WKWebView { context.coordinator.vue }
    func updateUIView(_ vue: WKWebView, context: Context) {}
    func makeCoordinator() -> Page { Page() }
    /// Le banc prend la place : il lui faut le seul moteur que l'app puisse porter.
    static func dismantleUIView(_ vue: WKWebView, coordinator: Page) { coordinator.partir() }
}

@MainActor
final class Page: NSObject, WKNavigationDelegate {
    static let accueil = URL(string: "atelier://app/index.html")!

    let vue: WKWebView
    private let coque: Coque
    /// La dernière fois que la page est tombée.
    private var chute = Date.distantPast

    override init() {
        let reglages = WKWebViewConfiguration()
        reglages.setURLSchemeHandler(Fichiers(), forURLScheme: "atelier")
        #if targetEnvironment(simulator)
        Essai.ecouter(reglages)
        #endif
        vue = WKWebView(frame: .zero, configuration: reglages)
        coque = Coque(vue: vue)
        super.init()
        vue.navigationDelegate = self
        vue.isOpaque = false
        vue.backgroundColor = .black
        vue.scrollView.backgroundColor = .black
        // Ni zoom ni rebond : la page ne défile jamais, et un doigt qui glisse règle (le reste est dans sa feuille de
        // style et son « viewport »).
        vue.scrollView.bounces = false
        vue.scrollView.isScrollEnabled = false
        vue.scrollView.pinchGestureRecognizer?.isEnabled = false
        vue.scrollView.contentInsetAdjustmentBehavior = .never
        // Le clavier d'un nom peut laisser la page remontée : elle redescend quand il s'en va.
        NotificationCenter.default.addObserver(self, selector: #selector(clavierParti),
                                               name: UIResponder.keyboardDidHideNotification, object: nil)
        vue.allowsLinkPreview = false
        #if DEBUG
        vue.isInspectable = true
        #endif
        vue.load(URLRequest(url: Self.accueil))
    }

    @objc private func clavierParti() { vue.scrollView.contentOffset = .zero }

    /// La page ne va nulle part ailleurs.
    func webView(_ vue: WKWebView, decidePolicyFor action: WKNavigationAction) async -> WKNavigationActionPolicy {
        guard let url = action.request.url, url.scheme == "atelier", url.host() == "app" else { return .cancel }
        return .allow
    }

    func partir() {
        vue.stopLoading()
        vue.configuration.userContentController.removeAllScriptMessageHandlers()
        coque.partir()
    }

    /// iOS a repris le programme de la page : courant quand l'app est derrière et que la mémoire manque. La page revient
    /// comme à l'ouverture, sur le dernier morceau, avec un moteur neuf. Mais si elle retombe aussitôt, c'est peut-être ce
    /// morceau : « reload » dit à l'interface de ne pas le rouvrir (feuilles/depart/ouvrir.ts).
    func webViewWebContentProcessDidTerminate(_ vue: WKWebView) {
        // Derrière, ce n'est pas elle qui tombe : c'est iOS qui prend. Elle revient avec l'app.
        let encore = !coque.derriere && Date().timeIntervalSince(chute) < 30
        if !coque.derriere { chute = Date() }
        coque.pageTombee {
            if encore { vue.reload() } else { vue.load(URLRequest(url: Self.accueil)) }
        }
    }
}

/// Sert les fichiers de la page, depuis le paquet de l'app.
private final class Fichiers: NSObject, WKURLSchemeHandler {
    private static let racine = Bundle.main.resourceURL!.appendingPathComponent("page", isDirectory: true).standardizedFileURL
    private static let sortes = [
        "html": "text/html; charset=utf-8", "js": "text/javascript; charset=utf-8", "css": "text/css; charset=utf-8",
        "json": "application/json", "woff2": "font/woff2", "svg": "image/svg+xml", "png": "image/png",
    ]

    func webView(_ vue: WKWebView, start tache: any WKURLSchemeTask) {
        guard let url = tache.request.url else { return tache.didFailWithError(URLError(.badURL)) }
        let fichier = Self.racine.appendingPathComponent(url.path).standardizedFileURL
        // Lu d'un trait sur le fil principal : le plus gros morceau pèse un méga-octet, et une tâche arrêtée entre-temps
        // (« stop ») ne peut alors pas se faire répondre.
        guard fichier.path.hasPrefix(Self.racine.path + "/"),
              let octets = try? Data(contentsOf: fichier, options: .mappedIfSafe),
              let reponse = HTTPURLResponse(url: url, statusCode: 200, httpVersion: "HTTP/1.1", headerFields: [
                  "Content-Type": Self.sortes[fichier.pathExtension] ?? "application/octet-stream",
                  "Content-Length": String(octets.count),
                  // Une app mise à jour ne doit pas resservir l'ancienne page.
                  "Cache-Control": "no-store",
              ])
        else { return tache.didFailWithError(URLError(.fileDoesNotExist)) }
        tache.didReceive(reponse)
        tache.didReceive(octets)
        tache.didFinish()
    }

    func webView(_ vue: WKWebView, stop tache: any WKURLSchemeTask) {}
}
