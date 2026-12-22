// TakoTakt Atelier : passer d'un calcul à un autre sans clic. Un « chemin » est tout ce qui dépend d'un
// choix (le genre d'une saturation, la qualité, le type d'un filtre) : le changer d'un coup claquerait. Il
// y en a deux : quand le choix change, le second se prépare en silence le temps d'emplir ses filtres, puis
// prend la place du premier en 10 ms. Un choix qui change encore pendant ce temps attend la fin.
//
// Un chemin C a : C::Recette (comparable), C::Entrees, preparer(ctx), chauffe() (les trames qu'il lui faut
// pour ne plus rien devoir à son départ), prendre(recette) (repart de rien) et rendre(entrées, n, g, d).
#pragma once

#include <algorithm>
#include <memory>

#include "effets/couleur/filtres.h"

namespace atelier::effets::couleur {

template <class C>
class Relais {
public:
    void preparer(const Contexte& ctx) {
        for (auto& c : c_) {
            c = std::make_unique<C>();
            c->preparer(ctx);
        }
        pas_ = 1 / (FONDU_CHOIX_S * ctx.frequence);
        vider();
    }
    void vider() noexcept [[clang::nonblocking]] {
        neuf_ = true;
        passe_ = false;
    }
    const C& chemin() const noexcept { return *c_[0]; }

    // Les entrées peuvent être « gauche » et « droite » elles-mêmes.
    void traiter(const typename C::Recette& veut, const typename C::Entrees& e, int n, double* gauche, double* droite) noexcept [[clang::nonblocking]] {
        if (neuf_) {
            neuf_ = false;
            recette_ = veut;
            c_[actif_]->prendre(veut);
        }
        if (!passe_ && !(veut == recette_)) {
            passe_ = true;
            recette_ = veut;
            c_[1 - actif_]->prendre(veut);
            chauffe_ = c_[1 - actif_]->chauffe();
            fondu_ = 0;
        }
        if (!passe_) {
            c_[actif_]->rendre(e, n, gauche, droite);
            return;
        }
        double ag[LOT_MAX], ad[LOT_MAX], bg[LOT_MAX], bd[LOT_MAX];
        c_[actif_]->rendre(e, n, ag, ad);
        c_[1 - actif_]->rendre(e, n, bg, bd);
        for (int i = 0; i < n; i++) {
            if (chauffe_ > 0) chauffe_--;
            else fondu_ = std::min(1.0, fondu_ + pas_);
            gauche[i] = ag[i] + fondu_ * (bg[i] - ag[i]);
            droite[i] = ad[i] + fondu_ * (bd[i] - ad[i]);
        }
        if (fondu_ >= 1) {
            actif_ = 1 - actif_;
            passe_ = false;
        }
    }

private:
    std::unique_ptr<C> c_[2];
    typename C::Recette recette_{};
    int actif_ = 0, chauffe_ = 0;
    bool neuf_ = true, passe_ = false;
    double fondu_ = 0, pas_ = 0;
};

}  // namespace atelier::effets::couleur
