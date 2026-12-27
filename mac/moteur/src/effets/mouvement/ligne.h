// TakoTakt Atelier : une ligne à retard dont le retard bouge sans cesse. Le cœur du Chorus, du Flanger, du
// Vibrato et du Rotatif.
//
// Le retard tombe entre deux échantillons : lire le plus proche, ou tirer une droite entre les deux, fait un
// souffle qui suit le mouvement. Ici, la lecture passe par un sinus cardinal de seize points sous une
// fenêtre de Kaiser, et la ligne tourne à deux fois la fréquence de la carte (facteur_ligne) : jusqu'à
// 20 kHz, l'erreur reste sous −120 dB. Le prix : jamais moins de RETARD_MIN échantillons de retard.
#pragma once

#include <algorithm>
#include <cmath>
#include <cstddef>
#include <cstring>
#include <vector>

#include "effets/couleur/filtres.h"
#include "noyau/bloc.h"

namespace atelier::effets::mouvement {

using couleur::paire;
using couleur::Paire;

// La fréquence des lignes : au moins 88,2 kHz.
inline constexpr int FACTEUR_LIGNE_MAX = 4;
constexpr int facteur_ligne(double frequence) noexcept { return frequence < 60000 ? 2 : 1; }

inline constexpr int POINTS = 16;
inline constexpr int PLACES = 512;              // les places de lecture entre deux échantillons ; entre deux places, une droite
inline constexpr double RETARD_MIN = POINTS / 2;

// Les poids de lecture : une rangée par place, de 0 à 1 compris. La table est faite à la première demande,
// hors du fil du son, puis ne change plus.
struct TablePoids {
    Paire rangs[PLACES + 1][POINTS / 2];
};
const TablePoids& table_poids();

// Les poids d'une lecture : ceux d'un retard, pour autant de lignes qu'on veut.
struct Poids {
    Paire p[POINTS / 2];
    int recul = 0;          // le premier des seize points, avant la prochaine place à écrire

    // « retard » en échantillons de la ligne, RETARD_MIN au moins, compté de l'échantillon qui va s'écrire.
    void viser(const TablePoids& t, double retard) noexcept [[clang::nonblocking]] {
        const int entier = static_cast<int>(retard);
        const double u = (1 - (retard - entier)) * PLACES;
        const int place = std::min(static_cast<int>(u), PLACES - 1);
        const double part = u - place;
        const Paire* a = t.rangs[place];
        const Paire* b = t.rangs[place + 1];
        for (int k = 0; k < POINTS / 2; k++) p[k] = a[k] + part * (b[k] - a[k]);
        recul = entier + POINTS / 2;
    }
};

class LigneMobile {
public:
    // « au_plus » : le plus long retard qu'on lui demandera, en échantillons.
    void preparer(double au_plus) {
        std::size_t taille = 64;
        while (static_cast<double>(taille) < au_plus + 2 * POINTS) taille *= 2;
        // Les premiers échantillons sont redits à la fin : une lecture ne se coupe jamais en deux.
        t_.assign(taille + POINTS, 0.0);
        masque_ = taille - 1;
        ou_ = 0;
    }
    void vider() noexcept [[clang::nonblocking]] {
        std::fill(t_.begin(), t_.end(), 0.0);
        ou_ = 0;
    }
    void ecrire(double v) noexcept [[clang::nonblocking]] {
        v = couleur::purger(v);
        t_[ou_] = v;
        if (ou_ < POINTS) t_[masque_ + 1 + ou_] = v;
        ou_ = (ou_ + 1) & masque_;
    }
    // À appeler avant d'écrire l'échantillon de cet instant.
    double lire(const Poids& w) const noexcept [[clang::nonblocking]] {
        const double* x = &t_[(ou_ - static_cast<std::size_t>(w.recul)) & masque_];
        Paire v[POINTS / 2];
        std::memcpy(v, x, sizeof v);
        const Paire a = v[0] * w.p[0] + v[1] * w.p[1], b = v[2] * w.p[2] + v[3] * w.p[3];
        const Paire c = v[4] * w.p[4] + v[5] * w.p[5], d = v[6] * w.p[6] + v[7] * w.p[7];
        const Paire s = (a + b) + (c + d);
        return s[0] + s[1];
    }

private:
    std::vector<double> t_;
    std::size_t masque_ = 0, ou_ = 0;
};

}  // namespace atelier::effets::mouvement
