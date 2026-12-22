// TakoTakt Atelier : ce que la Saturation, la Distorsion et le Pli ont en commun. Monter à 1, 2, 4 ou 8 fois
// la fréquence, passer une forme sans repliement (forme.h), redescendre, toujours avec le même retard.
#pragma once

#include <memory>

#include "effets/couleur/forme.h"
#include "effets/couleur/relais.h"
#include "effets/couleur/surech_partage.h"

namespace atelier::effets::couleur {

class CheminForme {
public:
    static constexpr int FORMES = 3;
    struct Recette {
        int qualite = 0;                            // 0 à 3 : 1, 2, 4, 8 fois
        const Forme* formes[FORMES] = {};           // la première, puis celles vers quoi on la mène
        bool redresse = false;                      // le son est redressé avant le gain
        bool accent = false;                        // les aigus poussés avant, rendus après (la bande)
        // À huit fois, la forme se calcule encore deux fois plus fin, entre un filtre d'interpolation et un
        // filtre de retour très courts : 15 à 20 dB de repliement en moins, pour le seul prix de la forme.
        bool fin = false;
        bool operator==(const Recette&) const = default;
    };
    // Une valeur par trame de la carte ; nul : zéro.
    struct Entrees {
        const double* gauche = nullptr;
        const double* droite = nullptr;
        const double* gain = nullptr;               // un facteur, pas des dB
        const double* biais = nullptr;              // ajouté après le gain ; ce qu'il donne au repos est retiré
        const double* poids[FORMES - 1] = {};       // la part de la deuxième et de la troisième forme
        const double* redresse = nullptr;           // de 0 (une alternance sur deux) à 1 (les deux)
    };

    void preparer(const Contexte& ctx);
    int retard() const noexcept { return retard_; }
    // La moyenne du son redressé met plus longtemps que les filtres à s'établir.
    int chauffe() const noexcept [[clang::nonblocking]] { return 2 * retard_ + 8 + (recette_.redresse ? static_cast<int>(0.05 * frequence_) : 0); }
    void prendre(const Recette& r) noexcept [[clang::nonblocking]];
    void rendre(const Entrees& e, int n, double* gauche, double* droite) noexcept [[clang::nonblocking]];

private:
    static constexpr int QUALITES = 4;
    static constexpr int RESTE = 4 + FACTEUR_COULEUR;   // ce que garde le filtre qui rend les aigus, et de quoi tomber sur une trame
    struct Canal {
        double x[2] = {};           // les deux derniers échantillons avant la forme
        double brut[2] = {};        // avant le redressement
        double continu = 0;         // la moyenne du son redressé
        double large[5] = {};       // les derniers échantillons hauts, pour l'interpolation des demi-pas
        double serre[5] = {};       // les derniers demi-pas après la forme
        double y[RESTE] = {};
        double accent = 0, desaccent = 0;
    };
    // De la valeur d'avant à celle de chaque trame, en ligne droite, à la fréquence haute.
    void mener(double& avant, const double* v, int n, double* haut) noexcept [[clang::nonblocking]];
    // Le gain, le redressement et la forme, sur place : m échantillons, à la fréquence où elle se calcule.
    void former_cote(Canal& c, double* x, int m) noexcept [[clang::nonblocking]];
    void un_cote(Canal& c, double* haut, int nh) noexcept [[clang::nonblocking]];

    Recette recette_;
    std::unique_ptr<Surech> surech_[QUALITES];
    Ligne ligne_;                   // ce qui manque pour que toutes les qualités aient le même retard
    int retard_ = 0, facteur_ = 1, comble_ = 0;
    int pas_forme_ = 1;             // les échantillons par trame là où la forme se calcule : facteur_, ou le double
    bool neuf_ = true;
    Canal canaux_[2];
    double gain_ = 1, biais_ = 0, repos_ = 0, redresse_ = 0, poids_[FORMES - 1] = {};
    double frequence_ = 48000, moyenne_ = 0;            // la part du chemin que fait la moyenne à chaque échantillon
    double ab0_ = 1, ab1_ = 0, aa1_ = 0;
    // Les réglages à la fréquence de la forme, pour les deux côtés.
    double gains_[FIN_COULEUR], biaises_[FIN_COULEUR], repose_[FIN_COULEUR], redresses_[FIN_COULEUR];
    double part_[FORMES - 1][FIN_COULEUR];
    bool mele_[FORMES - 1] = {};
};

using Formeur = Relais<CheminForme>;

}  // namespace atelier::effets::couleur
