// TakoTakt Atelier : la droite d'une horloge (voir horloge.h).
#include "materiel/horloge.h"

#include <algorithm>
#include <cmath>
#include <cstddef>
#include <span>
#include <vector>

namespace atelier::materiel {

namespace {

// En dessous, deux points se touchent : ce qu'ils ont de faux compterait plus que ce qu'ils disent.
constexpr double LONG_S = 1;
// Ce qui décide de la place : les points à moins d'une seconde de l'endroit qui compte, huit au moins.
constexpr double PRES_S = 1;
constexpr std::size_t PRES = 8;
constexpr double ECART_MAX = 1e-3;

double mediane(std::vector<double>& v) {
    const auto milieu = v.begin() + static_cast<std::ptrdiff_t>(v.size() / 2);
    std::nth_element(v.begin(), milieu, v.end());
    if (v.size() % 2 != 0) return *milieu;
    return (*milieu + *std::max_element(v.begin(), milieu)) / 2;
}

}  // namespace

bool tracer(std::span<const PointDHorloge> points, double autour, double nominale, Droite& droite) {
    if (points.empty()) return false;
    droite.cadence = nominale;
    const double longueur = points.back().seconde - points.front().seconde;
    const std::size_t pas = points.size() / 4;
    if (longueur >= LONG_S && pas > 0) {
        // Chaque point et celui d'un quart plus loin : un saut n'en touche qu'un quart à un tiers.
        std::vector<double> pentes;
        for (std::size_t i = 0; i + pas < points.size(); i++) {
            const double s = points[i + pas].seconde - points[i].seconde;
            if (s > 0) pentes.push_back((points[i + pas].trame - points[i].trame) / s);
        }
        if (!pentes.empty()) {
            // Ceux que le saut a touchés sont tous du même côté : la médiane penche un peu vers eux. On les écarte, et on la reprend.
            const double a_peu_pres = mediane(pentes);
            std::vector<double> loin;
            for (const double p : pentes) loin.push_back(std::fabs(p - a_peu_pres));
            const double permis = std::max(4 * mediane(loin), 1e-6 * nominale);
            std::erase_if(pentes, [&](double p) { return std::fabs(p - a_peu_pres) > permis; });
            droite.cadence = std::clamp(mediane(pentes), nominale * (1 - ECART_MAX), nominale * (1 + ECART_MAX));
        }
    }
    // Les plus proches de l'endroit qui compte.
    const auto apres = std::lower_bound(points.begin(), points.end(), autour, [](const PointDHorloge& p, double s) { return p.seconde < s; });
    auto de = apres, a = apres;
    while (de != points.begin() && (autour - std::prev(de)->seconde <= PRES_S || static_cast<std::size_t>(a - de) < PRES)) --de;
    while (a != points.end() && (a->seconde - autour <= PRES_S || static_cast<std::size_t>(a - de) < PRES)) ++a;
    std::vector<double> ecarts;
    for (auto p = de; p != a; ++p) ecarts.push_back(p->trame - (p->seconde - autour) * droite.cadence);
    droite.seconde0 = autour;
    droite.trame0 = mediane(ecarts);
    return true;
}

}  // namespace atelier::materiel
