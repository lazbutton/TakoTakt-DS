// TakoTakt Atelier : le lecteur de samples d'une voix (voix/oscillateurs/sample.h), seul. Contre la console :
// essais/tels_quels/samples.cpp.
#include <algorithm>
#include <cmath>
#include <cstdint>
#include <memory>
#include <numbers>
#include <vector>

#include "essai.h"
#include "mesures/banc.h"
#include "noyau/outils.h"
#include "voix/oscillateurs/sample.h"

using namespace atelier;
using namespace atelier::banc;
using voix::osc::Coupe;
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

namespace {

std::shared_ptr<const SonDePiste> un_son(const std::vector<std::int16_t>& x, int boucle = 0) {
    const auto b = static_cast<std::uint32_t>(boucle), tete = static_cast<std::uint32_t>(x.size()) - b;
    return SonDePiste::faire(std::vector<SonDePiste::Brute>{{x, tete, b, 60, 127}}, 1, FS, false, 0);
}
Signal coupe_et_lu(const SonDePiste& son, const Coupe& c, double vitesse, int n) {
    LectureSample l;
    l.preparer();
    l.commencer(son, 60, false, false, c);
    return lire(l, vitesse, n);
}
// Les places des pics au-dessus de la moitié du plus haut, en trames du son.
std::vector<int> pics(const Signal& s, double vitesse) {
    double haut = 0;
    for (double x : s) haut = std::max(haut, std::fabs(x));
    std::vector<int> l;
    for (std::size_t i = 1; i + 1 < s.size(); i++)
        if (std::fabs(s[i]) > 0.5 * haut && std::fabs(s[i]) >= std::fabs(s[i - 1]) && std::fabs(s[i]) > std::fabs(s[i + 1])) l.push_back(static_cast<int>(std::lround(static_cast<double>(i) * vitesse)));
    return l;
}
double pas_max(const Signal& s) {
    double p = 0;
    for (std::size_t i = 1; i < s.size(); i++) p = std::max(p, std::fabs(s[i] - s[i - 1]));
    return p;
}

}  // namespace

ESSAI(osc_sample_coupe_ce_qu_on_garde) {
    std::vector<std::int16_t> x(4000, 0);
    x[500] = x[1500] = x[2500] = 20000;
    const auto son = un_son(x);
    using L = std::vector<int>;
    VERIFIER(pics(coupe_et_lu(*son, {}, 0.5, 8000), 0.5) == (L{500, 1500, 2500}));
    // De 1000 à 2000 : un seul pic, à 500 du départ ; à l'envers, à 499 de la fin.
    VERIFIER(pics(coupe_et_lu(*son, {.debut = 25, .fin = 50}, 0.5, 8000), 0.5) == (L{500}));
    VERIFIER(pics(coupe_et_lu(*son, {.debut = 25, .fin = 50, .envers = true}, 0.5, 8000), 0.5) == (L{499}));
    VERIFIER(pics(coupe_et_lu(*son, {.envers = true}, 0.5, 8000), 0.5) == (L{1499, 2499, 3499}));
    // En boucle : tous les mille ; d'un bout à l'autre et retour : 500, puis 1498 plus tard, moins le demi-tour.
    VERIFIER(pics(coupe_et_lu(*son, {.debut = 25, .fin = 50, .fondu = 0, .boucle = Coupe::TOURNE}, 0.5, 8000), 0.5) == (L{500, 1500, 2500, 3500}));
    VERIFIER(pics(coupe_et_lu(*son, {.debut = 25, .fin = 50, .fondu = 0, .boucle = Coupe::TOURNE, .envers = true}, 0.5, 8000), 0.5) == (L{499, 1499, 2499, 3499}));
    VERIFIER(pics(coupe_et_lu(*son, {.debut = 25, .fin = 50, .boucle = Coupe::REBONDIT}, 0.5, 8000), 0.5) == (L{500, 1498, 2498, 3496}));
    // Le retour plus loin que le départ : la tête ne s'entend qu'une fois.
    VERIFIER(pics(coupe_et_lu(*son, {.fin = 75, .retour = 50, .fondu = 0, .boucle = Coupe::TOURNE}, 0.5, 10000), 0.5) == (L{500, 1500, 2500, 3500, 4500}));
    // Rien entre les deux coupes, rien à entendre ; et rien de plus après la fin.
    for (double v : coupe_et_lu(*son, {.debut = 60, .fin = 40}, 0.5, 8000)) VERIFIER(v == 0);
    const Signal court = coupe_et_lu(*son, {.fin = 50}, 0.5, 8000);
    for (std::size_t i = 4000; i < court.size(); i++) VERIFIER(court[i] == 0);
}

ESSAI(osc_sample_coupe_sans_claquer) {
    // Un sinus dont aucune coupe ne tombe juste : un bord ou une couture feraient un saut.
    std::vector<std::int16_t> x;
    for (int i = 0; i < 12000; i++) x.push_back(static_cast<std::int16_t>(std::lround(16000 * std::sin(2 * std::numbers::pi * 300 * i / FS))));
    const auto son = un_son(x);
    const double v = FS / HAUTE, pente = pas_max(coupe_et_lu(*son, {}, v, 200000));
    for (const Coupe& c : {Coupe{.debut = 10.3, .fin = 40.7}, Coupe{.debut = 10.3, .fin = 40.7, .envers = true}, Coupe{.debut = 10.3, .fin = 40.7, .boucle = Coupe::TOURNE},
                           Coupe{.debut = 10.3, .fin = 40.7, .fondu = 0, .boucle = Coupe::TOURNE}, Coupe{.debut = 10.3, .fin = 40.7, .boucle = Coupe::TOURNE, .envers = true},
                           Coupe{.debut = 10.3, .fin = 40.7, .boucle = Coupe::REBONDIT}, Coupe{.fin = 33.3, .fondu = 100, .boucle = Coupe::TOURNE},
                           Coupe{.debut = 5, .fin = 60, .retour = 41.9, .fondu = 100, .boucle = Coupe::TOURNE}}) {
        const Signal s = coupe_et_lu(*son, c, v, 600000);
        VERIFIER(pas_max(s) < 1.6 * pente);
        // Une boucle ne s'arrête pas ; croisée, elle garde son niveau à 1 dB près : ses deux bouts se sont accordés.
        if (c.boucle != Coupe::TOURNE || c.fondu <= 0 || (c.debut <= 0 && c.retour <= 0)) continue;
        for (std::size_t de = 100000; de + 4000 <= s.size(); de += 4000) {
            double haut = 0;
            for (std::size_t i = de; i < de + 4000; i++) haut = std::max(haut, std::fabs(s[i]));
            VERIFIER(haut > 0.435 && haut < 0.548);
        }
    }
}

ESSAI(osc_sample_coupe_au_bout_de_tout) {
    // Des coupes et des vitesses extrêmes, un son d'une trame ou de vingt : jamais une lecture hors du son, jamais un nombre fou.
    Hasard h(712);
    for (const int n : {1, 2, 3, 17, 20, 900}) {
        std::vector<std::int16_t> x;
        for (int i = 0; i < n; i++) x.push_back(static_cast<std::int16_t>(20000 * (2 * h.unite() - 1)));
        for (const int boucle : {0, n / 2, n}) {
            const auto son = un_son(x, boucle);
            for (int k = 0; k < 120; k++) {
                const Coupe c{.debut = 130 * h.unite() - 15, .fin = 130 * h.unite() - 15, .retour = 130 * h.unite() - 15, .fondu = 100 * h.unite(), .boucle = k % 4, .envers = h.unite() < 0.5};
                LectureSample l;
                l.preparer();
                l.commencer(*son, 60, false, false, c);
                for (const double v : {0.0, 0.04, 1.0, 37.0, 5000.0}) {
                    for (double y : lire(l, v, 64)) VERIFIER(std::isfinite(y) && std::fabs(y) < 4);
                    l.avancer(v * 8);
                }
            }
        }
    }
}

ESSAI(osc_sample_coupe_garde_la_boucle_du_lab) {
    // Un son du Lab dont on ne change que le départ tourne encore dans sa boucle à lui, sans couture.
    const auto x = sinus(2000, 1000, 61);
    const auto son = un_son(x, 1000);
    const Signal s = a_la_carte(coupe_et_lu(*son, {.debut = 40}, FS / HAUTE, 768000));
    const Signal tenu(s.begin() + 9600, s.end());
    VERIFIER(std::fabs(cents(hauteur_hz(tenu, 48000, 61.0 * FS / 1000), 61.0 * FS / 1000)) < 0.05);
    VERIFIER(repliement(tenu, 48000, 61.0 * FS / 1000).pire_db < -85);
}
