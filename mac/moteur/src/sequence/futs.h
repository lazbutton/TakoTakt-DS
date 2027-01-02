// TakoTakt Atelier : ce qu'un kit joue de plus ou de moins que son motif (S301). Energy et Fill changent ce qu'on entend,
// jamais ce qui est écrit : le séquenceur demande ici chaque pas, au moment où il le lit.
//
// La même loi est dans l'app (app/src/modele/futs/jeu.ts), qui la dessine ; les deux se jugent sur les mêmes vecteurs
// (contrats/vecteurs/futs/jeu.json) : ce qui change ici change là-bas. Tout s'y compte en entiers.
//
// Energy, de −50 à +50 ; 0 : comme c'est écrit. En dessous, les frappes se taisent de la moins lourde à la plus lourde :
// le fût, sa place dans la mesure, sa force. Le poids d'une frappe se compare à celles des fûts que la scène fait jouer :
// sinon une intro de charley et de perc, les plus légers, se tairait en entier. Le rang de chacune se compte une fois quand
// le motif ou ces fûts changent (Rangs::compter), et vaut pour toute énergie : la tourner ne recalcule rien. Au-dessus viennent des fantômes, puis des roulements, chacun
// à partir de son énergie. Les places se comptent en doubles croches de la mesure, d'un bout à l'autre de la boucle du
// fût ; un motif à 1/32 ou en triolets n'a que celles qui tombent sur un de ses pas.
//
// Fill : la seconde moitié d'une mesure, réécrite. Un fût qu'il nomme joue ce qu'il dit, et rien d'autre ; le premier fait
// taire tous les autres, les trois suivants les laissent jouer.
#pragma once

#include <algorithm>
#include <array>
#include <cstddef>
#include <cstdint>
#include <initializer_list>

#include "sequence/morceau.h"

namespace atelier::sequence::futs {

enum Fut : std::uint8_t { KICK, CAISSE, CHARLEY, OUVERT, CLAP, TOM, PERC, RIDE };

inline constexpr int ENERGIE_MAX = 50;
inline constexpr int DOUBLE_CROCHE = IMPULSIONS_NOIRE / 4;

// Ce que pèse un fût, sur cent ; et une place, en impulsions depuis le début de la mesure.
inline constexpr std::array<int, FUTS> POIDS_DU_FUT = {100, 80, 40, 62, 70, 42, 34, 50};
constexpr int poids_de_la_place(int i) noexcept [[clang::nonblocking]] {
    return i % 96 == 0 ? 100 : i % 48 == 0 ? 90 : i % 24 == 0 ? 80 : i % 12 == 0 ? 50 : 25;
}

// Un fantôme : le fût, ses places (un bit par double croche), sa force, l'énergie où il paraît. Il y vient à 60 % de sa
// force, et l'a toute huit points plus haut.
struct Fantome {
    Fut fut;
    std::uint16_t places;
    int force, des;
};
constexpr std::uint16_t aux(std::initializer_list<int> places) {
    unsigned m = 0;
    for (const int p : places) m |= 1u << p;
    return static_cast<std::uint16_t>(m);
}
inline constexpr std::array<Fantome, 14> FANTOMES = {{
    {CHARLEY, aux({0, 4, 8, 12}), 34, 6}, {CAISSE, aux({7}), 30, 11}, {CLAP, aux({4}), 50, 14},    {PERC, aux({1, 9}), 42, 17},
    {CAISSE, aux({9}), 26, 21},           {TOM, aux({6}), 50, 24},    {CHARLEY, aux({2, 6, 10}), 30, 27}, {CAISSE, aux({15}), 42, 30},
    {TOM, aux({13}), 55, 33},             {KICK, aux({14}), 70, 36},  {PERC, aux({4, 13}), 40, 39}, {CAISSE, aux({2}), 28, 42},
    {KICK, aux({7}), 55, 45},             {CLAP, aux({15}), 50, 47},
}};
// Une frappe écrite qui roule : le fût, la place, ses coups, l'énergie où elle s'y met.
struct Roule {
    Fut fut;
    int place, coups, des;
};
inline constexpr std::array<Roule, 5> ROULEMENTS = {{{CHARLEY, 7, 2, 22}, {CHARLEY, 15, 2, 29}, {CHARLEY, 3, 2, 35}, {CHARLEY, 15, 3, 41}, {CAISSE, 12, 2, 46}}};

// Tous les fûts d'un kit, un bit par fût.
inline constexpr int TOUS_LES_FUTS = (1 << FUTS) - 1;

// Le rang de chaque frappe d'un kit parmi celles des fûts qui comptent, de la moins lourde à la plus lourde.
class Rangs {
public:
    // Au fil du son, quand le motif, les fûts qui comptent (« comptent », un bit par fût) ou la variation qu'il joue ont
    // changé : mille vingt-quatre frappes au plus, triées sur place. Une frappe d'un fût qui ne compte pas a son rang parmi les
    // autres. Une frappe se repère par sa place dans la boucle, d'où qu'elle parte dans le motif.
    void compter(const Morceau& m, int tranche, int comptent, int variation) noexcept [[clang::nonblocking]] {
        comptent_ = comptent;
        variation_ = variation;
        nombre_ = 0;
        const int d = DIVISIONS[m.motifs[z(tranche)].division];
        const auto poids = [&](int f, int k, const Pas& p) noexcept [[clang::nonblocking]] {
            return 5 * POIDS_DU_FUT[z(f)] + 3 * poids_de_la_place(k * d % IMPULSIONS_MESURE) + 2 * p.velocite;
        };
        std::array<std::uint16_t, FUTS * PAS_PAR_TOUR>& tous = tri_;
        const auto chaque = [&](auto faire) noexcept [[clang::nonblocking]] {
            for (int f = 0; f < FUTS; f++) {
                const int voie = voie_du_fut(tranche, f), n = m.longueur_de(voie), tour = m.tour_de(voie);
                for (int k = 0; k < n; k++)
                    if (const Pas& p = m.pas[z(voie)][z(pas_ecrit(variation, k, tour))]; p.actif) faire(f, k, static_cast<std::uint16_t>(poids(f, k, p)));
            }
        };
        joue_ = {};
        chaque([&](int f, int, std::uint16_t v) noexcept [[clang::nonblocking]] {
            joue_[z(f)] = true;
            if ((comptent >> f & 1) != 0) tous[z(nombre_++)] = v;
        });
        // Le tri de Shell : sur place, sans rien appeler.
        for (int ecart = nombre_ / 2; ecart > 0; ecart /= 2)
            for (int i = ecart; i < nombre_; i++) {
                const std::uint16_t v = tous[z(i)];
                int j = i;
                for (; j >= ecart && tous[z(j - ecart)] > v; j -= ecart) tous[z(j)] = tous[z(j - ecart)];
                tous[z(j)] = v;
            }
        chaque([&](int f, int k, std::uint16_t v) noexcept [[clang::nonblocking]] {
            int bas = 0, haut = nombre_;
            while (bas < haut) {
                const int milieu = (bas + haut) / 2;
                if (tous[z(milieu)] <= v) bas = milieu + 1;
                else haut = milieu;
            }
            dessous_[z(f * PAS_PAR_TOUR + k)] = static_cast<std::uint16_t>(bas);
        });
    }
    // Ceux pour qui il est compté ; −1 : il ne l'est pas, ou plus.
    int comptent() const noexcept [[clang::nonblocking]] { return comptent_; }
    bool vaut(int comptent, int variation) const noexcept [[clang::nonblocking]] { return comptent_ == comptent && variation_ == variation; }
    void oublier() noexcept [[clang::nonblocking]] { comptent_ = -1; }
    // Cette frappe se tait à cette énergie, sous 0.
    bool se_tait(int f, int k, int energie) const noexcept [[clang::nonblocking]] {
        return std::min(-energie * nombre_ / ENERGIE_MAX, nombre_ - 1) >= dessous_[z(f * PAS_PAR_TOUR + k)];
    }
    // Ce fût a au moins une frappe écrite : sinon, rien ne s'y ajoute.
    bool joue(int f) const noexcept [[clang::nonblocking]] { return joue_[z(f)]; }

private:
    static constexpr std::size_t z(int i) noexcept [[clang::nonblocking]] { return static_cast<std::size_t>(i); }
    std::array<std::uint16_t, FUTS * PAS_PAR_TOUR> dessous_{}, tri_{};      // combien ne pèsent pas plus qu'elle, elle comprise
    std::array<bool, FUTS> joue_{};
    int nombre_ = 0, comptent_ = -1, variation_ = 0;
};

// Le pas k de la boucle du fût f, à cette énergie. Une frappe qui se tait est un pas vide : ses verrous non plus ne valent
// pas. Un fantôme garde ceux d'un pas qui n'avait qu'eux.
inline Pas mener(Pas p, const Rangs& rangs, int f, int k, int division, int energie) noexcept [[clang::nonblocking]] {
    if (energie == 0) return p;
    if (energie < 0) {
        if (p.actif && rangs.se_tait(f, k, energie)) {
            p.actif = false;
            p.verrous = AUCUN_VERROU;
        }
        return p;
    }
    const int i = k * division % IMPULSIONS_MESURE;
    if (i % DOUBLE_CROCHE != 0) return p;
    const int place = i / DOUBLE_CROCHE;
    if (p.actif) {
        for (const Roule& r : ROULEMENTS)
            if (r.fut == f && r.place == place && energie >= r.des) p.roulement = static_cast<std::uint8_t>(std::max<int>(p.roulement, r.coups));
        return p;
    }
    if (!rangs.joue(f)) return p;
    for (const Fantome& g : FANTOMES) {
        if (g.fut != f || (g.places >> place & 1) == 0 || energie < g.des) continue;
        const std::uint16_t verrous = p.verrous;
        p = {};
        p.actif = true;
        p.chance = 100;
        p.roulement = 1;
        p.velocite = static_cast<std::uint8_t>((g.force * (12 + std::min(energie - g.des, 8)) + 10) / 20);
        p.verrous = verrous;
        return p;
    }
    return p;
}

// --- Les fills --------------------------------------------------------------------------------------

inline constexpr int FILLS = 4;
// motif.relance : tous les combien de mesures un fill vient seul.
inline constexpr std::array<int, 4> TOUS_LES = {0, 4, 8, 16};
inline constexpr int MOITIE = 8;        // les doubles croches d'une demi-mesure

// Une frappe d'un fill, à une double croche de sa demi-mesure ; velocite 0 : ce fût se tait là.
struct Coup {
    std::uint8_t velocite = 0, coups = 1;
    std::int8_t tune = 0;               // en demi-tons
};
struct Relance {
    bool seule = false;                 // les autres fûts se taisent
    std::uint8_t nomme = 0;             // les fûts qu'elle réécrit, un bit par fût
    std::array<std::array<Coup, MOITIE>, FUTS> coups{};
};

namespace details {
struct Frappe {
    Fut fut;
    int place, velocite, coups, tune;
};
constexpr Relance relance(bool seule, std::initializer_list<Frappe> l) {
    Relance r;
    r.seule = seule;
    for (const Frappe& f : l) {
        r.nomme = static_cast<std::uint8_t>(r.nomme | 1u << f.fut);
        r.coups[f.fut][static_cast<std::size_t>(f.place)] = {static_cast<std::uint8_t>(f.velocite), static_cast<std::uint8_t>(f.coups), static_cast<std::int8_t>(f.tune)};
    }
    return r;
}
}  // namespace details

// Le premier est celui des maquettes ; les trois autres, des relances d'« Ideas » (l'app, modes/zones/grille/lois/idees.ts).
inline constexpr std::array<Relance, FILLS> RELANCES = {
    details::relance(true, {{KICK, 0, 100, 1, 0}, {KICK, 3, 80, 1, 0}, {CAISSE, 0, 50, 1, 0}, {CAISSE, 2, 60, 1, 0}, {CAISSE, 4, 70, 2, 0},
                            {CAISSE, 5, 78, 2, 0}, {CAISSE, 6, 88, 3, 0}, {CAISSE, 7, 100, 4, 0}, {OUVERT, 7, 80, 1, 0}, {TOM, 1, 70, 1, 7},
                            {TOM, 3, 80, 1, 4}, {TOM, 5, 90, 1, 0}}),
    details::relance(false, {{KICK, 0, 100, 1, 0}, {CAISSE, 5, 45, 1, 0}, {CAISSE, 6, 72, 1, 0}, {CAISSE, 7, 100, 1, 0}}),
    details::relance(false, {{TOM, 4, 72, 1, 0}, {TOM, 5, 45, 1, 0}, {TOM, 6, 72, 1, 0}, {TOM, 7, 100, 1, 0}}),
    details::relance(false, {{PERC, 2, 72, 1, 0}, {PERC, 4, 72, 1, 0}, {PERC, 6, 72, 1, 0}, {PERC, 7, 72, 1, 0}}),
};

// Le verrou d'une frappe d'un fill, dans Pas::verrous : aucun de ceux du morceau, qui s'arrêtent bien avant. Il dit la
// hauteur que le fill donne au fût, en demi-tons.
inline constexpr std::uint16_t VERROU_DU_FILL = 0xFF00, TUNE_NUL = VERROU_DU_FILL + 64;
static_assert(Morceau::VERROUS < VERROU_DU_FILL && TUNE_NUL + 64 < AUCUN_VERROU);
constexpr bool du_fill(std::uint16_t verrou) noexcept [[clang::nonblocking]] { return verrou >= VERROU_DU_FILL && verrou != AUCUN_VERROU; }
constexpr int tune_du_fill(std::uint16_t verrou) noexcept [[clang::nonblocking]] { return verrou - TUNE_NUL; }

// Ce que ce fill met à cette place, en impulsions depuis le début du morceau, à la place du pas du motif. Faux : ce fût ne
// le concerne pas.
inline bool remplir(int fill, int f, std::int64_t place, Pas& p) noexcept [[clang::nonblocking]] {
    const Relance& r = RELANCES[static_cast<std::size_t>(fill % FILLS)];
    if (!r.seule && (r.nomme >> f & 1) == 0) return false;
    p = {};
    p.chance = 100;
    p.roulement = 1;
    if (place % DOUBLE_CROCHE != 0) return true;
    const Coup& c = r.coups[static_cast<std::size_t>(f)][static_cast<std::size_t>(place / DOUBLE_CROCHE % MOITIE)];
    if (c.velocite == 0) return true;
    p.actif = true;
    p.velocite = c.velocite;
    p.roulement = c.coups;
    p.verrous = static_cast<std::uint16_t>(TUNE_NUL + c.tune);
    return true;
}

// Les roulements d'un fût sous le doigt (fut_rouler) : 1/16, 1/24, 1/32, 1/64, en impulsions.
inline constexpr std::array<double, 5> PAS_DU_ROULEAU = {0, 6, 4, 3, 1.5};

}  // namespace atelier::sequence::futs
