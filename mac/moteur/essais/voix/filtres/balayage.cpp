// TakoTakt Atelier : la coupure balayée très vite. La visée de la fiche : de 20 Hz à 20 kHz en 1 ms,
// stable et sans clic.
//
// Trois mesures par type, la résonance à 80 % :
//   - stable : le son reste borné pendant le balayage, et retrouve ensuite, à −60 dB près, ce que rend
//     un filtre posé d'emblée à la coupure d'arrivée ;
//   - sans cran : le même balayage rendu avec deux fois plus de trames (la carte à 96 kHz, la même
//     fréquence haute) donne le même son, à quelques centièmes près. Les coefficients ne sont calculés
//     qu'une fois par trame et menés en ligne droite entre deux : à dix octaves en 48 trames, la ligne
//     droite s'écarte de 0,26 % de la vraie courbe au milieu d'une trame, et le chant du filtre s'en
//     trouve à peine déphasé. Des marches, elles, feraient une tout autre différence ;
//   - sans clic : aucun saut d'un échantillon au suivant qui ne soit celui d'un son lisse. Un filtre
//     résonant balayé en 1 ms chante en passant (c'est un vrai son, aigu et bref) : on borne donc le
//     saut par celui d'un sinus de 24 kHz de même crête, qu'une cassure du signal dépasserait.
#include <algorithm>
#include <cmath>
#include <cstddef>
#include <cstdio>
#include <numbers>

#include "essai.h"
#include "mesures/banc.h"
#include "voix/filtres/lois.h"
#include "voix/filtres/paillasse.h"

using namespace atelier;
using namespace atelier::banc;
using namespace atelier::essais_filtres;
namespace f = atelier::voix::filtres;

namespace {

constexpr double AVANT = 0.05, BALAYAGE = 0.001, TENUE = 0.25;

// La coupure au fil du temps : 20 Hz, puis jusqu'à 20 kHz en 1 ms, tenue, et retour en 1 ms.
double coupure_a(double t) {
    const double monte = std::clamp((t - AVANT) / BALAYAGE, 0.0, 1.0);
    const double descend = std::clamp((t - AVANT - BALAYAGE - TENUE) / BALAYAGE, 0.0, 1.0);
    return 20 * std::pow(1000.0, monte - descend);
}

struct Balayage {
    double crete_db = 0;        // la plus forte crête
    double saut_db = 0;         // le plus grand saut, par rapport à cette crête
    double retour_db = 0;       // ce qui sépare la tenue à 20 kHz d'un filtre posé à 20 kHz
    double crans_db = 0;        // ce qui sépare le rendu à 48 kHz du rendu à 96 kHz
    bool fini = true;           // aucun nombre impossible
};

Signal rendre(double frequence, int type, const Signal& entree, bool balaye) {
    Paillasse p(frequence);
    p.regler("filtre1.type", type);
    p.regler("filtre1.reso", type == f::PEIGNE ? 60 : 80);
    if (!balaye) {
        p.regler("filtre1.coupure", 20000);
        p.regler("filtre1.voyelle", 100);
        p.regler("filtre1.bouche", 100);
    } else if (f::a_formants(type)) {
        // Un formant n'a pas de coupure : c'est sa voyelle qu'on balaie, d'un bout à l'autre.
        p.mener(type == f::AOU ? "filtre1.bouche" : "filtre1.voyelle", [](double t) { return 100 * std::log(coupure_a(t) / 20) / std::log(1000.0); });
    } else {
        p.mener("filtre1.coupure", coupure_a);
    }
    p.note(60);
    return p.passer(entree);
}

Balayage mesurer(int type, const Signal& entree, double haute) {
    Balayage b;
    const Signal s = rendre(48000, type, entree, true);
    double crete = 0, saut = 0;
    for (std::size_t i = 0; i < s.size(); i++) {
        b.fini = b.fini && std::isfinite(s[i]);
        crete = std::max(crete, std::fabs(s[i]));
        if (i > 0) saut = std::max(saut, std::fabs(s[i] - s[i - 1]));
    }
    b.crete_db = en_db(crete);
    b.saut_db = en_db(saut / crete);
    // La fin de la tenue à 20 kHz (ses dix dernières millisecondes) contre un filtre qui y est depuis le début.
    const Signal pose = rendre(48000, type, entree, false);
    const auto de = static_cast<std::ptrdiff_t>((AVANT + BALAYAGE + TENUE - 0.01) * haute), a = static_cast<std::ptrdiff_t>((AVANT + BALAYAGE + TENUE) * haute);
    b.retour_db = nul_db(Signal(pose.begin() + de, pose.begin() + a), Signal(s.begin() + de, s.begin() + a));
    // Deux fois plus de trames pour le même balayage.
    const Signal fin = rendre(96000, type, entree, true);
    b.crans_db = nul_db(fin, s);
    return b;
}

const int TYPES[] = {f::BAS12, f::BAS24, f::HAUT, f::BANDE, f::COUPE, f::PEIGNE, f::FORMANT, f::DS_BAS, f::DS_HAUT, f::AOU};
const char* const NOMS[] = {"Bas 12", "Bas 24", "Haut", "Bande", "Coupe", "Peigne", "Formant", "DS bas", "DS bande", "DS haut", "AOU"};

Signal son_d_essai(double haute) {
    // Une scie grave et un sinus : de quoi entendre un clic dans le grave comme dans l'aigu.
    const auto n = static_cast<std::size_t>((AVANT + 2 * BALAYAGE + 2 * TENUE) * haute);
    return somme(scie(110, 0.35, haute, n, 20000), sinus(1500, 0.15, haute, n));
}

}  // namespace

ESSAI(filtres_un_balayage_en_une_milliseconde_reste_stable_et_sans_clic) {
    const double haute = 384000;
    const Signal entree = son_d_essai(haute);
    // Le saut d'un sinus de 24 kHz de crête 1, à la fréquence haute.
    const double borne = en_db(2 * std::sin(std::numbers::pi * 24000 / haute));
    for (int type : TYPES) {
        const Balayage b = mesurer(type, entree, haute);
        VERIFIER(b.fini);
        VERIFIER(b.crete_db < 12);          // la résonance chante, sans s'emballer
        VERIFIER(b.retour_db < -60);
        VERIFIER(b.crans_db < -20);
        VERIFIER(b.saut_db < borne);
    }
}

ESSAI(filtres_un_balayage_de_filtre_qui_s_entretient_reste_borne) {
    // La résonance à fond, la coupure balayée dix fois de suite en 1 ms, la saturation à fond puis à
    // rien : le filtre chante, et ne s'emballe jamais.
    for (int type : {f::BAS12, f::BAS24, f::HAUT, f::BANDE, f::PEIGNE})
        for (double saturation : {0.0, 100.0}) {
            Paillasse p;
            p.regler("filtre1.type", type);
            p.regler("filtre1.reso", 100);
            p.regler("filtre1.saturation", saturation);
            p.mener("filtre1.coupure", [](double t) { return 20 * std::pow(1000.0, 0.5 - 0.5 * std::cos(2 * std::numbers::pi * t / 0.002)); });
            p.note(60);
            const Signal s = p.passer(scie(110, 0.5, p.haute(), 1u << 16, 20000));
            bool fini = true;
            for (double x : s) fini = fini && std::isfinite(x);
            VERIFIER(fini);
            VERIFIER(niveaux(s).crete_db < 12);
        }
}

BANC(filtres_balayage) {
    const double haute = 384000;
    const Signal entree = son_d_essai(haute);
    std::printf("  la coupure de 20 Hz à 20 kHz en 1 ms, puis retour (la borne du saut : %.1f dB) :\n", en_db(2 * std::sin(std::numbers::pi * 24000 / haute)));
    std::printf("    type      crête    saut    retour   crans\n");
    for (int type : TYPES) {
        const Balayage b = mesurer(type, entree, haute);
        std::printf("    %-8s %+5.1f dB  %6.1f  %7.1f  %6.1f %s\n", NOMS[type], b.crete_db, b.saut_db, b.retour_db, b.crans_db, b.fini ? "" : "(des nombres impossibles)");
    }
}
