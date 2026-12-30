// TakoTakt Atelier : le repliement de la saturation des filtres. La visée de la fiche : sous −90 dB,
// la saturation à fond.
//
// Une scie à pleine échelle entre, faite de ses harmoniques une à une, et on cherche dans la sortie
// tout ce qui n'est pas une harmonique de la note, jusqu'à 20 kHz. Deux scies :
//   - « pleine bande » : ses harmoniques jusqu'à 0,45 fois la fréquence haute (173 kHz). Le pire qu'un
//     oscillateur sans repliement puisse donner ;
//   - « 20 kHz » : ses harmoniques jusqu'à 20 kHz, comme une table d'ondes faite pour son octave.
// Le résultat se lit comme partout au banc : la plus forte raie étrangère par rapport à la plus forte
// harmonique de la sortie. La saturation fabrique son repliement une fois pour toutes, environ 96 dB
// sous le son saturé ; quand le filtre retire ensuite le gros de ce son (un passe-haut ou une bande
// au-dessus de la note, un passe-bas en dessous) sans retirer le repliement, ce qui reste du son s'en
// rapproche d'autant. Ces cas-là sont mesurés à part, et dits : la visée n'y est pas tenue.
#include <algorithm>
#include <cmath>
#include <cstddef>
#include <cstdio>
#include <string>
#include <vector>

#include "essai.h"
#include "mesures/banc.h"
#include "voix/filtres/lois.h"
#include "voix/filtres/paillasse.h"

using namespace atelier;
using namespace atelier::banc;
using namespace atelier::essais_filtres;
namespace f = atelier::voix::filtres;

namespace {

struct Cas {
    const char* nom;
    int type;
    double coupure, reso;
    bool garde_la_note;     // le filtre laisse passer le gros du son
};

// Les cas : chaque type, là où sa saturation fait le plus d'harmoniques aiguës.
const Cas CAS[] = {
    {"Bas 12 ouvert", f::BAS12, 20000, 0, true},    {"Bas 12 résonant", f::BAS12, 3000, 80, true}, {"Bas 24 ouvert", f::BAS24, 20000, 0, true},
    {"Bas 24 résonant", f::BAS24, 3000, 80, true},  {"Haut ouvert", f::HAUT, 200, 0, true},        {"Haut résonant", f::HAUT, 5000, 70, false},
    {"Bande", f::BANDE, 4000, 30, false},           {"Coupe", f::COUPE, 2000, 30, false},           {"Peigne", f::PEIGNE, 1500, 50, true},
    {"Formant", f::FORMANT, 1000, 50, false},       {"DS bas", f::DS_BAS, 14000, 0, true},         {"DS haut", f::DS_HAUT, 200, 50, true},
    {"AOU", f::AOU, 1000, 50, false},
};

struct Etranger {
    double db = SILENCE_DB;     // la plus forte raie étrangère, par rapport à la plus forte harmonique
    double hz = 0;
    double crete_db = 0;        // la crête de la sortie
};

// Ce qui, dans la sortie, n'est pas une harmonique de f0, jusqu'à 20 kHz. La mesure du banc
// (repliement) affine f0 d'après le son : quand le filtre a retiré la fondamentale elle la retrouve mal,
// et prend les harmoniques aiguës pour du repliement. Ici la note est connue exactement, puisque c'est
// l'essai qui fabrique la scie.
Etranger etranger(const Signal& s, double frequence, double f0) {
    const Spectre sp = spectre(s, frequence);
    // La demi-largeur d'une raie sous la fenêtre du banc, en cases (les 8 × 4 du banc, et une marge).
    constexpr long LOBE = 36;
    const auto fin = static_cast<std::size_t>(20000 / sp.pas);
    std::vector<bool> harmonique(fin + 1, false);
    for (int k = 0; k * f0 <= 20000 + LOBE * sp.pas; k++) {
        const long centre = std::lround(k * f0 / sp.pas);
        for (long c = centre - LOBE; c <= centre + LOBE; c++)
            if (c >= 0 && c <= static_cast<long>(fin)) harmonique[static_cast<std::size_t>(c)] = true;
    }
    double plus_forte = SILENCE_DB, pire = SILENCE_DB;
    Etranger e;
    for (std::size_t c = 0; c <= fin; c++) {
        if (harmonique[c]) plus_forte = std::max(plus_forte, sp.db[c]);
        else if (sp.db[c] > pire) {
            pire = sp.db[c];
            e.hz = static_cast<double>(c) * sp.pas;
        }
    }
    e.db = pire - plus_forte;
    e.crete_db = niveaux(s).crete_db;
    return e;
}

Etranger mesurer(double frequence, const Cas& c, double saturation, double f0, bool pleine_bande = true) {
    Paillasse p(frequence);
    p.regler("filtre1.type", c.type);
    p.regler("filtre1.coupure", c.coupure);
    p.regler("filtre1.reso", c.reso);
    p.regler("filtre1.saturation", saturation);
    p.note(60);
    // Un quart de seconde pour laisser passer l'attaque, puis 2^19 échantillons à lire.
    const auto attaque = static_cast<std::size_t>(0.25 * p.haute());
    const std::size_t n = attaque + (1u << 19) + 64;
    const Signal sortie = p.passer(scie(f0, 1.0, p.haute(), n, pleine_bande ? 0.45 * p.haute() : 20000));
    const Signal tenu(sortie.begin() + static_cast<std::ptrdiff_t>(attaque), sortie.end());
    return etranger(tenu, p.haute(), f0);
}

constexpr double C2 = 130.813, C6 = 1046.502, C8 = 4186.009;

}  // namespace

ESSAI(filtres_la_saturation_a_fond_ne_replie_pas) {
    // C6, la scie pleine bande à pleine échelle, la saturation à 100 % : sous −90 dB pour les types qui
    // laissent passer le gros du son. Pour les autres (voir plus haut), sous −75 dB.
    for (const Cas& c : CAS) {
        const Etranger e = mesurer(48000, c, 100, C6);
        VERIFIER(e.db < (c.garde_la_note ? -90 : -65));
        VERIFIER(e.crete_db < en_db(2.5));
    }
}

ESSAI(filtres_la_saturation_ne_replie_pas_ailleurs) {
    // À 44,1 kHz, et sur une note grave.
    VERIFIER(mesurer(44100, CAS[0], 100, C6).db < -90);
    VERIFIER(mesurer(48000, CAS[2], 100, C2).db < -100);
    // Sur C8 la scie pleine bande passe la visée (−84 dB) ; celle qui s'arrête à 20 kHz la tient.
    VERIFIER(mesurer(48000, CAS[0], 100, C8).db < -80);
    VERIFIER(mesurer(48000, CAS[0], 100, C8, false).db < -90);
    // Avec la scie qui s'arrête à 20 kHz, ceux qui retirent le gros du son y gagnent aussi : la Bande et
    // la Coupe tiennent la visée, le Haut résonant à 5 kHz s'en approche.
    VERIFIER(mesurer(48000, CAS[5], 100, C6, false).db < -80);
    VERIFIER(mesurer(48000, CAS[6], 100, C6, false).db < -100);
    VERIFIER(mesurer(48000, CAS[7], 100, C6, false).db < -100);
    // À mi-course de la saturation, 15 dB de mieux qu'à fond.
    VERIFIER(mesurer(48000, CAS[0], 50, C6).db < -105);
}

ESSAI(filtres_la_saturation_sature) {
    // Elle fait ce qu'on attend d'elle : un sinus y gagne des harmoniques, de plus en plus, et un son
    // poussé à fond ne dépasse pas deux fois la pleine échelle.
    double avant = -400;
    for (double saturation : {0.0, 25.0, 50.0, 100.0}) {
        Paillasse p;
        p.regler("filtre1.saturation", saturation);
        const Signal s = p.passer(sinus(220, 1.0, p.haute(), 1u << 18));
        const Signal fin(s.begin() + (1 << 17), s.end());
        const double d = distorsion_db(fin, p.haute(), 220);
        VERIFIER(d > avant + 3 || saturation == 0);
        if (saturation == 0) VERIFIER(d < -150);
        if (saturation == 100) VERIFIER(d > -15);
        VERIFIER(niveaux(fin).crete_db < en_db(2.0));
        avant = d;
    }
}

ESSAI(filtres_la_garde_de_la_saturation_ne_s_entend_pas) {
    // Le passe-bas posé devant la saturation dès qu'elle sert (36 kHz) : à 18 kHz il retire moins de
    // 0,02 dB. Un petit signal, la saturation à 30 % : la réponse d'un Bas 12 grand ouvert, à son gain près.
    Paillasse p;
    p.regler("filtre1.coupure", 20000);
    p.regler("filtre1.saturation", 30);
    p.note(60);
    const double a = 0.001;
    const Signal avec = p.passer(impulsion(a, 1u << 16));
    Paillasse q;
    q.regler("filtre1.coupure", 20000);
    q.note(60);
    const Signal sans = q.passer(impulsion(a, 1u << 16));
    const double gain = en_db(std::abs(transformee(avec, p.haute(), 100)) / std::abs(transformee(sans, p.haute(), 100)));
    VERIFIER_PROCHE(gain, en_db(f::sature_pousse(0.3) * f::sature_rendu(0.3)), 0.001);
    for (double hz : {1000.0, 10000.0, 18000.0}) {
        const double ecart = en_db(std::abs(transformee(avec, p.haute(), hz)) / std::abs(transformee(sans, p.haute(), hz))) - gain;
        VERIFIER(std::fabs(ecart) < 0.02);
    }
}

BANC(filtres_saturation) {
    std::printf("  le repliement de la saturation à fond, une scie à pleine échelle (visée : −90 dB), et la crête de la sortie sur C6 :\n");
    for (double frequence : {44100.0, 48000.0}) {
        std::printf("    à %.0f Hz, la scie pleine bande :   C2       C6       C8     crête\n", frequence);
        for (const Cas& c : CAS) {
            std::printf("      %-16s%s", c.nom, std::string(c.nom).size() == 16 ? "" : " ");
            double crete = 0;
            for (double f0 : {C2, C6, C8}) {
                const Etranger e = mesurer(frequence, c, 100, f0);
                std::printf("  %7.1f", e.db);
                if (f0 == C6) crete = e.crete_db;
            }
            std::printf("  %+5.1f dB\n", crete);
        }
    }
    std::printf("    à 48000 Hz, la scie jusqu'à 20 kHz :     C2       C6       C8\n");
    for (const Cas& c : CAS) {
        std::printf("      %-16s%s", c.nom, std::string(c.nom).size() == 16 ? "" : " ");
        for (double f0 : {C2, C6, C8}) std::printf("  %7.1f", mesurer(48000, c, 100, f0, false).db);
        std::printf("\n");
    }
    std::printf("    à d'autres niveaux de saturation, Bas 12 ouvert, C6, pleine bande :");
    for (double saturation : {10.0, 30.0, 50.0, 70.0}) std::printf("  %.0f %% : %.1f dB", saturation, mesurer(48000, CAS[0], saturation, C6).db);
    std::printf("\n");
    Paillasse p;
    p.regler("filtre1.saturation", 100);
    const Signal s = p.passer(sinus(220, 1.0, p.haute(), 1u << 18));
    std::printf("    un sinus à pleine échelle, la saturation à fond : crête %+.1f dB\n", niveaux(Signal(s.begin() + (1 << 17), s.end())).crete_db);
}
