// TakoTakt Atelier : ce que les essais des effets d'espace ont en commun. Ils reprennent ceux de la couleur
// (l'effet nu, les clics) et ajoutent de quoi lire une réponse à une impulsion.
#pragma once

#include <cstddef>
#include <string>
#include <vector>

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
// La pire cassure qu'ajoute un réglage qui passe par ces valeurs, l'une après l'autre, sous un sinus grave qui
// ne s'arrête pas ; et celle des états établis (pour un réglage dont toute la course ne se juge pas ainsi : une
// note qui irait jusqu'à 12 kHz).
Clic clic_en_passant_par(const std::string& module, const Reglages& reglages, const std::string& id, const std::vector<double>& valeurs);
// Les vérifications de tout effet (le nul à 0 %, la coupure, les dénormaux, le retard annoncé, les clics),
// et la ligne de mesure qui va avec. Rend le coût.
double commun(const std::string& module, const Reglages& reglages, double clic_db = -30, const std::string& sauf = "");
// N'importe quoi, fort, pendant que tout bouge : rien de fou n'en sort, et deux fois la même chose.
void secouer(const std::string& module, double plafond);


// ---- La décroissance d'une queue, bande par bande.
// Une bande d'un signal : de « de_hz » à « a_hz », les bords en demi-cosinus sur un dixième de la bande. Fait
// d'un coup par une transformée de Fourier (sur le double de la longueur au moins, complétée par des zéros).
Signal bande(const Signal& s, double de_hz, double a_hz, double frequence);
// Le poids (en énergie) que cette bande donne à une fréquence.
double poids_bande(double hz, double de_hz, double a_hz);
// Ce qui reste d'énergie après chaque trame, en dB sous le tout (l'intégrale de Schroeder) : la décroissance
// sans le grain du son lui-même.
Signal reste_db(const Signal& s);
// Le temps de perdre 60 dB, d'après la pente d'une décroissance entre deux niveaux (−5 et −35 dB : « T30 »).
double duree_de(const Signal& decroissance_db, double frequence, double haut_db = -5, double bas_db = -35);
// La plus grande distance entre une décroissance et la droite qui la résume, entre ces deux niveaux, en dB.
double ecart_a_la_droite(const Signal& decroissance_db, double haut_db = -5, double bas_db = -35);

}  // namespace atelier::banc::espace
