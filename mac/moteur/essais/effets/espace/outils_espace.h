// TakoTakt Atelier : ce que les essais des effets d'espace ont en commun. Ils reprennent ceux de la couleur
// (l'effet nu, les clics) et ajoutent de quoi lire une réponse à une impulsion.
#pragma once

#include <cstddef>
#include <string>

#include "effets/couleur/outils_couleur.h"

namespace atelier::banc::espace {

using couleur::avec;
using couleur::Clic;
using couleur::clics;
using couleur::des_deux;
using couleur::EffetNu;
using couleur::Reglages;

inline constexpr double PI = 3.141592653589793;

// Du silence, avec une impulsion à la première trame (d'un côté, de l'autre, ou des deux).
Son impulsion(double secondes, double gauche = 1, double droite = 1, double frequence = 48000);
// Le niveau (en amplitude d'un sinus) et la phase (en tours) de cette fréquence dans un morceau du signal.
struct Raie {
    double niveau = 0, phase = 0;
};
Raie raie(const Signal& s, std::size_t debut, std::size_t n, double hz, double frequence);
// Le rang de la plus forte valeur à partir de « debut ».
std::size_t plus_fort(const Signal& s, std::size_t debut = 0);
// La pire cassure qu'un changement de réglage ajoute à ce que l'effet fait déjà seul (voir clics() de la
// couleur) ; « sauf » : un réglage à ne pas compter. Écrit la ligne de mesure.
Clic pire_clic(const std::string& module, const Reglages& reglages = {}, const std::string& sauf = "");
// Les vérifications de tout effet (le nul à 0 %, la coupure, les dénormaux, le retard annoncé, les clics),
// et la ligne de mesure qui va avec. Rend le coût.
double commun(const std::string& module, const Reglages& reglages, double clic_db = -30, const std::string& sauf = "");
// N'importe quoi, fort, pendant que tout bouge : rien de fou n'en sort, et deux fois la même chose.
void secouer(const std::string& module, double plafond);

}  // namespace atelier::banc::espace
