// Parler au Pupitre branché en USB, par le MIDI : parler la | etat | reseau oui|non | porte oui|non | maison [oublie] | chemin auto|cable | ecoute [s] | logiciel | --faux
//   la : est-il là, et qui est-il ; etat : ce qu'il dit de lui (pour chercher une panne) ; logiciel : il redémarre pour en recevoir
//   un nouveau, sans toucher à son bouton BOOT, enfermé dans la boîte ; reseau : l'allume ou l'éteint ; porte : laisse entrer, ou non,
//   celui qui frappe ; ecoute : ses gestes, un par ligne ; --faux : un faux Pupitre sur ce Mac, pour essayer.
//   maison : le Wi-Fi de chez toi, pour qu'il y mène la DS sans câble. Le nom et le mot de passe se tapent ici, dans le Terminal : le mot
//   de passe ne s'affiche pas, ne s'écrit nulle part sur ce Mac, et va droit dans la carte, qui ne le redit jamais. oublie : elle l'efface.
//   chemin : auto, la maison d'abord, le câble sinon ; cable, toujours le câble.
import CoreMIDI
import Foundation

let quoi = CommandLine.arguments.count > 1 ? CommandLine.arguments[1] : "la", faux = quoi == "--faux", nomDuFaux = "Pupitre (faux)"
var client = MIDIClientRef(), recu: [UInt8] = [], reponse: [UInt8]?
MIDIClientCreateWithBlock("Pupitre" as CFString, &client, nil)
func nom(_ o: MIDIObjectRef) -> String { var s: Unmanaged<CFString>?; MIDIObjectGetStringProperty(o, kMIDIPropertyDisplayName, &s); return (s?.takeRetainedValue() as String?) ?? "" }
func cherche(_ n: Int, _ f: (Int) -> MIDIEndpointRef) -> MIDIEndpointRef? { let voulu = ProcessInfo.processInfo.environment["PUPITRE"] ?? "Pupitre"; return (0..<n).map(f).first { nom($0).contains(voulu) && (voulu.contains("faux") || !nom($0).contains("faux")) } }
func mot(_ o: [UInt8]) -> [UInt8] { [0xF0, 0x7D, 0x54, 0x4B] + o + [0xF7] }
func envoyer(_ m: [UInt8], _ f: (UnsafePointer<MIDIPacketList>) -> Void) { var t = [UInt8](repeating: 0, count: 1024); t.withUnsafeMutableBytes { b in let l = b.bindMemory(to: MIDIPacketList.self).baseAddress!; let p = MIDIPacketListInit(l); _ = MIDIPacketListAdd(l, 1024, p, 0, m.count, m); f(l) } }
/** Les octets reçus, un message SysEx à la fois. */
func lire(_ l: UnsafePointer<MIDIPacketList>, _ fini: ([UInt8]) -> Void) { for p in l.unsafeSequence() { for o in p.bytes() { if o == 0xF0 { recu = [] }; if o < 0xF8 { recu.append(o) }; if o == 0xF7 { fini(recu); recu = [] } } } }

var fausse = 0, demandes = 0
if faux {
    var source = MIDIEndpointRef(), but = MIDIEndpointRef(); MIDISourceCreate(client, nomDuFaux as CFString, &source)
    MIDIDestinationCreateWithBlock(client, nomDuFaux as CFString, &but) { l, _ in lire(l) { m in
        guard m.count > 5, m[1] == 0x7D, m[2] == 0x54, m[3] == 0x4B else { return }; print("reçu", m.map { String(format: "%02X", $0) }.joined(separator: " ")); fflush(stdout)
        if m[4] == 1 { envoyer(mot([0x41, 1, 0, 100, 5, 16, 8] + [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11])) { MIDIReceived(source, $0) } }
        if m[4] == 9 { let n = Int(m[5]), o = { (a: Int, k: Int) in String(decoding: (0..<k).map { m[a + 2 * $0] << 4 | m[a + 2 * $0 + 1] }, as: UTF8.self) }, passe = o(7 + 2 * n, Int(m[6 + 2 * n])); print("maison « \(o(6, n)) » « \(passe) »"); fausse = n == 0 ? 0 : passe == "mauvais passe" ? 3 : passe == "absente absente" ? 4 : 2; demandes = 0 }
        if m[4] == 6 { demandes += 1; envoyer(mot([0x46] + Array("v100 up 12 reset 1 wifi 2 ch 6 there 0\(fausse == 0 ? "" : " home \(demandes < 3 ? 1 : fausse) -51")".utf8))) { MIDIReceived(source, $0) } }
    } }
    RunLoop.main.run(until: Date(timeIntervalSinceNow: 20)); exit(0)
}
guard let but = cherche(MIDIGetNumberOfDestinations(), MIDIGetDestination), let source = cherche(MIDIGetNumberOfSources(), MIDIGetSource) else { print("absent"); exit(2) }
var entree = MIDIPortRef(), sortie = MIDIPortRef(); let attendu: UInt8 = quoi == "etat" || quoi == "maison" ? 0x46 : 0x41
if quoi == "ecoute" {
    let s = Double(CommandLine.arguments.count > 2 ? CommandLine.arguments[2] : "10") ?? 10, qui = ["1", "2", "3", "4", "Tako"]
    MIDIInputPortCreateWithBlock(client, "entree" as CFString, &entree) { l, _ in for p in l.unsafeSequence() { let o = Array(p.bytes()); var i = 0; while i + 2 < o.count { let (a, b, c) = (o[i], Int(o[i + 1]), Int(o[i + 2])); if a == 0xB0, (16...20).contains(b) { print("molette", qui[b - 16], c - 64) } else if a == 0x90, b < 5 { print("molette", qui[b], c > 0 ? "clic" : "levée") } else { break }; i += 3 }; fflush(stdout) } }
    MIDIPortConnectSource(entree, source, nil); RunLoop.main.run(until: Date(timeIntervalSinceNow: s)); exit(0)
}
MIDIInputPortCreateWithBlock(client, "entree" as CFString, &entree) { l, _ in lire(l) { m in if m.count > 5, m[2] == 0x54, m[3] == 0x4B, m[4] == attendu { DispatchQueue.main.async { reponse = m } } } }
MIDIOutputPortCreate(client, "sortie" as CFString, &sortie); MIDIPortConnectSource(entree, source, nil)
let oui: UInt8 = CommandLine.arguments.count > 2 && CommandLine.arguments[2] == "oui" ? 1 : 0
if quoi == "reseau" || quoi == "porte" { envoyer(mot([quoi == "reseau" ? 7 : 8, oui])) { MIDISend(sortie, but, $0) }; RunLoop.main.run(until: Date(timeIntervalSinceNow: 0.3)); exit(0) }
if quoi == "chemin" { guard CommandLine.arguments.count > 2, ["auto", "cable"].contains(CommandLine.arguments[2]) else { print("chemin auto, ou chemin cable"); exit(1) }; envoyer(mot([10, CommandLine.arguments[2] == "cable" ? 1 : 0])) { MIDISend(sortie, but, $0) }; RunLoop.main.run(until: Date(timeIntervalSinceNow: 0.3)); exit(0) }
if quoi == "maison" {
    func partir(_ o: [UInt8]) { envoyer(mot(o)) { MIDISend(sortie, but, $0) }; RunLoop.main.run(until: Date(timeIntervalSinceNow: 0.3)) }
    if CommandLine.arguments.count > 2 { guard CommandLine.arguments[2] == "oublie" else { print("maison, ou maison oublie : le mot de passe ne se met pas ici, il resterait dans l'historique"); exit(1) }; partir([9, 0, 0]); print("Oubliée : il n'en reste rien dans la carte."); exit(0) }
    guard isatty(0) == 1 else { print("À lancer dans le Terminal : c'est toi qui tapes le mot de passe."); exit(1) }
    print("Le nom de ton Wi-Fi, comme dans le menu du Mac : ", terminator: ""); fflush(stdout)
    guard let n = readLine().map({ Array($0.precomposedStringWithCanonicalMapping.utf8) }), (1...32).contains(n.count) else { print("Il faut un nom."); exit(1) }
    guard let c = getpass("Son mot de passe (rien ne s'affiche) : ") else { exit(1) }
    var p = Array(UnsafeBufferPointer(start: c, count: strlen(c)).map { UInt8(bitPattern: $0) }); memset(c, 0, strlen(c))
    guard p.isEmpty || (8...64).contains(p.count) else { print("Un mot de passe de Wi-Fi a de 8 à 63 caractères."); exit(1) }
    let moities = { (o: [UInt8]) in [UInt8(o.count)] + o.flatMap { [$0 >> 4, $0 & 15] } }; partir([9] + moities(n) + moities(p)); for i in p.indices { p[i] = 0 }
    print("Envoyé. J'attends qu'il la trouve…"); RunLoop.main.run(until: Date(timeIntervalSinceNow: 1.5))
    let fin = Date(timeIntervalSinceNow: 55); var vu = -1
    while Date() < fin {
        reponse = nil; envoyer(mot([6])) { MIDISend(sortie, but, $0) }; let d = Date(timeIntervalSinceNow: 1); while Date() < d { RunLoop.main.run(until: Date(timeIntervalSinceNow: 0.05)) }
        guard let m = reponse else { continue }; let mots = String(decoding: m[5..<(m.count - 1)], as: UTF8.self).split(separator: " "), ou = { (k: Substring) in mots.firstIndex(of: k).flatMap { Int(mots[$0 + 1]) } }
        if ou("wifi") == 0 { print("Son réseau est éteint : parler reseau oui."); exit(4) }
        vu = ou("home") ?? -1
        if vu == 2 { print("Relié à ta maison. Sur la DS, relance la connexion à « Pupitre »."); exit(0) }
        if vu == 3 { print("Mot de passe refusé. Recommence : parler maison."); exit(5) }
        if vu == 4 { print("Pas trouvée. Vérifie le nom, et que ta box émet en 2,4 GHz : la carte ne connaît pas le 5 GHz."); exit(6) }
    }
    print(vu == 1 ? "Il cherche encore. Regarde dans un moment : parler etat." : "Il ne répond pas là-dessus : son logiciel est d'avant."); exit(7)
}
envoyer(quoi == "logiciel" ? mot([5] + Array("FLASH".utf8)) : mot(quoi == "etat" ? [6] : [1, 1])) { MIDISend(sortie, but, $0) }
if quoi == "logiciel" { RunLoop.main.run(until: Date(timeIntervalSinceNow: 0.5)); print("il redémarre"); exit(0) }
let fin = Date(timeIntervalSinceNow: 3); while reponse == nil && Date() < fin { RunLoop.main.run(until: Date(timeIntervalSinceNow: 0.05)) }
guard let m = reponse else { print("muet"); exit(3) }
if quoi == "etat" { print(String(decoding: m[5..<(m.count - 1)], as: UTF8.self)) }
else { let v = Int(m[6]) * 128 + Int(m[7]), a = stride(from: 11, to: 23, by: 2).map { String(format: "%X%X", m[$0], m[$0 + 1]) }.joined(separator: ":"); print("Pupitre \(v / 100).\(v % 100), \(m[8]) molettes, \(a)") }
