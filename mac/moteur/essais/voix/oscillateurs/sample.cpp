// TakoTakt Atelier : le lecteur de samples d'une voix (voix/oscillateurs/sample.h), seul. Contre la console :
// essais/tels_quels/samples.cpp.
#include <cmath>
#include <cstdint>
#include <memory>
#include <numbers>
#include <vector>

#include "essai.h"
#include "mesures/banc.h"
#include "voix/oscillateurs/sample.h"

using namespace atelier;
using namespace atelier::banc;
using voix::osc::LectureSample;
using voix::osc::SonDePiste;

namespace {

constexpr double FS = 16364.25, HAUTE = 384000;

// Un sinus : une tête de tant de trames, puis une boucle d'un nombre entier de cycles. À rebours, il monte pareil.
std::vector<std::int16_t> sinus(int tete, int boucle, int cycles) {
    std::vector<std::int16_t> x;
    for (int i = 0; i < tete + boucle; i++) x.push_back(static_cast<std::int16_t>(std::lround(16000 * std::sin(2 * std::numbers::pi * cycles * (i - tete) / boucle))));
    return x;
}
Signal lire(LectureSample& l, double vitesse, int n) {
    Signal g(static_cast<std::size_t>(n)), d(static_cast<std::size_t>(n));
    for (int i = 0; i < n; i += 8) l.lire(vitesse, 0, 8, &g[static_cast<std::size_t>(i)], &d[static_cast<std::size_t>(i)]);
    return g;
}
// Une trame sur huit : la hauteur et les cassures se mesurent à la fréquence de la carte.
Signal a_la_carte(const Signal& s) {
    Signal r;
    for (std::size_t i = 0; i < s.size(); i += 8) r.push_back(s[i]);
    return r;
}

}  // namespace

ESSAI(osc_sample_la_boucle_ne_s_entend_pas) {
    // Une boucle de 61 cycles, bien plus courte que ce qu'on écoute : la couture y passe trente fois. Un sinus reste un sinus.
    const auto x = sinus(400, 1000, 61);
    const auto son = SonDePiste::faire(std::vector<SonDePiste::Brute>{{x, 400, 1000, 60, 127}}, 1, FS, false, 0);
    VERIFIER(son != nullptr);
    for (const double demi_tons : {0.0, 7.0, -5.0, 19.0}) {
        LectureSample l;
        l.preparer();
        l.commencer(*son, 60, false, false);
        const Signal s = a_la_carte(lire(l, FS / HAUTE * std::exp2(demi_tons / 12), 768000));
        const Signal tenu(s.begin() + 9600, s.end());
        const double hz = 61.0 * FS / 1000 * std::exp2(demi_tons / 12);
        VERIFIER(std::fabs(cents(hauteur_hz(tenu, 48000, hz), hz)) < 0.05);
        VERIFIER(repliement(tenu, 48000, hz).pire_db < -85);        // le grain des 16 bits du sample
    }
}

ESSAI(osc_sample_ou_part_une_note) {
    // Trois trames qui se reconnaissent : la tête, la boucle, la fin.
    std::vector<std::int16_t> x(3000, 0);
    x[500] = x[1500] = 20000;
    x[2900] = -20000;
    const std::vector<SonDePiste::Brute> zones = {{x, 1000, 2000, 60, 127}};
    auto place_du_pic = [](const SonDePiste& son, bool rebours) {
        LectureSample l;
        l.preparer();
        l.commencer(son, 60, rebours, false);
        const Signal s = lire(l, 0.5, 6400);
        std::size_t ou = 0;
        for (std::size_t i = 0; i < s.size(); i++)
            if (std::fabs(s[i]) > std::fabs(s[ou]) + 1e-6) ou = i;
        return static_cast<int>(std::lround(static_cast<double>(ou) / 2));
    };
    VERIFIER(place_du_pic(*SonDePiste::faire(zones, 1, FS, false, 0), false) == 500);
    VERIFIER(place_du_pic(*SonDePiste::faire(zones, 1, FS, true, 0), false) == 500);       // la boucle commence à 1000 : son pic est à 1500
    VERIFIER(place_du_pic(*SonDePiste::faire(zones, 1, FS, false, 1), false) == 99);       // de la fin : 2999 − 2900
    const auto un_sur_deux = SonDePiste::faire(zones, 1, FS, false, 2);
    VERIFIER(place_du_pic(*un_sur_deux, false) == 500 && place_du_pic(*un_sur_deux, true) == 99);
}

ESSAI(osc_sample_repris_ou_change_sans_claquer) {
    // La note rejouée en pleine voix, puis un autre son sous la note tenue : un raccord, jamais un saut.
    const auto x = sinus(0, 1000, 20);
    const auto son = SonDePiste::faire(std::vector<SonDePiste::Brute>{{x, 0, 1000, 60, 127}}, 1, FS, false, 0);
    LectureSample l;
    l.preparer();
    l.commencer(*son, 60, false, false);
    const double v = FS / HAUTE;
    Signal s = lire(l, v, 40000 + 584);
    double pas = 0;
    for (std::size_t i = 1; i < s.size(); i++) pas = std::max(pas, std::fabs(s[i] - s[i - 1]));
    l.commencer(*son, 60, false, true);
    const Signal suite = lire(l, v, 8000);
    VERIFIER(std::fabs(suite[0] - s.back()) < 1.5 * pas);
    for (std::size_t i = 1; i < suite.size(); i++) VERIFIER(std::fabs(suite[i] - suite[i - 1]) < 2.5 * pas);
    l.lacher();
    VERIFIER(lire(l, v, 8)[0] == 0);
}
