// TakoTakt Atelier : la Largeur. Ce qu'elle fait du côté, et surtout ce qu'elle ne fait pas au milieu : un
// son mono reste le même son, écouté en mono, quels que soient ses réglages.
#include <algorithm>
#include <cmath>
#include <cstddef>
#include <cstdint>
#include <cstdio>
#include <tuple>

#include "effets/espace/outils_espace.h"
#include "effets/espace/queues.h"

using namespace atelier;
using namespace atelier::banc;
using namespace atelier::banc::espace;

namespace {

Signal milieu(const Son& s) { return s.mono(); }
Signal cote(const Son& s) {
    Signal c(s.g.size());
    for (std::size_t i = 0; i < c.size(); i++) c[i] = 0.5 * (s.g[i] - s.d[i]);
    return c;
}
Son large(std::size_t n, std::uint64_t graine) {
    Son s = des_deux(bruit(0.4, n, graine));
    const Signal autre = bruit(0.4, n, graine + 100);
    for (std::size_t i = 0; i < n; i++) s.d[i] = 0.5 * s.d[i] + 0.5 * autre[i];
    return s;
}

}  // namespace

ESSAI(espace_largeur) {
    commun("largeur", {{"largeur.largeur", 160}, {"largeur.decalage", 12}, {"largeur.graves", 1}, {"largeur.phase", 60}, {"largeur.pivot", 30}});
    VERIFIER(pire_clic("largeur", {}).pendant_db < -30);
    secouer("largeur", 400);
    // Telle qu'on la pose : le son d'entrée, au bit près.
    const Son s = large(4800, 1);
    const Son pareil = EffetNu("largeur").passer(s, 0);
    VERIFIER(nul_db(s.g, pareil.g) < -300 && nul_db(s.d, pareil.d) < -300);
}

// Un son mono reste compatible mono : écouté en mono, c'est le son d'entrée (fois la sortie), au bit près tant
// que la phase est à zéro, quels que soient la largeur, le pivot, le décalage et les graves.
ESSAI(espace_largeur_mono_reste_compatible_mono) {
    const Son mono = des_deux(bruit(0.5, 24000, 3));
    Hasard h(17);
    double pire = SILENCE_DB;
    for (int fois = 0; fois < 40; fois++) {
        const Reglages r = {{"largeur.largeur", 200 * h.unite()}, {"largeur.pivot", 200 * h.unite() - 100}, {"largeur.graves", fois % 2},
                            {"largeur.sous", 20 + 1980 * h.unite()}, {"largeur.decalage", fois % 3 == 0 ? 0 : 30 * h.unite()}};
        pire = std::max(pire, nul_db(mono.g, milieu(EffetNu("largeur", r).passer(mono, 0))));
    }
    VERIFIER(pire < -300);
    // Avec la phase, le milieu passe par une chaîne de passe-tout : son spectre ne bouge pas (rien ne s'annule),
    // sa forme d'onde si. Mesuré à chaque fréquence, sur un sinus.
    double ecart = 0;
    for (const double hz : {40.0, 110.0, 1000.0, 6000.0, 15000.0})
        for (const double phase : {45.0, 90.0, 180.0}) {
            const Son s = EffetNu("largeur", {{"largeur.phase", phase}, {"largeur.largeur", 200}, {"largeur.decalage", 8}}).passer(des_deux(sinus(hz, 0.5, 48000, 48000)));
            const Signal m = milieu(s);
            ecart = std::max(ecart, std::fabs(niveaux(Signal(m.begin() + 24000, m.end())).rms_db - niveaux(sinus(hz, 0.5, 48000, 24000)).rms_db));
        }
    VERIFIER(ecart < 0.001);
    std::printf("    40 réglages au hasard : le milieu diffère de l'entrée de %.0f dB ; avec la phase, son niveau bouge de %.5f dB au plus\n", pire, ecart);
}

// La largeur est le volume du côté ; à 0 %, les deux côtés sont les mêmes.
ESSAI(espace_largeur_le_cote) {
    const Son s = large(24000, 5);
    for (const double l : {0.0, 50.0, 100.0, 200.0}) {
        const Son r = EffetNu("largeur", {{"largeur.largeur", l}}).passer(s, 0);
        Signal attendu = cote(s);
        for (double& v : attendu) v *= l / 100;
        VERIFIER(nul_db(milieu(s), milieu(r)) < -300);
        VERIFIER(l == 0 ? niveaux(cote(r)).crete_db == SILENCE_DB : nul_db(attendu, cote(r)) < -300);
    }
    // Le pivot : le milieu va d'un côté, la somme ne change pas. À 100, il est tout à droite.
    const Son p = EffetNu("largeur", {{"largeur.pivot", 100}}).passer(des_deux(bruit(0.5, 4800, 6)), 0);
    VERIFIER(niveaux(p.g).crete_db == SILENCE_DB);
    VERIFIER(nul_db(bruit(0.5, 4800, 6), milieu(p)) < -300);
}

// Les graves au centre : sous la fréquence dite, plus de côté (12 dB par octave) ; au-dessus, il reste.
ESSAI(espace_largeur_graves_au_centre) {
    for (const auto& [hz, borne_bas, borne_haut] : {std::tuple<double, double, double>{30, -30, -18}, {120, -3.2, -2.8}, {1000, -0.01, 0.01}}) {
        Son s = des_deux(sinus(hz, 0.5, 48000, 48000));
        for (double& v : s.d) v = -v;       // tout au côté
        const Son r = EffetNu("largeur", {{"largeur.graves", 1}, {"largeur.sous", 120}}).passer(s);
        const Signal c = cote(r);
        const double reste = niveaux(Signal(c.begin() + 24000, c.end())).rms_db - niveaux(sinus(hz, 0.5, 48000, 24000)).rms_db;
        VERIFIER(reste > borne_bas && reste < borne_haut);
    }
}

// Le décalage élargit un son mono : les deux côtés diffèrent, sans rien changer au milieu.
ESSAI(espace_largeur_decalage) {
    const Son mono = des_deux(bruit(0.5, 48000, 9));
    const Son r = EffetNu("largeur", {{"largeur.decalage", 12}}).passer(mono, 0);
    VERIFIER(nul_db(mono.g, milieu(r)) < -300);
    // Le côté est le milieu, 12 ms plus tard (576 trames), à la trame près.
    Signal tard(mono.g.size(), 0.0);
    for (std::size_t i = 576; i < tard.size(); i++) tard[i] = mono.g[i - 576];
    VERIFIER(nul_db(tard, cote(r)) < -200);
    // Tourné pendant qu'il joue : il glisse, sans cassure (espace_largeur le mesure), et le milieu ne bouge pas.
    EffetNu e("largeur", {{"largeur.decalage", 3}});
    e.passer(mono);
    e.regler("largeur.decalage", 25);
    VERIFIER(nul_db(mono.g, milieu(e.passer(mono, 0))) < -300);
}

// La phase tourne le côté par rapport au milieu : à 90° il est en quadrature, à 180° gauche et droite
// s'échangent. De 100 Hz à 20 kHz, à 1° près.
ESSAI(espace_largeur_phase) {
    double pire = 0, niveau = 0;
    for (const double hz : {100.0, 300.0, 1000.0, 5000.0, 12000.0, 20000.0})
        for (const double phase : {30.0, 90.0, 150.0}) {
            // Le milieu et le côté portent le même sinus (tout à gauche) : l'angle entre eux à la sortie.
            Son s = des_deux(sinus(hz, 0.5, 48000, 48000));
            for (double& v : s.d) v = 0;
            const Son r = EffetNu("largeur", {{"largeur.phase", phase}}).passer(s);
            const Raie m = raie(milieu(r), 24000, 24000, hz, 48000), c = raie(cote(r), 24000, 24000, hz, 48000);
            double angle = 360 * (c.phase - m.phase);
            angle -= 360 * std::round(angle / 360);
            pire = std::max(pire, std::fabs(std::fabs(angle) - phase));
            niveau = std::max(niveau, std::fabs(20 * std::log10(c.niveau / m.niveau)));
        }
    VERIFIER(pire < 1);
    // Les deux chaînes ne sont à 90° qu'à 0,7° près : entre 0 et 180°, le côté en bouge de 0,05 dB au plus.
    VERIFIER(niveau < 0.06);
    const Son s = large(24000, 11);
    const Son r = EffetNu("largeur", {{"largeur.phase", 180}}).passer(s, 0);
    // À 180° : la gauche de l'un est la droite de l'autre (toutes deux passées par la même chaîne).
    const Son g_seule = EffetNu("largeur", {{"largeur.phase", 180}, {"largeur.largeur", 0}}).passer(des_deux(s.g), 0);
    const Son d_seule = EffetNu("largeur", {{"largeur.phase", 180}, {"largeur.largeur", 0}}).passer(des_deux(s.d), 0);
    VERIFIER(nul_db(d_seule.g, r.g) < -250 && nul_db(g_seule.g, r.d) < -250);
    std::printf("    l'angle du côté : à %.2f° de celui demandé, de 100 Hz à 20 kHz ; son niveau : à %.3f dB\n", pire, niveau);
}
