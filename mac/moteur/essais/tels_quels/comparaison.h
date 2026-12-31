// TakoTakt Atelier : un son de la DS joué par la console, puis par le moteur Atelier d'après
// importer_son, et ce qui les sépare. Le mode d'emploi et les mesures : LISEZMOI.md.
#pragma once

#include <memory>
#include <string>
#include <vector>

#include "ds/sons.h"
#include "mesures/banc.h"
#include "outils/importer_son.h"

namespace atelier::tels_quels {

// Une note jouée : tenue, puis relâchée.
struct Jeu {
    int note = 60;
    int velocite = 100;
    double tenue_s = 1.0;
    double suite_s = 0.7;
    // Une seconde note, jouée sans relâcher la première au bout de « puis_s » (négative : aucune) : la glisse,
    // le jeu Mono ou Legato. Les deux sont relâchées à la fin de la tenue.
    int puis = -1;
    double puis_s = 0.3;
};

// Les deux rendus, à 48 kHz, l'instant 0 à la note.
struct Rendus {
    banc::Son console, atelier;
    // Quand la console se tait pour de bon après le relâché, en secondes depuis la note (1e9 : pas avant
    // la fin du rendu). Sans voix ni écho elle sort du silence d'un coup, son passe-haut de sortie remis à zéro.
    double silence_s = 1e9;
};

// Ce qui sépare les deux rendus d'une note. Un nombre qui ne se mesure pas (un bruit n'a pas de hauteur)
// vaut SANS.
inline constexpr double SANS = 1e9;
struct Ecarts {
    double hauteur = SANS;          // cents
    double niveau = SANS;           // dB : le plus grand écart des deux côtés, sur la tenue
    double enveloppe = SANS;        // dB : le plus grand écart du volume au fil du temps, au-dessus de −40 dB
    double harmoniques = SANS;      // dB : le plus grand écart d'une harmonique (ou d'une bande) jusqu'à 12 kHz
    double en_plus = SANS;          // dB : la plus forte raie de la console que l'Atelier n'a pas (repliement, souffle)
    int raies = 0;                  // les harmoniques (ou les bandes) comparées
    bool muet = false;              // rien à mesurer : la console se tait
    bool en_bandes = false;         // comparé par bandes : d'une octave (un bruit), d'un tiers d'octave (un son qui bouge)
};

// Les visées de la fiche.
inline constexpr double VISEE_HAUTEUR = 2, VISEE_NIVEAU = 0.5, VISEE_ENVELOPPE = 1, VISEE_HARMONIQUES = 1.5;
bool tient(const Ecarts& e);
// Le pire des deux, mesure par mesure.
Ecarts pire(const Ecarts& a, const Ecarts& b);

// Comment comparer.
struct Options {
    // Les phases de départ que la console tire au hasard (l'oscillateur 2, les voix d'un unisson) sont
    // posées à celles de l'Atelier, et l'oscillateur 2 de l'Atelier part recalé : le même tirage des deux
    // côtés. Sans cela, deux oscillateurs désaccordés ne battent pas au même moment.
    bool caler_les_phases = true;
    // La console telle que le moteur la règle : ses oscillateurs calculés à deux fois la fréquence, puis
    // ramenés par un filtre qui les retarde de 0,7 ms sur leurs enveloppes. Faux : la console comme la DS
    // elle-même, sans ce retard (et avec son repliement).
    bool oscillateurs_fins = true;
    // Le tirage du bruit : une autre suite de hasard des deux côtés.
    int tirage = 0;
    // Faux : l'unisson « Oscillateurs » d'avant S35 (melange.unisson à 0), la somme des voix devant un seul filtre.
    bool voix_entieres = true;
    // Vrai : la glisse tout droit d'avant S35 (melange.glisse_loi à 0), au lieu de l'exponentielle de la DS.
    bool glisse_droite = false;
    // Avec son écho : celui du projet de la DS (son temps en pas, son retour, son niveau), à 120 à la noire,
    // contre le retour Écho de l'Atelier réglé par importer_echo. L'envoi est celui du son (P_ECHO).
    bool echo = false;
    int echo_temps = 3, echo_retour = 70, echo_niveau = 100;
    // Un son du Lab à la place des oscillateurs (synthe_sample d'un côté, piste_son de l'autre) ; « envers » : 0, 1 ou 2.
    // Où part la note, P_MIX le dit.
    std::shared_ptr<const ds::SonDuLab> sample;
    int envers = 0;
    // Et le nuage qui le lit (synthe_grain d'un côté, les réglages « nuage. » de l'autre) ; nul : d'un trait.
    const std::uint8_t* nuage = nullptr;
};

// Un son de bruit se mesure sur plusieurs tirages : chaque côté tire le sien, et un seul ne dit le niveau
// d'une bande qu'à un ou deux dB près.
inline constexpr int TIRAGES = 3;

// Joue le son (ses 40 réglages) des deux côtés ; sans son écho, sauf si les options le demandent.
Rendus rendre(const patch_t& son, const Jeu& jeu, const Options& o = {});
// Mesure ce qui les sépare.
Ecarts mesurer(const patch_t& son, const Jeu& jeu, const Rendus& r);
// Les deux à la suite ; pour un son de bruit, la moyenne des écarts de TIRAGES tirages.
Ecarts comparer(const patch_t& son, const Jeu& jeu, const Options& o = {});

// La part du bruit dans ce que font les oscillateurs d'un son (de 0 à 1), d'après ses réglages.
double part_de_bruit(const patch_t& son);

// Pourquoi un son s'écarte : ce qu'il a qui ne se traduit pas tel quel. Chaque raison porte ce qu'il faut
// ôter au son pour qu'elle disparaisse ; « expliquer » rend celles dont le retrait le ramène dans les visées.
struct Raison {
    const char* nom;
    const char* quoi;
    bool (*concerne)(const patch_t&);
    void (*oter)(patch_t&);                 // ce qu'on retire au son…
    void (*autrement)(Options&) = nullptr;  // … ou à la façon de le jouer
};
const std::vector<Raison>& raisons();

// Pour chercher : la mesure écrit chaque raie ou chaque bande qu'elle compare.
extern bool detail;

// Un son au hasard (semé) : chaque réglage tiré sur toute sa course, le volume dans sa moitié haute.
patch_t son_au_hasard(std::uint64_t graine);
// Le même, sans ce qui ne se traduit pas tel quel (toutes les raisons qui ôtent quelque chose au son) :
// ce qui reste éprouve les conversions sur toute leur course.
patch_t son_depouille(patch_t son);

}  // namespace atelier::tels_quels
