// L'appui long sur l'icône de l'app (UIApplicationShortcutItems, Info.plist) : « Bench » ouvre le banc (Banc/Banc.swift),
// « Update » la mise à jour (Maj/Maj.swift), que l'app tourne déjà ou non.

import UIKit

final class Raccourci: NSObject, UIApplicationDelegate {
    static let banc = "banc"
    static let maj = "maj"

    func application(_ app: UIApplication, configurationForConnecting session: UISceneSession, options: UIScene.ConnectionOptions) -> UISceneConfiguration {
        if let item = options.shortcutItem { Self.ouvrir(item.type) }
        let c = UISceneConfiguration(name: nil, sessionRole: session.role)
        c.delegateClass = Scene.self
        return c
    }

    /// Faux : un raccourci que l'app ne connaît pas.
    @MainActor @discardableResult
    static func ouvrir(_ type: String) -> Bool {
        switch type {
        case banc: Banc.partage.ouvert = true
        case maj: Maj.partage.ouvert = true
        default: return false
        }
        return true
    }

    final class Scene: NSObject, UIWindowSceneDelegate {
        func windowScene(_ scene: UIWindowScene, performActionFor item: UIApplicationShortcutItem, completionHandler fait: @escaping (Bool) -> Void) {
            fait(Raccourci.ouvrir(item.type))
        }
    }
}
