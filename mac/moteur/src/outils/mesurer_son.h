// TakoTakt Atelier : jouer un son de la sonothèque hors ligne, et le mesurer (S30).
//
// Deux partitions. La phrase : la même pour tous, à l'octave de chacun (Son::note) ; c'est elle qui donne
// l'intensité, et elle qu'on écoute. La note : une seconde tenue puis relâchée ; elle place le son sur la carte
// (attaque, durée, brillance) et compare un son poussé au sien.
#pragma once

#include <cstddef>
#include <cstdint>
#include <memory>
#include <vector>

#include "outils/son.h"

namespace atelier::outils {

inline constexpr double FREQUENCE_MESURE = 48000;
// Tous les sons à la même intensité, sur la phrase, le fader à 0 dB. À −23 LUFS (la norme EBU R 128 des programmes),
// cinq pistes ensemble font −16 : ce que mesure la démo de la DS, jouée par la console.
inline constexpr double INTENSITE_VISEE = -23;

// La part du son direct que laissent passer la Réverbe et l'Écho d'un son (leur mélange le remplace d'autant), de 0 à 1.
double part_directe(const Son& s);

struct Stereo {
    std::vector<double> g, d;
};

struct Geste {
    double quand = 0;           // en secondes
    int note = 60;              // un kit : le fût
    int velocite = 100;         // 0 : relâchée
};
struct Partition {
    std::vector<Geste> gestes;  // dans l'ordre
    double duree = 0;
};
Partition phrase(const Son& s);
Partition une_note(int note, int velocite, double tenue_s, double suite_s);

struct Jouer {
    // Sans ce que rendent sa Réverbe et son Écho : le son direct, à la place que leur mélange lui laisse.
    bool sans_espace = false;
    // Les deux retours portent leur effet (un Écho, une Réverbe, comme dans un morceau neuf) : ses envois s'entendent.
    bool retours = false;
    std::uint64_t graine = 1;
    double frequence = FREQUENCE_MESURE;
};
// Le son au sortir de sa tranche (à 0 dB, sans général ni limiteur), l'instant 0 à la première trame.
Stereo jouer(const Son& s, const Partition& p, const Jouer& comment = {});

// Ce que la sonothèque dit d'un son.
struct MesuresSon {
    double intensite = 0;       // LUFS, la phrase
    double crete = 0;           // la vraie crête de la phrase, en dB
    double attaque = 0;         // ms : jusqu'à 70 % de son plus fort (un kit : comme sa durée)
    double duree = 0;           // ms : jusqu'à 30 dB sous son plus fort (tenu une seconde) ; un kit : le fût du milieu, frappé seul
    double brillance = 0;       // Hz : le centre de son spectre, en octaves
    double largeur = 0;         // % : la part du côté (gauche − droite) dans la puissance ; 0 : mono, 50 : deux sons sans rapport
    std::vector<double> forme;  // 44 colonnes de 50 ms, de 0 à 100
    bool fini = true;           // aucune valeur folle
    double continu = 0;         // dB : la composante continue de la note tenue, sous sa puissance
};
MesuresSon mesurer(const Son& s);

// Ce qui sépare deux sons joués pareil : « b » moins « a ». Les deux côtés sont pris ensemble : élargir un son
// déplace sa puissance d'un côté à l'autre sans la changer.
inline constexpr double SANS_MESURE = 1e9;
struct EcartSons {
    double hauteur = SANS_MESURE;                           // centièmes, au pire des six jeux
    double niveau_bas = 0, niveau_haut = 0;                 // dB : le plus petit et le plus grand écart de niveau
    double enveloppe_bas = 0, enveloppe_haut = 0;           // dB : de même, tranche par tranche de 20 ms
    // De combien monter « b » (en dB) pour que son niveau tienne à ± n et son enveloppe à ± e : de bas à haut.
    double gain_bas(double n, double e) const;
    double gain_haut(double n, double e) const;
    static EcartSons rien() { return {SANS_MESURE, 1e9, -1e9, 1e9, -1e9}; }
    void decaler(double db);                                // « b » monte de tant
    double niveau() const;                                  // le pire des deux, signe compris
    double enveloppe() const;
};
// Les six jeux de S14 : E1, C3 et C5, aux vélocités 110 et 50, une seconde tenue, sur le son direct.
struct Jeux {
    std::vector<Stereo> sons;
};
inline constexpr int NB_JEUX = 6;
Stereo jouer_un_jeu(const Son& s, int jeu, bool sans_espace = true);
Jeux jouer_les_jeux(const Son& s, bool sans_espace = true);
EcartSons comparer(const Son& a, const Jeux& de_a, const Jeux& de_b);
// Un jeu de plus dans un écart qui s'accumule (il part d'EcartSons::rien).
void comparer_un(const Son& a, int jeu, const Stereo& de_a, const Stereo& de_b, EcartSons& e);

// De combien le timbre a changé : la moyenne des écarts par tiers d'octave (dB), à niveau égal, sur la phrase.
double ecart_de_timbre(const Stereo& a, const Stereo& b);
double intensite_de(const Stereo& s, double* crete_db = nullptr);
double largeur_de(const Stereo& s);

}  // namespace atelier::outils
