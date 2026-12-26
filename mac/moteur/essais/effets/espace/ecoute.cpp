// TakoTakt Atelier : chaque effet d'espace, avant et après (make -C mac ecoute, dans build/ecoute/effets/), son
// coût (make -C mac banc), et ce qu'ils tiennent tous : le même son quels que soient les lots.
//
// Les sons d'essai sont faits ici : ils ne dépendent ni des oscillateurs, ni de la batterie.
#include <algorithm>
#include <cmath>
#include <cstddef>
#include <cstdio>
#include <string>
#include <tuple>
#include <utility>

#include "effets/espace/outils_espace.h"

using namespace atelier;
using namespace atelier::banc;
using namespace atelier::banc::espace;

namespace {

constexpr double F = 48000;

Son vide(double secondes) { return des_deux(silence(static_cast<std::size_t>(secondes * F) / TOUR * TOUR), F); }

// Une note : ses harmoniques une à une, les aigus s'éteignent les premiers.
void jouer(Son& s, double debut_s, double duree_s, int note, double force, double pano, double clarte) {
    const double f0 = 440 * std::exp2((note - 69) / 12.0);
    const auto a = static_cast<std::size_t>(debut_s * F), n = static_cast<std::size_t>(duree_s * F);
    for (int h = 1; h * f0 < 16000 && h <= 60; h++) {
        const double pas = 2 * PI * h * f0 / F, baisse = (1 + h * f0 / clarte) / F;
        for (std::size_t i = 0; i < n && a + i < s.g.size(); i++) {
            const double t = static_cast<double>(i);
            const double v = force / h * std::sin(pas * t) * std::exp(-t * baisse) * std::min({1.0, t / 96, static_cast<double>(n - i) / 960});
            s.g[a + i] += v * (1 - std::max(0.0, pano));
            s.d[a + i] += v * (1 + std::min(0.0, pano));
        }
    }
}

// Deux mesures à 100 BPM, puis du silence pour entendre la queue.
Son arpege() {
    Son s = vide(9.6);
    static constexpr int NOTES[] = {57, 64, 69, 72, 76, 72, 69, 64, 55, 62, 67, 71, 74, 71, 67, 62};
    for (int k = 0; k < 16; k++) jouer(s, 0.3 * k, 0.28, NOTES[k], 0.3, 0, 900);
    return s;
}
Son accords() {
    Son s = vide(9.6);
    static constexpr int ACCORDS[2][4] = {{57, 60, 64, 67}, {53, 57, 60, 64}};
    for (int m = 0; m < 2; m++)
        for (int v = 0; v < 4; v++) jouer(s, 2.4 * m, 2.3, ACCORDS[m][v], 0.13, 0, 2500);
    return s;
}
Son la_batterie() {
    Son s = vide(9.6);
    Hasard h(21);
    for (int k = 0; k < 16; k++) {
        const auto a = static_cast<std::size_t>(0.3 * k * F);
        double avant = 0;
        for (std::size_t i = 0; i < 14000 && a + i < s.g.size(); i++) {
            const double t = static_cast<double>(i) / F, b = h.signe();
            double v = 0;
            if (k % 4 == 0 || k % 8 == 5) v += 0.7 * std::sin(2 * PI * (48 * t + 5 * (1 - std::exp(-t * 28)))) * std::exp(-t * 9);
            if (k % 4 == 2) v += 0.3 * b * std::exp(-t * 18) + 0.3 * std::sin(2 * PI * 190 * t) * std::exp(-t * 22);
            v += 0.12 * (b - avant) * std::exp(-t * (k % 2 == 0 ? 60 : 22));
            avant = b;
            s.g[a + i] += v;
            s.d[a + i] += v;
        }
    }
    return s;
}

// Le son dans l'effet, tel qu'il sort (un effet d'espace ne se compare pas au même volume : sa queue est son
// propos), ramené sous la pleine échelle s'il la dépasse.
void apres(const std::string& nom, const Son& avant, const std::string& module, const Reglages& r) {
    Son s = passer_effet(module, r, avant);
    const double crete = std::max(niveaux(s.g).crete_db, niveaux(s.d).crete_db);
    if (crete > -0.5) {
        const double gain = std::pow(10.0, (-0.5 - crete) / 20);
        for (Signal* c : {&s.g, &s.d})
            for (double& v : *c) v *= gain;
    }
    VERIFIER(ecouter("effets", nom, s));
}

// L'effet nu, sur dix secondes de bruit des deux côtés ; le meilleur de trois passages.
void cout(const std::string& module, const Reglages& r, const std::string& quoi) {
    static const Son s = des_deux(bruit(0.25, 480000, 3));
    double calcul = 1e9;
    for (int fois = 0; fois < 3; fois++) {
        EffetNu e(module, r);
        calcul = std::min(calcul, calcul_s([&] { e.passer(s); }));
    }
    dire_cout(quoi, calcul, 10);
}

}  // namespace

ECOUTE(espace_ecoute) {
    const Son a = arpege(), c = accords(), b = la_batterie();
    VERIFIER(ecouter("effets", "espace - avant, arpege", a) && ecouter("effets", "espace - avant, accords", c) && ecouter("effets", "espace - avant, batterie", b));
    apres("echo - arpege, croise, 3 pas", a, "echo", {{"echo.temps_pas", 3}, {"echo.retour", 55}, {"echo.melange", 35}});
    apres("echo - arpege, comme la DS", a, "echo", {{"echo.temps_pas", 3}, {"echo.retour", 55}, {"echo.coupe_haut", 5579}, {"echo.melange", 35}});
    apres("echo - arpege, bande (derive, filtres)", a, "echo", {{"echo.temps_pas", 6}, {"echo.retour", 70}, {"echo.derive", 35}, {"echo.coupe_haut", 3500}, {"echo.coupe_bas", 180}, {"echo.melange", 40}});
    apres("echo - batterie, s'efface sous le signal", b, "echo", {{"echo.temps_pas", 3}, {"echo.retour", 60}, {"echo.efface", 90}, {"echo.melange", 45}});
    static const char* LIEUX[] = {"piece", "chambre", "salle", "plaque", "nef", "ressort"};
    for (int l = 0; l < 6; l++) apres(std::string("reverbe - arpege, ") + LIEUX[l], a, "reverbe", {{"reverbe.lieu", static_cast<double>(l)}, {"reverbe.melange", 35}});
    apres("reverbe - batterie, salle 1,2 s", b, "reverbe", {{"reverbe.duree", 1200}, {"reverbe.melange", 30}});
    apres("reverbe - batterie, ressort", b, "reverbe", {{"reverbe.lieu", 5}, {"reverbe.duree", 1500}, {"reverbe.melange", 35}});
    apres("reverbe - accords, nef 6 s, ondulation", c, "reverbe", {{"reverbe.lieu", 4}, {"reverbe.duree", 6000}, {"reverbe.ondulation", 60}, {"reverbe.amorti", 35}, {"reverbe.melange", 45}});
    apres("reverbe - accords, plaque sans amorti", c, "reverbe", {{"reverbe.lieu", 3}, {"reverbe.duree", 2500}, {"reverbe.amorti", 0}, {"reverbe.melange", 40}});
    apres("grains - accords, une octave plus haut", c, "grains", {{"grains.hauteur", 12}, {"grains.ecart", 40}, {"grains.position", 10}, {"grains.melange", 45}});
    apres("grains - arpege, a l'envers, epars", a, "grains", {{"grains.sens", 1}, {"grains.taille", 220}, {"grains.densite", 9}, {"grains.ecart", 70}, {"grains.position", 20}, {"grains.melange", 55}});
    apres("grains - batterie, courts et serres", b, "grains", {{"grains.taille", 25}, {"grains.densite", 80}, {"grains.ecart", 30}, {"grains.hauteur", -5}, {"grains.melange", 60}});
    apres("resonateur - batterie, corde C2", b, "resonateur", {{"resonateur.melange", 50}});
    apres("resonateur - batterie, tube G1", b, "resonateur", {{"resonateur.sorte", 1}, {"resonateur.note", 43}, {"resonateur.melange", 50}});
    apres("resonateur - batterie, barre C3", b, "resonateur", {{"resonateur.sorte", 2}, {"resonateur.note", 60}, {"resonateur.duree", 2500}, {"resonateur.melange", 60}});
    apres("resonateur - batterie, membrane E2", b, "resonateur", {{"resonateur.sorte", 3}, {"resonateur.note", 52}, {"resonateur.duree", 700}, {"resonateur.melange", 60}});
    apres("resonateur - arpege, corde, ecart 20 c", a, "resonateur", {{"resonateur.note", 45}, {"resonateur.ecart", 20}, {"resonateur.duree", 3000}, {"resonateur.melange", 35}});
    apres("largeur - arpege, mono elargi (decalage 14 ms)", a, "largeur", {{"largeur.decalage", 14}});
    apres("largeur - batterie, 160 %, graves au centre", b, "largeur", {{"largeur.largeur", 160}, {"largeur.decalage", 9}, {"largeur.graves", 1}, {"largeur.sous", 150}});
}

// Le Gel se joue : l'accord est gelé au milieu de la première mesure, tenu, puis relâché.
ECOUTE(espace_ecoute_gel) {
    const Son c = accords();
    for (const auto& [nom, diffusion, hauteur] : {std::tuple<const char*, double, double>{"gel - accords, boucle de 300 ms", 0, 0}, {"gel - accords, nappe", 100, 0}, {"gel - accords, nappe une quinte plus haut", 80, 7}}) {
        couleur::Passage p("gel", {{"gel.taille", 300}, {"gel.diffusion", diffusion}, {"gel.hauteur", hauteur}, {"gel.fondu", 400}, {"gel.melange", 60}});
        Son s = vide(0);
        const std::size_t pas = static_cast<std::size_t>(1.2 * F) / TOUR * TOUR;
        for (std::size_t i = 0; i + pas <= c.g.size(); i += pas) {
            if (i == pas) p.regler("gel.geler", 1);
            if (i == 5 * pas) p.regler("gel.geler", 0);
            Son morceau = des_deux(Signal(c.g.begin() + static_cast<std::ptrdiff_t>(i), c.g.begin() + static_cast<std::ptrdiff_t>(i + pas)));
            morceau.d = Signal(c.d.begin() + static_cast<std::ptrdiff_t>(i), c.d.begin() + static_cast<std::ptrdiff_t>(i + pas));
            const Son r = p.passer(morceau);
            s.g.insert(s.g.end(), r.g.begin(), r.g.end());
            s.d.insert(s.d.end(), r.d.begin(), r.d.end());
        }
        VERIFIER(ecouter("effets", nom, s));
    }
}

BANC(espace_couts) {
    cout("echo", {}, "Écho");
    cout("echo", {{"echo.derive", 30}, {"echo.coupe_haut", 4000}, {"echo.coupe_bas", 150}, {"echo.efface", 50}}, "Écho, dérive et filtres");
    for (int l = 0; l < 6; l++) cout("reverbe", {{"reverbe.lieu", static_cast<double>(l)}}, std::string("Réverbe, ") + (l == 0 ? "pièce" : l == 1 ? "chambre" : l == 2 ? "salle" : l == 3 ? "plaque" : l == 4 ? "nef" : "ressort"));
    cout("reverbe", {{"reverbe.ondulation", 0}}, "Réverbe, salle, sans ondulation");
    cout("grains", {}, "Grains (2 à la fois)");
    cout("grains", {{"grains.taille", 400}, {"grains.densite", 60}}, "Grains, 24 à la fois");
    cout("grains", {{"grains.taille", 1000}, {"grains.densite", 200}}, "Grains, autant qu'il en tient (48)");
    cout("grains", {{"grains.taille", 400}, {"grains.densite", 60}, {"grains.hauteur", 24}}, "Grains, deux octaves plus haut (12 à la fois)");
    cout("gel", {}, "Gel, pas gelé");
    cout("gel", {{"gel.geler", 1}}, "Gel, gelé");
    cout("gel", {{"gel.geler", 1}, {"gel.diffusion", 100}, {"gel.hauteur", 12}}, "Gel, nappe une octave plus haut");
    for (int s = 0; s < 4; s++) cout("resonateur", {{"resonateur.sorte", static_cast<double>(s)}}, std::string("Résonateur, ") + (s == 0 ? "corde" : s == 1 ? "tube" : s == 2 ? "barre" : "membrane"));
    cout("largeur", {}, "Largeur, telle quelle");
    cout("largeur", {{"largeur.decalage", 12}, {"largeur.phase", 90}, {"largeur.graves", 1}}, "Largeur, décalage, phase, graves au centre");
}

// Les lots coupés n'importe où (un événement les raccourcit) : le même son, pour chaque effet.
ESSAI(espace_lots_de_toutes_tailles) {
    Son entree = des_deux(bruit(0.5, 24000, 5));
    entree.d = bruit(0.5, 24000, 6);
    for (const auto& [module, r] : {std::pair<const char*, Reglages>{"echo", {{"echo.synchro", 0}, {"echo.temps", 40}, {"echo.derive", 50}, {"echo.coupe_haut", 3000}, {"echo.efface", 40}}},
                                    {"reverbe", {{"reverbe.duree", 600}, {"reverbe.ondulation", 60}, {"reverbe.avance", 12}, {"reverbe.coupe_bas", 100}}},
                                    {"reverbe", {{"reverbe.lieu", 5}}},
                                    {"grains", {{"grains.ecart", 60}, {"grains.hauteur", 5}, {"grains.sens", 2}, {"grains.position", 3}}},
                                    {"gel", {{"gel.geler", 1}, {"gel.taille", 80}}},
                                    {"resonateur", {{"resonateur.ecart", 10}}},
                                    {"resonateur", {{"resonateur.sorte", 3}}},
                                    {"largeur", {{"largeur.decalage", 7.3}, {"largeur.phase", 45}, {"largeur.graves", 1}, {"largeur.largeur", 150}}}}) {
        EffetNu a(module, r), b(module, r);
        const Son sa = a.passer(entree), sb = b.passer(entree, 0);
        const double nul = std::max(nul_db(sa.g, sb.g), nul_db(sa.d, sb.d));
        if (nul >= -200) std::printf("      %s : %.0f dB\n", module, nul);
        VERIFIER(nul < -200);
    }
}

// À 44,1 et à 96 kHz comme à 48 : rien de fou, et les temps restent des temps.
ESSAI(espace_aux_autres_frequences) {
    for (const double f : {44100.0, 96000.0}) {
        const Son coup = impulsion(1.0, 1, 1, f);
        for (const char* module : {"echo", "reverbe", "grains", "gel", "resonateur", "largeur"}) {
            const Son s = EffetNu(module, {{"gel.geler", 1}}, f).passer(des_deux(bruit(0.5, static_cast<std::size_t>(f), 3), f), 0);
            double crete = 0;
            for (const Signal* c : {&s.g, &s.d})
                for (const double v : *c) crete = std::isfinite(v) ? std::max(crete, std::fabs(v)) : 1e300;
            VERIFIER(crete < 8);
        }
        // L'avance de la Réverbe et le décalage de la Largeur, en millisecondes à toute fréquence.
        const Son large = EffetNu("largeur", {{"largeur.decalage", 10}}, f).passer(coup, 0);
        VERIFIER(plus_fort(large.g, 1) == static_cast<std::size_t>(std::lround(0.010 * f)));
    }
}
