// TakoTakt Atelier : les huit molettes d'un fût (voir huit.h).
#include "batterie/huit.h"

#include <algorithm>
#include <cmath>
#include <limits>

namespace atelier::batterie {

namespace {

struct Bornes {
    double bas, haut;
    double dans(double v) const noexcept [[clang::nonblocking]] { return std::min(std::max(v, bas), haut); }
};
Bornes bornes(std::uint16_t code) {
    const reg::Reglage* r = reg::trouver(code);
    return {r->min, r->max};
}
const Bornes CORPS_HZ = bornes(reg::id::fut_corps_accord), CORPS_MS = bornes(reg::id::fut_corps_declin), CLAQUE_HZ = bornes(reg::id::fut_claque_hauteur),
             CLAQUE_MS = bornes(reg::id::fut_claque_duree), BRUIT_HZ = bornes(reg::id::fut_bruit_coupure), BRUIT_MS = bornes(reg::id::fut_bruit_declin),
             BRUIT_DT = bornes(reg::id::fut_bruit_accord), DB = bornes(reg::id::fut_couleur_aigus), POUR_CENT = {0, 100};

inline bool allume(const double* v) noexcept [[clang::nonblocking]] { return v[0] >= 0.5; }
inline bool toutes(const double* v, int n, double x) noexcept [[clang::nonblocking]] {
    for (int i = 0; i < n; i++)
        if (v[i] != x) return false;
    return true;
}
constexpr double JAMAIS = std::numeric_limits<double>::infinity();

// La compensation. Une molette change le timbre plus que le volume : ce que le son gagne ou perd de force se rend, en
// partie, à son volume. La force est estimée, pas mesurée : l'énergie de chaque couche d'après ses réglages (sa durée, la
// bande que laisse passer son filtre, ce que l'oreille en entend), puis ce que la saturation y ajoute en écrasant les
// crêtes. Seul le rapport de deux estimations sert, avant et après les molettes ; Decay n'y compte pas, allonger un son le
// rend plus fort et c'est son métier.
constexpr double PART = 0.42;                       // de l'énergie à l'amplitude : 0,5 rendrait tout
constexpr double GAIN_MIN = 0.1, GAIN_MAX = 1.41;   // jamais plus de 3 dB de mieux : un grave descendu ne se pousse pas
constexpr double RIEN = 1e-9;

inline double carre_de(double x) noexcept [[clang::nonblocking]] { return x * x; }
// Ce que l'oreille entend de cette fréquence, en énergie : peu sous 38 Hz, 4 dB de plus passé 1 500 (le filtre K).
inline double oreille(double hz) noexcept [[clang::nonblocking]] {
    const double r = carre_de(hz / 38), a = carre_de(hz / 1500);
    return carre_de(r / (1 + r)) * (1 + 1.5 * a / (1 + a));
}
// Ce qu'en font les graves et les aigus de la couleur (deux pôles seuls, à 120 et 5 000 Hz).
inline double egaliseur(double hz, double gg, double ga) noexcept [[clang::nonblocking]] {
    const double a = carre_de(hz / 5000), g = 1 / (1 + carre_de(hz / 120));
    return (1 + (gg - 1) * g) * (1 + (ga - 1) * a / (1 + a));
}

// L'énergie estimée d'une frappe, ses réglages pris à la trame i ; les durées viennent de « durees ».
double energie(const double* const* v, const double* const* durees, int i) noexcept [[clang::nonblocking]] {
    auto r = [v, i](Cle k) { return v[k][i]; };
    const bool couleur = allume(v[K_fut_couleur_actif]);
    const double gg = couleur ? std::pow(10.0, r(K_fut_couleur_graves) / 10) : 1, ga = couleur ? std::pow(10.0, r(K_fut_couleur_aigus) / 10) : 1;
    double e = 0, crete = 0;
    if (allume(v[K_fut_echantillon_actif])) {
        // On ne sait rien d'un sample : un son de trois dixièmes de seconde, au milieu du spectre.
        const double f = carre_de(gain_du_sample(r(K_fut_echantillon_niveau), r(K_fut_echantillon_gain)));
        crete += f;
        e += 0.5 * f * 300 * oreille(1000) * egaliseur(1000, gg, ga);
    } else if (allume(v[K_fut_corps_actif])) {
        const double f = carre_de(gain_de(r(K_fut_corps_niveau)));
        crete += f;
        e += 0.5 * f * durees[K_fut_corps_declin][i] * oreille(r(K_fut_corps_accord)) * egaliseur(r(K_fut_corps_accord), gg, ga);
    }
    if (allume(v[K_fut_claque_actif])) {
        const double f = carre_de(gain_de(r(K_fut_claque_niveau))), hz = r(K_fut_claque_hauteur);
        crete += f;
        e += 0.5 * f * durees[K_fut_claque_duree][i] * oreille(hz) * egaliseur(hz, gg, ga) / (1 + carre_de(r(K_fut_claque_coupe_bas) / hz));
    }
    if (allume(v[K_fut_bruit_actif]) && r(K_fut_bruit_niveau) > 0) {
        const int sorte = static_cast<int>(v[K_fut_bruit_sorte][0]), filtre = static_cast<int>(v[K_fut_bruit_filtre][0]);
        const double hz = r(K_fut_bruit_coupure), q = 0.25 * std::exp2(r(K_fut_bruit_reso) / 12.5), n = 1 / std::max(1.0, q);
        // La part de sa puissance que laisse passer son filtre : un bruit plat, un bruit rose, puis les six carrés du métal,
        // dont les harmoniques s'éteignent en 1/n². Un passe-bande, un passe-bas, un passe-haut, sinon tout.
        const double bande = std::min(1.5708 * hz / q, 16384.0);
        double blanc = 1, rose = 1, metal = 1;
        const double f0 = 460 * std::exp2(r(K_fut_bruit_accord) / 12), au_dessus = std::min(1.0, 0.405 * f0 / hz);
        switch (filtre) {
            case 0:
                blanc = n * std::min(1.0, 1.5708 * hz * std::min(1.0, q) / 16384);
                rose = n * std::max(0.02, std::log(hz / 20) / 6.68);
                metal = n * std::max(0.02, 1 - au_dessus);
                break;
            case 1:
                blanc = bande / 16384;
                rose = std::min(1.0, 1.5708 / q / 6.68);
                metal = std::min(1.0, 0.636 * f0 / (hz * q));
                break;
            case 2:
                blanc = n * std::max(0.05, 1 - hz / 20000);
                rose = n * std::max(0.02, std::log(20000 / hz) / 6.68);
                metal = n * au_dessus;
                break;
            default: break;
        }
        const double m = 0.01 * r(K_fut_bruit_mele);
        const double part = sorte == 0 ? blanc / 3 : sorte == 1 ? rose / 3 : 0.14 * carre_de(1 - m) * metal + carre_de(m) * blanc / 3;
        const double f = carre_de(PLEIN_BRUIT * gain_de(r(K_fut_bruit_niveau))) * part;
        const double ou = filtre == 0 ? 0.5 * hz : filtre == 1 ? hz : std::max(hz, 4000.0);
        crete += f;
        e += f * durees[K_fut_bruit_declin][i] * oreille(ou) * egaliseur(ou, gg, ga);
    }
    // La saturation : un son qui meurt en exponentielle, écrasé par y / √(1 + y²), sa crête rendue à la crête.
    if (couleur && r(K_fut_couleur_saturation) > 0) {
        const double p2 = carre_de(pousse_de(r(K_fut_couleur_saturation))), x = p2 * std::max(crete, RIEN);
        e *= std::log1p(x) / x * (1 + p2);
    }
    return e;
}

}  // namespace

const double* const* Huit::mener(const double* const* v, int n) noexcept [[clang::nonblocking]] {
    const double *accord = v[K_fut_huit_accord], *couleur = v[K_fut_huit_couleur], *saturation = v[K_fut_huit_saturation], *bruit = v[K_fut_huit_bruit],
                 *claque = v[K_fut_huit_claque], *declin = v[K_fut_huit_declin], *largeur = v[K_fut_huit_largeur], *espace = v[K_fut_huit_espace];
    const bool sans_accord = toutes(accord, n, 0), sans_couleur = toutes(couleur, n, 0), sans_saturation = toutes(saturation, n, 0),
               sans_bruit = toutes(bruit, n, 0), sans_claque = toutes(claque, n, 0), sans_declin = toutes(declin, n, 1), sans_largeur = toutes(largeur, n, 0),
               sans_espace = toutes(espace, n, 0);
    if (sans_accord && sans_couleur && sans_saturation && sans_bruit && sans_claque && sans_declin && sans_largeur && sans_espace) return v;
    std::copy_n(v, static_cast<int>(CLES), vue_);

    if (!sans_accord || !sans_couleur) {
        const double *hz = v[K_fut_corps_accord], *metal = v[K_fut_bruit_accord], *hauteur = v[K_fut_claque_hauteur], *coupure = v[K_fut_bruit_coupure];
        // Un fût sans corps n'a pas de hauteur : c'est la coupure de son bruit qui monte et descend.
        const bool corps = allume(v[K_fut_echantillon_actif]) || (allume(v[K_fut_corps_actif]) && v[K_fut_corps_niveau][0] > 20 && hz[0] < 1200);
        double accord_vu = JAMAIS, couleur_vue = JAMAIS, t = 1, claque_t = 1, bruit_t = 1, claque_k = 1, bruit_k = 1;
        for (int i = 0; i < n; i++) {
            if (accord[i] != accord_vu) {
                accord_vu = accord[i];
                t = std::exp2(accord_vu / 12);
                claque_t = std::sqrt(t);
                bruit_t = corps ? 1 : std::pow(t, 0.6);
            }
            if (couleur[i] != couleur_vue) {
                couleur_vue = couleur[i];
                claque_k = std::exp2(1.2 * 0.01 * couleur_vue);
                bruit_k = std::exp2(1.4 * 0.01 * couleur_vue);
            }
            place_[CORPS_ACCORD][i] = CORPS_HZ.dans(hz[i] * t);
            place_[BRUIT_ACCORD][i] = BRUIT_DT.dans(metal[i] + accord[i]);
            place_[CLAQUE_HAUTEUR][i] = CLAQUE_HZ.dans(hauteur[i] * claque_t * claque_k);
            place_[BRUIT_COUPURE][i] = BRUIT_HZ.dans(coupure[i] * bruit_t * bruit_k);
        }
        vue_[K_fut_corps_accord] = place_[CORPS_ACCORD];
        vue_[K_fut_bruit_accord] = place_[BRUIT_ACCORD];
        vue_[K_fut_claque_hauteur] = place_[CLAQUE_HAUTEUR];
        vue_[K_fut_bruit_coupure] = place_[BRUIT_COUPURE];
    }

    if (!sans_couleur || !sans_saturation) {
        // La couleur éteinte compte pour rien du tout : ni saturation, ni écrasement, ni graves, ni aigus. Elle s'allume.
        const double la = allume(v[K_fut_couleur_actif]) ? 1 : 0;
        const double *aigus = v[K_fut_couleur_aigus], *graves = v[K_fut_couleur_graves], *sature = v[K_fut_couleur_saturation], *ecrase = v[K_fut_couleur_ecrase];
        for (int i = 0; i < n; i++) {
            const double k = 0.01 * couleur[i];
            place_[AIGUS][i] = DB.dans(la * aigus[i] + 12 * k);
            place_[GRAVES][i] = DB.dans(la * graves[i] - 4 * k);
            place_[SATURATION][i] = POUR_CENT.dans(la * sature[i] + saturation[i]);
            place_[ECRASE][i] = la * ecrase[i];
            place_[COULEUR_ACTIF][i] = 1;
        }
        vue_[K_fut_couleur_aigus] = place_[AIGUS];
        vue_[K_fut_couleur_graves] = place_[GRAVES];
        vue_[K_fut_couleur_saturation] = place_[SATURATION];
        vue_[K_fut_couleur_ecrase] = place_[ECRASE];
        vue_[K_fut_couleur_actif] = place_[COULEUR_ACTIF];
    }

    // Une couche éteinte compte pour un niveau de 0 : la monter l'allume.
    auto monter = [&](const double* x, Cle actif, Cle niveau, Mene p_actif, Mene p_niveau) {
        const double la = allume(v[actif]) ? 1 : 0;
        double haut = 0;
        for (int i = 0; i < n; i++) {
            place_[p_niveau][i] = POUR_CENT.dans(la * v[niveau][i] + x[i]);
            haut = std::max(haut, place_[p_niveau][i]);
        }
        std::fill_n(place_[p_actif], n, haut > 0 ? 1.0 : la);
        vue_[actif] = place_[p_actif];
        vue_[niveau] = place_[p_niveau];
    };
    if (!sans_bruit) monter(bruit, K_fut_bruit_actif, K_fut_bruit_niveau, BRUIT_ACTIF, BRUIT_NIVEAU);
    if (!sans_claque) monter(claque, K_fut_claque_actif, K_fut_claque_niveau, CLAQUE_ACTIF, CLAQUE_NIVEAU);

    if (!sans_declin) {
        for (int i = 0; i < n; i++) {
            place_[CORPS_DECLIN][i] = CORPS_MS.dans(v[K_fut_corps_declin][i] * declin[i]);
            place_[BRUIT_DECLIN][i] = BRUIT_MS.dans(v[K_fut_bruit_declin][i] * declin[i]);
            place_[CLAQUE_DUREE][i] = CLAQUE_MS.dans(v[K_fut_claque_duree][i] * std::sqrt(declin[i]));
        }
        vue_[K_fut_corps_declin] = place_[CORPS_DECLIN];
        vue_[K_fut_bruit_declin] = place_[BRUIT_DECLIN];
        vue_[K_fut_claque_duree] = place_[CLAQUE_DUREE];
    }
    auto ajouter = [&](const double* x, Cle ou, Mene place) {
        for (int i = 0; i < n; i++) place_[place][i] = POUR_CENT.dans(v[ou][i] + x[i]);
        vue_[ou] = place_[place];
    };
    // Ce que les cinq premières font gagner ou perdre de force, rendu au volume ; en ligne droite d'un bout du lot à l'autre.
    if (!(sans_accord && sans_couleur && sans_saturation && sans_bruit && sans_claque)) {
        auto gain = [&](int i) {
            const double g = std::pow((energie(v, v, i) + RIEN) / (energie(vue_, v, i) + RIEN), PART);
            return std::sqrt(std::min(std::max(g, GAIN_MIN), GAIN_MAX));        // le volume va au carré
        };
        const double de = gain(0), pente = n > 1 ? (gain(n - 1) - de) / (n - 1) : 0;
        for (int i = 0; i < n; i++) place_[VOLUME][i] = POUR_CENT.dans(v[K_fut_couleur_volume][i] * (de + pente * i));
        vue_[K_fut_couleur_volume] = place_[VOLUME];
    }
    if (!sans_largeur) ajouter(largeur, K_fut_bruit_stereo, BRUIT_STEREO);
    if (!sans_espace) ajouter(espace, K_fut_couleur_reverbe, REVERBE);
    return vue_;
}

}  // namespace atelier::batterie
