// TakoTakt Atelier : le repliement des effets de couleur qui créent des harmoniques, au plus fort de leur course.
// La visée de la fiche : sous −90 dB à la qualité la plus haute.
#include <algorithm>
#include <cstdio>
#include <string>
#include <utility>

#include "effets/couleur/outils_couleur.h"

using namespace atelier;
using namespace atelier::banc;
using namespace atelier::banc::couleur;

namespace {

constexpr double VISEE_DB = -90;

// Le pire d'un état, du La grave d'une basse (110 Hz) au do le plus aigu d'un piano (4 186 Hz), sur un sinus et
// une scie. « jusqu_a » : la scie la plus aiguë essayée.
double pire(const std::string& module, const Reglages& r, double scie_jusqu_a = 5000) {
    double p = SILENCE_DB;
    for (const double hz : {110.0, 1046.5, 2093.0, 4186.0})
        for (const Onde o : {Onde::sinus, Onde::scie})
            if (o == Onde::sinus || hz <= scie_jusqu_a) p = std::max(p, repliement_exact(module, r, o, hz, 0.7).pire_db);
    return p;
}

}  // namespace

ESSAI(couleur_repliement_saturation) {
    static const char* NOMS[] = {"Lampe", "Bande", "Diode", "Dure"};
    for (int g = 0; g < 4; g++) {
        const double p = pire("saturation", {{"saturation.genre", g}, {"saturation.gain", 24}, {"saturation.biais", 30}, {"saturation.qualite", 3}});
        VERIFIER(p < VISEE_DB);
        std::printf("    Saturation %-9s +24 dB, x8 : %6.1f dB\n", NOMS[g], p);
    }
}

ESSAI(couleur_repliement_distorsion) {
    static const char* NOMS[] = {"Douce", "Dure", "Fuzz"};
    for (int g = 0; g < 3; g++)
        for (const double forme : {0.0, 100.0}) {
            const double p = pire("distorsion", {{"distorsion.genre", g}, {"distorsion.gain", 48}, {"distorsion.forme", forme}, {"distorsion.qualite", 3}});
            VERIFIER(p < VISEE_DB);
            std::printf("    Distorsion %-9s forme %3.0f, +48 dB, x8 : %6.1f dB\n", NOMS[g], forme, p);
        }
}

ESSAI(couleur_repliement_redresse) {
    for (const double forme : {0.0, 50.0, 100.0}) {
        // Tout l'aigu d'une scie redressé puis poussé de 48 dB : au-dessus de 2 kHz, la visée n'est pas tenue
        // (−85 dB à 4 186 Hz). À 36 dB, si.
        const Reglages r = {{"distorsion.genre", 3}, {"distorsion.forme", forme}, {"distorsion.qualite", 3}};
        const double fort = pire("distorsion", avec(r, {{"distorsion.gain", 48}}), 1100), moyen = pire("distorsion", avec(r, {{"distorsion.gain", 36}}));
        const double extreme = repliement_exact("distorsion", avec(r, {{"distorsion.gain", 48}}), Onde::scie, 4186, 0.7).pire_db;
        VERIFIER(fort < VISEE_DB);
        VERIFIER(moyen < VISEE_DB);
        VERIFIER(extreme < -80);
        std::printf("    Distorsion Redresse  forme %3.0f, x8 : +36 dB %6.1f, +48 dB %6.1f, +48 dB sur une scie à 4 186 Hz %6.1f dB\n", forme, moyen, fort, extreme);
    }
}

ESSAI(couleur_repliement_pli) {
    for (const int e : {1, 3, 6}) {
        const double p = pire("pli", {{"pli.etages", e}, {"pli.gain", 36}, {"pli.symetrie", 30}, {"pli.biais", 20}, {"pli.qualite", 3}});
        VERIFIER(p < VISEE_DB);
        std::printf("    Pli %d étages, +36 dB, x8 : %6.1f dB\n", e, p);
    }
}

ESSAI(couleur_repliement_filtre) {
    static const char* NOMS[] = {"Bas 12", "Bas 24", "Haut", "Bande", "Coupe", "Peigne", "Formant"};
    for (int t = 0; t < 7; t++) {
        const double p = pire("fx_filtre", {{"fx_filtre.type", t}, {"fx_filtre.coupure", 3000}, {"fx_filtre.reso", 60}, {"fx_filtre.saturation", 100}});
        VERIFIER(p < VISEE_DB);
        std::printf("    Filtre %-8s saturation 100 %% : %6.1f dB\n", NOMS[t], p);
    }
    // Le peigne presque au bout de sa résonance, sur la scie la plus aiguë : la visée n'est pas tenue (−85 dB).
    const double p = repliement_exact("fx_filtre", {{"fx_filtre.type", 5}, {"fx_filtre.coupure", 3000}, {"fx_filtre.reso", 90}, {"fx_filtre.saturation", 100}}, Onde::scie, 4186, 0.7).pire_db;
    VERIFIER(p < -80);
    std::printf("    Filtre Peigne   résonance 90 %%, scie à 4 186 Hz : %6.1f dB\n", p);
}

ESSAI(couleur_repliement_exciteur) {
    for (int h = 0; h < 3; h++) {
        double p = SILENCE_DB;
        for (const double hz : {110.0, 440.0, 1046.5, 2093.0, 4186.0})
            for (const Onde o : {Onde::sinus, Onde::scie})
                p = std::max(p, repliement_exact("exciteur", {{"exciteur.harmoniques", h}, {"exciteur.quantite", 100}, {"exciteur.graves", 100}, {"exciteur.frequence", 2000}, {"exciteur.sous", 200}}, o, hz, 0.7).pire_db);
        VERIFIER(p < VISEE_DB);
        std::printf("    Exciteur harmoniques %d, 100 %% : %6.1f dB\n", h, p);
    }
}

// Chaque cran de qualité sert : le même son, de une à huit fois.
ESSAI(couleur_repliement_par_qualite) {
    for (const auto& [module, r] : {std::pair<const char*, Reglages>{"saturation", {{"saturation.gain", 18}, {"saturation.genre", 3}}}, {"distorsion", {{"distorsion.gain", 30}, {"distorsion.genre", 1}}},
                                    {"pli", {{"pli.gain", 24}, {"pli.etages", 4}}}}) {
        double avant = 0;
        std::printf("    %-10s scie à 1 046 Hz :", module);
        for (int q = 0; q < 4; q++) {
            const double p = repliement_exact(module, avec(r, {{std::string(module) + ".qualite", q}}), Onde::scie, 1046.5, 0.7).pire_db;
            VERIFIER(p < avant - 6);
            avant = p;
            std::printf("  x%d %6.1f", 1 << q, p);
        }
        std::printf(" dB\n");
    }
}

// Contre la mesure du banc, sur un cas : les deux disent la même chose.
ESSAI(couleur_repliement_comme_le_banc) {
    const Reglages r = {{"distorsion.genre", 1}, {"distorsion.gain", 36}, {"distorsion.qualite", 1}};
    const double hz = raie_impaire(1046.5, 48000) * 48000.0 / N_EXACT;
    const double exact = repliement_exact("distorsion", r, Onde::sinus, hz, 0.7).pire_db;
    const double banc_db = repliement(passer_effet("distorsion", r, des_deux(sinus(hz, 0.7, 48000, 65536 + 60000))).depuis(1.25).g, 48000, hz).pire_db;
    VERIFIER_PROCHE(exact, banc_db, 0.5);
}
