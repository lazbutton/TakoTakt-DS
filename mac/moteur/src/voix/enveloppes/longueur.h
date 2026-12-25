// TakoTakt Atelier : la longueur d'un son (ampli.longueur, « Decay »), telle que l'entend une voix. Ses enveloppes du
// volume et du filtre y multiplient leur déclin et leur relâche (enveloppe.cpp).
//
// Deux gestes la changent, et ils ne disent pas la même chose :
//   - le verrou d'un pas est pour la note de ce pas. Elle le garde quand il est rendu, même si sa queue passe par-dessus
//     les pas suivants ; et la queue des notes d'avant n'en sait rien ;
//   - la molette, la sienne ou celle d'une macro qui la mène, vaut pour tout ce qui sonne : qui la tourne l'entend.
// Une voix ne voit que des valeurs. Mais la table (noyau/table.h) mène une molette en 10 ms, trame par trame, et fait
// sauter un verrou : ce qui bouge plus vite qu'aucune molette ne le peut est un verrou, posé ou rendu.
#pragma once

#include <algorithm>
#include <cmath>
#include <cstdint>

#include "noyau/bloc.h"
#include "noyau/grille.h"
#include "noyau/ports.h"
#include "noyau/table.h"
#include "registre_gen.h"
#include "voix/modulation/fil.h"

namespace atelier::voix {

class Longueur {
public:
    Longueur() : port_(ports::piste(reg::id::ampli_longueur)), course_(etendue()) { std::fill_n(valeurs_, LOT_MAX, 1.0); }

    int port() const noexcept [[clang::nonblocking]] { return port_; }
    // Ce que lisent les enveloppes : LOT_MAX valeurs, toutes la même. Une par lot suffit : elle ne change que la pente
    // d'un segment, jamais la valeur où il en est.
    const double* valeurs() const noexcept [[clang::nonblocking]] { return valeurs_; }

    // Une note commence, ou la voix va liée à celle d'un autre pas : elle prend la longueur de cet instant.
    void attaquer() noexcept [[clang::nonblocking]] { neuve_ = true; }

    // Le plan des fils a changé : la cible qui la mène, s'il y en a une.
    void brancher(const PlanGrille* plan) noexcept [[clang::nonblocking]] {
        cible_ = -1;
        for (int k = 0; plan != nullptr && k < plan->nb_voix; k++)
            if (plan->voix[k].port == port_) cible_ = k;
    }

    // Au début de chaque lot, avant les enveloppes. « vue » : la longueur d'à présent, fils compris.
    void avancer(const Lot& lot, const PlanGrille* plan, const ReglagesFil* fils, double vue) noexcept [[clang::nonblocking]] {
        const std::uint32_t menent = macros_qui_menent(plan, fils);
        // Le plus long pas d'une molette qui va d'un bout à l'autre de sa course (Table::viser), à un rien près.
        const double pas = 1.001 / std::max(1, static_cast<int>(LISSAGE_S * lot.ctx->frequence));
        bool saute = false, bouge = false, siennes = true;
        for (int k = 0; k < ENTREES; k++) {
            const double* v = k == 0 ? lot.r[port_] : lot.bus[reg::source::macro1 + k - 1];
            if (k == 0 || (menent >> k & 1) != 0) {
                saute = saute || std::fabs(v[0] - vues_[k]) > pas * (k == 0 ? course_ : 1);
                bouge = bouge || v[0] != vues_[k] || v[lot.n - 1] != v[0];
                siennes = siennes && v[0] == siennes_[k];
            }
            vues_[k] = v[lot.n - 1];
        }
        const bool rendu = !suit_ && !neuve_ && siennes;
        // Sa note commence ; ou tout est revenu comme elle l'avait (le verrou d'une autre est rendu) ; ou on tourne.
        if (neuve_ || siennes || (bouge && !saute)) suit_ = true;
        else if (saute) suit_ = false;
        neuve_ = false;
        if (!suit_) return;
        std::copy_n(vues_, ENTREES, siennes_);
        // Menée par un fil, « vue » est celle du lot d'avant : quand le verrou d'une autre est rendu, elle le dit encore.
        if (!rendu && vue != valeurs_[0]) std::fill_n(valeurs_, LOT_MAX, vue);
    }

private:
    // Ce qu'un pas peut verrouiller et qui la change : le réglage, puis les macros.
    static constexpr int ENTREES = 1 + static_cast<int>(reg::nb::macros);

    static double etendue() {
        const reg::Reglage* r = reg::trouver(reg::id::ampli_longueur);
        return r->max - r->min;
    }

    // Les macros dont un fil vers la longueur se sert, comme source ou comme « via » : un bit par rang dans ENTREES.
    std::uint32_t macros_qui_menent(const PlanGrille* plan, const ReglagesFil* fils) const noexcept [[clang::nonblocking]] {
        if (plan == nullptr || cible_ < 0) return 0;
        std::uint32_t menent = 0;
        const auto noter = [&menent](std::uint8_t source) noexcept [[clang::nonblocking]] {
            const int m = source - reg::source::macro1;
            if (m >= 0 && m < ENTREES - 1) menent |= 2u << m;
        };
        const PlanGrille::Cible& c = plan->voix[cible_];
        for (int k = c.premier; k < c.premier + c.nombre; k++) {
            noter(plan->liens[k].source);
            noter(modulation::source_via(fils[plan->liens[k].place].via));
        }
        return menent;
    }

    int port_;
    double course_;
    int cible_ = -1;
    double valeurs_[LOT_MAX];
    bool neuve_ = true;
    bool suit_ = true;                  // elle suit sa piste ; sinon : le verrou d'une autre note y est, ou le sien n'y est plus
    double siennes_[ENTREES] = {};      // ce que valaient les entrées la dernière fois qu'elle les a suivies
    double vues_[ENTREES] = {};         // et à la dernière trame
};

}  // namespace atelier::voix
