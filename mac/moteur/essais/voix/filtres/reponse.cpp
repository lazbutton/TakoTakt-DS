// TakoTakt Atelier : la réponse en fréquence des filtres contre la théorie. La visée de la fiche :
// ±0,1 dB jusqu'à 18 kHz. La théorie est le filtre analogique de chaque type (lois.h) ; la mesure, la
// réponse du module à une impulsion, lue fréquence par fréquence, et recoupée avec de vrais sinus.
#include <algorithm>
#include <cmath>
#include <complex>
#include <cstddef>
#include <cstdio>
#include <numbers>
#include <vector>

#include "essai.h"
#include "mesures/banc.h"
#include "voix/filtres/accord.h"
#include "voix/filtres/lois.h"
#include "voix/filtres/noyaux.h"
#include "voix/filtres/paillasse.h"

using namespace atelier;
using namespace atelier::banc;
using namespace atelier::essais_filtres;
namespace f = atelier::voix::filtres;

namespace {

using Complexe = std::complex<double>;

// La réponse théorique, en analogique : le module à « hz » d'un filtre de ce type, à cette coupure et
// cette résonance (r de 0 à 1), sans saturation.
double theorie(int type, double hz, double coupure, double r, double voyelle = 0, double haute = 384000) {
    const Complexe s(0, hz / coupure);
    switch (type) {
        case f::BAS12: return f::module_analogique(f::Sortie::bas, hz, coupure, f::amortissement(r));
        case f::HAUT: return f::module_analogique(f::Sortie::haut, hz, coupure, f::amortissement(r));
        case f::BANDE: return f::module_analogique(f::Sortie::bande, hz, coupure, f::amortissement(r));
        case f::COUPE: return f::module_analogique(f::Sortie::coupe, hz, coupure, f::amortissement_coupe(r));
        case f::BAS24: {
            const double k = f::echelle_retour(r);
            return std::abs((1 + k) / (std::pow(1.0 + s, 4) + k));
        }
        case f::PEIGNE: {
            const double retour = f::peigne_retour(r);
            // Dans sa boucle (noyaux.h) : le retour perd un peu de ses aigus à chaque tour, (f / 283 kHz)²,
            // et le continu en est retiré.
            const double sinus = std::sin(std::numbers::pi * hz / haute);
            const double perte = 1 - 4 * f::peigne_amorti(haute) * sinus * sinus;
            const double a = f::peigne_continu(haute / coupure);
            const Complexe z1 = std::polar(1.0, -2 * std::numbers::pi * hz / haute);
            const Complexe continu = (1 - a) * (1.0 - z1) / (1.0 - (1 - a) * z1);
            return f::peigne_gain(retour) / std::abs(1.0 - retour * perte * continu * std::polar(1.0, -2 * std::numbers::pi * hz / coupure));
        }
        case f::FORMANT:
        case f::AOU: {
            // Trois passe-bande de crête 1, chacun à son niveau : leur somme, avec leurs phases.
            const double finesse = f::formant_finesse(r), k = 1 / finesse;
            Complexe somme = 0;
            for (int i = 0; i < f::FORMANTS; i++) {
                const f::Formant fo = type == f::AOU ? f::formant_de_la_bouche(voyelle, i) : f::formant(voyelle, i);
                const Complexe si(0, hz / fo.hz);
                somme += fo.niveau * k * si / (si * si + k * si + 1.0);
            }
            return std::abs(somme) * f::formant_gain(finesse);
        }
        default: return 0;
    }
}

struct Ecart {
    double pire = 0;        // le plus grand écart à la théorie, en dB
    double hz = 0;
    double reste = SILENCE_DB;
    int points = 0;
};

// Mesure un filtre par son impulsion, de 20 Hz à 18 kHz, là où la théorie est au-dessus de « plancher » dB.
Ecart mesurer(double frequence, int type, double coupure, double r, double voyelle = 0, std::size_t n = 65536, double plancher = -80) {
    Paillasse p(frequence);
    p.regler("filtre1.type", type);
    p.regler("filtre1.coupure", coupure);
    p.regler("filtre1.reso", 100 * r);
    p.regler(type == f::AOU ? "filtre1.bouche" : "filtre1.voyelle", voyelle);
    p.note(60);
    const double a = 0.05;
    const Signal sortie = p.passer(impulsion(a, n));
    Ecart e;
    e.reste = reste_db(sortie);
    for (double hz : frequences_log(20, 18000, 48)) {
        const double attendu = en_db(theorie(type, hz, coupure, r, voyelle, p.haute()));
        if (attendu < plancher) continue;
        const double ecart = en_db(std::abs(transformee(sortie, p.haute(), hz)) / a) - attendu;
        e.points++;
        if (std::fabs(ecart) > std::fabs(e.pire)) {
            e.pire = ecart;
            e.hz = hz;
        }
    }
    return e;
}

const char* const NOMS[] = {"Bas 12", "Bas 24", "Haut", "Bande", "Coupe", "Peigne", "Formant"};

// Le pire écart d'un type sur toutes ses coupures et ses résonances, à cette fréquence de carte.
Ecart parcourir(double frequence, int type, bool dire) {
    Ecart pire;
    const bool peigne = type == f::PEIGNE;
    // Le peigne : au-delà de 70 % son écho dure des secondes, et il s'entretient à 92,6 %. Sa ligne à
    // retard ne descend pas sous 23,4 Hz.
    const std::vector<double> coupures = peigne ? std::vector<double>{110, 440, 1000, 4000, 12000, 20000} : std::vector<double>{63, 250, 1000, 4000, 12000, 20000};
    const std::vector<double> resonances = peigne ? std::vector<double>{0, 0.3, 0.5, 0.7} : std::vector<double>{0, 0.5, 0.8, 0.93};
    for (double coupure : coupures)
        for (double r : resonances) {
            // Une résonance fine sur une coupure grave sonne longtemps : l'impulsion doit s'être éteinte.
            const std::size_t n = coupure < 200 ? 1u << 20 : (coupure < 2000 ? 1u << 18 : 1u << 16);
            const Ecart e = mesurer(frequence, type, coupure, r, 0, n);
            if (std::fabs(e.pire) > std::fabs(pire.pire)) {
                pire.pire = e.pire;
                pire.hz = e.hz;
            }
            pire.reste = std::max(pire.reste, e.reste);
            pire.points += e.points;
        }
    if (dire) std::printf("    %-8s à %6.0f Hz : %+.4f dB au pire (à %.0f Hz), %d points\n", NOMS[type], frequence, pire.pire, pire.hz, pire.points);
    return pire;
}

}  // namespace

ESSAI_DE_MESURE(filtres_la_reponse_suit_la_theorie) {
    // À 48 kHz, tous les types, de 63 Hz à 20 kHz de coupure et de 0 à 93 % de résonance.
    for (int type : {f::BAS12, f::BAS24, f::HAUT, f::BANDE, f::COUPE, f::PEIGNE}) {
        const Ecart e = parcourir(48000, type, false);
        VERIFIER(e.points > 300);
        VERIFIER(e.reste < -100);           // l'impulsion s'est éteinte : la mesure est entière
        VERIFIER(std::fabs(e.pire) < 0.1);
    }
}

ESSAI(filtres_la_reponse_tient_a_toutes_les_frequences_de_carte) {
    // À 44,1 kHz (huit fois : 352,8 kHz) et à 96 kHz (quatre fois : 384 kHz), sur moins de cas.
    for (double frequence : {44100.0, 96000.0})
        for (int type : {f::BAS12, f::BAS24, f::HAUT, f::BANDE, f::COUPE, f::PEIGNE})
            for (double coupure : {250.0, 4000.0, 20000.0}) {
                const Ecart e = mesurer(frequence, type, coupure, type == f::PEIGNE ? 0.6 : 0.8, 0, 1u << 18);
                VERIFIER(e.reste < -100);
                VERIFIER(std::fabs(e.pire) < 0.1);
            }
}

ESSAI(filtres_le_formant_suit_la_theorie) {
    // Chaque voyelle et les places entre deux, large et fin.
    for (double voyelle : {0.0, 12.5, 25.0, 50.0, 62.0, 75.0, 100.0})
        for (double r : {0.0, 0.62, 1.0}) {
            const Ecart e = mesurer(48000, f::FORMANT, 1000, r, voyelle, 1u << 19, -70);
            VERIFIER(e.points > 30);
            VERIFIER(e.reste < -100);
            VERIFIER(std::fabs(e.pire) < 0.1);
        }
}

ESSAI(filtres_aou_suit_la_theorie) {
    for (double bouche : {0.0, 25.0, 50.0, 80.0, 100.0})
        for (double r : {0.0, 0.62, 1.0}) {
            const Ecart e = mesurer(48000, f::AOU, 1000, r, bouche, 1u << 19, -70);
            VERIFIER(e.points > 30);
            VERIFIER(e.reste < -100);
            VERIFIER(std::fabs(e.pire) < 0.1);
        }
}

ESSAI(filtres_aou_ouvre_la_bouche) {
    // De OU à A en passant par O : ses formants ne font que monter. Le Formant y va par É et I, où le deuxième part à
    // 2 250 Hz : c'est ce qui l'empêche de dire « aou ».
    const f::Voyelle &a = f::TABLE_VOYELLES[0], &o = f::TABLE_VOYELLES[3], &ou = f::TABLE_VOYELLES[4];
    for (int i = 0; i < f::FORMANTS; i++) {
        VERIFIER(f::formant_de_la_bouche(0, i).hz == ou.hz[i]);
        VERIFIER_PROCHE(f::formant_de_la_bouche(50, i).hz, o.hz[i], 1e-9);
        VERIFIER_PROCHE(f::formant_de_la_bouche(100, i).hz, a.hz[i], 1e-9);
        for (int bouche = 1; bouche <= 100; bouche++) VERIFIER(f::formant_de_la_bouche(bouche, i).hz >= f::formant_de_la_bouche(bouche - 1, i).hz);
    }
    double plus_haut = 0;
    for (int voyelle = 0; voyelle <= 100; voyelle++) plus_haut = std::max(plus_haut, f::formant(voyelle, 1).hz);
    VERIFIER_PROCHE(plus_haut, 2250, 1e-9);
}

ESSAI(filtres_la_reponse_mesuree_avec_des_sinus) {
    // La même mesure faite comme le banc la fait partout ailleurs : un sinus qui entre, son niveau à la
    // sortie une fois le régime établi. Un Bas 24 résonant à 2 kHz, un Haut à 500 Hz.
    struct Cas {
        int type;
        double coupure, r;
    };
    for (const Cas& c : {Cas{f::BAS24, 2000, 0.8}, Cas{f::HAUT, 500, 0.5}, Cas{f::BANDE, 6000, 0.9}}) {
        Paillasse p;
        p.regler("filtre1.type", c.type);
        p.regler("filtre1.coupure", c.coupure);
        p.regler("filtre1.reso", 100 * c.r);
        for (double hz : {100.0, 440.0, 1000.0, 1900.0, 2000.0, 2100.0, 5000.0, 10000.0, 18000.0}) {
            const double attendu = en_db(theorie(c.type, hz, c.coupure, c.r));
            if (attendu < -70) continue;
            const double mesure = gain_db([&](const Signal& entree) {
                p.note(60);
                return p.passer(entree);
            }, p.haute(), hz, 1u << 17, 0.1);
            VERIFIER_PROCHE(mesure, attendu, 0.1);
        }
    }
}

ESSAI(filtres_sans_saturation_un_filtre_est_lineaire) {
    // Deux fois plus fort à l'entrée : deux fois plus fort à la sortie, au dernier chiffre près, tant que
    // le signal reste sous la pleine échelle. Et un sinus n'y gagne aucune harmonique.
    for (int type : {f::BAS12, f::BAS24, f::HAUT, f::BANDE, f::COUPE, f::PEIGNE, f::FORMANT, f::DS_BAS, f::AOU}) {
        Paillasse p;
        p.regler("filtre1.type", type);
        p.regler("filtre1.coupure", 1500);
        p.regler("filtre1.reso", 20);
        const Signal entree = scie(220, 0.4, p.haute(), 1u << 16, 20000);
        Signal double_entree = entree;
        for (double& x : double_entree) x *= 2;
        const Signal a = p.passer(entree);
        p.note(60);
        Signal b = p.passer(double_entree);
        for (double& x : b) x *= 0.5;
        VERIFIER(nul_db(a, b) < -250);
        p.note(60);
        const Signal pur = p.passer(sinus(1000, 0.9, p.haute(), 1u << 17));
        const Signal fin(pur.begin() + (1 << 16), pur.end());
        VERIFIER(distorsion_db(fin, p.haute(), 1000) < -150);
    }
}

BANC(filtres_reponse) {
    std::printf("  la réponse contre la théorie, de 20 Hz à 18 kHz (visée : ±0,1 dB) :\n");
    for (double frequence : {44100.0, 48000.0, 96000.0})
        for (int type : {f::BAS12, f::BAS24, f::HAUT, f::BANDE, f::COUPE, f::PEIGNE}) parcourir(frequence, type, true);
    double pire = 0;
    for (double voyelle = 0; voyelle <= 100; voyelle += 12.5)
        for (double r : {0.0, 0.62, 1.0}) {
            const Ecart e = mesurer(48000, f::FORMANT, 1000, r, voyelle, 1u << 19, -70);
            if (std::fabs(e.pire) > std::fabs(pire)) pire = e.pire;
        }
    std::printf("    %-8s à %6.0f Hz : %+.4f dB au pire\n", NOMS[f::FORMANT], 48000.0, pire);
}
