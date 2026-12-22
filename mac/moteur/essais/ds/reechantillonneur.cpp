// TakoTakt Atelier : le rééchantillonneur contre ses visées. Ondulation sous 0,01 dB jusqu'à 15 kHz,
// images sous −120 dB quel que soit le son, retard connu.
//
// L'entrée est en 16 bits : seule, elle a déjà son bruit d'arrondi, vers −98 dB. Pour voir à −120 dB
// et plus bas, le même son passe en trois parts, chacune 16 384 fois plus fine que la précédente, et
// les sorties s'additionnent (le calcul est linéaire) : c'est comme lui donner 44 bits.
#include <algorithm>
#include <cmath>
#include <numbers>
#include <vector>

#include "ds/console.h"
#include "ds/reechantillonneur.h"
#include "essai.h"

using namespace atelier;
using ds::Reechantillonneur;

namespace {

constexpr double PI2 = 2 * std::numbers::pi;
const double FREQUENCES[] = {44100, 48000, 88200, 96000, 176400, 192000};

// Passe un son en nombres exacts (de −1 à 1) : trois parts de 16 bits, l'une sous l'autre.
std::vector<double> passer(double frequence, const std::vector<double>& entree) {
    Reechantillonneur r(frequence);
    std::vector<double> total, g(r.sorties_au_plus(entree.size())), d(g.size());
    std::vector<double> reste = entree;
    double echelle = 1;
    for (int part = 0; part < 3; part++) {
        std::vector<std::int16_t> e(entree.size() * 2);
        for (std::size_t i = 0; i < entree.size(); i++) {
            double v = std::nearbyint(reste[i] / echelle * 16384);
            e[2 * i] = static_cast<std::int16_t>(v);
            e[2 * i + 1] = static_cast<std::int16_t>(-v);
            reste[i] -= v / 16384 * echelle;
        }
        r.vider();
        std::size_t n = r.passer(e.data(), entree.size(), g.data(), d.data());
        total.resize(n);
        for (std::size_t i = 0; i < n; i++) {
            total[i] += g[i] * 2 * echelle;
            if (d[i] != -g[i]) atelier::essais::echec(__FILE__, __LINE__, "la droite n'est pas la gauche retournée");
        }
        echelle /= 16384;
    }
    return total;
}

std::vector<double> sinus(double f, std::size_t n, double phase = 0.3) {
    std::vector<double> s(n);
    for (std::size_t i = 0; i < n; i++) s[i] = 0.9 * std::sin(PI2 * f * static_cast<double>(i) / ds::FREQUENCE_DS + phase);
    return s;
}

// L'amplitude (sur 0,9) et la phase d'un sinus de fréquence f dans la sortie, bords écartés, sous une
// fenêtre qui étouffe tout le reste au-delà de −180 dB.
struct Raie {
    double amplitude, phase;
};
Raie raie(const std::vector<double>& s, double f, double frequence) {
    const std::size_t bord = 2000, n = s.size() - 2 * bord;
    double re = 0, im = 0, poids = 0;
    for (std::size_t i = 0; i < n; i++) {
        double x = (static_cast<double>(i) + 0.5) / static_cast<double>(n);
        // Blackman-Harris à sept termes.
        const double a[7] = {0.27105140069342, 0.43329793923448, 0.21812299954311, 0.06592544638803,
                             0.01081174209837, 0.00077658482522, 0.00001388721735};
        double w = 0;
        for (int k = 0; k < 7; k++) w += (k % 2 != 0 ? -a[k] : a[k]) * std::cos(PI2 * k * x);
        double t = static_cast<double>(i + bord) / frequence;
        re += w * s[i + bord] * std::sin(PI2 * f * t);
        im += w * s[i + bord] * std::cos(PI2 * f * t);
        poids += w;
    }
    return {2 * std::hypot(re, im) / poids / 0.9, std::atan2(im, re)};
}

double db(double a) { return 20 * std::log10(a + 1e-30); }

// Ce que chaque fréquence de sortie donne : l'ondulation jusqu'à 15 kHz, la pire image, le retard.
struct Bilan {
    double ondulation_db = 0, image_db = -999, retard_us = 0, bruit_db = -999;
};

Bilan mesurer(double sortie) {
    Bilan b;
    const std::size_t n = 32768;
    for (double f : {20.0, 1000.0, 3000.0, 6000.0, 9000.0, 12000.0, 13500.0, 14500.0, 15000.0}) {
        std::vector<double> s = passer(sortie, sinus(f, n));
        Raie r = raie(s, f, sortie);
        if (f > 100) {      // la fenêtre ne sépare pas 20 Hz de son reflet
            b.ondulation_db = std::max(b.ondulation_db, std::fabs(db(r.amplitude)));
            double ecart = std::remainder(r.phase - 0.3, PI2);
            b.retard_us = std::max(b.retard_us, std::fabs(ecart) / (PI2 * f) * 1e6);
        }
    }
    // Les images d'un sinus f : tout ce qui est à k × la fréquence de la DS ± f, replié par la sortie.
    // Jusqu'au bord même de ce que la DS peut produire.
    for (double f : {100.0, 1000.0, 5000.0, 10000.0, 13000.0, 15000.0, 15700.0, 16000.0, 16200.0, 16300.0, 16350.0}) {
        std::vector<double> s = passer(sortie, sinus(f, n));
        for (int k = 1; k <= 8; k++)
            for (double signe : {-1.0, 1.0}) {
                double image = std::fabs(std::remainder(k * ds::FREQUENCE_DS + signe * f, sortie));
                // Confondue avec le son lui-même, ou trop près du bord : elle ne se mesure pas.
                if (std::fabs(image - f) < 20 || image < 20 || image > sortie / 2 - 20) continue;
                b.image_db = std::max(b.image_db, db(raie(s, image, sortie).amplitude));
            }
        // Tout le reste d'un coup, là où le son passe entier : la sortie moins le sinus idéal.
        if (f <= 15000) {
            double pire = 0, fini = 0;
            for (std::size_t i = 2000; i + 2000 < s.size(); i++) {
                double e = s[i] - 0.9 * std::sin(PI2 * f * static_cast<double>(i) / sortie + 0.3);
                pire += e * e;
                fini += 1;
            }
            b.bruit_db = std::max(b.bruit_db, 10 * std::log10(pire / fini / (0.9 * 0.9 / 2) + 1e-30));
        }
    }
    return b;
}

}  // namespace

ESSAI(reech_tient_ses_visees) {
    for (double f : {44100.0, 48000.0, 96000.0}) {
        Bilan b = mesurer(f);
        VERIFIER(b.ondulation_db < 0.01);
        VERIFIER(b.image_db < -120);
        // Un sinus jusqu'à 15 kHz en sort tel quel, tout compris : hauteur, phase, images, arrondis.
        VERIFIER(b.bruit_db < -115);
        // Le retard annoncé est nul : la sortie n est à l'instant n / fréquence, au centième de µs.
        VERIFIER(b.retard_us < 0.01);
    }
}

BANC(reech_mesures) {
    std::printf("    %8s  %14s  %12s  %14s  %12s\n", "sortie", "ondulation", "image", "erreur totale", "retard");
    for (double f : FREQUENCES) {
        Bilan b = mesurer(f);
        std::printf("    %8.0f  %11.6f dB  %9.1f dB  %11.1f dB  %9.5f µs\n", f, b.ondulation_db, b.image_db, b.bruit_db,
                    b.retard_us);
    }
    Reechantillonneur r(48000);
    std::printf("    il lui faut %d trames de la DS d'avance : %.2f ms\n", r.marge(), r.marge() / ds::FREQUENCE_DS * 1000);
}

ESSAI(reech_en_morceaux_comme_d_un_bloc) {
    // Le découpage de l'entrée ne change rien, et l'on sait combien de sorties attendre.
    const std::size_t n = 20000;
    std::vector<std::int16_t> e(2 * n);
    std::uint32_t h = 12345;
    for (std::int16_t& x : e) {
        h = h * 1664525u + 1013904223u;
        x = static_cast<std::int16_t>(h >> 16);
    }
    for (double f : {8000.0, 22050.0, 32000.0, 44100.0, 48000.0, 192000.0}) {
        Reechantillonneur r(f);
        std::vector<double> g(r.sorties_au_plus(n)), d(g.size());
        std::size_t total = r.passer(e.data(), n, g.data(), d.data());
        double attendu = static_cast<double>(n - static_cast<std::size_t>(r.marge())) * f / ds::FREQUENCE_DS;
        VERIFIER_PROCHE(static_cast<double>(total), attendu, 1.5);
        r.vider();
        std::size_t ecrites = 0, lues = 0, pas = 1;
        bool pareil = true;
        while (lues < n) {
            std::size_t k = std::min(pas, n - lues);
            std::vector<double> g2(r.sorties_au_plus(k)), d2(g2.size());
            std::size_t m = r.passer(&e[2 * lues], k, g2.data(), d2.data());
            VERIFIER(m <= g2.size());
            for (std::size_t i = 0; i < m && ecrites + i < total; i++)
                pareil = pareil && g2[i] == g[ecrites + i] && d2[i] == d[ecrites + i];
            ecrites += m;
            lues += k;
            pas = pas % 97 + 5;
        }
        VERIFIER(pareil);
        VERIFIER(ecrites == total);
    }
}

ESSAI(reech_continu_et_silence) {
    // Une valeur constante en sort intacte, et le silence en sort nul.
    const std::size_t n = 4000;
    for (double f : {16000.0, 44100.0, 48000.0, 96000.0}) {
        Reechantillonneur r(f);
        std::vector<std::int16_t> e(2 * n, 12345);
        std::vector<double> g(r.sorties_au_plus(n)), d(g.size());
        std::size_t m = r.passer(e.data(), n, g.data(), d.data());
        double pire = 0;
        std::size_t etabli = static_cast<std::size_t>(r.marge() * 2 * f / ds::FREQUENCE_DS) + 2;
        for (std::size_t i = etabli; i < m; i++) pire = std::max(pire, std::fabs(g[i] - 12345 / 32768.0));
        VERIFIER(pire < 1e-9);
        r.vider();
        std::fill(e.begin(), e.end(), std::int16_t{0});
        m = r.passer(e.data(), n, g.data(), d.data());
        for (std::size_t i = 0; i < m; i++) VERIFIER(g[i] == 0 && d[i] == 0);
    }
}

ESSAI(reech_plus_bas_que_la_ds) {
    // Un casque en 16 kHz : ce qui ne tient pas dans la sortie est ôté, au lieu de se replier.
    const double sortie = 16000;
    std::vector<double> s = passer(sortie, sinus(11000, 32768));
    double pire = 0;
    for (std::size_t i = 2000; i + 2000 < s.size(); i++) pire = std::max(pire, std::fabs(s[i]));
    VERIFIER(db(pire / 0.9) < -120);
    VERIFIER_PROCHE(db(raie(passer(sortie, sinus(5000, 32768)), 5000, sortie).amplitude), 0, 0.01);
}
