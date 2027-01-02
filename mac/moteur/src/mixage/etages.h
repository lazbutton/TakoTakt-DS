// TakoTakt Atelier : le niveau le long de la chaîne d'une tranche, de ses voix à son dernier effet, avant son fader : où le
// son monte, où il sature (niveaux_etages, S812). Rien ne s'en calcule tant que l'écran ne regarde pas cette tranche.
//
// Les voix s'y mesurent ensemble, et à la fréquence haute : c'est leur somme qui entre dans les effets. Une note qui s'éteint y
// compte encore de tout le niveau de ses oscillateurs, tant que sa voix n'est pas rendue.
#pragma once

#include <algorithm>
#include <cmath>
#include <cstddef>
#include <cstdint>
#include <vector>

#include "mixage/fader.h"
#include "noyau/bloc.h"

namespace atelier::mixage {

// Une crête de −1 à 1, une moyenne des carrés : ce que vaut un lot.
struct NiveauDuLot {
    double crete[2] = {0, 0};
    double carres[2] = {0, 0};
    void lire(const double* gauche, const double* droite, int n) noexcept [[clang::nonblocking]] {
        const double* cotes[2] = {gauche, droite};
        for (int c = 0; c < 2; c++) {
            double haut = 0, somme = 0;
            for (int i = 0; i < n; i++) {
                haut = std::max(haut, std::fabs(cotes[c][i]));
                somme += cotes[c][i] * cotes[c][i];
            }
            // Ce qui n'est pas du son n'a pas de niveau : le garde-fou de la tranche l'efface (noyau/garde.h).
            const bool son = std::isfinite(somme) && n > 0;
            crete[c] = son ? haut : 0;
            carres[c] = son ? somme / n : 0;
        }
    }
};

// Ce que rendent les voix d'une piste pendant un lot, toutes ensemble : après leurs oscillateurs, après leurs filtres.
struct NiveauxDesVoix {
    NiveauDuLot melange, filtres;
};

// Leur somme, le temps d'un lot, à la fréquence haute.
class SommeDesVoix {
public:
    SommeDesVoix() : v_(4 * static_cast<std::size_t>(HAUT_MAX), 0.0) {}
    void vider(int nh) noexcept [[clang::nonblocking]] {
        for (int c = 0; c < 4; c++) std::fill_n(canal(c), nh, 0.0);
    }
    void melange(const double* g, const double* d, int nh) noexcept [[clang::nonblocking]] { ajouter(0, g, d, nh); }
    void filtres(const double* g, const double* d, int nh) noexcept [[clang::nonblocking]] { ajouter(2, g, d, nh); }
    void mesurer(NiveauxDesVoix& n, int nh) noexcept [[clang::nonblocking]] {
        n.melange.lire(canal(0), canal(1), nh);
        n.filtres.lire(canal(2), canal(3), nh);
    }

private:
    double* canal(int c) noexcept [[clang::nonblocking]] { return v_.data() + c * HAUT_MAX; }
    void ajouter(int c, const double* g, const double* d, int nh) noexcept [[clang::nonblocking]] {
        double *vg = canal(c), *vd = canal(c + 1);
        for (int i = 0; i < nh; i++) {
            vg[i] += g[i];
            vd[i] += d[i];
        }
    }
    std::vector<double> v_;
};

// La chaîne d'une tranche pendant un lot, puis pendant un relevé.
struct NiveauxDesEffets {
    NiveauDuLot entree;                 // ce qui entre dans sa chaîne
    NiveauDuLot effets[EMPLACEMENTS];   // après chaque emplacement ; un vide : ce qui y entre
};

struct NiveauxDesEtages {
    Niveaux melange, filtres, entree;
    Niveaux effets[EMPLACEMENTS];

    void ajouter(const NiveauxDesVoix& voix, const NiveauxDesEffets& chaine, int n) noexcept [[clang::nonblocking]] {
        compter(melange, voix.melange, n);
        compter(filtres, voix.filtres, n);
        compter(entree, chaine.entree, n);
        for (int e = 0; e < EMPLACEMENTS; e++) compter(effets[e], chaine.effets[e], n);
    }
    // Un autre relevé, à la suite.
    void suivre(const NiveauxDesEtages& r) noexcept {
        suivre(melange, r.melange);
        suivre(filtres, r.filtres);
        suivre(entree, r.entree);
        for (int e = 0; e < EMPLACEMENTS; e++) suivre(effets[e], r.effets[e]);
    }

private:
    static void compter(Niveaux& s, const NiveauDuLot& l, int n) noexcept [[clang::nonblocking]] {
        for (int c = 0; c < 2; c++) {
            s.crete[c] = std::max(s.crete[c], l.crete[c]);
            s.energie[c] += l.carres[c] * n;
        }
        s.trames += static_cast<std::uint64_t>(n);
    }
    static void suivre(Niveaux& s, const Niveaux& r) noexcept {
        for (int c = 0; c < 2; c++) {
            s.crete[c] = std::max(s.crete[c], r.crete[c]);
            s.energie[c] += r.energie[c];
        }
        s.trames += r.trames;
    }
};

}  // namespace atelier::mixage
