// TakoTakt Atelier : l'auto-oscillation des filtres. La visée de la fiche : juste à 2 cents de 50 Hz à
// 10 kHz. La résonance à fond, aucun son à l'entrée : le filtre chante seul, à sa coupure.
#include <algorithm>
#include <cmath>
#include <cstddef>
#include <cstdio>
#include <string>

#include "essai.h"
#include "mesures/banc.h"
#include "voix/filtres/lois.h"
#include "voix/filtres/paillasse.h"

using namespace atelier;
using namespace atelier::banc;
using namespace atelier::essais_filtres;
namespace f = atelier::voix::filtres;

namespace {

struct Chant {
    double cents = 0;       // l'écart de sa hauteur à la coupure
    double crete_db = SILENCE_DB;
    double stable_db = 0;   // l'écart de niveau entre le milieu et la fin de la mesure
};

// Un filtre de ce type qui chante seul à « coupure », écouté une fois son niveau établi.
Chant chanter(double frequence, int type, double coupure, double saturation = 0, const char* filtre = "filtre1", double reso = 100) {
    Paillasse p(frequence);
    const std::string nom = filtre;
    if (nom == "filtre2") {
        p.regler("filtre1.actif", 0);
        p.regler("filtre2.actif", 1);
    }
    p.regler(nom + ".type", type);
    p.regler(nom + ".coupure", coupure);
    p.regler(nom + ".reso", reso);
    p.regler(nom + ".saturation", saturation);
    p.note(60);
    // Le temps de monter : d'autant plus long que la coupure est grave. Puis de quoi lire la hauteur au
    // centième de cent : au moins 220 périodes.
    const double monter = std::max(0.4, 160 / coupure), lire = std::max(0.7, 220 / coupure);
    p.silence(static_cast<std::size_t>(monter * p.haute()));
    const Son haut = p.descendre(p.silence(static_cast<std::size_t>((lire + 0.1) * p.haute())));
    const Signal s = haut.depuis(0.05).g;       // le retard du filtre de retour
    Chant c;
    c.cents = cents(hauteur_hz(s, frequence, coupure), coupure);
    c.crete_db = niveaux(s).crete_db;
    const Signal debut(s.begin(), s.begin() + static_cast<std::ptrdiff_t>(s.size() / 2));
    const Signal fin(s.begin() + static_cast<std::ptrdiff_t>(s.size() / 2), s.end());
    c.stable_db = niveaux(fin).rms_db - niveaux(debut).rms_db;
    return c;
}

const char* const NOMS[] = {"Bas 12", "Bas 24", "Haut", "Bande", "Coupe", "Peigne"};
const double COUPURES[] = {50, 110, 440, 1000, 2637, 5000, 10000};

}  // namespace

ESSAI_DE_MESURE(filtres_l_auto_oscillation_est_juste) {
    for (int type : {f::BAS12, f::BAS24, f::HAUT, f::BANDE, f::PEIGNE})
        for (double coupure : {50.0, 440.0, 2637.0, 10000.0}) {
            const Chant c = chanter(48000, type, coupure);
            VERIFIER(std::fabs(c.cents) < 2);
            // Elle s'entend (plus de −12 dB), ne dépasse pas la pleine échelle de plus de 3 dB, et son
            // niveau ne bouge plus.
            VERIFIER(c.crete_db > -12 && c.crete_db < 3);
            VERIFIER(std::fabs(c.stable_db) < 0.05);
        }
}

ESSAI(filtres_l_auto_oscillation_ailleurs) {
    // À 44,1 kHz, avec la saturation à fond, et par le second filtre : toujours juste.
    for (int type : {f::BAS12, f::BAS24, f::PEIGNE}) {
        VERIFIER(std::fabs(chanter(44100, type, 1000).cents) < 2);
        VERIFIER(std::fabs(chanter(48000, type, 1000, 100).cents) < 2);
        VERIFIER(std::fabs(chanter(48000, type, 5000, 0, "filtre2").cents) < 2);
    }
}

ESSAI(filtres_le_suivi_du_clavier_fait_chanter_juste) {
    // Le suivi à 100 % : la coupure, réglée sur C3, suit la note. Un filtre qui chante joue alors la
    // gamme : A4 (81) à 880 Hz, comme la DS nomme ses notes (C3 = 60, A3 = 69 = 440 Hz).
    for (int note : {36, 60, 81, 96}) {
        Paillasse p;
        p.regler("filtre1.type", f::BAS12);
        p.regler("filtre1.coupure", 440 * std::exp2((60 - 69) / 12.0));
        p.regler("filtre1.reso", 100);
        p.regler("filtre1.suivi", 100);
        p.note(note);
        p.silence(static_cast<std::size_t>(2.5 * p.haute()));
        const Signal s = p.descendre(p.silence(static_cast<std::size_t>(1.1 * p.haute()))).depuis(0.05).g;
        const double attendu = 440 * std::exp2((note - 69) / 12.0);
        VERIFIER(std::fabs(cents(hauteur_hz(s, 48000, attendu), attendu)) < 2);
    }
}

ESSAI(filtres_sous_le_seuil_rien_ne_chante) {
    // À 90 % de résonance, sans rien à l'entrée : le silence. Et la Coupe ne chante jamais.
    for (int type : {f::BAS12, f::BAS24, f::HAUT, f::BANDE, f::PEIGNE, f::COUPE}) {
        Paillasse p;
        p.regler("filtre1.type", type);
        p.regler("filtre1.coupure", 1000);
        p.regler("filtre1.reso", type == f::COUPE ? 100 : 90);
        p.note(60);
        VERIFIER(niveaux(p.silence(1u << 18)).crete_db == SILENCE_DB);
    }
}

BANC(filtres_auto_oscillation) {
    std::printf("  l'auto-oscillation, l'écart à la coupure en cents (visée : 2) et sa crête en dB :\n");
    for (double frequence : {44100.0, 48000.0})
        for (int type : {f::BAS12, f::BAS24, f::HAUT, f::BANDE, f::PEIGNE}) {
            std::printf("    %-7s à %5.0f Hz :", NOMS[type], frequence);
            double pire = 0;
            for (double coupure : COUPURES) {
                const Chant c = chanter(frequence, type, coupure);
                std::printf(" %+.3f", c.cents);
                pire = std::max(pire, std::fabs(c.cents));
                if (coupure == 440 || coupure == 50) std::printf(" (%.1f dB, %+.3f)", c.crete_db, c.stable_db);
            }
            std::printf("  : %.3f au pire\n", pire);
        }
    std::printf("    juste au-dessus du seuil (98,5 %% ; le peigne à 96,5 %%), à 1 kHz :");
    for (int type : {f::BAS12, f::BAS24, f::HAUT, f::BANDE, f::PEIGNE}) std::printf(" %+.3f", chanter(48000, type, 1000, 0, "filtre1", type == f::PEIGNE ? 96.5 : 98.5).cents);
    std::printf("\n");
}
