// TakoTakt Atelier : l'Écho. Son temps à l'échantillon, sa boucle, ses filtres, ce qu'il efface, sa queue.
#include <algorithm>
#include <cmath>
#include <cstddef>
#include <cstdio>
#include <utility>

#include "effets/espace/outils_espace.h"
#include "effets/espace/queues.h"

using namespace atelier;
using namespace atelier::banc;
using namespace atelier::banc::espace;
namespace queues = atelier::effets::espace::queues;

namespace {

const Reglages LIBRE = {{"echo.synchro", 0}, {"echo.croise", 0}};

}  // namespace

ESSAI(espace_echo) {
    commun("echo", {{"echo.synchro", 0}, {"echo.temps", 120}, {"echo.retour", 60}, {"echo.derive", 30}, {"echo.coupe_haut", 4000}, {"echo.coupe_bas", 150}, {"echo.efface", 40}});
    secouer("echo", 40);
}

// Le temps est juste à l'échantillon : une impulsion revient à la trame dite, puis à deux fois, à trois fois,
// et chaque répétition est la précédente multipliée par le retour, au bit près. En millisecondes comme en pas.
ESSAI(espace_echo_temps_a_l_echantillon) {
    for (const double f : {44100.0, 48000.0, 96000.0}) {
        for (const double ms : {1.0, 37.3, 250.0, 1000.0}) {
            const auto trames = static_cast<std::size_t>(std::max(16.0, std::round(0.001 * ms * f)));
            const Son s = EffetNu("echo", avec(LIBRE, {{"echo.temps", ms}, {"echo.retour", 50}}), f).passer(impulsion(3.2 * 0.001 * ms + 0.01, 1, 0.5, f), 0);
            for (std::size_t i = 0; i < s.g.size(); i++) {
                const bool sur = i > 0 && i % trames == 0;
                const double attendu = sur ? std::pow(0.5, static_cast<double>(i / trames) - 1) : 0;
                if (s.g[i] != attendu || s.d[i] != 0.5 * attendu) {
                    VERIFIER(s.g[i] == attendu && s.d[i] == 0.5 * attendu);
                    return;
                }
            }
        }
        // Calé sur le morceau : six doubles croches à 124 BPM font 725,806 ms.
        EffetNu e("echo", {{"echo.croise", 0}, {"echo.temps_pas", 6}}, f);
        e.ctx.tempo = 124;
        const Son s = e.passer(impulsion(1, 1, 1, f), 0);
        const auto attendu = static_cast<std::size_t>(std::round(6 * 15.0 / 124 * f));
        VERIFIER(plus_fort(s.g) == attendu && s.g[attendu] == 1);
        VERIFIER(queues::echo_trames(true, 0, 6, 124, f) == static_cast<double>(attendu));
    }
    // Au-delà de quatre secondes (seize pas à 40 BPM en font six), le temps est divisé par deux.
    VERIFIER(queues::echo_trames(true, 0, 16, 40, 48000) == 3 * 48000);
}

// Croisé, c'est l'écho de la DS : l'entrée va à gauche (les deux côtés ensemble), la gauche nourrit la droite,
// la droite nourrit la gauche.
ESSAI(espace_echo_croise) {
    const Son s = EffetNu("echo", {{"echo.synchro", 0}, {"echo.temps", 10}, {"echo.retour", 50}}).passer(impulsion(0.1, 1, 0.5), 0);
    for (std::size_t i = 0; i < s.g.size(); i++) {
        const std::size_t k = i / 480;
        const bool sur = i > 0 && i % 480 == 0;
        const double niveau = sur ? 0.75 * std::pow(0.5, static_cast<double>(k) - 1) : 0;
        VERIFIER(s.g[i] == (k % 2 == 1 ? niveau : 0));
        VERIFIER(s.d[i] == (k % 2 == 0 ? niveau : 0));
    }
}

// Chaque côté a son temps : une impulsion revient à gauche tous les « gauche », à droite tous les « part × gauche », à la trame
// et au niveau près. Croisé, les deux temps alternent.
ESSAI(espace_echo_deux_temps) {
    constexpr double PARTS[] = {1, 0.25, 1.0 / 3, 0.5, 2.0 / 3, 0.75, 4.0 / 3, 1.5, 2};
    VERIFIER(reg::trouver(std::string_view("echo.droite"))->max == static_cast<double>(std::size(PARTS)) - 1);
    const auto reviennent = [](const Signal& s, std::size_t tous_les, double niveau) {
        for (std::size_t i = 0; i < s.size(); i++) {
            const bool sur = i > 0 && i % tous_les == 0;
            if (s[i] != (sur ? niveau * std::pow(0.5, static_cast<double>(i / tous_les) - 1) : 0)) return false;
        }
        return true;
    };
    for (std::size_t k = 0; k < std::size(PARTS); k++)
        for (const double ecart : {0.0, -5.0, 3.2}) {
            // Six pas à 120 : 750 ms ; et 200 ms, libre.
            for (const bool cale : {true, false}) {
                EffetNu e("echo", {{"echo.croise", 0}, {"echo.retour", 50}, {"echo.synchro", cale}, {"echo.temps_pas", 6}, {"echo.temps", 200}, {"echo.droite", static_cast<double>(k)}, {"echo.ecart", ecart}});
                e.ctx.tempo = 120;
                const Son s = e.passer(impulsion(2, 1, 0.5), 0);
                const double gauche = cale ? 36000 : 9600;
                VERIFIER(reviennent(s.g, static_cast<std::size_t>(gauche), 1));
                VERIFIER(reviennent(s.d, static_cast<std::size_t>(std::round(gauche * PARTS[k] * (1 + 0.01 * ecart))), 0.5));
            }
        }
    // Croisé, 100 ms et ×3/2 : à gauche à 100, à droite 150 plus tard, à gauche 100 plus tard encore…
    const Son s = EffetNu("echo", {{"echo.synchro", 0}, {"echo.temps", 100}, {"echo.retour", 50}, {"echo.droite", 7}}).passer(impulsion(0.7, 1, 1), 0);
    for (std::size_t i = 0; i < s.g.size(); i++) {
        const std::size_t tour = i / 12000, reste = i % 12000;
        VERIFIER(s.g[i] == (reste == 4800 ? std::pow(0.25, static_cast<double>(tour)) : 0));
        VERIFIER(s.d[i] == (reste == 0 && i > 0 ? 0.5 * std::pow(0.25, static_cast<double>(tour) - 1) : 0));
    }
    // Trois secondes ×2 en feraient six : trois.
    VERIFIER(queues::echo_trames(false, 3000, 0, 120, 48000, queues::echo_part(8, 0)) == 3 * 48000);
}

// Les filtres sont dans la boucle : la répétition de rang k est passée k fois par eux. Un pôle chacun.
ESSAI(espace_echo_filtres_dans_la_boucle) {
    const double f = 48000, haut = 3000, bas = 300;
    const Son s = EffetNu("echo", avec(LIBRE, {{"echo.temps", 100}, {"echo.retour", 80}, {"echo.coupe_haut", haut}, {"echo.coupe_bas", bas}})).passer(impulsion(0.75), 0);
    double pire = 0;
    for (const double hz : {100.0, 300.0, 1000.0, 3000.0, 8000.0}) {
        const double u_haut = std::tan(PI * hz / f) / std::tan(PI * haut / f), u_bas = std::tan(PI * hz / f) / std::tan(PI * bas / f);
        const double tour = 1 / std::sqrt(1 + u_haut * u_haut) * u_bas / std::sqrt(1 + u_bas * u_bas);
        for (int k = 1; k <= 5; k++) {
            // Chaque répétition tient dans son dixième de seconde.
            const double lu = raie(s.g, static_cast<std::size_t>(k) * 4800, 4800, hz, f).niveau;
            const double attendu = std::pow(0.8, k - 1) * std::pow(tour, k);
            pire = std::max(pire, std::fabs(20 * std::log10(lu / attendu)));
        }
    }
    VERIFIER(pire < 0.05);
    std::printf("    cinq répétitions, de 100 Hz à 8 kHz : à %.4f dB de la théorie d'un pôle par tour\n", pire);
}

// « S'efface » : tant que le son d'entrée est là, on n'entend presque plus l'écho ; il revient quand le son
// s'arrête, au niveau qu'il aurait eu.
ESSAI(espace_echo_s_efface_sous_le_signal) {
    const Reglages r = avec(LIBRE, {{"echo.temps", 200}, {"echo.retour", 70}});
    Son entree = des_deux(sinus(440, 0.5, 48000, 48000));
    entree.g.resize(96000, 0.0);
    entree.d.resize(96000, 0.0);
    const Son sans = EffetNu("echo", r).passer(entree), avec_ = EffetNu("echo", avec(r, {{"echo.efface", 100}})).passer(entree);
    const double pendant = niveaux(Signal(avec_.g.begin() + 24000, avec_.g.begin() + 48000)).rms_db - niveaux(Signal(sans.g.begin() + 24000, sans.g.begin() + 48000)).rms_db;
    const double apres = niveaux(Signal(avec_.g.begin() + 76800, avec_.g.end())).rms_db - niveaux(Signal(sans.g.begin() + 76800, sans.g.end())).rms_db;
    VERIFIER(pendant < -26);
    VERIFIER(std::fabs(apres) < 0.5);
    std::printf("    sous un son à −6 dB, l'écho baisse de %.1f dB ; 0,6 s après sa fin, il est à %+.2f dB de l'écho sans effacement\n", -pendant, apres);
}

// Le temps change : la répétition glisse (aucun clic : espace_echo le mesure), puis le nouveau temps est exact.
ESSAI(espace_echo_le_temps_glisse_puis_tombe_juste) {
    EffetNu e("echo", avec(LIBRE, {{"echo.temps", 80}, {"echo.retour", 0}}));
    e.passer(des_deux(bruit(0.3, 24000, 4)));
    e.regler("echo.temps", 143.7);
    e.passer(des_deux(bruit(0.3, 96000, 5)));
    const Son s = e.passer(impulsion(0.5), 0);
    const std::size_t ou = plus_fort(s.g, 1);
    VERIFIER(ou == static_cast<std::size_t>(std::round(143.7 * 48)));
    VERIFIER(s.g[ou] == 1);
}

// À 100 % de retour, la boucle tient ce qu'elle a sans le perdre ; nourrie sans fin, elle s'arrête au garde-fou.
ESSAI(espace_echo_a_cent_pour_cent) {
    EffetNu e("echo", avec(LIBRE, {{"echo.temps", 50}, {"echo.retour", 100}}));
    e.passer(des_deux(sinus(330, 0.25, 48000, 2400)));
    const Son tenu = e.passer(des_deux(silence(480000)));
    const double debut = niveaux(Signal(tenu.g.begin(), tenu.g.begin() + 2400)).rms_db, fin = niveaux(Signal(tenu.g.end() - 2400, tenu.g.end())).rms_db;
    VERIFIER(debut == fin);
    const Son nourri = e.passer(des_deux(bruit(1, 960000, 8)));
    VERIFIER(niveaux(nourri.g).crete_db < 20 * std::log10(8.0) + 0.01);
    std::printf("    dix secondes plus tard : %+.4f dB ; nourrie de bruit pendant vingt secondes : crête à %+.1f dB\n", fin - debut, niveaux(nourri.g).crete_db);
}

// La dérive : le temps flotte, chaque côté à sa façon, de 1,7 % de la hauteur au plus.
ESSAI(espace_echo_derive) {
    const Son entree = des_deux(sinus(1000, 0.5, 48000, 480000));
    const Son s = EffetNu("echo", avec(LIBRE, {{"echo.temps", 300}, {"echo.retour", 0}, {"echo.derive", 100}})).passer(entree);
    // La hauteur de chaque dixième de seconde : la phase de la raie d'un morceau au suivant.
    double pire = 0, entre = 0;
    for (const Signal* c : {&s.g, &s.d}) {
        double avant = 0;
        for (std::size_t k = 4; k < 100; k++) {
            const double phase = raie(*c, k * 4800, 4800, 1000, 48000).phase;
            double tour = phase - avant;
            tour -= std::round(tour);
            if (k > 4) pire = std::max(pire, std::fabs(tour) * 10 / 1000);       // en part de la hauteur
            avant = phase;
        }
    }
    for (std::size_t i = 48000; i < s.g.size(); i++) entre = std::max(entre, std::fabs(s.g[i] - s.d[i]));
    VERIFIER(pire > 0.002 && pire < 0.017);
    VERIFIER(entre > 0.1);
    VERIFIER(std::fabs(niveaux(Signal(s.g.begin() + 48000, s.g.end())).rms_db - niveaux(entree.g).rms_db) < 0.01);
    std::printf("    à 100 %% : la hauteur s'écarte de %.2f %% au plus (moyenne sur un dixième de seconde), le niveau ne bouge pas\n", 100 * pire);
}

// La queue annoncée est celle qu'on entend : 100 dB plus bas au bout du temps dit, pas beaucoup plus tôt.
ESSAI(espace_echo_queue) {
    for (const auto& [ms, retour] : {std::pair<double, double>{120, 60}, {250, 50}, {40, 90}}) {
        const double dite = queues::echo(0.001 * ms, retour);
        EffetNu e("echo", avec(LIBRE, {{"echo.temps", ms}, {"echo.retour", retour}}));
        const double avant = niveaux(e.passer(des_deux(bruit(0.5, 48000, 2))).g).crete_db;
        const Son s = e.passer(des_deux(silence(static_cast<std::size_t>((dite + 1) * 48000))));
        const auto fin = static_cast<std::size_t>(dite * 48000);
        VERIFIER(niveaux(Signal(s.g.begin() + static_cast<std::ptrdiff_t>(fin), s.g.end())).crete_db < avant - 100);
        VERIFIER(niveaux(Signal(s.g.begin() + static_cast<std::ptrdiff_t>(fin * 3 / 4), s.g.end())).crete_db > avant - 100);
    }
    VERIFIER(queues::echo(0.25, 100) == queues::SANS_FIN);
}
