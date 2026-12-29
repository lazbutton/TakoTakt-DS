// TakoTakt Atelier : mener les sources aux réglages, avec tout ce que règle un fil. Le plan des fils est
// celui de noyau/grille.h ; ici, chaque fil a un état par voix, qui permet :
//   - de lisser ce qu'il apporte (fil.lissage) ;
//   - de glisser quand on tourne sa quantité, son décalage, ses bornes : rien d'autre ne lisse les
//     réglages d'un fil, qui ne passent pas par la table ;
//   - de rattraper en 5 ms le saut d'une source quand une voix reprend une autre note (Mono).
#pragma once

#include <cstddef>
#include <cstdint>
#include <vector>

#include "noyau/grille.h"
#include "noyau/modules.h"
#include "voix/modulation/courbe.h"

namespace atelier::modulation {

// Ce qu'un fil garde d'un lot à l'autre.
struct EtatFil {
    double gain = 0, decalage = 0, minimum = 0, maximum = 1;    // les réglages du fil, tels qu'il les entend
    double derniere = 0;                // ce qu'il apportait à la dernière trame, avant son lissage
    double ecart = 0;                   // le saut à rattraper
    Lisseur lisse;
    double lissage_vu = -1, part = 1;
    std::uint32_t note = 0;             // la note pour laquelle il a commencé
    int reste = 0;                      // trames du rattrapage qui restent
    bool absente = false;               // sa source ne disait rien au lot d'avant
};

// Les états de tous les fils d'une voix (ou d'une piste, qui n'appelle jamais attaquer).
class EtatsFils {
public:
    EtatsFils() : etats_(FILS) {}

    // Une note commence sur la voix.
    void attaquer(const DebutNote& note) noexcept [[clang::nonblocking]] {
        if (note.liee) return;
        if (note.reprise) {
            reprise_ = true;
        } else {
            note_++;
            neuve_ = true;
        }
    }
    // Un réglage mené dont une source se sert (la vitesse d'un LFO) garde les valeurs du lot d'avant : au
    // premier lot d'une note, celles du réglage lui-même. À appeler avant de calculer les sources.
    void amorcer(const PlanGrille& plan, const double* const* reglages, double* menes) const noexcept [[clang::nonblocking]];
    // Un « pas un nombre » est passé par une source : les fils qui le gardent repartent.
    void assainir() noexcept [[clang::nonblocking]];
    // Le lot est mené.
    void fini() noexcept [[clang::nonblocking]] { neuve_ = reprise_ = false; }

private:
    friend void mener(const PlanGrille&, const PlanGrille::Cible&, const ReglagesFil*, const double* const*, const double*, const Lot&, EtatsFils&, double*) noexcept
        [[clang::nonblocking]];

    std::vector<EtatFil> etats_;        // par place de fil
    std::uint32_t note_ = 1;
    bool neuve_ = true, reprise_ = false;
};

// Les valeurs que la grille mène : LOT_MAX par réglage visé, rangées comme les cibles du plan. Elles restent d'un lot à
// l'autre, et certains les lisent avant qu'elles soient refaites : la batterie, dont les frappes sont aussi des sources,
// et le LFO d'une voix dont un fil mène la vitesse. Un autre plan range ses cibles autrement (un fil de plus au
// milieu, toutes les suivantes glissent d'un rang) : chaque valeur y suit donc son réglage. Sans cela, un fût lisait
// pendant un lot celle d'un autre : 3 400 (des hertz) pour un hasard de 100 % au plus, et la racine d'un nombre
// négatif, que les effets de la piste et le général gardaient pour toujours (S49).
class Menes {
public:
    Menes() : valeurs_(static_cast<std::size_t>(PlanGrille::CIBLES_MAX) * LOT_MAX, 0.0) {}

    double* place(int k) noexcept [[clang::nonblocking]] { return &valeurs_[static_cast<std::size_t>(k) * LOT_MAX]; }
    double* tout() noexcept [[clang::nonblocking]] { return valeurs_.data(); }
    // Combien de réglages ont ici leur place, et lesquels (leur port), depuis le dernier rangement.
    int nombre() const noexcept [[clang::nonblocking]] { return nombre_; }
    int port(int k) const noexcept [[clang::nonblocking]] { return ports_[k]; }
    // Le plan a changé : ces cibles-là, dans cet ordre (celui de leurs ports). Un réglage déjà mené garde ses valeurs ; un
    // autre prend celles qu'il a sans la grille, « base[port] » : n par lot, et un fil qu'on pose part de là.
    // « ou » : le port de chacune, dans n'importe quel ordre, quand ce n'est pas celui du plan (un effet qui se range).
    void ranger(const PlanGrille::Cible* cibles, int nombre, const double* const* base, int n, const int* ou = nullptr) noexcept [[clang::nonblocking]];

private:
    std::vector<double> valeurs_;
    int ports_[PlanGrille::CIBLES_MAX] = {};
    int nombre_ = 0;
};

// Les lot.n valeurs d'un réglage mené : « base », sa valeur dans la table, et ses fils. La fin de
// « sortie » (jusqu'à LOT_MAX) garde la dernière, pour une source qui la lirait au lot suivant. Une source
// absente (sources[numéro] nul : aucune voix ne sonne) tient sa dernière valeur.
void mener(const PlanGrille& plan, const PlanGrille::Cible& cible, const ReglagesFil* fils, const double* const* sources, const double* base,
           const Lot& lot, EtatsFils& etats, double* sortie) noexcept [[clang::nonblocking]];

// Tous les réglages que la grille mène dans une voix : menes[k × LOT_MAX] pour plan.voix[k].
inline void mener_voix(const PlanGrille& plan, const ReglagesFil* fils, const double* const* sources, const Lot& lot, EtatsFils& etats, double* menes) noexcept
    [[clang::nonblocking]] {
    for (int k = 0; k < plan.nb_voix; k++) mener(plan, plan.voix[k], fils, sources, lot.r[plan.voix[k].port], lot, etats, menes + k * LOT_MAX);
    etats.fini();
}

}  // namespace atelier::modulation
