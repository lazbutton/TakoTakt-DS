// TakoTakt Atelier : les ondes des oscillateurs contre la théorie. Chaque harmonique d'une scie, d'un
// carré, d'un triangle, d'une impulsion a le niveau que dit sa série de Fourier ; la FM, celui que disent
// les fonctions de Bessel ; la synchro, celui de l'onde dessinée. Les torsions partent de l'onde nue.
#include <algorithm>
#include <cmath>
#include <cstdio>
#include <functional>

#include "essai.h"
#include "voix/oscillateurs/outils_osc.h"

using namespace atelier;
using namespace atelier::banc;
using namespace atelier::essais_osc;

namespace {

// Ce que la correction des sauts retire au haut du spectre : sinc⁴(f / fréquence haute), en dB.
double creux_db(double hz, double haute = 384000) {
    const double x = PI * hz / haute;
    return 4 * en_db(std::sin(x) / x);
}

// La fonction de Bessel J d'ordre k, par son intégrale.
double bessel(int k, double x) {
    double s = 0;
    for (int i = 0; i < 2000; i++) {
        const double t = PI * (i + 0.5) / 2000;
        s += std::cos(k * t - x * std::sin(t));
    }
    return s / 2000;
}

// L'amplitude de l'harmonique « rang » d'une onde d'un cycle donnée par sa formule (de 0 à 1).
double fourier(const std::function<double(double)>& onde, int rang) {
    constexpr int POINTS = 1 << 20;
    double c = 0, s = 0;
    for (int i = 0; i < POINTS; i++) {
        const double x = (i + 0.5) / POINTS, y = onde(x);
        c += y * std::cos(2 * PI * rang * x);
        s += y * std::sin(2 * PI * rang * x);
    }
    return 2 * std::hypot(c, s) / POINTS;
}

constexpr double QUANTITES[3] = {30, 65, 90};

Signal onde_tenue(int onde, double note, int torsion = NON, double quantite = 0) {
    Seul s;
    s.regler("osc1.onde", onde);
    s.regler("osc1.torsion", torsion);
    s.regler("osc1.quantite", quantite);
    s.note(note);
    return tenu(s, 2).g;
}

}  // namespace

ESSAI(osc_les_ondes_classiques_ont_leurs_harmoniques) {
    const double f0 = hz_de(57);        // 220 Hz : 90 harmoniques sous 20 kHz
    const Signal scie = onde_tenue(SCIE, 57), carre = onde_tenue(CARRE, 57), triangle = onde_tenue(TRIANGLE, 57), sinus = onde_tenue(SINUS, 57);
    VERIFIER_PROCHE(raie_db(sinus, 48000, f0), 0, 0.001);
    VERIFIER(distorsion_db(sinus, 48000, f0) < -150);
    for (int h = 1; h * f0 < 20000; h += (h < 10 ? 1 : 7)) {
        VERIFIER_PROCHE(harmonique_db(scie, 48000, f0, h), en_db(2 / (PI * h)) + creux_db(h * f0), 0.01);
        if (h % 2 == 1) {
            VERIFIER_PROCHE(harmonique_db(carre, 48000, f0, h), en_db(4 / (PI * h)) + creux_db(h * f0), 0.01);
            if (h < 40) VERIFIER_PROCHE(harmonique_db(triangle, 48000, f0, h), en_db(8 / (PI * PI * h * h)) + creux_db(h * f0), 0.01);
        } else {
            VERIFIER(harmonique_db(carre, 48000, f0, h) < -120);
            VERIFIER(harmonique_db(triangle, 48000, f0, h) < -120);
        }
    }
    // Leur crête : 1, à ce que le filtre de retour ajoute aux fronts près.
    VERIFIER_PROCHE(niveaux(sinus).crete_db, 0, 0.001);
    VERIFIER(niveaux(triangle).crete_db < 0.01 && niveaux(triangle).crete_db > -0.3);
}

ESSAI(osc_la_largeur_est_celle_du_carre_de_la_ds) {
    // La DS : la largeur va de 50 % à 5 % du cycle, et la moyenne de l'impulsion est retirée.
    const double f0 = hz_de(57);
    for (double quantite : {0.0, 30.0, 60.0, 100.0}) {
        const double largeur = 0.5 - 0.45 * quantite / 100;
        const Signal g = onde_tenue(CARRE, 57, LARGEUR, quantite);
        for (int h = 1; h <= 12; h++) {
            const double attendu = (4 / (PI * h)) * std::fabs(std::sin(PI * h * largeur));
            if (attendu > 1e-3) VERIFIER_PROCHE(harmonique_db(g, 48000, f0, h), en_db(attendu) + creux_db(h * f0), 0.02);
        }
        double moyenne = 0;
        for (double v : g) moyenne += v;
        VERIFIER(std::fabs(moyenne / static_cast<double>(g.size())) < 1e-6);
        VERIFIER(repliement(g, 48000, f0).pire_db < -110);
    }
    // Les autres ondes aussi perdent leur moyenne, et la table la sienne.
    for (int onde : {SCIE, TRIANGLE, SINUS, TABLE}) {
        const Signal g = onde_tenue(onde, 57, LARGEUR, 70);
        double moyenne = 0;
        for (double v : g) moyenne += v;
        VERIFIER(std::fabs(moyenne / static_cast<double>(g.size())) < 2e-4);
    }
}

ESSAI(osc_une_torsion_a_zero_ne_change_rien) {
    // À 0 %, chaque torsion rend l'onde nue, au bit près ; à peine tournée, presque la même onde (un
    // front déplacé d'un dix-millième de cycle laisse −37 dB : c'est la mesure d'un front, pas un saut de timbre).
    for (int onde : {SCIE, CARRE, TRIANGLE, SINUS, TABLE}) {
        const Signal nue = onde_tenue(onde, 60);
        for (int torsion : {COURBURE, PLI, SYNCHRO, MIROIR, LARGEUR}) {
            VERIFIER(nul_db(nue, onde_tenue(onde, 60, torsion, 0)) == SILENCE_DB);
            VERIFIER(nul_db(nue, onde_tenue(onde, 60, torsion, 0.01)) < -30);
        }
    }
}

ESSAI(osc_les_torsions_font_ce_qu_elles_disent) {
    const double f0 = hz_de(57);
    // Synchro à fond sur un sinus : huit sinus par cycle, donc l'harmonique 8 seule.
    {
        const Signal g = onde_tenue(SINUS, 57, SYNCHRO, 100);
        VERIFIER_PROCHE(harmonique_db(g, 48000, f0, 8), 0, 0.01);
        VERIFIER(harmonique_db(g, 48000, f0, 1) < -100 && harmonique_db(g, 48000, f0, 7) < -100);
    }
    // Synchro à moitié (2^1,5 = 2,83 fois) sur une scie : la scie relue 2,83 fois par cycle.
    {
        const double r = std::exp2(1.5);
        const Signal g = onde_tenue(SCIE, 57, SYNCHRO, 50);
        for (int h = 1; h <= 12; h++)
            VERIFIER_PROCHE(harmonique_db(g, 48000, f0, h), en_db(fourier([&](double x) { return 2 * (r * x - std::floor(r * x)) - 1; }, h)) + creux_db(h * f0), 0.02);
    }
    // Miroir à fond sur une scie : elle monte la moitié du cycle et redescend : un triangle, de −1 à 0.
    {
        const Signal g = onde_tenue(SCIE, 57, MIROIR, 100);
        for (int h = 1; h <= 9; h += 2) VERIFIER_PROCHE(harmonique_db(g, 48000, f0, h), en_db(4 / (PI * PI * h * h)) + creux_db(h * f0), 0.02);
        VERIFIER(harmonique_db(g, 48000, f0, 2) < -120);
    }
    // Courbure à moitié sur un sinus : sin(2π·x / (x + k·(1 − x))), k = 8^−0,5.
    {
        const double k = std::exp2(-1.5);
        const Signal g = onde_tenue(SINUS, 57, COURBURE, 50);
        for (int h = 1; h <= 12; h++)
            VERIFIER_PROCHE(harmonique_db(g, 48000, f0, h), en_db(fourier([&](double x) { return std::sin(2 * PI * x / (x + k * (1 - x))); }, h)), 0.02);
    }
    // Pli à 25 % sur un sinus : sin(π·sin) ; à 5 %, le sinus à peine arrondi, ramené à la crête 1.
    {
        const Signal g = onde_tenue(SINUS, 57, PLI, 25);
        for (int h = 1; h <= 11; h += 2) VERIFIER_PROCHE(harmonique_db(g, 48000, f0, h), en_db(2 * std::fabs(bessel(h, PI))), 0.02);
        VERIFIER(harmonique_db(g, 48000, f0, 2) < -120);
        VERIFIER_PROCHE(niveaux(onde_tenue(SINUS, 57, PLI, 5)).crete_db, 0, 0.01);
    }
}

ESSAI_DE_MESURE(osc_les_torsions_ne_se_replient_pas) {
    // Toute onde, toute torsion, sur C6. Les quantités sont prises hors des cas où la note elle-même
    // disparaît (une synchro au rapport entier, un miroir à fond : la mesure n'aurait plus de repère).
    for (int onde : {SCIE, CARRE, TRIANGLE, SINUS, TABLE})
        for (int torsion : {COURBURE, PLI, SYNCHRO, MIROIR, LARGEUR})
            for (double quantite : QUANTITES) VERIFIER(repliement(onde_tenue(onde, 96, torsion, quantite), 48000, hz_de(96)).pire_db < (onde == TABLE ? -90 : -100));
}

ESSAI(osc_la_fm_suit_les_fonctions_de_bessel) {
    // sin(θ + I·sin θ) : l'harmonique m vaut J(m−1) + (−1)^m·J(m+1). L'indice : 100 % = 4π radians.
    const double f0 = hz_de(69);
    for (double pour_cent : {10.0, 20.0, 63.66}) {
        Seul s;
        s.regler("melange.mode", FM);
        s.regler("osc1.onde", SINUS);
        s.regler("osc2.onde", SINUS);
        s.regler("osc1.phase", 1);
        s.regler("osc2.phase", 1);
        s.regler("melange.fm", pour_cent);
        s.note(69);
        const Signal g = tenu(s, 2).g;
        const double indice = 4 * PI * pour_cent / 100;
        for (int m = 1; m <= 10; m++) {
            const double attendu = std::fabs(bessel(m - 1, indice) + (m % 2 == 0 ? 1 : -1) * bessel(m + 1, indice));
            if (attendu > 1e-3) VERIFIER_PROCHE(harmonique_db(g, 48000, f0, m), en_db(attendu), 0.02);
        }
    }
    // Sans indice, la porteuse seule ; melange.osc2 fait entendre aussi le modulant, une quinte au-dessus.
    Seul s;
    s.regler("melange.mode", FM);
    s.regler("osc1.onde", SCIE);        // en FM, la porteuse est un sinus quelle que soit l'onde (comme sur la DS)
    s.regler("osc2.onde", SINUS);
    s.regler("osc2.demi_tons", 7);
    s.regler("melange.osc1", 50);
    s.regler("melange.osc2", 25);
    s.note(69);
    const Signal g = tenu(s, 2).g;
    VERIFIER_PROCHE(raie_db(g, 48000, f0), en_db(0.5), 0.01);
    VERIFIER_PROCHE(raie_db(g, 48000, hz_de(76)), en_db(0.25), 0.01);
    VERIFIER(raie_db(g, 48000, 2 * f0) < -120);
}

ESSAI(osc_la_synchro_dure_est_l_onde_dessinee) {
    // L'esclave, une scie 19 demi-tons au-dessus du maître, repart de zéro à chaque tour du maître.
    const double f0 = hz_de(57), r = std::exp2(19.0 / 12);
    Seul s;
    s.regler("melange.mode", SYNC);
    s.regler("melange.osc1", 0);
    s.regler("melange.osc2", 100);
    s.regler("osc2.demi_tons", 19);
    s.note(57);
    const Signal g = tenu(s, 2).g;
    for (int h = 1; h <= 16; h++)
        VERIFIER_PROCHE(harmonique_db(g, 48000, f0, h), en_db(fourier([&](double x) { return 2 * (r * x - std::floor(r * x)) - 1; }, h)) + creux_db(h * f0), 0.02);
    // Le maître s'entend à son niveau, à côté.
    Seul t;
    t.regler("melange.mode", SYNC);
    t.regler("osc1.onde", SINUS);
    t.regler("melange.osc1", 100);
    t.regler("melange.osc2", 0);
    t.regler("osc2.demi_tons", 19);
    t.note(57);
    VERIFIER_PROCHE(raie_db(tenu(t, 2).g, 48000, f0), 0, 0.01);
}

ESSAI(osc_l_anneau_est_le_produit) {
    // Deux sinus, le second une quinte au-dessus : leur produit fait la différence et la somme, à −6 dB.
    const double f1 = hz_de(69), f2 = hz_de(76);
    Seul s;
    s.regler("melange.mode", ANNEAU);
    s.regler("osc1.onde", SINUS);
    s.regler("osc2.onde", SINUS);
    s.regler("osc2.demi_tons", 7);
    s.regler("melange.osc1", 0);
    s.regler("melange.osc2", 100);
    s.note(69);
    const Signal g = tenu(s, 2).g;
    VERIFIER_PROCHE(raie_db(g, 48000, f2 - f1), en_db(0.5), 0.01);
    VERIFIER_PROCHE(raie_db(g, 48000, f2 + f1), en_db(0.5), 0.01);
    VERIFIER(raie_db(g, 48000, f1) < -120 && raie_db(g, 48000, f2) < -120);
    // melange.osc1 : l'oscillateur 1 seul, à côté du produit.
    s.regler("melange.osc1", 50);
    VERIFIER_PROCHE(raie_db(tenu(s, 2).g, 48000, f1), en_db(0.5), 0.01);
    // Deux scies à la quinte juste (701,955 centièmes), sur C5 : le produit de deux ondes qui sautent.
    Seul t;
    t.regler("melange.mode", ANNEAU);
    t.regler("osc2.demi_tons", 7);
    t.regler("osc2.fin", 1.955);
    t.regler("melange.osc1", 0);
    t.regler("melange.osc2", 100);
    t.note(84);
    VERIFIER(repliement(tenu(t, 2).g, 48000, hz_de(84) / 2).pire_db < -100);
}

BANC(oscillateurs_torsions_et_modes) {
    std::printf("    Le repliement des torsions sur C6 : la pire de 30, 65 et 90 %%, par onde.\n");
    const char* ondes[6] = {"scie", "carré", "triangle", "sinus", "", "table"};
    const char* torsions[6] = {"", "courbure", "pli", "synchro", "miroir", "largeur"};
    for (int torsion : {COURBURE, PLI, SYNCHRO, MIROIR, LARGEUR}) {
        std::printf("      %-9s", torsions[torsion]);
        for (int onde : {SCIE, CARRE, TRIANGLE, SINUS, TABLE}) {
            double pire = -400;
            for (double quantite : QUANTITES) pire = std::max(pire, repliement(onde_tenue(onde, 96, torsion, quantite), 48000, hz_de(96)).pire_db);
            std::printf("  %s %6.1f", ondes[onde], pire);
        }
        std::printf("\n");
    }
    Seul t;
    t.regler("melange.mode", ANNEAU);
    t.regler("osc2.demi_tons", 7);
    t.regler("osc2.fin", 1.955);
    t.regler("melange.osc1", 0);
    t.regler("melange.osc2", 100);
    t.note(84);
    std::printf("      anneau de deux scies à la quinte, sur C5 : %6.1f dB\n", repliement(tenu(t, 2).g, 48000, hz_de(84) / 2).pire_db);
}
