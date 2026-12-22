// TakoTakt Atelier : les lieux de la Réverbe, et la loi de sa durée.
//
// Un lieu ne change ni la durée ni la façon dont elle se compte : seulement ce qui fait reconnaître une
// pièce d'une nef. La longueur de ses lignes (les allers-retours entre ses murs), ce qui précède la queue
// (les premières réflexions, la diffusion), la fréquence autour de laquelle les aigus s'amortissent.
#pragma once

#include <algorithm>
#include <cmath>

#include "effets/espace/doux.h"

namespace atelier::effets::espace {

inline constexpr int LIEUX = 6;
enum { PIECE, CHAMBRE, SALLE, PLAQUE, NEF, RESSORT };
inline constexpr int LIGNES = 16;           // les lignes à retard du réseau
inline constexpr int PREMIERES = 8;         // les premières réflexions
inline constexpr int DIFFUSEURS = 6;        // au plus, par côté

struct Lieu {
    double ligne_min_ms, ligne_max_ms;      // les lignes du réseau, la taille à 50 %
    double pivot_hz;                        // les aigus s'amortissent autour de cette fréquence
    int etages;                             // les diffuseurs de l'entrée
    double diffusion;                       // leur coefficient
    double diffuseur_ms;                    // le plus long
    double premieres;                       // le niveau des premières réflexions, par rapport à la queue
    double premieres_ms;                    // jusqu'où elles vont, la taille à 50 %
    bool premieres_apres;                   // prises après les diffuseurs (le ressort : c'est lui qu'on entend d'abord)
    double ondule;                          // ce que l'ondulation fait bouger ici
    int ressort;                            // les étages de dispersion (le « piou » d'un ressort) ; 0 : aucun
    double haut_hz;                         // un ressort ne porte pas les aigus ; 0 : tout passe
    double niveau;                          // le volume du lieu : celui de la queue et des premières réflexions ensemble
};

inline constexpr Lieu LES_LIEUX[LIEUX] = {
    /* Pièce   */ {9, 31, 5000, 3, 0.55, 5, 0.70, 28, false, 0.6, 0, 0, 0.75},
    /* Chambre */ {14, 47, 6000, 4, 0.65, 8, 0.50, 40, false, 0.8, 0, 0, 0.92},
    /* Salle   */ {27, 93, 4000, 4, 0.60, 12, 0.40, 80, false, 1.0, 0, 0, 1.05},
    /* Plaque  */ {11, 43, 7000, 6, 0.70, 9, 0.00, 20, false, 0.7, 0, 0, 1.35},
    /* Nef     */ {47, 151, 2500, 4, 0.60, 18, 0.30, 130, false, 1.3, 0, 0, 1.2},
    /* Ressort */ {31, 49, 3200, 2, 0.50, 4, 0.50, 45, true, 0.5, 80, 4500, 1.8},
};

inline constexpr double LIGNE_MAX_MS = 151 * 2;         // la plus longue ligne, la taille à 100 %
inline constexpr double PREMIERES_MAX_MS = 130 * 2;
inline constexpr double ONDULE_MS = 0.6;                 // à 100 %, dans la Salle : ±0,6 ms, vers 0,7 Hz

// La taille : de la moitié au double.
inline double echelle_de(double taille_pct) noexcept [[clang::nonblocking]] { return std::exp2((std::clamp(taille_pct, 0.0, 100.0) - 50) / 50); }

// L'amorti : les aigus durent tant de fois moins que les graves. De 1 (à 0 % : toutes les fréquences durent
// autant) à 10 (à 100 %).
inline double rapport_aigus(double amorti_pct) noexcept [[clang::nonblocking]] { return std::pow(10.0, 0.01 * std::clamp(amorti_pct, 0.0, 100.0)); }

// Un lieu n'est jamais plus grand que sa durée ne le permet : sa plus longue ligne ne perd pas plus de 30 dB
// par tour, ni plus de 12 dB d'aigus de plus que de graves. Au-delà, ce ne serait plus une queue mais
// quelques échos, et la durée ne serait plus celle demandée : le lieu rapetisse. « ligne_max_s » : sa plus
// longue ligne, la taille à 50 %. Rend l'échelle qui vaut (celle de la taille, ou moins).
inline double echelle_permise(double taille_pct, double duree_s, double amorti_pct, double ligne_max_s) noexcept [[clang::nonblocking]] {
    const double aigus = rapport_aigus(amorti_pct);
    const double borne = std::min(duree_s / 2, aigus > 1 ? duree_s / (5 * (aigus - 1)) : 1e9);
    return std::min(echelle_de(taille_pct), borne / ligne_max_s);
}

// La loi : la durée (le temps de perdre 60 dB) à cette fréquence, pour ces réglages. C'est elle que le
// réseau tient, et que l'essai mesure bande par bande. Dans les graves : « duree_s » ; tout en haut :
// duree_s / rapport ; au pivot du lieu : entre les deux, en vitesse (dB par seconde).
inline double duree_a(double hz, double duree_s, double amorti_pct, int lieu, double frequence) noexcept {
    return duree_s / (1 + (rapport_aigus(amorti_pct) - 1) * part_aigus(hz, LES_LIEUX[lieu].pivot_hz, frequence));
}

}  // namespace atelier::effets::espace
