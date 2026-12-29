// TakoTakt Atelier : la grille des modulations (voir grille.h).
#include "noyau/grille.h"

#include <algorithm>
#include <atomic>
#include <cmath>
#include <cstdint>

#include "noyau/ports.h"
#include "voix/modulation/fil.h"

namespace atelier {

namespace {
// De combien la coupure d'un filtre sort de sa course quand un fil la mène : dix octaves de chaque côté,
// plus que toute la course du LFO de la DS.
constexpr double COUPURE_AU_DELA_BAS = 1.0 / 1024, COUPURE_AU_DELA_HAUT = 1024;
}  // namespace

PlanGrille* compiler_grille(const FilPose fils[FILS], int tranche, const std::uint8_t sortes[RANGS_D_EFFET]) {
    static std::atomic<std::uint64_t> dernier{0};
    auto* plan = new PlanGrille();
    plan->numero = ++dernier;
    struct Vise {
        int port;
        bool de_voix;
        const reg::Reglage* r;
        std::uint16_t place;
        std::uint8_t source;
    };
    Vise vises[FILS];
    int nb = 0;
    for (int place = 0; place < FILS; place++) {
        const FilPose& f = fils[place];
        if (f.source >= SOURCES) continue;
        const reg::Reglage* r = reg::trouver(f.cible_id);
        if (r == nullptr || !r->se_module || !reg::adresse_valide(*r, static_cast<std::uint8_t>(tranche), f.cible_rang)) continue;
        const int port = ports::de(*r, f.cible_rang);
        if (port < 0) continue;
        // Un réglage d'effet : seulement si l'emplacement porte bien cet effet.
        if (r->portee == reg::Portee::effet && (r->code >> 8) != reg::code_module::emplacement &&
            sortes[f.cible_rang] != (r->code >> 8))
            continue;
        vises[nb++] = {port, r->portee == reg::Portee::son, r, static_cast<std::uint16_t>(place), f.source};
    }
    // Par réglage visé, dans l'ordre des places : le même projet donne le même plan.
    std::stable_sort(vises, vises + nb, [](const Vise& a, const Vise& b) { return a.port < b.port; });
    for (int i = 0; i < nb;) {
        int j = i;
        while (j < nb && vises[j].port == vises[i].port) j++;
        const Vise& v = vises[i];
        PlanGrille::Cible* liste = v.de_voix ? plan->voix : plan->piste;
        int& compte = v.de_voix ? plan->nb_voix : plan->nb_piste;
        if (compte >= PlanGrille::CIBLES_MAX) {
            plan->perdus += j - i;
            i = j;
            continue;
        }
        PlanGrille::Cible& c = liste[compte++];
        c.port = v.port;
        c.reglage = v.r;
        c.min = v.r->min;
        c.max = v.r->max;
        if (v.r->etendue_mod > 0) {
            // Une hauteur : la modulation la sort de la course de sa cellule, c'est voulu.
            c.loi = PlanGrille::Loi::ajoute;
            c.etendue = v.r->etendue_mod;
            c.min -= c.etendue;
            c.max += c.etendue;
        } else if (v.r->courbe == reg::Courbe::lin) {
            c.loi = PlanGrille::Loi::ajoute;
            c.etendue = v.r->max - v.r->min;
        } else if (v.r->courbe == reg::Courbe::exp && v.r->min > 0 && v.r->plancher <= 0) {
            c.loi = PlanGrille::Loi::multiplie;
            c.etendue = std::log(v.r->max / v.r->min);
        } else {
            c.loi = PlanGrille::Loi::jauge;
        }
        c.plancher = c.min;
        c.plafond = c.max;
        if (v.r->code == reg::id::filtre1_coupure || v.r->code == reg::id::filtre2_coupure) {
            // La console borne la somme de ce qui mène sa coupure (le LFO, l'enveloppe, le clavier, la
            // vélocité) ; bornée ici, avant les trois derniers, une coupure menée par le LFO au bout de sa
            // course ne reviendrait pas avec l'enveloppe. Un filtre d'un autre type la ramène dans sa course.
            c.plancher = c.min * COUPURE_AU_DELA_BAS;
            c.plafond = c.max * COUPURE_AU_DELA_HAUT;
        }
        c.premier = plan->nb_liens;
        for (int k = i; k < j; k++) {
            plan->liens[plan->nb_liens++] = {vises[k].place, vises[k].source};
            plan->sources |= 1u << vises[k].source;
        }
        c.nombre = plan->nb_liens - c.premier;
        i = j;
    }
    if (plan->nb_liens == 0 && plan->perdus == 0) {
        delete plan;
        return nullptr;
    }
    return plan;
}

void mener(const PlanGrille& plan, const PlanGrille::Cible& cible, const ReglagesFil* fils, const double* const* sources,
           const double* base, int n, double* sortie) noexcept [[clang::nonblocking]] {
    double m[LOT_MAX] = {};
    for (int k = cible.premier; k < cible.premier + cible.nombre; k++) {
        const PlanGrille::Lien& lien = plan.liens[k];
        const double* s = sources[lien.source];
        if (s == nullptr) continue;
        const ReglagesFil& fil = fils[lien.place];
        for (int i = 0; i < n; i++) m[i] += modulation::doser(fil, lien.source, s[i]);
    }
    switch (cible.loi) {
        case PlanGrille::Loi::ajoute:
            for (int i = 0; i < n; i++) sortie[i] = std::clamp(base[i] + m[i] * cible.etendue, cible.plancher, cible.plafond);
            break;
        case PlanGrille::Loi::multiplie:
            for (int i = 0; i < n; i++) sortie[i] = std::clamp(base[i] * std::exp(m[i] * cible.etendue), cible.plancher, cible.plafond);
            break;
        case PlanGrille::Loi::jauge:
            for (int i = 0; i < n; i++)
                sortie[i] = reg::de_norme(*cible.reglage, std::clamp(reg::vers_norme(*cible.reglage, base[i]) + m[i], 0.0, 1.0));
            break;
    }
}

}  // namespace atelier
