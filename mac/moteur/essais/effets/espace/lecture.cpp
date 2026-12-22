// TakoTakt Atelier : la lecture fine d'une ligne à retard (effets/espace/lecture.h). Tout ce qui bouge dans
// les effets d'espace passe par elle : ce qu'elle perd et ce qu'elle ajoute se mesure ici, une fois.
#include <algorithm>
#include <cmath>
#include <cstddef>
#include <cstdio>

#include "effets/espace/lecture.h"
#include "effets/espace/outils_espace.h"

using namespace atelier;
using namespace atelier::banc;
using namespace atelier::banc::espace;
namespace esp = atelier::effets::espace;

namespace {

// Un sinus lu avec un retard qui n'est pas entier, contre le même sinus calculé là : l'écart de niveau et ce
// qui reste de la différence, au pire de toutes les phases.
struct Ecart {
    double niveau_db = 0, reste_db = SILENCE_DB;
};
Ecart lire_un_sinus(double hz, double frequence) {
    const esp::Noyaux& noyaux = esp::Noyaux::communs();
    esp::Tampon<double> t;
    t.preparer(4096);
    Ecart e;
    for (int phase = 1; phase < 64; phase++) {
        const double retard = 100 + phase / 64.0 + 1e-3;
        t.vider();
        double reste = 0, lu2 = 0, vrai2 = 0;
        for (int i = 0; i < 6000; i++) {
            t.ecrire(std::sin(2 * PI * hz * i / frequence));
            if (i < 1000) continue;
            // La dernière écrite est à un de retard.
            const double lu = t.lire(retard, noyaux.plein()), vrai = std::sin(2 * PI * hz * (i + 1 - retard) / frequence);
            reste += (lu - vrai) * (lu - vrai);
            lu2 += lu * lu;
            vrai2 += vrai * vrai;
        }
        e.niveau_db = std::fabs(10 * std::log10(lu2 / vrai2)) > std::fabs(e.niveau_db) ? 10 * std::log10(lu2 / vrai2) : e.niveau_db;
        e.reste_db = std::max(e.reste_db, 10 * std::log10(reste / vrai2));
    }
    return e;
}

}  // namespace

ESSAI(espace_lecture_fine) {
    // Jusqu'à 15 kHz à 48 kHz, lire entre deux échantillons ne change pas le niveau (0,01 dB), et ce qui
    // s'ajoute est sous −60 dB.
    for (const double hz : {110.0, 1000.0, 5000.0, 10000.0, 15000.0}) {
        const Ecart e = lire_un_sinus(hz, 48000);
        VERIFIER(std::fabs(e.niveau_db) < 0.01);
        VERIFIER(e.reste_db < -60);
        std::printf("    %5.0f Hz : niveau %+.4f dB, reste %.0f dB\n", hz, e.niveau_db, e.reste_db);
    }
    const Ecart haut = lire_un_sinus(19000, 48000);
    std::printf("    19000 Hz : niveau %+.2f dB, reste %.0f dB (au-delà de ce que le noyau garde)\n", haut.niveau_db, haut.reste_db);
    // À la phase 0, c'est l'échantillon lui-même.
    esp::Tampon<double> t;
    t.preparer(256);
    for (int i = 0; i < 200; i++) t.ecrire(i * 0.37);
    VERIFIER(t.lire(40.0, esp::Noyaux::communs().plein()) == t.lire(static_cast<std::size_t>(40)));
}

// Plus vite que la vitesse 1, le noyau s'élargit : ce qui se replierait est retiré d'abord. Entre 17 et 24 kHz
// (à 48 kHz), la pente du noyau laisse encore passer un peu de ce qui se replie : −50 dB à 18 kHz ; ce qui
// retomberait plus bas, là où on l'entend, est sous −65 dB.
ESSAI(espace_lecture_rapide_sans_repliement) {
    const esp::Noyaux& noyaux = esp::Noyaux::communs();
    // Un sinus lu à cette vitesse : son niveau à la sortie, en dB.
    auto lu = [&](double hz, double vitesse) {
        esp::Tampon<double> t;
        t.preparer(1 << 16);
        for (int i = 0; i < 60000; i++) t.ecrire(std::sin(2 * PI * hz * i / 48000));
        double somme = 0;
        for (int i = 0; i < 4000; i++) {
            const double v = t.en(1000 + i * vitesse, noyaux.pour(vitesse));
            somme += v * v;
        }
        return 10 * std::log10(somme / 4000 / 0.5);
    };
    for (const double vitesse : {1.5, 2.0, 4.0}) {
        // 33 kHz une fois lu : il se replierait à 15 kHz. 30 kHz : à 18. Et 8 kHz, qui tient dessous, passe.
        const double a15 = lu(33000 / vitesse, vitesse), a18 = lu(30000 / vitesse, vitesse), passe = lu(8000 / vitesse, vitesse);
        VERIFIER(a15 < -65);
        VERIFIER(a18 < -45);
        VERIFIER(std::fabs(passe) < 0.05);
        std::printf("    vitesse %.1f : ce qui se replierait à 15 kHz sort à %.0f dB, à 18 kHz à %.0f dB ; ce qui tient dessous à %+.3f dB\n", vitesse, a15, a18, passe);
    }
}
