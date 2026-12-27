// TakoTakt Atelier : les messages MIDI d'une surface de contrôle (S61) : découpés, mis en mots, rangés dans les
// listes de Core MIDI, et relus. Bâtir une liste n'ouvre aucun port.
#include <algorithm>
#include <cstddef>
#include <cstdint>
#include <span>
#include <string>
#include <vector>

#include "essai.h"
#include "materiel/midi.h"
#include "materiel/midi_coremidi.h"
#include "noyau/outils.h"

using namespace atelier;
using namespace atelier::essais;
using Octets = std::vector<std::uint8_t>;

namespace {

std::vector<Octets> decoupes(const Octets& o, bool& bon) {
    std::vector<Octets> v;
    bon = materiel::decouper(o, [&](std::span<const std::uint8_t> m) { v.emplace_back(m.begin(), m.end()); });
    return v;
}

// Relit des mots comme le fait la réception.
void relire(const std::uint32_t* mots, std::size_t n, materiel::Exclusif& x, std::vector<Octets>& lus) {
    materiel::lire_mots(
        mots, n, 1, [&](const materiel::MessageMidi& m) { lus.emplace_back(m.octets, m.octets + m.nombre); },
        [&](std::uint32_t un, std::uint32_t deux) {
            if (x.ajouter(un, deux)) lus.emplace_back(x.lu().begin(), x.lu().end());
        });
}

Octets exclusif(std::size_t donnees) {
    Octets o{0xF0};
    for (std::size_t i = 0; i < donnees; i++) o.push_back(static_cast<std::uint8_t>(i * 37 % 128));
    o.push_back(0xF7);
    return o;
}

}  // namespace

ESSAI(messages_se_decoupent) {
    bool bon = false;
    const auto v = decoupes({0x96, 0, 5, 0x80, 1, 0, 0xC2, 7, 0xD3, 9, 0xF0, 0x47, 0x7F, 0xF7, 0xB0, 48, 127, 0xF8, 0xF0, 0xF7, 0xF2, 1, 2}, bon);
    VERIFIER(bon && v.size() == 9);
    VERIFIER((v == std::vector<Octets>{{0x96, 0, 5}, {0x80, 1, 0}, {0xC2, 7}, {0xD3, 9}, {0xF0, 0x47, 0x7F, 0xF7}, {0xB0, 48, 127}, {0xF8}, {0xF0, 0xF7}, {0xF2, 1, 2}}));
    decoupes({}, bon);
    VERIFIER(bon);
    // Coupé, sans octet d'état, un état au milieu des données, un exclusif sans fin, ou coupé par un autre message,
    // des états qui n'existent pas.
    for (const Octets& faux : {Octets{0x90, 60}, {60, 100}, {0x90, 60, 0x90}, {0xF0, 1, 2}, {0xF0}, {0xF0, 1, 0x90, 60, 0xF7}, {0xF7}, {0xF4}, {0xF9}, {0xFD}, {0x90, 60, 100, 60, 0}}) {
        decoupes(faux, bon);
        VERIFIER(!bon);
    }
    // N'importe quoi : jamais plus loin que la fin (AddressSanitizer regarde).
    Hasard h(61);
    for (int i = 0; i < 20000; i++) {
        Octets o(static_cast<std::size_t>(h.unite() * 12));
        for (auto& x : o) x = static_cast<std::uint8_t>(h.unite() < 0.4 ? 0xF0 + static_cast<int>(h.unite() * 16) : static_cast<int>(h.unite() * 256));
        std::size_t lus = 0;
        const bool tout = materiel::decouper(o, [&](std::span<const std::uint8_t> m) { lus += m.size(); });
        VERIFIER(tout ? lus == o.size() : lus < o.size());
    }
}

ESSAI(messages_les_exclusifs_traversent_core_midi) {
    for (std::size_t n = 0; n <= materiel::Exclusif::PLACE - 2; n++) {
        const Octets o = exclusif(n);
        std::vector<std::uint32_t> mots;
        materiel::mots_de(o, mots);
        materiel::Exclusif x;
        std::vector<Octets> lus;
        // Mot à mot par paquets : une liste peut le couper n'importe où entre deux.
        for (std::size_t i = 0; i < mots.size(); i += 2) relire(mots.data() + i, 2, x, lus);
        VERIFIER(lus == std::vector<Octets>{o});
    }
    // Trop long : perdu, et le suivant se lit. Une fin sans début : rien.
    materiel::Exclusif x;
    std::vector<Octets> lus;
    std::vector<std::uint32_t> mots;
    materiel::mots_de(exclusif(materiel::Exclusif::PLACE - 1), mots);
    materiel::mots_de(exclusif(9), mots);
    relire(mots.data(), mots.size(), x, lus);
    VERIFIER(lus == std::vector<Octets>{exclusif(9)});
    VERIFIER(!x.ajouter(0x30310100, 0) && !x.ajouter(0x30F60000, 0));
}

// Ce que donne une liste de Core MIDI : les mêmes messages, dans l'ordre, même quand il en faut plusieurs.
ESSAI(messages_en_listes_de_core_midi) {
    std::vector<Octets> attendus;
    Octets tout;
    for (int i = 0; i < 900; i++) {
        attendus.push_back(i % 45 == 7 ? exclusif(static_cast<std::size_t>(i % 120)) : Octets{static_cast<std::uint8_t>(0x90 | i % 16), static_cast<std::uint8_t>(i % 128), static_cast<std::uint8_t>(i / 128)});
        tout.insert(tout.end(), attendus.back().begin(), attendus.back().end());
    }
    materiel::Exclusif x;
    std::vector<Octets> lus;
    int listes = 0, tardifs = 0;
    materiel::en_listes(tout, [&](const MIDIEventList* l) {
        listes++;
        const MIDIEventPacket* p = &l->packet[0];
        for (UInt32 i = 0; i < l->numPackets; i++) {
            tardifs += p->timeStamp != 0;
            relire(p->words, p->wordCount, x, lus);
            p = MIDIEventPacketNext(p);
        }
    });
    VERIFIER(listes > 1 && tardifs == 0);
    VERIFIER(lus == attendus);
    materiel::en_listes({}, [](const MIDIEventList*) { echec(__FILE__, __LINE__, "une liste pour rien"); });
}
