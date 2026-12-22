// TakoTakt Atelier : les recettes des tables d'ondes d'usine. Rien d'un tiers, aucun échantillon : chaque
// table est une formule, écrite ici, qui dit ses harmoniques à chaque position.
//
// Ce fichier EST le programme qui refait les tables : le moteur le compile (voix/oscillateurs/tables.cpp
// l'inclut) et les fabrique à son lancement, en mémoire. Aucun fichier à trouver, ni dans un essai ni
// dans l'app installée. Pour les voir et les entendre : make -C mac ecoute (build/ecoute/oscillateurs/).
//
// Une table : CADRES ondes d'un cycle, de la position 0 à la position 1 ; le moteur passe de l'une à la
// suivante en fondu. Un cadre : pour chaque harmonique h, son amplitude (son signe compte) et sa phase :
//     onde(x) = Σ amplitude[h] · sin(2π·h·x + phase[h])        x : un tour, de 0 à 1
// Le moteur met chaque cadre à la crête 1, puis en tire une onde par octave, sans une harmonique de trop.
//
// Ajouter une table : sa recette ici, à la FIN de TABLES, et son nom à la fin des choix de « osc.table »
// (mac/contrats/reglages/osc.json), dans le même ordre : un essai compare les deux listes. L'ordre ne
// change jamais : un projet garde le rang de sa table.
#pragma once

#include <algorithm>
#include <cmath>
#include <cstdlib>
#include <numbers>

namespace atelier::tables_usine {

inline constexpr int HARMONIQUES = 1024;
inline constexpr int CADRES = 32;

struct Cadre {
    double amplitude[HARMONIQUES + 1] = {};     // [0] ne sert pas : pas de composante continue
    double phase[HARMONIQUES + 1] = {};
};

// « position » : de 0 à 1. Le cadre arrive à zéro.
using Recette = void (*)(double position, Cadre& cadre);

struct Table {
    const char* nom;        // celui du registre (osc.table)
    Recette recette;
};

namespace detail {

inline constexpr double PI = std::numbers::pi;

// Entre a et b, en ligne droite.
inline double entre(double a, double b, double t) { return a + (b - a) * t; }

// Où tombe « position » parmi n étapes égales : l'étape de départ, et la part du chemin vers la suivante.
inline int etape(double position, int n, double& part) {
    const double x = std::clamp(position, 0.0, 1.0) * (n - 1);
    const int i = std::min(static_cast<int>(x), n - 2);
    part = x - i;
    return i;
}

// La bosse d'une résonance de fréquence f0 et de largeur « bande », vue à la fréquence f : 1 au sommet.
inline double bosse(double f, double f0, double bande) {
    const double d = (f * f - f0 * f0) / (f * bande);
    return 1 / std::sqrt(1 + d * d);
}

// La fonction de Bessel J d'ordre k (les raies d'une modulation de fréquence), par son intégrale.
inline double bessel(int k, double x) {
    constexpr int POINTS = 256;
    double s = 0;
    for (int i = 0; i < POINTS; i++) {
        const double t = PI * (i + 0.5) / POINTS;
        s += std::cos(k * t - x * std::sin(t));
    }
    return s / POINTS;
}

// ---- Voyelles : A, É, I, O, OU. Une source riche passée par cinq formants (des valeurs approchées
// d'une voix d'homme), pour une note de 110 Hz : comme toute table d'ondes, la voyelle monte avec la note.
inline void voyelles(double position, Cadre& c) {
    struct Voyelle {
        double f[5], db[5], bande[5];
    };
    static const Voyelle V[5] = {
        {{650, 1080, 2650, 2900, 3250}, {0, -6, -7, -8, -22}, {80, 90, 120, 130, 140}},     // A
        {{400, 1700, 2600, 3200, 3580}, {0, -14, -12, -14, -20}, {70, 80, 100, 120, 120}},  // É
        {{290, 1870, 2800, 3250, 3540}, {0, -15, -18, -20, -30}, {40, 90, 100, 120, 120}},  // I
        {{400, 800, 2600, 2800, 3000}, {0, -10, -12, -12, -26}, {40, 80, 100, 120, 120}},   // O
        {{350, 600, 2700, 2900, 3300}, {0, -20, -17, -14, -26}, {40, 60, 100, 120, 120}},   // OU
    };
    double part;
    const int i = etape(position, 5, part);
    for (int h = 1; h <= HARMONIQUES; h++) {
        const double f = 110.0 * h;
        double a = 0;
        for (int k = 0; k < 5; k++) {
            // Les formants glissent d'une voyelle à l'autre (en octaves), au lieu de se fondre.
            const double f0 = V[i].f[k] * std::pow(V[i + 1].f[k] / V[i].f[k], part);
            const double db = entre(V[i].db[k], V[i + 1].db[k], part);
            const double bande = 2.5 * entre(V[i].bande[k], V[i + 1].bande[k], part);
            a += std::pow(10.0, db / 20) * bosse(f, f0, bande);
        }
        // Au-dessus de 4 kHz la voix s'éteint : 24 dB par octave.
        if (f > 4000) a *= std::pow(4000 / f, 4);
        c.amplitude[h] = a;
    }
    // La note elle-même reste audible sous les formants.
    c.amplitude[1] += 0.5;
}

// ---- Verre : la fondamentale et des harmoniques rares, aux rangs carrés (4, 9, 16, 25…), comme les
// modes d'un verre qu'on frotte. La position les fait monter.
inline void verre(double position, Cadre& c) {
    c.amplitude[1] = 1;
    const double pente = entre(1.6, 0.22, position);
    for (int k = 2; k * k <= 400; k++) {
        const int h = k * k;
        c.amplitude[h] = 0.9 * std::exp(-pente * (k - 1));
        c.phase[h] = 0.5 * PI * k;
        // Un voisin plus faible, qui fait miroiter le haut de la table.
        if (h + 1 <= HARMONIQUES) c.amplitude[h + 1] = 0.25 * position * c.amplitude[h];
    }
}

// ---- Formes : sinus, triangle, scie, carré, l'un glissant vers l'autre.
inline void formes(double position, Cadre& c) {
    double part;
    const int i = etape(position, 4, part);
    for (int h = 1; h <= HARMONIQUES; h++) {
        const bool impaire = h % 2 == 1;
        const double sinus = h == 1 ? 1 : 0;
        const double triangle = impaire ? (8 / (PI * PI)) * ((h / 2) % 2 == 0 ? 1.0 : -1.0) / (static_cast<double>(h) * h) : 0;
        const double scie = (2 / PI) * (impaire ? 1.0 : -1.0) / h;
        const double carre = impaire ? (4 / PI) / h : 0;
        const double formes_[4] = {sinus, triangle, scie, carre};
        c.amplitude[h] = entre(formes_[i], formes_[i + 1], part);
    }
}

// ---- Harmoniques : une bosse qui parcourt la série, de la fondamentale à l'harmonique 32.
inline void harmoniques(double position, Cadre& c) {
    const double centre = 5 * position;     // en octaves au-dessus de la fondamentale
    for (int h = 1; h <= 256; h++) {
        const double d = (std::log2(static_cast<double>(h)) - centre) / 0.45;
        c.amplitude[h] = std::exp(-0.5 * d * d);
    }
    c.amplitude[1] = std::max(c.amplitude[1], 0.35);
}

// ---- Résonance : une scie dans un passe-bas qui résonne, la coupure montant de l'harmonique 2 à la 64.
inline void resonance(double position, Cadre& c) {
    const double coupure = std::exp2(1 + 5 * position);
    constexpr double Q = 6;
    for (int h = 1; h <= HARMONIQUES; h++) {
        const double x = h / coupure;
        const double gain = 1 / std::sqrt((1 - x * x) * (1 - x * x) + (x / Q) * (x / Q));
        c.amplitude[h] = (h % 2 == 1 ? 1.0 : -1.0) / h * gain;
    }
}

// ---- Orgue : quatre registrations de tirettes, de la flûte aux anches.
inline void orgue(double position, Cadre& c) {
    static const int RANGS[10] = {1, 2, 3, 4, 5, 6, 8, 10, 12, 16};
    static const double JEUX[4][10] = {
        {1.0, 0.30, 0.10, 0.00, 0.00, 0.00, 0.00, 0.00, 0.00, 0.00},   // flûte
        {1.0, 0.80, 0.60, 0.50, 0.10, 0.30, 0.20, 0.00, 0.00, 0.00},   // principal
        {0.9, 0.80, 0.80, 0.70, 0.40, 0.60, 0.60, 0.30, 0.40, 0.30},   // plein jeu
        {0.6, 0.50, 0.90, 0.60, 0.90, 0.70, 0.80, 0.70, 0.60, 0.60},   // anches
    };
    double part;
    const int i = etape(position, 4, part);
    for (int k = 0; k < 10; k++) {
        c.amplitude[RANGS[k]] = entre(JEUX[i][k], JEUX[i + 1][k], part);
        // Des phases étalées : la crête reste basse, comme les tuyaux qui ne partent pas ensemble.
        c.phase[RANGS[k]] = 2 * PI * std::fmod(RANGS[k] * 0.381966011, 1.0);
    }
}

// ---- Impulsion : un créneau de plus en plus étroit, de la moitié du cycle à 3 %.
inline void impulsion(double position, Cadre& c) {
    const double largeur = 0.5 * std::pow(0.06, position);
    for (int h = 1; h <= HARMONIQUES; h++) {
        c.amplitude[h] = (2 / (PI * h)) * std::sin(PI * h * largeur);
        c.phase[h] = 0.5 * PI;      // en cosinus : le créneau est centré sur le début du cycle
    }
}

// ---- Cloche : les raies d'une modulation de fréquence, la modulante à trois fois la porteuse, l'indice
// montant de 0 à 6. Raies aux rangs 1, 2, 4, 5, 7, 8…
inline void cloche(double position, Cadre& c) {
    const double indice = 6 * position;
    for (int k = -24; k <= 24; k++) {
        const int rang = 1 + 3 * k;
        const double a = bessel(std::abs(k), indice) * (k < 0 && (-k) % 2 == 1 ? -1.0 : 1.0);
        // Une raie de fréquence négative revient, retournée.
        if (rang > 0) c.amplitude[rang] += a;
        else c.amplitude[-rang] -= a;
    }
}

}  // namespace detail

// Dans l'ordre des choix de « osc.table ». On n'ajoute qu'à la fin.
inline constexpr int NOMBRE = 8;
inline const Table TABLES[NOMBRE] = {
    {"Voyelles", detail::voyelles},   {"Verre", detail::verre},   {"Formes", detail::formes},       {"Harmoniques", detail::harmoniques},
    {"Résonance", detail::resonance}, {"Orgue", detail::orgue},   {"Impulsion", detail::impulsion}, {"Cloche", detail::cloche},
};

}  // namespace atelier::tables_usine
