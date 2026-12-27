// TakoTakt Atelier : la hauteur des oscillateurs. La visée de la fiche : juste à 0,1 cent de C0 à C8
// (60 = C3, comme la DS : de la note 24, 32,7 Hz, à la note 120, 8 372 Hz).
#include <algorithm>
#include <cmath>
#include <cstdio>

#include "essai.h"
#include "voix/oscillateurs/outils_osc.h"

using namespace atelier;
using namespace atelier::banc;
using namespace atelier::essais_osc;

namespace {

// L'écart, en cents, entre la hauteur jouée et celle demandée.
double ecart_cents(int onde, double note, double frequence = 48000) {
    Seul s(frequence);
    s.regler("osc1.onde", onde);
    s.note(note);
    // Une note grave veut plus de périodes pour se lire au centième de cent.
    const Signal g = tenu(s, note < 48 ? 6 : 2).g;
    return cents(hauteur_hz(g, frequence, hz_de(note)), hz_de(note));
}

double pire_ecart(int onde, double frequence = 48000) {
    double pire = 0;
    for (double note = 24; note <= 120; note += 6) pire = std::max(pire, std::fabs(ecart_cents(onde, note, frequence)));
    return pire;
}

}  // namespace

ESSAI_DE_MESURE(osc_la_hauteur_est_juste_de_c0_a_c8) {
    for (int onde : {SCIE, CARRE, TRIANGLE, SINUS, TABLE}) VERIFIER(pire_ecart(onde) < 0.1);
    VERIFIER(pire_ecart(SCIE, 44100) < 0.1);
    VERIFIER(pire_ecart(SCIE, 96000) < 0.1);
}

ESSAI(osc_les_demi_tons_et_l_accord_fin_deplacent_la_note) {
    // +7 demi-tons et −25 centièmes sur l'oscillateur 2, seul à sonner.
    Seul s;
    s.regler("melange.osc1", 0);
    s.regler("melange.osc2", 100);
    s.regler("osc2.onde", SINUS);
    s.regler("osc2.demi_tons", 7);
    s.regler("osc2.fin", -25);
    s.note(60);
    const double attendu = hz_de(60 + 7 - 0.25);
    VERIFIER(std::fabs(cents(hauteur_hz(tenu(s, 2).g, 48000, attendu), attendu)) < 0.1);
    // La grille mène « fin » bien au-delà de ±100 : quatre octaves (osc.fin, etendue_mod).
    Seul t;
    t.regler("osc1.onde", SINUS);
    t.regler("osc1.fin", 2400);
    t.note(48);
    VERIFIER(std::fabs(cents(hauteur_hz(tenu(t, 2).g, 48000, hz_de(72)), hz_de(72))) < 0.1);
}

ESSAI(osc_le_sous_oscillateur_est_une_ou_deux_octaves_dessous) {
    for (int octave : {0, 1}) {
        Seul s;
        s.regler("melange.osc1", 0);
        s.regler("melange.sub", 100);
        s.regler("melange.sub_octave", octave);
        s.note(72);
        const double attendu = hz_de(72 - 12 * (octave + 1));
        const Signal g = tenu(s, 2).g;
        VERIFIER(std::fabs(cents(hauteur_hz(g, 48000, attendu), attendu)) < 0.1);
        // Un sinus par défaut, à son niveau : 0 dB à 100 %.
        VERIFIER_PROCHE(raie_db(g, 48000, attendu), 0, 0.01);
        VERIFIER(repliement(g, 48000, attendu).pire_db < -120);
    }
    // En carré (celui de la DS) et en triangle : les harmoniques impaires, sans repliement.
    for (int onde : {1, 2}) {
        Seul s;
        s.regler("melange.osc1", 0);
        s.regler("melange.sub", 50);
        s.regler("melange.sub_onde", onde);
        s.note(96);
        const Signal g = tenu(s, 2).g;
        const double f = hz_de(84);
        VERIFIER_PROCHE(raie_db(g, 48000, f), en_db(0.5 * (onde == 1 ? 4 / PI : 8 / (PI * PI))), 0.02);
        VERIFIER(raie_db(g, 48000, 2 * f) < -120);
        VERIFIER(repliement(g, 48000, f).pire_db < -100);
    }
}

ESSAI(osc_la_hauteur_suit_un_glisse_sans_marche) {
    // La hauteur monte d'une octave en une seconde, en ligne droite : le sinus qui en sort n'a aucune
    // raie de marche (48 kHz et ses voisines repliées), et finit à la bonne note.
    Seul s;
    s.regler("osc1.onde", SINUS);
    s.note(60);
    s.rendre(0.25);
    const Son monte = s.rendre(1.0, [&](double t) { s.hauteur(60 + 12 * t); });
    VERIFIER(saut_db(monte.g) < en_db(pas_d_un_sinus(hz_de(72), 48000)) + 0.5);
    const Signal fin = s.rendre(2).depuis(0.25).g;
    VERIFIER(std::fabs(cents(hauteur_hz(fin, 48000, hz_de(72)), hz_de(72))) < 0.1);
}

BANC(oscillateurs_hauteur) {
    std::printf("    La hauteur : le plus grand écart de C0 à C8 (notes 24 à 120, de six en six), en cents.\n");
    const char* ondes[6] = {"scie", "carré", "triangle", "sinus", "", "table"};
    for (int onde : {SCIE, CARRE, TRIANGLE, SINUS, TABLE}) std::printf("      %-9s : %.1e cent\n", ondes[onde], pire_ecart(onde));
    std::printf("      scie à 44 100 Hz : %.1e cent ; à 96 000 Hz : %.1e cent\n", pire_ecart(SCIE, 44100), pire_ecart(SCIE, 96000));
}
