// TakoTakt Atelier : un effet du live qui a besoin de ce qui vient de passer. Le Gel retient l'instant d'avant le geste,
// les Grains relisent la dernière seconde ; mais au repos aucun effet ne tourne, et celui qu'on réveille n'a rien entendu.
// Le Souvenir garde donc toujours la dernière seconde (deux copies par trame : cela ne se mesure pas), et la fait
// entendre à son effet d'un trait, au premier lot après le geste.
//
// Il lui donne aussi le vrai son d'entrée. L'emplacement (effets/chaine.h) fait entrer le son en 5 ms dans un effet
// qu'il pose : dans la mémoire du Gel, ce serait un trou au beau milieu de ce qu'il tient.
#pragma once

#include <algorithm>
#include <cmath>
#include <cstddef>
#include <memory>
#include <utility>
#include <vector>

#include "effets/couleur/filtres.h"
#include "live/valeurs.h"
#include "noyau/modules.h"

namespace atelier::live {

class Souvenir final : public Effet {
public:
    static constexpr double DUREE_S = 1;

    // « avant » : ses réglages pendant qu'il rattrape, choisis pour ne rien coûter.
    Souvenir(std::unique_ptr<Effet> effet, Valeurs avant) : effet_(std::move(effet)), avant_(std::move(avant)) {}

    // Ce qu'il rattrape, en secondes. À dire avant le geste.
    void remonter(double secondes) noexcept [[clang::nonblocking]] { remonte_s_ = std::min(secondes, DUREE_S); }
    // Chaque lot, au repos aussi, avant traiter() : le son qui arrive à sa place.
    void entendre(const double* gauche, const double* droite, int n) noexcept [[clang::nonblocking]] {
        for (int i = 0; i < n; i++) ligne_[(ecrit_ + static_cast<std::size_t>(i)) & masque_] = effets::couleur::paire(gauche[i], droite[i]);
        ecrit_ += static_cast<std::size_t>(n);
        sues_ = std::min(sues_ + static_cast<std::size_t>(n), masque_ + 1);
    }
    // Ce qui venait d'ailleurs ne compte plus : d'autres pistes visées, un temps où personne n'écoutait (S513).
    void oublier() noexcept [[clang::nonblocking]] { sues_ = 0; }
    // Ce qui n'est pas du son (noyau/garde.h) s'en va ; le reste sert encore.
    void assainir() noexcept [[clang::nonblocking]] {
        for (effets::couleur::Paire& x : ligne_)
            if (!(std::fabs(x[0]) + std::fabs(x[1]) < DEMESURE)) x = effets::couleur::Paire{};
    }

    void preparer(const Contexte& ctx) override {
        frequence_ = ctx.frequence;
        std::size_t taille = 1;
        while (static_cast<double>(taille) < DUREE_S * ctx.frequence + 2 * LOT_MAX) taille *= 2;
        ligne_.assign(taille, effets::couleur::Paire{});
        masque_ = taille - 1;
        ecrit_ = sues_ = 0;
        neuf_ = true;
        effet_->preparer(ctx);
    }
    void vider() noexcept [[clang::nonblocking]] override {
        effet_->vider();
        neuf_ = true;
    }
    int retard() const noexcept [[clang::nonblocking]] override { return effet_->retard(); }

    void traiter(const Lot& lot, double* gauche, double* droite) noexcept [[clang::nonblocking]] override {
        if (neuf_) {
            neuf_ = false;
            Lot le = lot;
            le.r = avant_.vue();
            le.n = LOT_MAX;
            double g[LOT_MAX], d[LOT_MAX];
            // Des lots pleins, jusqu'à la première trame de celui-ci.
            for (int reste = static_cast<int>(remonte_s_ * frequence_) / LOT_MAX * LOT_MAX; reste > 0; reste -= LOT_MAX) {
                lire(lot.n + reste, LOT_MAX, g, d);
                effet_->traiter(le, g, d);
            }
        }
        lire(lot.n, lot.n, gauche, droite);
        effet_->traiter(lot, gauche, droite);
    }

private:
    static constexpr double DEMESURE = 1e6;         // 120 dB : comme la ligne d'un emplacement

    // n trames, la première « age » trames avant la prochaine à venir.
    void lire(int age, int n, double* gauche, double* droite) const noexcept [[clang::nonblocking]] {
        const std::size_t debut = ecrit_ - static_cast<std::size_t>(age);
        for (int i = 0; i < n; i++) {
            // Plus vieux que ce qu'on sait : du silence.
            const bool su = static_cast<std::size_t>(age - i) <= sues_;
            const effets::couleur::Paire x = su ? ligne_[(debut + static_cast<std::size_t>(i)) & masque_] : effets::couleur::Paire{};
            gauche[i] = x[0];
            droite[i] = x[1];
        }
    }

    std::unique_ptr<Effet> effet_;
    Valeurs avant_;
    std::vector<effets::couleur::Paire> ligne_;
    std::size_t masque_ = 0, ecrit_ = 0, sues_ = 0;
    double frequence_ = 48000, remonte_s_ = DUREE_S;
    bool neuf_ = true;
};

}  // namespace atelier::live
