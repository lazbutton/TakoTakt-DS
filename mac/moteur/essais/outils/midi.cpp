// TakoTakt Atelier : l'outil qu'on lance à la main devant un appareil MIDI (S61), avec des ports écrits d'avance.
// Aucun essai ne lance « atelier-moteur --midi » : il ouvrirait le MIDI du Mac.
#include "outils/midi.h"

#include <algorithm>
#include <cstddef>
#include <cstdint>
#include <functional>
#include <string>
#include <vector>

#include "lien/regie.h"

using namespace atelier;
using namespace atelier::essais;
using Mots = std::vector<std::string>;

namespace {

struct Banc {
    MidiALaMain midi;
    outils::Oreille oreille;
    std::string dit;
    std::function<void(int)> pendant;       // ce qui arrive à chaque attente
    int attentes = 0, arret = -1;           // Ctrl-C, à cette attente
    int faire(const Mots& mots) {
        VERIFIER(outils::midi_compris(mots));
        dit.clear();
        attentes = 0;
        outils::EtabliMidi e{midi, oreille, [this](const std::string& s) { dit += s + "\n"; },
                             [this](double) {
                                 if (pendant) pendant(attentes);
                                 return attentes++ != arret;
                             }};
        return outils::faire_midi(mots, e);
    }
    bool dit_que(const std::string& s) const { return dit.find(s) != std::string::npos; }
};

}  // namespace

ESSAI(outil_midi_en_clair) {
    const auto dire = [](std::vector<std::uint8_t> o) { return outils::en_clair(o); };
    VERIFIER_TEXTE(dire({0x99, 36, 100}), "canal 10  note 36 (C1) pressée, force 100  [99 24 64]");
    VERIFIER_TEXTE(dire({0x90, 60, 0}), "canal 1  note 60 (C3) relâchée  [90 3C 00]");
    VERIFIER_TEXTE(dire({0x89, 36, 64}), "canal 10  note 36 (C1) relâchée  [89 24 40]");
    VERIFIER_TEXTE(dire({0xA9, 36, 45}), "canal 10  note 36 (C1) pression 45  [A9 24 2D]");
    VERIFIER_TEXTE(dire({0xB0, 48, 127}), "canal 1  contrôle 48 : 127  [B0 30 7F]");
    VERIFIER_TEXTE(dire({0xC0, 3}), "canal 1  programme 3  [C0 03]");
    VERIFIER_TEXTE(dire({0xD0, 9}), "canal 1  pression du canal 9  [D0 09]");
    VERIFIER_TEXTE(dire({0xE0, 0, 64}), "canal 1  molette de hauteur 0  [E0 00 40]");
    VERIFIER_TEXTE(dire({0xF0, 0x47, 0xF7}), "exclusif, 3 octets  [F0 47 F7]");
}

ESSAI(outil_midi_ce_qui_se_demande) {
    for (const Mots& m : {Mots{}, {"ecouter"}, {"ecouter", "5"}, {"ecouter", "apc"}, {"ecouter", "5", "apc"}, {"allumer", "apc"}, {"allumer", "apc", "7"},
                          {"envoyer", "apc", "90", "00", "05"}, {"envoyer", "apc", "90 00 05 f0 47 f7"}})
        VERIFIER(outils::midi_compris(m));
    for (const Mots& m : {Mots{"allumer"}, {"allumer", ""}, {"allumer", "apc", "17"}, {"envoyer", "apc"}, {"envoyer", "apc", "90", "00"}, {"envoyer", "apc", "9000"},
                          {"envoyer", "apc", "zz"}, {"ecouter", "x", "apc"}, {"lister"}})
        VERIFIER(!outils::midi_compris(m));
}

ESSAI(outil_midi_devant_un_appareil) {
    Banc b;
    b.midi.ports = {{"1", "APC mini mk2 Control", false}, {"2", "Minilab3 MIDI", false}};
    b.midi.vers_ou = {{"3", "APC mini mk2 Control", false}, {"4", "Minilab3 MIDI", false}};
    VERIFIER(b.faire({}) == 0 && b.dit_que("« APC mini mk2 Control »  identifiant 1") && b.dit_que("« Minilab3 MIDI »  identifiant 4"));

    // Il écoute, un appareil s'en va, un autre arrive ; l'horloge se compte.
    b.pendant = [&b](int n) {
        const std::uint64_t t = Regie::tops(50 + 0.5 * n);
        if (n == 0) b.midi.jouer("1", t, {0x90, 5, 127});
        if (n == 1) b.midi.jouer("2", t, {0xF8});
        if (n == 1) b.midi.jouer_exclusif("2", t, {0xF0, 1, 2, 0xF7});
        if (n == 2) {
            b.midi.ports[0] = {"9", "Un clavier", false};
            b.midi.vers->ports_changes();
        }
        if (n == 3) b.midi.jouer("9", t, {0x80, 60, 0});
    };
    VERIFIER(b.faire({"ecouter", "1"}) == 0 && b.attentes >= 50 && b.attentes <= 51);
    VERIFIER(b.dit_que("0,000 s  APC mini mk2 Control  canal 1  note 5 (F-2) pressée, force 127"));
    VERIFIER(b.dit_que("0,500 s  Minilab3 MIDI  exclusif, 4 octets  [F0 01 02 F7]"));
    VERIFIER(b.dit_que("Débranché : « APC mini mk2 Control »") && b.dit_que("J'écoute « Un clavier »"));
    VERIFIER(b.dit_que("1,500 s  Un clavier  canal 1  note 60 (C3) relâchée") && b.dit_que("Messages reçus : 3 (sans l'horloge ni les signes de présence : 1)."));
    VERIFIER(b.midi.branchees.empty());
    b.faire({"ecouter", "minilab"});
    VERIFIER(b.dit_que("J'écoute « Minilab3 MIDI »") && !b.dit_que("J'écoute « Un clavier »"));
    b.pendant = {};

    // Allumer : trois paliers, puis chaque note éteinte ; de même si l'on coupe au premier.
    for (const int arret : {-1, 0}) {
        b.midi.envois.clear();
        b.arret = arret;
        VERIFIER(b.faire({"allumer", "apc"}) == 0);
        const std::size_t pads = arret < 0 ? 3 * 2 * 64 : 2 * 64;
        VERIFIER(b.midi.envois.size() == pads + 2 * 128);
        std::vector<int> lumiere(16 * 128, 0);
        int allumees = 0;
        for (const auto& [ou, o] : b.midi.envois) {
            VERIFIER(ou == "3" && o.size() == 3 && (o[0] & 0xF0) == 0x90);
            lumiere[static_cast<std::size_t>((o[0] & 15) * 128 + o[1])] = o[2];
            allumees += o[2] > 0;
        }
        VERIFIER(allumees > 100 && std::all_of(lumiere.begin(), lumiere.end(), [](int v) { return v == 0; }));
    }
    b.arret = -1;
    b.midi.envois.clear();
    VERIFIER(b.faire({"envoyer", "minilab", "f0", "00", "20", "6b", "f7", "90", "24", "7f"}) == 0);
    VERIFIER(b.midi.envois.size() == 2 && b.midi.envois[0].first == "4" && b.midi.envois[1].second == (std::vector<std::uint8_t>{0x90, 0x24, 0x7F}));
    VERIFIER(b.faire({"allumer", "bcr"}) == 1 && b.dit_que("Aucune sortie dont le nom contient « bcr »"));
}
