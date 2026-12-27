// TakoTakt Atelier : les seize sons de batterie de la DS, tels quels.
//
// C'est le calcul de source/coeur/batterie.arm.c, repris ligne à ligne, en entiers : le même son,
// échantillon pour échantillon (essais/batterie/tels_quels.cpp compare les deux). Pourquoi pas l'appel
// du cœur lui-même :
//   - il calcule tout le son d'un trait (jusqu'à 26 214 trames) ; ici le calcul se coupe en morceaux,
//     que le fil du son peut faire entre deux lots ;
//   - sa table de sinus appartient à la console : rien ne la remplit quand il n'y en a pas (l'export, un
//     essai), et la console la récrit quand elle se remet à neuf, dans un autre fil.
// Un son de la DS corrigé là-bas se reporte ici : l'essai le réclame.
#pragma once

#include <cstdint>

namespace atelier::batterie {

inline constexpr int FAMILLES = 3;          // kick, caisse, charley : les fûts de la DS
inline constexpr int MODELES_DS = 6;         // au plus : six pour le kick, cinq pour la caisse et le charley
constexpr int modeles_ds(int famille) noexcept [[clang::nonblocking]] { return famille == 0 ? 6 : 5; }
// Leur place dans fut.modele : les quatre premiers y sont les premiers, puis viennent les quatre modèles de l'Atelier. Le
// Tek et le Zap, arrivés sur la DS après eux, sont au bout.
inline constexpr int PREMIER_ATELIER = 4, MODELES_ATELIER = 4;
constexpr bool est_de_la_ds(double modele) noexcept [[clang::nonblocking]] { return modele < PREMIER_ATELIER || modele >= PREMIER_ATELIER + MODELES_ATELIER; }
constexpr int modele_de(int son_ds) noexcept [[clang::nonblocking]] { return son_ds < PREMIER_ATELIER ? son_ds : son_ds + MODELES_ATELIER; }
constexpr int son_ds_de(int famille, int modele) noexcept [[clang::nonblocking]] {
    const int m = modele < PREMIER_ATELIER ? modele : modele - MODELES_ATELIER;
    return m < modeles_ds(famille) ? m : modeles_ds(famille) - 1;
}
// Les modèles d'un fût de cette famille, ceux de l'Atelier compris.
constexpr int nb_modeles(int famille) noexcept [[clang::nonblocking]] { return modeles_ds(famille) + MODELES_ATELIER; }
inline constexpr int SON_DS_MAX = 26214;    // 0,8 s : le plus long son
inline constexpr double FREQ_CALCUL_DS = 32768;     // celle de ses calculs ; il sort à ds::FREQUENCE_DS

// Les réglages dont le son dépend (le volume n'en est pas : il ne change que le gain de la frappe). « modele » : son rang
// parmi ceux de la DS (son_ds_de), pas sa place dans fut.modele.
struct SonDs {
    int famille = 0, modele = 0;
    int accord = 64, declin = 64, timbre = 64;
    bool operator==(const SonDs&) const = default;
};

// Ce que règlent l'Accord et le Déclin, en hertz et en secondes (jusqu'à −60 dB).
double hertz_ds(int famille, int modele, int accord) noexcept [[clang::nonblocking]];
double secondes_ds(int famille, int modele, int declin) noexcept [[clang::nonblocking]];

// Un son en train de se calculer.
class CalculDs {
public:
    // « ou » reçoit le son : SON_DS_MAX trames au plus.
    void commencer(const SonDs& son, std::int16_t* ou) noexcept [[clang::nonblocking]];
    // Avance de tant de trames ; vrai quand le son est prêt.
    bool avancer(int trames) noexcept [[clang::nonblocking]];
    bool pret() const noexcept [[clang::nonblocking]] { return fait_ >= 2 * n_; }
    int longueur() const noexcept [[clang::nonblocking]] { return n_; }

private:
    struct Etat {
        std::uint32_t ph1 = 0, ph2 = 0, inc1 = 0, inc2 = 0, hasard = 0;
        std::uint32_t phs[6] = {}, incs[6] = {};
        std::int32_t sup1 = 0, sup2 = 0;                    // ce que la chute ajoute aux deux hauteurs
        std::int32_t env = 1 << 30, env2 = 1 << 30, envc = 1 << 30, envp = 1 << 30;     // Q30
        std::int32_t r = 0, r2 = 0, rc = 0, rp = 0;         // leur décroissance par trame
        std::int32_t ah = 0, bl = 0;                        // les filtres d'un pôle, Q15
        std::int32_t hp = 0, prec = 0, lp = 0, h1 = 0, h2 = 0, p1 = 0, p2 = 0;
        std::int32_t g1 = 0, g2 = 0, clic = 0, pousse = 0;
        std::int32_t eclat = 0, traine = 0;
        int na = 0;
        // Le Tek et le Zap : ce que le clac et la chute ajoutent à la hauteur, la saturation, le grain, l'attaque en retrait.
        std::int32_t clac = 0, chute = 0, e1 = 1 << 30, e2 = 1 << 30, r1 = 0, rt = 0;
        std::int32_t part = 0, rpart = 0, plus = 0, rplus = 0, net = 0, biais = 0, creux = 0, ra = 0;
        int tenu = 0;                                       // plein jusque-là ; la caisse Tek : la trame où elle se coupe
        // La bande à deux pôles des bruits Tek, coefficients en Q28.
        std::int32_t b0 = 0, a1 = 0, a2 = 0, x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    };
    void rendre(int de, int a) noexcept [[clang::nonblocking]];

    SonDs son_;
    std::int16_t* ou_ = nullptr;
    int n_ = 0;
    int fait_ = 0;                  // de 0 à n : le son ; de n à 2n : sa mise au niveau
    std::int32_t crete_ = 1, gain_ = 0;
    Etat e_;
};

}  // namespace atelier::batterie
