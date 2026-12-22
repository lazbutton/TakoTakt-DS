// TakoTakt Atelier : la Réverbe. Sa durée, bande par bande, contre la loi qu'elle annonce ; la droiture de sa
// queue ; ce que font la taille, l'avance, l'ondulation et le changement de lieu.
#include <algorithm>
#include <cmath>
#include <cstddef>
#include <cstdio>
#include <string>
#include <tuple>
#include <utility>
#include <vector>

#include "effets/espace/lieux.h"
#include "effets/espace/outils_espace.h"
#include "effets/espace/queues.h"

using namespace atelier;
using namespace atelier::banc;
using namespace atelier::banc::espace;
namespace esp = atelier::effets::espace;

namespace {

constexpr const char* NOMS[] = {"Pièce", "Chambre", "Salle", "Plaque", "Nef", "Ressort"};
constexpr double CENTRES[] = {125, 250, 500, 1000, 2000, 4000, 8000};

// La durée que la loi promet à une bande : celle de la décroissance qu'elle prédit, toutes les fréquences de
// la bande ensemble, lue entre les mêmes niveaux que la mesure. (Dans une bande où la durée change, c'est la
// fréquence qui dure le plus qui finit par s'entendre : la durée au centre ne suffit pas.)
Signal promis_db(double de_hz, double a_hz, double duree_s, double amorti, int lieu, std::size_t n, double f) {
    Signal energie(n, 0.0);
    const int points = 60;
    for (int k = 0; k <= points; k++) {
        const double hz = (de_hz - 0.1 * (a_hz - de_hz)) + (a_hz - de_hz) * 1.2 * k / points;
        double poids = poids_bande(hz, de_hz, a_hz);
        const double t = esp::duree_a(hz, duree_s, amorti, lieu, f);
        if (poids <= 0) continue;
        // Un lieu qui ne porte pas les aigus (le ressort : 12 dB par octave) donne moins de poids au haut de la bande.
        if (esp::LES_LIEUX[lieu].haut_hz > 0) poids /= 1 + std::pow(hz / esp::LES_LIEUX[lieu].haut_hz, 4);
        // L'énergie qui reste à l'instant i : celle d'une exponentielle qui perd 60 dB en t.
        const double par_trame = std::exp(-2 * 6.907755278982137 / (t * f));
        double e = poids * t;
        for (std::size_t i = 0; i < n; i++, e *= par_trame) energie[i] += e;
    }
    const double tout = energie[0];
    for (double& v : energie) v = 10 * std::log10(v / tout + 1e-300);
    return energie;
}

struct Bande {
    double hz = 0, mesuree = 0, promise = 0, palier = 0;
};
// La réponse du lieu à une impulsion, et ce qu'on en lit dans chaque bande d'une octave.
std::vector<Bande> bandes(const Reglages& r, int lieu, double duree_ms, double amorti, double secondes, double f = 48000) {
    const Reglages tout = avec(r, {{"reverbe.lieu", static_cast<double>(lieu)}, {"reverbe.duree", duree_ms}, {"reverbe.amorti", amorti}});
    // Une impulsion à gauche, puis une à droite : deux tirages de la même queue, dont les énergies s'ajoutent.
    const Son a = EffetNu("reverbe", tout, f).passer(impulsion(secondes, 1, 0, f)), b = EffetNu("reverbe", tout, f).passer(impulsion(secondes, 0, 1, f));
    std::vector<Bande> lues;
    for (const double centre : CENTRES) {
        const double de = centre / std::sqrt(2.0), vers = centre * std::sqrt(2.0);
        Signal energie(a.g.size(), 0.0);
        for (const Signal* c : {&a.g, &a.d, &b.g, &b.d}) {
            const Signal dans = bande(*c, de, vers, f);
            for (std::size_t i = 0; i < energie.size(); i++) energie[i] += dans[i] * dans[i];
        }
        for (double& v : energie) v = std::sqrt(v);
        // Les premières réflexions et l'entrée du son dans le réseau ne sont pas la queue : on la lit après.
        const Signal mesure = reste_db(energie), promis = promis_db(de, vers, 0.001 * duree_ms, amorti, lieu, energie.size(), f);
        Bande x;
        x.hz = centre;
        x.mesuree = duree_de(mesure, f);
        x.promise = duree_de(promis, f);
        // Un palier : la décroissance mesurée s'écarte de celle promise (elle-même un peu courbe dans une bande
        // où la durée change).
        std::size_t i5 = 0;
        while (i5 < mesure.size() && mesure[i5] > -5) i5++;
        std::size_t j5 = 0;
        while (j5 < promis.size() && promis[j5] > -5) j5++;
        for (std::size_t k = 0; i5 + k < mesure.size() && j5 + k < promis.size() && promis[j5 + k] > -35; k++)
            x.palier = std::max(x.palier, std::fabs((mesure[i5 + k] - mesure[i5]) - (promis[j5 + k] - promis[j5])));
        lues.push_back(x);
    }
    return lues;
}

// Sous cette durée dans une bande, ce n'est plus une queue mais quelques réflexions : la mesure n'y tient plus
// à 5 % (voir le LISEZMOI.md de la Réverbe).
constexpr double COURTE_S = 0.5;

// Écrit les bandes d'un lieu, et rend le pire écart à la durée promise (en part de celle-ci) et le pire palier,
// dans les bandes où la durée promise n'est pas courte.
std::pair<double, double> dire(const char* quoi, const std::vector<Bande>& lues) {
    double pire = 0, palier = 0, pire_courte = 0;
    std::printf("    %-22s", quoi);
    for (const Bande& b : lues) {
        if (b.promise >= COURTE_S) {
            pire = std::max(pire, std::fabs(b.mesuree / b.promise - 1));
            palier = std::max(palier, b.palier);
        } else {
            pire_courte = std::max(pire_courte, std::fabs(b.mesuree / b.promise - 1));
        }
        std::printf(" %5.2f/%5.2f", b.mesuree, b.promise);
    }
    std::printf("  écart %.1f %%, palier %.2f dB", 100 * pire, palier);
    if (pire_courte > 0) std::printf(" (sous %.1f s : %.0f %%)", COURTE_S, 100 * pire_courte);
    std::printf("\n");
    return {pire, palier};
}

// Les battements : le niveau de la queue, par tranches de 20 ms, contre la droite de sa décroissance. Une
// queue qui bat (un écho qui tourne, deux résonances seules) s'en écarte de plusieurs dB, à un rythme ; un
// bruit qui s'éteint, de ce que vaut le hasard (une fraction de dB sur toute la largeur du son).
double battement_db(const Signal& reponse, double f, double duree_s) {
    const auto tranche = static_cast<std::size_t>(0.02 * f);
    const auto debut = static_cast<std::size_t>(0.25 * duree_s * f), fin = std::min(reponse.size(), static_cast<std::size_t>(0.75 * duree_s * f));
    Signal niveau;
    for (std::size_t i = debut; i + tranche <= fin; i += tranche) {
        double e = 0;
        for (std::size_t k = 0; k < tranche; k++) e += reponse[i + k] * reponse[i + k];
        niveau.push_back(10 * std::log10(e / static_cast<double>(tranche) + 1e-300));
    }
    // La courbe qui résume la décroissance (une parabole : avec de l'amorti, les aigus partent les premiers et
    // la pente s'adoucit), puis l'écart type autour d'elle.
    double m[3][4] = {};
    for (std::size_t i = 0; i < niveau.size(); i++) {
        const double x = static_cast<double>(i) / static_cast<double>(niveau.size()), p[3] = {1, x, x * x};
        for (int a = 0; a < 3; a++) {
            for (int b = 0; b < 3; b++) m[a][b] += p[a] * p[b];
            m[a][3] += p[a] * niveau[i];
        }
    }
    for (int a = 0; a < 3; a++)
        for (int b = 0; b < 3; b++) {
            if (b == a) continue;
            const double k = m[b][a] / m[a][a];
            for (int c = 0; c < 4; c++) m[b][c] -= k * m[a][c];
        }
    double carre = 0;
    for (std::size_t i = 0; i < niveau.size(); i++) {
        const double x = static_cast<double>(i) / static_cast<double>(niveau.size());
        carre += std::pow(niveau[i] - (m[0][3] / m[0][0] + x * m[1][3] / m[1][1] + x * x * m[2][3] / m[2][2]), 2);
    }
    return std::sqrt(carre / static_cast<double>(niveau.size()));
}

}  // namespace

ESSAI(espace_reverbe) {
    commun("reverbe", {{"reverbe.duree", 900}, {"reverbe.avance", 20}, {"reverbe.ondulation", 40}, {"reverbe.coupe_bas", 120}});
    secouer("reverbe", 400);
}

// La durée est celle demandée, bande par bande : à 5 % près de ce que promet la loi, dans chaque octave de
// 125 Hz à 8 kHz. Et la queue descend sans palier : à moins de 1,5 dB de la décroissance promise, sur 30 dB
// (un écart de 5 % sur la pente en ferait autant).
ESSAI(espace_reverbe_duree_bande_par_bande) {
    std::printf("    mesurée / promise, en s :  125   250   500    1k    2k    4k    8k Hz\n");
    for (const auto& [lieu, duree, amorti] : {std::tuple<int, double, double>{esp::SALLE, 1800, 50}, {esp::SALLE, 2500, 0}, {esp::NEF, 4000, 30}, {esp::PLAQUE, 1500, 20}}) {
        const auto [ecart, palier] = dire((std::string(NOMS[lieu]) + ", " + std::to_string(static_cast<int>(duree)) + " ms, " + std::to_string(static_cast<int>(amorti)) + " %").c_str(),
                                          bandes({}, lieu, duree, amorti, 0.75 * duree / 1000 + 0.5));
        VERIFIER(ecart < 0.05);
        VERIFIER(palier < 1.5);
    }
}

// La queue ne bat pas : son niveau, par tranches de 20 ms, ne s'écarte de sa décroissance que de ce que vaut
// le hasard d'un bruit (0,2 dB sur toute la largeur du son), avec ou sans ondulation.
ESSAI(espace_reverbe_queue_sans_battement) {
    for (const double ondulation : {0.0, 20.0, 100.0}) {
        const Son s = EffetNu("reverbe", {{"reverbe.duree", 2500}, {"reverbe.amorti", 0}, {"reverbe.ondulation", ondulation}}).passer(impulsion(2.2, 1, 0));
        const double bat = std::max(battement_db(s.g, 48000, 2.5), battement_db(s.d, 48000, 2.5));
        VERIFIER(bat < 0.4);
        std::printf("    ondulation %3.0f %% : le niveau s'écarte de %.2f dB de sa décroissance (un bruit : 0,2)\n", ondulation, bat);
    }
}

// L'ondulation et la taille ne changent pas la durée ; l'avance retarde tout, à la trame.
ESSAI(espace_reverbe_taille_avance_ondulation) {
    for (const Reglages& r : {Reglages{{"reverbe.taille", 0}}, Reglages{{"reverbe.taille", 100}}, Reglages{{"reverbe.ondulation", 100}}}) {
        const auto [ecart, palier] = dire(r[0].first.c_str(), bandes(r, esp::SALLE, 2000, 30, 2.0));
        VERIFIER(ecart < 0.05);
        VERIFIER(palier < 1.5);
    }
    auto premier = [](const Signal& s) {
        std::size_t i = 0;
        while (i < s.size() && std::fabs(s[i]) < 1e-9) i++;
        return i;
    };
    const Son sans = EffetNu("reverbe", {{"reverbe.avance", 0}}).passer(impulsion(0.5)), avec_ = EffetNu("reverbe", {{"reverbe.avance", 62.5}}).passer(impulsion(0.5));
    VERIFIER(premier(avec_.g) - premier(sans.g) == 3000 - 8);
    // Tournée pendant que le son passe, elle glisse puis tombe juste.
    EffetNu e("reverbe", {{"reverbe.avance", 5}});
    e.passer(des_deux(bruit(0.2, 4800, 1)));
    e.regler("reverbe.avance", 62.5);
    e.passer(des_deux(silence(480000)));
    VERIFIER(premier(e.passer(impulsion(0.5)).g) == premier(avec_.g));
}

// Chaque lieu a son son, à peu près au même volume ; le volume ne dépend pas de la taille, et peu de la durée.
ESSAI(espace_reverbe_lieux_et_volume) {
    const Son entree = des_deux(bruit(0.25, 96000, 12));
    auto niveau = [&](const Reglages& r) {
        const Son s = EffetNu("reverbe", r).passer(entree);
        return niveaux(Signal(s.g.begin() + 48000, s.g.end())).rms_db - niveaux(entree.g).rms_db;
    };
    double bas = 100, haut = -100;
    std::printf("    le son traité sous un bruit, par rapport à lui :");
    for (int lieu = 0; lieu < esp::LIEUX; lieu++) {
        const double n = niveau({{"reverbe.lieu", static_cast<double>(lieu)}});
        bas = std::min(bas, n);
        haut = std::max(haut, n);
        std::printf(" %s %+.1f dB", NOMS[lieu], n);
    }
    std::printf("\n");
    VERIFIER(haut - bas < 6);
    VERIFIER(haut < 3 && bas > -12);
    const double petit = niveau({{"reverbe.taille", 0}}), grand = niveau({{"reverbe.taille", 100}});
    const double court = niveau({{"reverbe.duree", 450}}), long_ = niveau({{"reverbe.duree", 7200}});
    VERIFIER(std::fabs(petit - grand) < 1.5);
    VERIFIER(long_ - court > 4 && long_ - court < 8);      // seize fois la durée : +6 dB (trois par quadruplement)
    std::printf("    taille 0 %% %+.1f dB, 100 %% %+.1f dB ; durée 0,45 s %+.1f dB, 7,2 s %+.1f dB\n", petit, grand, court, long_);
}

// La queue annoncée : 100 dB plus bas au bout du temps dit.
ESSAI(espace_reverbe_queue) {
    for (const auto& [duree, avance] : {std::pair<double, double>{400, 0}, {1800, 50}}) {
        const double dite = esp::queues::reverbe(duree, avance);
        EffetNu e("reverbe", {{"reverbe.duree", duree}, {"reverbe.avance", avance}, {"reverbe.amorti", 0}});
        const double avant = niveaux(e.passer(des_deux(bruit(0.5, 96000, 2))).g).crete_db;
        const Son s = e.passer(des_deux(silence(static_cast<std::size_t>((dite + 0.5) * 48000))));
        const auto fin = static_cast<std::size_t>(dite * 48000);
        VERIFIER(niveaux(Signal(s.g.begin() + static_cast<std::ptrdiff_t>(fin), s.g.end())).crete_db < avant - 100);
        VERIFIER(niveaux(Signal(s.g.begin() + static_cast<std::ptrdiff_t>(fin / 2), s.g.end())).crete_db > avant - 100);
    }
}

BANC(espace_reverbe_durees) {
    std::printf("    mesurée / promise, en s :  125   250   500    1k    2k    4k    8k Hz\n");
    for (int lieu = 0; lieu < esp::LIEUX; lieu++)
        for (const auto& [duree, amorti] : {std::pair<double, double>{300, 0}, {400, 30}, {600, 50}, {1000, 70}, {1800, 50}, {1800, 0}, {1800, 100}, {6000, 20}, {12000, 40}}) {
            const std::vector<Bande> lues = bandes({}, lieu, duree, amorti, 0.8 * duree / 1000 + 0.5);
            dire((std::string(NOMS[lieu]) + ", " + std::to_string(static_cast<int>(duree)) + " ms, " + std::to_string(static_cast<int>(amorti)) + " %").c_str(), lues);
        }
    // Aux autres fréquences de carte, la même durée.
    for (const double f : {44100.0, 96000.0}) dire(f < 48000 ? "Salle, à 44,1 kHz" : "Salle, à 96 kHz", bandes({}, esp::SALLE, 1800, 50, 1.9, f));
}
