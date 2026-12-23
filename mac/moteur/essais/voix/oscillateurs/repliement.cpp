// TakoTakt Atelier : les oscillateurs contre les visées de la fiche S10, au banc.
//   - le repliement d'une scie sur C7 sous −100 dB ;
//   - celui d'une FM sur C6 sous −110 dB ;
//   - celui d'une synchro dure sous −80 dB.
// Les notes sont celles du projet : 60 = C3, comme la DS. C6 = 96 (2 093 Hz), C7 = 108 (4 186 Hz).
// Le module est mesuré seul (outils_osc.h). Les mêmes mesures, écrites : make -C mac banc.
#include <algorithm>
#include <cmath>
#include <cstdio>

#include "essai.h"
#include "voix/oscillateurs/outils_osc.h"

using namespace atelier;
using namespace atelier::banc;
using namespace atelier::essais_osc;

namespace {

// Le repliement d'une onde tenue sur une note, l'oscillateur 1 seul.
Repliement d_une_onde(int onde, double note, double frequence = 48000) {
    Seul s(frequence);
    s.regler("osc1.onde", onde);
    s.note(note);
    return repliement(tenu(s, 2).g, frequence, hz_de(note));
}

// Celui d'une FM : l'oscillateur 2 (« modulant », au rapport 1) module le sinus de l'oscillateur 1.
Repliement d_une_fm(double note, double indice, int modulant, double frequence = 48000) {
    Seul s(frequence);
    s.regler("melange.mode", FM);
    s.regler("osc1.onde", SINUS);
    s.regler("osc2.onde", modulant);
    s.regler("osc1.phase", 1);
    s.regler("osc2.phase", 1);
    s.regler("melange.fm", indice);
    s.note(note);
    return repliement(tenu(s, 2).g, frequence, hz_de(note));
}

// Celui d'une synchro dure : l'oscillateur 2 (une « onde », « ecart » demi-tons au-dessus) repart à
// chaque tour de l'oscillateur 1, qu'on n'entend pas.
Repliement d_une_synchro(double note, int onde, double ecart, double frequence = 48000) {
    Seul s(frequence);
    s.regler("melange.mode", SYNC);
    s.regler("melange.osc1", 0);
    s.regler("melange.osc2", 100);
    s.regler("osc2.onde", onde);
    s.regler("osc2.demi_tons", std::floor(ecart));
    s.regler("osc2.fin", 100 * (ecart - std::floor(ecart)));
    s.note(note);
    return repliement(tenu(s, 2).g, frequence, hz_de(note));
}

}  // namespace

ESSAI_DE_MESURE(osc_la_scie_sur_c7_ne_se_replie_pas) {
    VERIFIER(d_une_onde(SCIE, 108).pire_db < -100);
    // Et les autres ondes, les autres notes, les autres cartes.
    for (int onde : {SCIE, CARRE, TRIANGLE, SINUS, TABLE})
        for (double note : {84.0, 96.0, 108.0, 115.3}) VERIFIER(d_une_onde(onde, note).pire_db < -100);
    for (double frequence : {44100.0, 96000.0}) VERIFIER(d_une_onde(SCIE, 108, frequence).pire_db < -100);
}

ESSAI_DE_MESURE(osc_la_fm_sur_c6_ne_se_replie_pas) {
    // L'indice le plus fort de la DS (8 radians : 63,66 %), puis le plus fort de l'Atelier (4π).
    VERIFIER(d_une_fm(96, 63.66, SINUS).pire_db < -110);
    VERIFIER(d_une_fm(96, 100, SINUS).pire_db < -110);
    VERIFIER(d_une_fm(96, 63.66, SINUS, 44100).pire_db < -110);
    VERIFIER(d_une_fm(96, 63.66, SINUS, 96000).pire_db < -110);
    // Un modulant qui saute (une scie, un carré) ou casse (un triangle) : la porteuse saute avec lui.
    for (int modulant : {SCIE, CARRE, TRIANGLE}) VERIFIER(d_une_fm(96, 63.66, modulant).pire_db < -100);
}

ESSAI_DE_MESURE(osc_la_synchro_dure_ne_se_replie_pas) {
    for (double note : {72.0, 84.0, 96.0})
        for (int onde : {SCIE, CARRE, TRIANGLE, SINUS})
            for (double ecart : {7.0, 12.31, 19.0, 28.5}) VERIFIER(d_une_synchro(note, onde, ecart).pire_db < -80);
}

BANC(oscillateurs_repliement) {
    std::printf("    Le repliement : la plus forte raie étrangère sous 20 kHz, par rapport à la plus forte harmonique.\n");
    const char* ondes[6] = {"scie", "carré", "triangle", "sinus", "", "table"};
    for (int onde : {SCIE, CARRE, TRIANGLE, SINUS, TABLE})
        for (double note : {96.0, 108.0}) {
            const Repliement r = d_une_onde(onde, note);
            std::printf("      %-9s sur %s : %7.1f dB (à %.0f Hz)\n", ondes[onde], note == 96 ? "C6" : "C7", r.pire_db, r.pire_hz);
        }
    for (double f : {44100.0, 96000.0}) std::printf("      scie sur C7 à %.0f Hz : %7.1f dB\n", f, d_une_onde(SCIE, 108, f).pire_db);
    std::printf("      FM sur C6, sinus par sinus, 8 radians  : %7.1f dB\n", d_une_fm(96, 63.66, SINUS).pire_db);
    std::printf("      FM sur C6, sinus par sinus, 4π radians : %7.1f dB\n", d_une_fm(96, 100, SINUS).pire_db);
    std::printf("      FM sur C6, sinus par scie, 8 radians   : %7.1f dB\n", d_une_fm(96, 63.66, SCIE).pire_db);
    std::printf("      FM sur C6, sinus par carré, 8 radians  : %7.1f dB\n", d_une_fm(96, 63.66, CARRE).pire_db);
    double pire = -400;
    for (double note : {72.0, 84.0, 96.0})
        for (int onde : {SCIE, CARRE, TRIANGLE, SINUS})
            for (double ecart : {7.0, 12.31, 19.0, 28.5}) pire = std::max(pire, d_une_synchro(note, onde, ecart).pire_db);
    std::printf("      synchro dure, la pire de 48 (C4 à C6, quatre ondes, quatre écarts) : %7.1f dB\n", pire);
    std::printf("      synchro dure, scie sur C5, 19 demi-tons au-dessus : %7.1f dB\n", d_une_synchro(84, SCIE, 19).pire_db);
}
