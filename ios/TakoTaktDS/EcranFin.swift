// Un écran de TakoTakt DS, tracé par la console à la définition de l'iPhone (crayon.c).
//
// La console a l'image exacte, un pixel pour un pixel de l'iPhone ; ici, on dit
// combien l'écran en prend, et on pose ce qui a changé. L'écran est fait de
// bandes de toute la largeur, une couche chacune : une aiguille qui bouge ne
// refait que les siennes.
//
// (Ecran.swift, lui, redessine une liste : c'est l'écran du Lab.)

import UIKit

final class EcranFin: UIView {
    private let quel: Int32
    private var large = 0, haute = 0            // en pixels de l'iPhone
    private var pixels: UnsafeMutablePointer<UInt32>?
    private var vues = [UInt32](repeating: 0, count: Int(TAKO_BANDES))
    private let bandes: [CALayer]

    private static let espace = CGColorSpace(name: CGColorSpace.sRGB) ?? CGColorSpaceCreateDeviceRGB()
    private static let format = CGBitmapInfo(rawValue: CGImageAlphaInfo.noneSkipFirst.rawValue | CGBitmapInfo.byteOrder32Little.rawValue)

    /// 0 : l'écran du haut ; 1 : celui du bas.
    init(quel: Int32) {
        self.quel = quel
        bandes = (0..<Int(TAKO_BANDES)).map { _ in CALayer() }
        super.init(frame: .zero)
        isOpaque = true
        backgroundColor = .black
        isUserInteractionEnabled = false
        for b in bandes {
            b.isOpaque = true
            b.magnificationFilter = .nearest
            b.minificationFilter = .nearest
            layer.addSublayer(b)
        }
    }

    required init?(coder: NSCoder) {
        fatalError("init(coder:) n'est pas utilisé")
    }

    deinit {
        pixels?.deallocate()
    }

    override func layoutSubviews() {
        super.layoutSubviews()
        let k = max(traitCollection.displayScale, 1)
        let l = Int((bounds.width * k).rounded()), h = Int((bounds.height * k).rounded())
        guard l > 0, h > 0, l != large || h != haute else { return }
        large = l
        haute = h
        pixels?.deallocate()
        pixels = .allocate(capacity: l * h)
        pixels?.initialize(repeating: 0xFF00_0000, count: l * h)
        vues = [UInt32](repeating: 0, count: Int(TAKO_BANDES))
        CATransaction.begin()
        CATransaction.setDisableActions(true)
        for (i, b) in bandes.enumerated() {
            let y0 = Int(tako_bande_haut(Int32(i), Int32(h))), y1 = Int(tako_bande_haut(Int32(i + 1), Int32(h)))
            b.contents = nil
            b.contentsScale = k
            b.frame = CGRect(x: 0, y: CGFloat(y0) / k, width: CGFloat(l) / k, height: CGFloat(y1 - y0) / k)
        }
        CATransaction.commit()
        tako_definition(Int32(l), Int32(h))
    }

    /// Pose ce que la console a dessiné de nouveau ; rend l'état lu avec, si quelque chose a changé.
    func actualiser() -> tako_etat_t? {
        guard let pixels, large > 0 else { return nil }
        var etat = tako_etat_t()
        let neuves = tako_bandes(quel, &vues, pixels, Int32(large), Int32(haute), &etat)
        guard neuves != 0 else { return nil }
        CATransaction.begin()
        CATransaction.setDisableActions(true)
        for (i, b) in bandes.enumerated() where neuves >> UInt32(i) & 1 != 0 {
            let y0 = Int(tako_bande_haut(Int32(i), Int32(haute))), y1 = Int(tako_bande_haut(Int32(i + 1), Int32(haute)))
            // Une copie : la couche garde son image pendant que la suivante s'écrit.
            let octets = Data(bytes: pixels + y0 * large, count: (y1 - y0) * large * 4)
            guard let source = CGDataProvider(data: octets as CFData) else { continue }
            b.contents = CGImage(width: large, height: y1 - y0, bitsPerComponent: 8, bitsPerPixel: 32, bytesPerRow: large * 4,
                                 space: EcranFin.espace, bitmapInfo: EcranFin.format, provider: source, decode: nil,
                                 shouldInterpolate: false, intent: .defaultIntent)
        }
        CATransaction.commit()
        return etat
    }
}
