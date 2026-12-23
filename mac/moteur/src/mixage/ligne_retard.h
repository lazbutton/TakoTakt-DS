// TakoTakt Atelier : une ligne à retard, pour que tout ce qui part ensemble s'entende ensemble.
//
// Chaque piste retarde du filtre de retour de ses voix et de ses effets (un Limiteur : 13,8 ms) ; la console
// DS, de son avance. La tranche la plus en retard donne le ton, les autres passent par une ligne. Le retard
// est un nombre entier de trames : la sortie est l'entrée, au bit près. Quand il change (un effet posé en
// jouant), le son passe de l'ancien au nouveau en 5 ms, en S (fondu.h).
#pragma once

#include <algorithm>
#include <cstddef>
#include <cstring>
#include <vector>

#include "mixage/fondu.h"
#include "noyau/bloc.h"

namespace atelier::mixage {

class LigneRetard {
public:
    // Hors du fil du son. « retard_max » : au-delà, le retard s'arrête là.
    void preparer(int canaux, int retard_max, double frequence) {
        canaux_ = canaux;
        taille_ = 1;
        while (taille_ < static_cast<std::size_t>(retard_max + TOUR)) taille_ *= 2;
        t_.assign(taille_ * static_cast<std::size_t>(canaux), 0.0);
        max_ = retard_max;
        pas_ = 1 / (0.005 * frequence);
        ecrit_ = 0;
        retard_ = avant_ = cible_ = 0;
        fondu_ = 1;
        neuve_ = true;
    }
    // Rien de ce qui y attend n'en sortira.
    void vider() noexcept [[clang::nonblocking]] { std::fill(t_.begin(), t_.end(), 0.0); }
    // Le retard à suivre, dès le prochain passage.
    void viser(int retard) noexcept [[clang::nonblocking]] { cible_ = std::clamp(retard, 0, max_); }
    int retard() const noexcept [[clang::nonblocking]] { return cible_; }

    // Retarde sur place n trames (TOUR au plus) de chaque canal.
    void passer(double* const* canaux, int n) noexcept [[clang::nonblocking]] {
        if (cible_ != retard_ && (neuve_ || fondu_ >= 1)) {
            avant_ = retard_;
            retard_ = cible_;
            fondu_ = neuve_ ? 1 : 0;        // rien n'est encore passé : pas de fondu
        }
        neuve_ = false;
        const double debut = fondu_;
        for (int c = 0; c < canaux_; c++) {
            double* v = canaux[c];
            double* t = &t_[static_cast<std::size_t>(c) * taille_];
            copier(t, ecrit_, v, n, true);
            if (retard_ == 0 && debut >= 1) continue;
            copier(t, ecrit_ - static_cast<std::size_t>(retard_), v, n, false);
            if (debut >= 1) continue;
            double ancien[TOUR];
            copier(t, ecrit_ - static_cast<std::size_t>(avant_), ancien, n, false);
            double f = debut;
            for (int i = 0; i < n; i++) {
                f = std::min(1.0, f + pas_);
                v[i] = ancien[i] + doux(f) * (v[i] - ancien[i]);
            }
        }
        if (debut < 1) fondu_ = std::min(1.0, debut + n * pas_);
        ecrit_ += static_cast<std::size_t>(n);
    }

private:
    // n trames entre la ligne, à partir de cette place, et « v » ; en deux morceaux au tour du tampon.
    void copier(double* t, std::size_t place, double* v, int n, bool ecrire) const noexcept [[clang::nonblocking]] {
        const std::size_t p = place & (taille_ - 1), un = std::min(static_cast<std::size_t>(n), taille_ - p), deux = static_cast<std::size_t>(n) - un;
        if (ecrire) {
            std::memcpy(t + p, v, un * sizeof(double));
            std::memcpy(t, v + un, deux * sizeof(double));
        } else {
            std::memcpy(v, t + p, un * sizeof(double));
            std::memcpy(v + un, t, deux * sizeof(double));
        }
    }

    std::vector<double> t_;
    std::size_t taille_ = 1, ecrit_ = 0;
    int canaux_ = 0, max_ = 0;
    int retard_ = 0, avant_ = 0, cible_ = 0;
    double fondu_ = 1, pas_ = 1;            // de 0 (l'ancien retard) à 1
    bool neuve_ = true;
};

}  // namespace atelier::mixage
