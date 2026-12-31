// TakoTakt Atelier : un son lu par grains (voix/oscillateurs/nuage.h), seul. Contre la console : essais/tels_quels/nuages.cpp.
#include <algorithm>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <ctime>
#include <memory>
#include <numbers>
#include <vector>

#include "essai.h"
#include "mesures/banc.h"
#include "voix/oscillateurs/nuage.h"

using namespace atelier;
using namespace atelier::banc;
using voix::osc::LectureNuage;
using voix::osc::Nuage;
using voix::osc::SonDePiste;

namespace {

constexpr double FS = 32728.5, HAUTE = 384000;

std::shared_ptr<const SonDePiste> sinus(int n, double hz, int canaux = 1) {
    std::vector<std::int16_t> x;
    for (int i = 0; i < n; i++)
        for (int c = 0; c < canaux; c++) x.push_back(static_cast<std::int16_t>(std::lround(12000 * std::sin(2 * std::numbers::pi * hz * i / FS))));
    return SonDePiste::faire(std::vector<SonDePiste::Brute>{{x, static_cast<std::uint32_t>(n), 0, 60, 127}}, canaux, FS, false, 0);
}
struct Joue {
    Signal g, d;
};
// n échantillons à la fréquence de la carte, « vitesse » fois la hauteur du son.
Joue jouer(LectureNuage& l, const Nuage& r, int n, double vitesse = 1, int unites = 1, bool muet = false) {
    Joue s;
    double g[8], d[8];
    for (int i = 0; i < n; i++) {
        l.lire(8, g, d, [&] {
            LectureNuage::Instant t;
            t.nuage = r;
            t.unites = unites;
            t.muet = muet;
            for (int u = 0; u < unites; u++) {
                t.vitesses[u] = vitesse * (1 + 0.01 * u) * FS / HAUTE;
                t.gauche[u] = t.droite[u] = 1;
            }
            return t;
        });
        s.g.push_back(g[0]);
        s.d.push_back(d[0]);
    }
    return s;
}
Joue une_note(const SonDePiste& son, const Nuage& r, int n, double vitesse = 1, std::uint64_t graine = 5) {
    LectureNuage l;
    l.preparer(HAUTE);
    l.commencer(son, 60, graine, false);
    return jouer(l, r, n, vitesse);
}
double crete(const Signal& s, std::size_t de = 0) {
    double c = 0;
    for (std::size_t i = de; i < s.size(); i++) c = std::max(c, std::fabs(s[i]));
    return c;
}
double saut(const Signal& s, std::size_t de = 0) {
    double c = 0;
    for (std::size_t i = de + 1; i < s.size(); i++) c = std::max(c, std::fabs(s[i] - s[i - 1]));
    return c;
}

}  // namespace

ESSAI(osc_nuage_garde_la_hauteur) {
    // Étiré, gelé ou à rebours, un sinus reste ce sinus, à la hauteur de la note.
    const auto son = sinus(40000, 440);
    for (const double marche : {100.0, 25.0, 0.7, 0.0, -100.0})
        for (const double demi_tons : {0.0, 7.0, -12.0}) {
            Nuage r;
            r.vitesse = marche;
            r.place = 40;
            const double v = std::exp2(demi_tons / 12), hz = 440 * v;
            const Joue s = une_note(*son, r, 96000, v);
            const Signal tenu(s.g.begin() + 9600, s.g.end());
            // (Les grains se calent l'un sur l'autre à une trame près : 5 cents au pire, une octave plus bas ; la console aussi.)
            VERIFIER(std::fabs(cents(hauteur_hz(tenu, 48000, hz), hz)) < 6);
            VERIFIER(std::fabs(20 * std::log10(crete(tenu) / (12000 / 32768.0))) < 1.5);
        }
}

ESSAI(osc_nuage_meme_graine_meme_son) {
    const auto son = sinus(30000, 330, 2);
    Nuage r;
    r.ecart_place = 70, r.ecart_hauteur = 30, r.ecart_pan = 100, r.ecart_niveau = 50, r.envers = 30, r.intervalle = 1, r.couches = 1;
    const Joue a = une_note(*son, r, 24000), b = une_note(*son, r, 24000), c = une_note(*son, r, 24000, 1, 6);
    VERIFIER(a.g == b.g && a.d == b.d);
    VERIFIER(a.g != c.g);
    VERIFIER(a.g != a.d);                   // d'un bord à l'autre
}

ESSAI(osc_nuage_tourne_ses_boutons_sans_claquer) {
    // La place et la taille d'un nuage gelé, tournées d'un trait : rien ne saute plus que le sinus lui-même.
    const auto son = sinus(60000, 220);
    LectureNuage l;
    l.preparer(HAUTE);
    l.commencer(*son, 60, 3, false);
    Nuage r;
    r.gel = true;
    Signal s;
    for (int i = 0; i < 200; i++) {
        r.place = i / 2.0;
        r.taille = 20 + i;
        const Joue j = jouer(l, r, 240);
        s.insert(s.end(), j.g.begin(), j.g.end());
    }
    VERIFIER(crete(s) < 0.8);
    VERIFIER(saut(s) < 2.5 * 2 * std::numbers::pi * 220 / 48000 * 0.366);
}

ESSAI(osc_nuage_repris_ou_change_sans_claquer) {
    const auto un = sinus(30000, 220), deux = sinus(9000, 300);
    LectureNuage l;
    l.preparer(HAUTE);
    l.commencer(*un, 60, 1, false);
    Signal s = jouer(l, {}, 4000).g;
    for (const auto& son : {un, deux, un}) {
        l.commencer(*son, 60, 2, true);
        const Joue j = jouer(l, {}, 4000);
        s.insert(s.end(), j.g.begin(), j.g.end());
    }
    VERIFIER(saut(s, 200) < 0.05);
}

ESSAI(osc_nuage_au_bout_de_tout) {
    // Des sons minuscules, des fenêtres fermées ou retournées, tout à fond : du son, jamais un « pas un nombre ».
    for (const int n : {1, 2, 40, 100, 5000})
        for (const int canaux : {1, 2}) {
            const auto son = sinus(n, 500, canaux);
            for (int k = 0; k < 24; k++) {
                Nuage r;
                r.debut = k % 3 == 0 ? 100 : 30 * (k % 3), r.fin = k % 2 == 0 ? 0 : 100;
                r.taille = k % 4 < 2 ? 5 : 500, r.densite = k % 5 < 2 ? 100 : 1, r.couches = k % 4;
                r.vitesse = -200 + 100 * (k % 5), r.place = 25 * (k % 5), r.tempo = k % 7, r.gel = k % 6 == 0;
                r.ecart_place = r.ecart_hauteur = r.ecart_pan = r.ecart_niveau = k % 2 == 0 ? 100 : 0;
                r.intervalle = k % 6, r.part = 100, r.envers = 50, r.forme = k % 4, r.a_l_envers = k % 3 == 1;
                LectureNuage l;
                l.preparer(HAUTE);
                l.commencer(*son, 60, static_cast<std::uint64_t>(k), false);
                for (const double v : {0.1, 1.0, 9.0}) {
                    const Joue s = jouer(l, r, 1200, v, 1 + k % 4, k % 11 == 0);
                    bool nombre = true;
                    for (std::size_t i = 0; i < s.g.size(); i++) nombre = nombre && std::isfinite(s.g[i]) && std::isfinite(s.d[i]) && std::fabs(s.g[i]) < 64;
                    VERIFIER(nombre);
                }
            }
        }
}

ESSAI(osc_nuage_a_l_envers) {
    // WAY : le nuage du son retourné. Une montée lue à l'envers descend.
    std::vector<std::int16_t> x;
    for (int i = 0; i < 60000; i++) x.push_back(static_cast<std::int16_t>(std::lround(20000.0 * i / 60000 * std::sin(2 * std::numbers::pi * 300 * i / FS))));
    const auto son = SonDePiste::faire(std::vector<SonDePiste::Brute>{{x, 60000, 0, 60, 127}}, 1, FS, false, 0);
    Nuage r;
    auto part = [&](bool envers) {
        r.a_l_envers = envers;
        const Joue s = une_note(*son, r, 72000);
        const Signal debut(s.g.begin() + 2000, s.g.begin() + 10000), fin(s.g.begin() + 60000, s.g.begin() + 68000);
        return crete(fin) / crete(debut);
    };
    VERIFIER(part(false) > 3);
    VERIFIER(part(true) < 0.4);
}

BANC(osc_nuage_ce_qu_il_coute) {
    const auto son = sinus(60000, 220, 2);
    struct Cas {
        const char* nom;
        Nuage r;
        int unites;
    };
    Nuage nappe;
    nappe.taille = 417, nappe.densite = 21, nappe.couches = 1, nappe.vitesse = 20, nappe.ecart_place = 75, nappe.ecart_pan = 70;
    Nuage plein = nappe;
    plein.couches = 3, plein.densite = 100;
    for (const Cas& c : {Cas{"au départ", {}, 1}, Cas{"nappe", nappe, 1}, Cas{"nappe, unisson de 4", nappe, 4}, Cas{"tout à fond", plein, 1}}) {
        LectureNuage l;
        l.preparer(HAUTE);
        l.commencer(*son, 60, 1, false);
        const std::clock_t t = std::clock();
        jouer(l, c.r, 480000, 1.3, c.unites);
        std::printf("    %-24s %5.2f %% d'un cœur\n", c.nom, 100.0 * static_cast<double>(std::clock() - t) / CLOCKS_PER_SEC / 10);
    }
}
