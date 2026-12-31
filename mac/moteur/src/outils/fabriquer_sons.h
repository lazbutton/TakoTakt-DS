// TakoTakt Atelier : les sons de la DS dans la sonothèque, et leur version poussée (S30).
//
//   son_de_la_ds(rang)     un son d'usine : ce que l'import en fait, sa fiche (famille, caractères, note), ses huit
//                          molettes (huit.h), ramené à l'intensité de la sonothèque. Les molettes au repos, c'est l'import.
//   pousser(son)           le même, plus riche : les règles de sa famille. Chaque ingrédient a une pleine dose, écrite
//                          dans la règle ; ce qu'il en reste se cherche à la mesure, pour que la hauteur, le niveau et
//                          l'enveloppe restent ceux du son de départ.
//
// Rien ici ne s'écrit à la main dans mac/sons/ : « atelier-moteur --sons mac/sons » refait tout.
#pragma once

#include <string>
#include <vector>

#include "outils/mesurer_son.h"
#include "outils/son.h"

namespace atelier::outils {

// Les visées d'un son poussé contre le son dont il part (celles de S14), et ce que la recherche des doses se garde
// de marge pour les tenir encore une fois les nombres arrondis.
inline constexpr double VISEE_HAUTEUR_C = 2, VISEE_NIVEAU_DB = 0.5, VISEE_ENVELOPPE_DB = 1, VISEE_INTENSITE_LU = 1;

// Les sons de la DS qui ont leur fiche, numérotés entre eux.
int nombre_de_sons_ds();
// Faux pour ceux que la DS n'a plus (Souffle, Vagues, Robot) : l'Atelier les garde tels quels.
bool est_sur_la_ds(const std::string& nom);
// « mesure » faux : sans chercher son niveau, ni ce qui le garde quand on tourne une molette (aucun rendu).
Son son_de_la_ds(int rang, bool mesure = true);
// Leur identifiant : « nappes/choeur », « nappes/choeur_pousse ».
std::string identifiant(const Son& s);

struct Dose {
    std::string ingredient;
    double part = 0;        // de 0 (retiré) à 1 (la pleine dose)
};
struct Pousse {
    Son son;
    std::vector<Dose> doses;
};
Pousse pousser(const Son& depart);

// Ramène le son à l'intensité visée, par le volume de son ampli (et ce qui le mène), ou par la sortie de son
// dernier effet qui en a une. Rend ce qu'il manque encore, en LU (le volume est au bout de sa course).
double niveler(Son& s);

}  // namespace atelier::outils
