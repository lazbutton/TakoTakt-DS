// TakoTakt Atelier : l'empreinte de chaque geste du live, prise, menée, tenue et rendue, l'étage seul puis le moteur entier.
// Rien ne s'y juge : ce qu'imprime ce banc se compare, ligne à ligne, à ce qu'imprimait le moteur d'avant un changement
// (atelier-essais --banc live_empreintes). Les mêmes lignes : les mêmes octets, geste par geste.
#include <cmath>
#include <cstddef>
#include <cstdint>
#include <cstdio>
#include <cstring>
#include <initializer_list>
#include <numbers>
#include <utility>
#include <vector>

#include "essai.h"
#include "lien/projet.h"
#include "lien/regie.h"
#include "live/outils_live.h"
#include "sequence/maquettes.h"

using namespace atelier;
using namespace atelier::essais;
using namespace atelier::essais_live;

namespace {

std::uint64_t empreinte(const std::vector<double>& g, const std::vector<double>& d) {
    std::uint64_t h = 1469598103934665603ull;
    for (const std::vector<double>* c : {&g, &d})
        for (const double x : *c) {
            std::uint64_t o = 0;
            std::memcpy(&o, &x, sizeof o);
            h = (h ^ o) * 1099511628211ull;
        }
    return h;
}

// Du bruit et un accord, toujours les mêmes : rien n'y est au repos.
banc::Son matiere(std::size_t n) {
    banc::Son s;
    Hasard a(11), b(23);
    double grave = 0;
    for (std::size_t i = 0; i < n; i++) {
        const double t = static_cast<double>(i) / 48000;
        grave = 0.2 * std::sin(2 * std::numbers::pi * 110 * t) + 0.15 * std::sin(2 * std::numbers::pi * 164.8 * t);
        const double coup = std::exp(-12 * (t - 0.25 * std::floor(4 * t)));
        s.g.push_back(grave + 0.25 * coup * a.signe());
        s.d.push_back(grave + 0.25 * coup * b.signe());
    }
    return s;
}

}  // namespace

BANC(live_empreintes) {
    const banc::Son entree = matiere(trames(0.5));
    // L'étage seul : pris à mi-course, mené jusqu'au bout, redescendu, rendu, repris, rendu.
    for (const std::uint8_t g : DE_L_ETAGE) {
        Etage e;
        banc::Son s = e.passer(entree, 333);
        for (const double dose : {0.5, 1.0, 0.2, 0.0, 0.8, 0.0, 0.0}) {
            e.live.doser(g, dose);
            ajouter(s, e.passer(entree, 333));
        }
        std::printf("    étage  %-10s %016llx\n", NOMS[g], static_cast<unsigned long long>(empreinte(s.g, s.d)));
    }
    // Tous ensemble.
    {
        Etage e;
        banc::Son s = e.passer(entree, 333);
        for (const std::uint8_t g : DE_L_ETAGE) {
            e.live.doser(g, 0.6);
            ajouter(s, e.passer(entree, 333));
        }
        for (const std::uint8_t g : DE_L_ETAGE) {
            e.live.doser(g, 0);
            ajouter(s, e.passer(entree, 333));
        }
        std::printf("    étage  %-10s %016llx\n", "tous", static_cast<unsigned long long>(empreinte(s.g, s.d)));
    }
    // Le moteur entier, par ses messages, sur le morceau des maquettes ; 12 : aucun geste.
    for (std::uint8_t g = 0; g <= 12; g++) {
        Regie r;
        r.dire(msg::ProjetDebut{});
        for (std::uint8_t t = 0; t < 5; t++) r.dire(msg::Reglage{t, 0, reg::id::piste_cote, 1});
        dire_les_maquettes([&r](std::uint8_t t, std::uint16_t rang, std::uint16_t i, double v) { r.dire(msg::Reglage{t, rang, i, v}); });
        r.dire(msg::ProjetFin{});
        r.rendre(4);
        r.dire(msg::Transport{1, 0});
        r.rendre(40);
        for (const float dose : {0.5f, 1.0f, 0.0f}) {
            if (g < 12) r.dire(msg::LiveDose{g, dose});
            r.rendre(60);
        }
        std::printf("    moteur %-10s %016llx\n", g < 12 ? NOMS[g] : "aucun", static_cast<unsigned long long>(empreinte(r.g, r.d)));
    }
}
