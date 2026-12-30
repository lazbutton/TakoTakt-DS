// TakoTakt Atelier : les sons de la DS rejoués tels quels. Le calcul est celui du cœur, échantillon pour
// échantillon ; ce qui sort du moteur est ce son, rééchantillonné ; son niveau est celui de la console.
#include <cstring>
#include <memory>

extern "C" {
#include <batterie.h>
#include <synthe.h>
}
#include <fabrique.h>

#include "batterie/outils_batterie.h"
#include "ds/reechantillonneur.h"

using namespace atelier;
using namespace atelier::banc;
using batterie::CalculDs;
using batterie::SonDs;

namespace {

std::vector<std::int16_t> du_coeur(const SonDs& s) {
    std::vector<std::int16_t> v(BATTERIE_MAX);
    const std::uint8_t r[NB_SONS_FUT] = {static_cast<std::uint8_t>(s.accord), static_cast<std::uint8_t>(s.declin), static_cast<std::uint8_t>(s.timbre), 100};
    v.resize(static_cast<std::size_t>(batterie_calculer(s.famille, s.modele, r, v.data(), nullptr)));
    return v;
}

std::vector<std::int16_t> d_ici(const SonDs& s, int morceau) {
    std::vector<std::int16_t> v(batterie::SON_DS_MAX);
    CalculDs c;
    c.commencer(s, v.data());
    while (!c.avancer(morceau)) {}
    v.resize(static_cast<std::size_t>(c.longueur()));
    return v;
}

}  // namespace

ESSAI(batterie_ds_echantillon_pour_echantillon) {
    static_assert(BATTERIE_MAX == batterie::SON_DS_MAX && FREQ_ECH == batterie::FREQ_CALCUL_DS && NB_MODELES_FUT == batterie::MODELES_DS);
    for (int f = 0; f < NB_FUTS; f++) VERIFIER(nb_modeles_fut(f) == batterie::modeles_ds(f) && FAB_PREMIER[f] == batterie::premiere_recette(f));
    // La console remplit la table de sinus du cœur.
    ds::ConsoleDS console;
    Hasard h(13);
    int compares = 0, faux = 0;
    for (int f = 0; f < NB_FUTS; f++)
        for (int m = 0; m < nb_modeles_fut(f); m++)
            for (int k = 0; k < 40; k++) {
                SonDs s{f, m, 64, 64, 64};
                auto tirer = [&] { return static_cast<int>(h.suivant() % 128); };
                // Les bouts de course de chaque réglage, puis au hasard.
                if (k < 8) s = {f, m, (k & 1) * 127, (k & 2) * 127 / 2, (k & 4) * 127 / 4};
                else if (k > 8) s = {f, m, tirer(), tirer(), tirer()};
                // Par morceaux de toutes tailles : le même son.
                const auto a = du_coeur(s), b = d_ici(s, k % 3 == 0 ? 1 + k * 37 : 60000);
                compares++;
                if (a != b) faux++;
            }
    VERIFIER(compares == (nb_modeles_fut(0) + nb_modeles_fut(1) + nb_modeles_fut(2)) * 40 && faux == 0);
}

ESSAI(batterie_ds_rejoue_le_son_du_coeur) {
    // Ce qui sort du moteur, contre le son du cœur passé par le rééchantillonneur de la console.
    ds::ConsoleDS console;
    Plateau p;
    const int retard = Etabli().moteur().retard();
    std::vector<SonDs> tous;
    for (int f = 0; f < NB_FUTS; f++)
        for (int m = 0; m < nb_modeles_fut(f); m++) tous.push_back({f, m, 50, 70, 64});
    for (const SonDs& s : tous) {
        const auto brut = du_coeur(s);
        std::vector<std::int16_t> stereo(2 * (brut.size() + 400), 0);
        for (std::size_t i = 0; i < brut.size(); i++) stereo[2 * i] = stereo[2 * i + 1] = brut[i];
        ds::Reechantillonneur r(48000);
        Signal g(r.sorties_au_plus(stereo.size() / 2)), d(g.size());
        g.resize(r.passer(stereo.data(), stereo.size() / 2, g.data(), d.data()));
        // Le gain de la console : vélocité 100, volume 110, le général à 100.
        const double gain = ((100 * (110 * 110 / 63)) >> 8) / 64.0 * 200 / 512;
        for (double& x : g) x *= gain;
        const Son son = p.frappe(s.famille, tel_quel(s.modele, {50, 70, 64, 110}), static_cast<double>(g.size()) / 48000);
        Signal ici(son.g.begin() + retard, son.g.end());
        g.resize(ici.size());
        const double nul = nul_db(g, ici);
        g.erase(g.begin(), g.begin() + 144);
        ici.erase(ici.begin(), ici.begin() + 144);
        const double suite = nul_db(g, ici);
        std::printf("    %-14s reste %.1f dB, %.1f après 3 ms\n", nom_de(s.famille, s.modele).c_str(), nul, suite);
        // (Le filtre n'a pas le même passé aux trois premières millisecondes : un charley de trente en souffre le plus.)
        VERIFIER(nul < -25 && suite < -110);
        VERIFIER(son.g == son.d);
    }
}

ESSAI(batterie_ds_au_niveau_de_la_console) {
    // La même frappe par la console, son volume général à 100 : le même niveau.
    ds::ConsoleDS console;
    std::vector<std::int16_t> bloc(2 * ds::BLOC_DS);
    for (int f = 0; f < 3; f++) {
        while (!console.au_repos()) console.rendre(bloc.data());
        console.frapper(f, 100);
        Signal s;
        for (int k = 0; k < 700; k++) {
            console.rendre(bloc.data());
            for (int i = 0; i < ds::BLOC_DS; i++) s.push_back(bloc[static_cast<std::size_t>(2 * i)] / 32768.0);
        }
        const Son ici = frappe(f, tel_quel(0, batterie::reglages_ds_neufs(f)), 0.8);
        const double console_db = energie_db(s) - 10 * std::log10(ds::FREQUENCE_DS), ici_db = energie_db(ici.g) - 10 * std::log10(48000);
        // Le charley a de quoi entre 15 et 16,4 kHz, où le rééchantillonnage descend.
        VERIFIER_PROCHE(ici_db, console_db, 0.3);
    }
}
