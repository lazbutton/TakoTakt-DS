// TakoTakt Atelier : ce que Core MIDI donne, relu ; et l'heure du Mac changée en trames. Aucun port ne s'ouvre.
#include <algorithm>
#include <cmath>
#include <cstddef>
#include <cstdint>
#include <cstdio>
#include <vector>

#include "essai.h"
#include "materiel/ancre.h"
#include "materiel/midi.h"
#include "noyau/outils.h"
#include "sequence/outils_sequence.h"

using namespace atelier;
using namespace atelier::essais;
using materiel::Ancre;
using materiel::MessageMidi;

ESSAI(midi_les_mots_de_core_midi_se_relisent) {
    // Une note, l'horloge, un exclusif (deux mots, sauté), une position, une note MIDI 2 (sautée), un arrêt, une
    // note de batterie relâchée, le toucher.
    const std::vector<std::uint32_t> mots = {0x20903C64, 0x10F80000, 0x30167E7F, 0x06010000, 0x10F21402, 0x40903C00,
                                             0xC8000000, 0x10FC0000, 0x20892600, 0x20D05000, 0x00000000};
    std::vector<MessageMidi> lus;
    materiel::lire_mots(mots.data(), mots.size(), 77, [&](const MessageMidi& m) { lus.push_back(m); });
    const std::vector<std::vector<int>> attendus = {{0x90, 60, 100}, {0xF8}, {0xF2, 0x14, 2}, {0xFC}, {0x89, 38, 0}, {0xD0, 0x50}};
    VERIFIER(lus.size() == attendus.size());
    for (std::size_t i = 0; i < lus.size() && i < attendus.size(); i++) {
        VERIFIER(lus[i].heure == 77 && lus[i].nombre == attendus[i].size());
        for (std::size_t k = 0; k < attendus[i].size(); k++) VERIFIER(lus[i].octets[k] == attendus[i][k]);
        // Ce qu'on envoie se relit pareil.
        const std::uint32_t mot = materiel::mot_de(lus[i]);
        int fois = 0;
        materiel::lire_mots(&mot, 1, 77, [&](const MessageMidi& m) {
            fois++;
            VERIFIER(m.nombre == lus[i].nombre && m.octets[0] == lus[i].octets[0] && m.octets[1] == lus[i].octets[1] && m.octets[2] == lus[i].octets[2]);
        });
        VERIFIER(fois == 1);
    }
    // Un paquet coupé court ne fait pas lire plus loin que la fin.
    const std::uint32_t coupe = 0x50000000;
    materiel::lire_mots(&coupe, 1, 0, [](const MessageMidi&) { echec(__FILE__, __LINE__, "un mot seul a donné un message"); });
}

ESSAI(midi_sans_son_n_a_aucun_port) {
    struct Rien final : materiel::Reception {
        void recu(int, const MessageMidi&) override {}
        void ports_changes() override {}
    } rien;
    const auto m = materiel::creer_midi(false);
    VERIFIER(!m->ouvrir(rien) && m->entrees().empty() && m->sorties().empty() && !m->brancher("1", 0));
}

// Des réveils à l'heure : exact. Des réveils qui tremblent, et une carte qui n'est pas à sa fréquence : à quelques
// trames près.
ESSAI(midi_l_heure_devient_des_trames) {
    Ancre a;
    const double par_top = materiel::secondes_par_top();
    a.repartir(48000);
    VERIFIER(!a.connue());
    for (int i = 0; i < 100; i++) a.bloc(static_cast<std::uint64_t>((500 + i * 512 / 48000.0) / par_top + 0.5), 1000 + i * 512, 512);
    VERIFIER_PROCHE(a.trame_a(500.5), 1000 + 24000, 0.01);
    VERIFIER_PROCHE(a.seconde_a(1000 + 48000), 501, 1e-6);
    VERIFIER(a.plus_grand_bloc() == 512);

    Hasard h(3);
    double plus = -1e9, moins = 1e9, pire_brut = 0;
    const double vraie = 48000 * (1 + 80e-6);
    a.repartir(48000);
    for (int i = 0; i < 12000; i++) {
        // Un réveil toujours un peu en retard, et parfois beaucoup.
        const double retard = 0.0001 * h.unite() + (h.unite() < 0.01 ? 0.003 * h.unite() : 0);
        a.bloc(static_cast<std::uint64_t>((500 + i * 512 / vraie + retard) / par_top), i * 512, 512);
        if (i < 2000) continue;
        const double juste = (i + 0.5) * 512;
        const double e = a.trame_a(500 + juste / vraie) - juste;
        plus = std::max(plus, e);
        moins = std::min(moins, e);
        pire_brut = std::max(pire_brut, retard * vraie);
    }
    // Un réveil n'est jamais en avance : le retard moyen reste, toujours le même. C'est ce qui bouge qui s'entendrait.
    if (au_banc) std::printf("  l'heure en trames : de %.2f à %.2f trames d'écart, contre %.0f sans l'ancre\n", moins, plus, pire_brut);
    VERIFIER(plus - moins < 5 && std::fabs(plus + moins) / 2 < 5);

    // Le Mac a dormi : on repart de l'heure qu'il est.
    a.bloc(static_cast<std::uint64_t>(9000 / par_top), 12000.0 * 512, 512);
    VERIFIER_PROCHE(a.trame_a(9000.01), 12000.0 * 512 + 480, 0.01);
}
SEQUENCE_AU_BANC(midi_l_heure_devient_des_trames)
