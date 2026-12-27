// TakoTakt Atelier : l'intensité contre la norme. Les signaux d'essai de l'EBU (Tech 3341, à partir de l'ITU-R
// BS.1770), refaits par le code, traversent le moteur entier et son général : ce qui se mesure est ce que
// l'app recevra. Les musiques de ces essais ne se refont pas ; ni ceux à cinq canaux : le moteur est stéréo.
#include <algorithm>
#include <cmath>
#include <cstddef>
#include <cstdio>
#include <numbers>
#include <string>
#include <utility>
#include <vector>

#include "essai.h"
#include "mesures/banc.h"
#include "mixage/intensite.h"

using namespace atelier;
using namespace atelier::banc;

namespace {

struct Mesure {
    double courte = 0, morceau = 0, vraie_crete_db = 0;
    std::vector<double> courtes;        // à chaque dixième de seconde
};

// Un son stéréo, le même des deux côtés, à travers le général d'un moteur neuf, son limiteur coupé ou non.
Mesure mesurer(const Signal& s, double frequence, bool limiteur = false) {
    Atelier m(OptionsAtelier{frequence, 0, 1, true});
    m.projet_debut();
    m.regler(GENERAL, 0, reg::id::general_limiteur, limiteur ? 1 : 0);
    m.projet_fin();
    m.a_l_arret();
    mixage::Intensite intensite;
    Mesure r;
    double crete = 0;
    std::vector<double> t(2 * TOUR);
    for (std::size_t i = 0; i < s.size(); i += TOUR) {
        for (std::size_t k = 0; k < TOUR; k++) t[2 * k] = t[2 * k + 1] = i + k < s.size() ? s[i + k] : 0;
        m.ajouter(t.data(), TOUR);
        Releve releve;
        while (m.relever(releve)) crete = std::max(crete, releve.vraie_crete);
        mixage::DixiemeK d;
        while (m.relever_dixieme(d)) {
            intensite.ajouter(d);
            r.courtes.push_back(intensite.courte());
        }
    }
    r.courte = intensite.courte();
    r.morceau = intensite.morceau();
    r.vraie_crete_db = en_db(crete);
    return r;
}

// Des morceaux de sinus à 1 kHz bout à bout : (niveau de crête en dBFS, durée en secondes).
Signal sinus_par_morceaux(const std::vector<std::pair<double, double>>& morceaux, double frequence) {
    Signal s;
    for (const auto& [db, duree] : morceaux) {
        const double a = std::pow(10.0, db / 20);
        const auto n = static_cast<std::size_t>(std::llround(duree * frequence));
        for (std::size_t i = 0; i < n; i++) s.push_back(a * std::sin(2 * std::numbers::pi * 1000 * static_cast<double>(s.size()) / frequence));
    }
    return s;
}

}  // namespace

ESSAI(intensite_le_filtre_est_celui_de_la_norme) {
    // Les coefficients que donne la BS.1770-4, à 48 kHz.
    const mixage::FiltreK p = mixage::plateau_k(48000), c = mixage::coupe_bas_k(48000);
    VERIFIER_PROCHE(p.b0, 1.53512485958697, 1e-10);
    VERIFIER_PROCHE(p.b1, -2.69169618940638, 1e-10);
    VERIFIER_PROCHE(p.b2, 1.19839281085285, 1e-10);
    VERIFIER_PROCHE(p.a1, -1.69065929318241, 1e-10);
    VERIFIER_PROCHE(p.a2, 0.73248077421585, 1e-10);
    VERIFIER_PROCHE(c.a1, -1.99004745483398, 1e-10);
    VERIFIER_PROCHE(c.a2, 0.99007225036621, 1e-10);
    VERIFIER(c.b0 == 1 && c.b1 == -2 && c.b2 == 1);
}

ESSAI_DE_MESURE(intensite_les_signaux_de_la_norme) {
    // Tech 3341, essais 1 à 5 : la valeur attendue à ±0,1 LU, à chaque fréquence de la carte.
    struct Cas {
        const char* nom;
        std::vector<std::pair<double, double>> morceaux;
        double morceau, courte;         // courte : 1 si l'essai n'en dit rien
    };
    const Cas CAS[] = {
        {"1 : −23 dBFS, 20 s", {{-23, 20}}, -23, -23},
        {"2 : −33 dBFS, 20 s", {{-33, 20}}, -33, -33},
        {"3 : −36, −23, −36", {{-36, 10}, {-23, 60}, {-36, 10}}, -23, 1},
        {"4 : −72, −36, −23, −36, −72", {{-72, 10}, {-36, 10}, {-23, 60}, {-36, 10}, {-72, 10}}, -23, 1},
        {"5 : −26, −20, −26", {{-26, 20}, {-20, 20.1}, {-26, 20}}, -23, 1},
    };
    for (double f : {44100.0, 48000.0, 96000.0})
        for (const Cas& c : CAS) {
            // Les longs, à 48 kHz seulement : la durée n'apprend rien de plus aux autres fréquences.
            if (f != 48000 && c.courte > 0) continue;
            const Mesure m = mesurer(sinus_par_morceaux(c.morceaux, f), f);
            VERIFIER_PROCHE(m.morceau, c.morceau, 0.1);
            if (c.courte <= 0) VERIFIER_PROCHE(m.courte, c.courte, 0.1);
        }
}

ESSAI(intensite_sur_trois_secondes) {
    // Essai 9 : 1,34 s à −20 dBFS, 1,66 s à −30, cinq fois. Sur trois secondes, toujours −23,0.
    std::vector<std::pair<double, double>> morceaux;
    for (int k = 0; k < 5; k++) {
        morceaux.push_back({-20, 1.34});
        morceaux.push_back({-30, 1.66});
    }
    const Mesure m = mesurer(sinus_par_morceaux(morceaux, 48000), 48000);
    VERIFIER(m.courtes.size() == 150);
    for (std::size_t k = 31; k < m.courtes.size(); k++) VERIFIER_PROCHE(m.courtes[k], -23, 0.1);
    // Le silence n'a pas d'intensité ; un son sous −70 LUFS n'entre pas dans celle du morceau.
    VERIFIER(mesurer(silence(48000), 48000).courte == mixage::SANS_INTENSITE);
    VERIFIER(mesurer(sinus_par_morceaux({{-75, 2}}, 48000), 48000).morceau == mixage::SANS_INTENSITE);
}

ESSAI(intensite_la_vraie_crete_de_la_norme) {
    // Essais 15 à 19 : des sinus dont les échantillons ratent le sommet. Attendu : de −0,4 à +0,2 dB près.
    struct Cas {
        double diviseur, phase, amplitude, attendu;
    };
    for (const Cas& c : {Cas{4, 0, 0.5, -6}, Cas{4, 45, 0.5, -6}, Cas{6, 60, 0.5, -6}, Cas{8, 67.5, 0.5, -6}, Cas{4, 45, 1.41, 3}}) {
        Signal s = sinus(48000 / c.diviseur, c.amplitude, 48000, 48000, c.phase * std::numbers::pi / 180);
        // Une entrée douce : ce qu'on mesure est le sinus, pas le choc de son départ.
        for (std::size_t i = 0; i < 4800; i++) {
            const double k = 0.5 - 0.5 * std::cos(std::numbers::pi * static_cast<double>(i) / 4800);
            s[i] *= k;
            s[s.size() - 1 - i] *= k;
        }
        const double v = mesurer(s, 48000).vraie_crete_db;
        VERIFIER(v > c.attendu - 0.4 && v < c.attendu + 0.2);
    }
}

ESSAI(intensite_repart_avec_la_lecture) {
    // Un morceau faible après un morceau fort : l'intensité du morceau ne garde rien du premier.
    mixage::MesureK k;
    k.preparer(48000);
    mixage::Intensite i;
    const Signal fort = sinus(1000, 0.5, 48000, 48000 * 3), faible = sinus(1000, 0.05, 48000, 48000 * 3);
    auto passer = [&](const Signal& s) {
        for (std::size_t p = 0; p < s.size(); p += 16) {
            mixage::DixiemeK d;
            if (k.lire(&s[p], &s[p], 16, d)) i.ajouter(d);
        }
    };
    passer(fort);
    VERIFIER_PROCHE(i.morceau(), en_db(0.5), 0.1);
    k.recommencer();
    passer(faible);
    VERIFIER_PROCHE(i.morceau(), en_db(0.05), 0.1);
}

BANC(intensite_les_signaux_de_la_norme_mesures) {
    for (double f : {44100.0, 48000.0, 96000.0}) {
        const Mesure a = mesurer(sinus_par_morceaux({{-23, 20}}, f), f), b = mesurer(sinus_par_morceaux({{-26, 20}, {-20, 20.1}, {-26, 20}}, f), f);
        std::printf("    %6.0f Hz : essai 1, %.3f et %.3f LUFS ; essai 5, %.3f\n", f, a.morceau, a.courte, b.morceau);
    }
    for (const auto& [quoi, morceaux] : {std::pair{"3", std::vector<std::pair<double, double>>{{-36, 10}, {-23, 60}, {-36, 10}}},
                                         std::pair{"4", std::vector<std::pair<double, double>>{{-72, 10}, {-36, 10}, {-23, 60}, {-36, 10}, {-72, 10}}}})
        std::printf("    essai %s : %.3f LUFS\n", quoi, mesurer(sinus_par_morceaux(morceaux, 48000), 48000).morceau);
}
