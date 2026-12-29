// TakoTakt Atelier : la grille des modulations. Un fil mène une source à un réglage ; ici, ce que le
// fil du son en lit, et le calcul qui mène les sources aux réglages, à chaque trame.
//
// Les sources écrivent sur un bus (une valeur par trame). Pour chaque réglage visé, la grille part de
// sa valeur dans la table et y ajoute ce que donnent ses fils :
//   - un réglage à « etendue_mod » (une hauteur) : 100 % valent cette étendue, dans son unité ;
//   - un réglage à courbe exponentielle (une fréquence) : 100 % valent toute sa course, en octaves ;
//   - les autres : 100 % valent toute la course, sur la jauge.
// Ce qu'un fil fait de sa source (quantité, sens, courbe, bornes…) est dans voix/modulation/fil.h.
//
// Un réglage de l'instrument (portée « son ») est mené voix par voix ; les autres (un effet, la
// tranche) une fois par piste, avec les sources de la piste et celles de sa dernière voix.
#pragma once

#include <cstdint>

#include "noyau/bloc.h"
#include "registre_gen.h"

namespace atelier {

inline constexpr int FILS = 256;

// Les réglages d'un fil (fil.* du registre, au rang de sa place), dans leur unité.
struct ReglagesFil {
    double quantite = 0;        // %
    int courbe = 0, sens = 0, via = 0;
    double minimum = 0, maximum = 100, decalage = 0, lissage = 0;
};

// Un fil posé : sa source (reg::source::… ; 255 : la place est libre) et le réglage visé.
struct FilPose {
    std::uint8_t source = reg::source::aucune;
    std::uint16_t cible_rang = 0, cible_id = 0;
};

// Une source qui va de −1 à 1 (les autres vont de 0 à 1).
constexpr bool bipolaire(std::uint8_t source) noexcept {
    return source == reg::source::lfo1 || source == reg::source::lfo2 || source == reg::source::lfo3 ||
           source == reg::source::lfo4 || source == reg::source::note || source == reg::source::hasard;
}

// Les fils d'une piste, rangés par réglage visé. Fabriqué hors du fil du son (compiler_grille), lu par lui.
struct PlanGrille {
    static constexpr int CIBLES_MAX = 64;       // réglages menés, pour les voix et pour la piste

    enum class Loi : std::uint8_t { ajoute, multiplie, jauge };
    struct Lien {
        std::uint16_t place = 0;        // celle du fil : ses réglages sont à cette place
        std::uint8_t source = 0;
    };
    struct Cible {
        int port = 0;
        Loi loi = Loi::ajoute;
        double etendue = 0;             // ajoute : ce que valent 100 % ; multiplie : le logarithme de la course
        double min = 0, max = 0;        // sa course : ce que valent 0 et 100 % pour les bornes d'un fil
        // Jusqu'où ses fils peuvent le mener : sa course, sauf la coupure d'un filtre, qui en sort (le filtre
        // la borne lui-même, après y avoir ajouté son enveloppe, le clavier et la vélocité).
        double plancher = 0, plafond = 0;
        const reg::Reglage* reglage = nullptr;
        int premier = 0, nombre = 0;    // ses liens
    };

    Cible voix[CIBLES_MAX];
    Cible piste[CIBLES_MAX];
    int nb_voix = 0, nb_piste = 0;
    Lien liens[FILS];
    int nb_liens = 0;
    std::uint32_t sources = 0;          // un bit par source dont un fil se sert
    int perdus = 0;                     // fils laissés de côté : plus de CIBLES_MAX réglages menés
    std::uint64_t numero = 0;           // propre à ce plan : un autre peut naître à l'adresse d'un plan libéré
};

// Range les fils d'une tranche. Un fil qui vise un réglage que rien ne porte (un emplacement vide)
// attend : il n'est pas dans le plan. Rend nul s'il n'y a aucun fil.
PlanGrille* compiler_grille(const FilPose fils[FILS], int tranche, const std::uint8_t sortes[RANGS_D_EFFET]);

// Les n valeurs d'un réglage mené : « base » (sa valeur dans la table, par trame) et ses fils. Une
// source absente (sources[numéro] nul) vaut zéro.
void mener(const PlanGrille& plan, const PlanGrille::Cible& cible, const ReglagesFil* fils, const double* const* sources,
           const double* base, int n, double* sortie) noexcept [[clang::nonblocking]];

}  // namespace atelier
