// TakoTakt Atelier : ce qu'un fil fait de sa source. C'est ici que S12 écrit la courbe, le « via », les
// bornes, le décalage et le lissage ; l'ossature ne fait que la quantité et le sens.
//
// La grille (noyau/grille.cpp) appelle doser() pour chaque fil et chaque trame : pas d'appel de
// fonction caché, pas de branche inutile.
#pragma once

#include "noyau/grille.h"

namespace atelier::modulation {

// La part de la course du réglage (de −1 à 1) que ce fil ajoute, pour cette valeur de sa source.
//   sens « Haut » (0) : la source pousse le réglage dans un seul sens, de 0 à la quantité ;
//   sens « Autour » (1) : elle le fait aller de part et d'autre de sa valeur.
inline double doser(const ReglagesFil& fil, std::uint8_t source, double valeur) noexcept [[clang::nonblocking]] {
    const bool deux_signes = bipolaire(source);
    double s = valeur;
    if (fil.sens == 0 && deux_signes) s = 0.5 * (valeur + 1);
    else if (fil.sens == 1 && !deux_signes) s = 2 * valeur - 1;
    return 0.01 * fil.quantite * s;
}

}  // namespace atelier::modulation
