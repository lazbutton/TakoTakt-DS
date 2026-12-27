// L'appui long sur l'icône de l'app : « Bench » (UIApplicationShortcutItems, Info.plist) ouvre le banc (Banc.swift), que l'app
// tourne déjà ou non.

import UIKit

final class Raccourci: NSObject, UIApplicationDelegate {
    static let banc = "banc"

    func application(_ app: UIApplication, configurationForConnecting session: UISceneSession, options: UIScene.ConnectionOptions) -> UISceneConfiguration {
        if options.shortcutItem?.type == Self.banc { Banc.partage.ouvert = true }
        let c = UISceneConfiguration(name: nil, sessionRole: session.role)
        c.delegateClass = Scene.self
        return c
    }

    final class Scene: NSObject, UIWindowSceneDelegate {
        func windowScene(_ scene: UIWindowScene, performActionFor item: UIApplicationShortcutItem, completionHandler fait: @escaping (Bool) -> Void) {
            let oui = item.type == Raccourci.banc
            if oui { Banc.partage.ouvert = true }
            fait(oui)
        }
    }
}
