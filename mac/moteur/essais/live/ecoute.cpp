// TakoTakt Atelier : le live, à écouter. Un WAV par geste dans build/ecoute/live/ : le même morceau, deux mesures telles
// quelles, le geste pendant trois ou quatre mesures, puis rendu. C'est là-dessus que se décide ce qu'on garde.
//
// Le morceau : celui des maquettes, à 145 BPM, avec les sons de la sonothèque ; le kick sur tous les temps.
#include <algorithm>
#include <cstddef>
#include <cstdint>
#include <cstdio>
#include <functional>
#include <string>
#include <vector>

#include "essai.h"
#include "live/outils_live.h"
#include "mesures/banc.h"
#include "mesures/morceau.h"
#include "sequence/maquettes.h"

using namespace atelier;
using namespace atelier::banc;

namespace {

namespace id = reg::id;
namespace geste = reg::geste;

constexpr double TEMPO = 145, MESURE_S = 240 / TEMPO;

lien::ProjetDit le_morceau() {
    lien::ProjetDit p;
    essais::dire_les_maquettes([&p](std::uint8_t t, std::uint16_t rang, std::uint16_t i, double v) { p.noter(msg::Reglage{t, rang, i, v}); });
    p.noter(msg::Reglage{255, 0, id::morceau_tempo, TEMPO});
    constexpr const char* SONS[] = {"nappes/super_scie_pousse", "basses/basse_acide_pousse", "claviers/pluck_pousse", "solos/flute_pousse", "kits/beton"};
    constexpr double VOLUMES[] = {-6, 0, -5, -4, 6};
    for (std::uint8_t t = 0; t < PISTES_DE_LA_DS; t++) poser_le_son(p, t, SONS[t], false);
    for (std::uint8_t t = 0; t < PISTES_DE_LA_DS; t++) p.noter(msg::Reglage{t, 0, id::tranche_volume, VOLUMES[t]});
    p.noter(msg::Reglage{GENERAL, 0, id::general_continu, 1});
    p.noter(msg::Reglage{GENERAL, 0, id::tranche_volume, 3});
    return p;
}

struct Pas_ {
    double mesures = 0;
    std::function<void(MorceauJoue&)> faire;
};

// Joue la suite, et écrit ce qui en sort.
void ecrire(const std::string& nom, const std::vector<Pas_>& suite) {
    MorceauJoue m(le_morceau(), 48000, 0, 1, true);
    Son s;
    m.lire();
    for (const Pas_& x : suite) {
        if (x.faire) x.faire(m);
        m.rendre(x.mesures * MESURE_S, TOUR, &s.g, &s.d);
    }
    ecouter("live", nom, s);
    std::printf("    %s : %.1f s, crête %.1f dB\n", nom.c_str(), static_cast<double>(s.g.size()) / 48000, std::max(niveaux(s.g).crete_db, niveaux(s.d).crete_db));
}

void doser(MorceauJoue& m, std::uint8_t g, double dose) {
    if (g == geste::break_ || g == geste::roulement) m.conducteur().envoyer({.quoi = sequence::Commande::Quoi::doser, .rang = g, .valeur = dose});
    else m.moteur().doser(g, dose);
}

// Les faders montent en deux mesures, tiennent une mesure, puis redescendent d'un coup : c'est là qu'on entend la queue.
void un_fader(std::uint8_t g) {
    std::vector<Pas_> suite{{2, {}}};
    for (int k = 1; k <= 32; k++) suite.push_back({2.0 / 32, [g, k](MorceauJoue& m) { doser(m, g, k / 32.0); }});
    suite.push_back({1, {}});
    suite.push_back({2, [g](MorceauJoue& m) { doser(m, g, 0); }});
    ecrire(essais_live::NOMS[g], suite);
}

// Les pads : tenus deux mesures sans appuyer, une mesure en appuyant jusqu'au bout, une à fond, puis rendus.
void un_pad(std::uint8_t g) {
    std::vector<Pas_> suite{{2, {}}, {2, [g](MorceauJoue& m) { doser(m, g, 0.5); }}};
    for (int k = 1; k <= 16; k++) suite.push_back({1.0 / 16, [g, k](MorceauJoue& m) { doser(m, g, 0.5 + k / 32.0); }});
    suite.push_back({1, {}});
    suite.push_back({2, [g](MorceauJoue& m) { doser(m, g, 0); }});
    ecrire(essais_live::NOMS[g], suite);
}

}  // namespace

ECOUTE(live_1_filtre_echo) {
    un_fader(geste::filtre);
    un_fader(geste::echo);
}
ECOUTE(live_2_reverbe_distorsion) {
    un_fader(geste::reverbe);
    un_fader(geste::distorsion);
}
ECOUTE(live_3_break_roulement) {
    un_pad(geste::break_);
    un_pad(geste::roulement);
}
ECOUTE(live_4_gel_hachoir) {
    un_pad(geste::gel);
    un_pad(geste::hachoir);
}
ECOUTE(live_5_bits_flanger) {
    un_pad(geste::bits);
    un_pad(geste::flanger);
}
ECOUTE(live_6_grains_infini) {
    un_pad(geste::grains);
    un_pad(geste::infini);
}

// Ce qu'on en fait sur scène : la basse et le kick s'en vont, la caisse roule et presse, tout tourne dans l'écho, et tout
// revient d'un coup.
ECOUTE(live_7_montee) {
    ecrire("montee", {{2, {}},
                      {2, [](MorceauJoue& m) { doser(m, geste::break_, 1); }},
                      {1, [](MorceauJoue& m) {
                           doser(m, geste::roulement, 0.5);
                           doser(m, geste::filtre, 0.3);
                       }},
                      {0.5, [](MorceauJoue& m) {
                           doser(m, geste::roulement, 1);
                           doser(m, geste::filtre, 0.15);
                           doser(m, geste::reverbe, 0.5);
                       }},
                      {0.5, [](MorceauJoue& m) {
                           doser(m, geste::infini, 1);
                           doser(m, geste::filtre, 0);
                       }},
                      {3, [](MorceauJoue& m) {
                           for (const std::uint8_t g : {geste::break_, geste::roulement, geste::reverbe, geste::infini}) doser(m, g, 0);
                       }}});
}
