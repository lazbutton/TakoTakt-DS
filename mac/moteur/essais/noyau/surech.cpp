// TakoTakt Atelier : le suréchantillonnage contre ses visées, mesurées au banc avec de vrais sinus.
//   - plat à ±0,01 dB jusqu'à 20 kHz ;
//   - sous −120 dB pour tout ce qui se replierait entre 0 et 20 kHz ;
//   - un retard entier, et exact.
#include <cmath>
#include <cstdio>

#include "essai.h"
#include "mesures/banc.h"
#include "noyau/surech.h"

using namespace atelier;
using namespace atelier::banc;

namespace {

// Un sinus à la fréquence haute, passé par la descente : ce qui en sort à la fréquence de la carte.
Signal descendre(Descente& d, const Signal& haut) {
    d.vider();
    const int facteur = d.facteur();
    const std::size_t trames = haut.size() / static_cast<std::size_t>(facteur);
    Signal sortie(trames), jete(trames);
    constexpr std::size_t LOT = 256;
    Signal g(LOT * static_cast<std::size_t>(facteur)), dr(g.size());
    for (std::size_t i = 0; i < trames; i += LOT) {
        const std::size_t n = std::min(LOT, trames - i), nh = n * static_cast<std::size_t>(facteur);
        std::copy_n(haut.begin() + static_cast<std::ptrdiff_t>(i * static_cast<std::size_t>(facteur)), nh, g.begin());
        std::copy_n(g.begin(), nh, dr.begin());
        d.passer(g.data(), dr.data(), static_cast<int>(n), sortie.data() + i, jete.data() + i);
    }
    return sortie;
}

struct Mesure {
    double ecart_plat = 0;      // le plus grand écart à 0 dB, de 200 Hz à 20 kHz
    double pire_replie = -400;  // le plus fort de ce qui se replie sous 20 kHz
    int retard = 0;
};

Mesure mesurer(double f) {
    const int facteur = facteur_pour(f);
    const double fh = f * facteur;
    Descente d(f, facteur, 256);
    Mesure m;
    m.retard = d.retard();
    const std::size_t n = 8192 * static_cast<std::size_t>(facteur);
    // La bande gardée : le gain de chaque sinus, lu à sa fréquence.
    std::vector<double> gardees = frequences_log(200, 19000, 40);
    for (double hz = 19100; hz <= 20000; hz += 100) gardees.push_back(hz);
    for (double hz : gardees) {
        const Signal sortie = descendre(d, sinus(hz, 0.5, fh, n));
        const Signal fin(sortie.begin() + static_cast<std::ptrdiff_t>(sortie.size() / 2), sortie.end());
        m.ecart_plat = std::max(m.ecart_plat, std::fabs(raie_db(fin, f, hz) - en_db(0.5)));
    }
    // Ce qui se replierait sous 20 kHz : tout ce qui est à moins de 20 kHz d'un multiple de la fréquence
    // de la carte. Le sinus entre, on mesure tout ce qui sort (peu importe à quelle fréquence).
    for (int k = 1; k <= facteur / 2; k++) {
        for (double ecart = -20000; ecart <= 20000; ecart += 487.3) {
            const double hz = k * f + ecart;
            if (hz >= fh / 2) break;
            const Signal sortie = descendre(d, sinus(hz, 0.5, fh, n));
            const Signal fin(sortie.begin() + static_cast<std::ptrdiff_t>(sortie.size() / 2), sortie.end());
            m.pire_replie = std::max(m.pire_replie, niveaux(fin).rms_db - en_db(0.5 / std::sqrt(2.0)));
        }
    }
    return m;
}

}  // namespace

ESSAI(surech_le_filtre_de_retour_tient_ses_visees) {
    for (double f : {44100.0, 48000.0, 88200.0, 96000.0}) {
        const Mesure m = mesurer(f);
        VERIFIER(m.ecart_plat <= 0.01);
        VERIFIER(m.pire_replie <= -120);
    }
    VERIFIER(facteur_pour(44100) == 8 && facteur_pour(48000) == 8 && facteur_pour(88200) == 4 && facteur_pour(96000) == 4);
}

// Les mêmes mesures, écrites : make -C mac banc.
BANC(surech_le_filtre_de_retour) {
    for (double f : {44100.0, 48000.0, 88200.0, 96000.0}) {
        const Mesure m = mesurer(f);
        std::printf("    %6.0f Hz, %d fois : plat à ±%.5f dB jusqu'à 20 kHz, repliement sous %.1f dB, retard %d trames\n", f,
                    facteur_pour(f), m.ecart_plat, m.pire_replie, m.retard);
    }
}

ESSAI(surech_le_retard_est_entier_et_exact) {
    for (double f : {44100.0, 48000.0, 96000.0}) {
        const int facteur = facteur_pour(f);
        Descente d(f, facteur, 256);
        // Le même sinus, calculé à la fréquence de la carte et retardé d'autant de trames : c'est lui.
        const std::size_t n = 4096;
        const Signal sortie = descendre(d, sinus(1000, 0.5, f * facteur, n * static_cast<std::size_t>(facteur)));
        const Signal attendu = sinus(1000, 0.5, f, n);
        const Signal fin(sortie.begin() + 2048, sortie.end());
        const Signal debut(attendu.begin() + 2048 - d.retard(), attendu.end() - d.retard());
        VERIFIER(nul_db(debut, fin) < -110);
    }
}

ESSAI(surech_monter_puis_redescendre_ne_change_rien) {
    for (int facteur : {1, 2, 4, 8, 16}) {
        const double f = 48000;
        Surech s(f, facteur, 256);
        const std::size_t n = 8192;
        // Trois sinus dans la bande gardée : ils ressortent tels quels, retardés de ce qui est annoncé.
        const Signal entree = somme(sinus(440, 0.2, f, n), somme(sinus(9000, 0.2, f, n), sinus(19000, 0.2, f, n)));
        Signal sortie(n), jete(n), hg(256 * static_cast<std::size_t>(facteur)), hd(hg.size());
        for (std::size_t i = 0; i < n; i += 256) {
            s.monter(entree.data() + i, entree.data() + i, 256, hg.data(), hd.data());
            s.descendre(hg.data(), hd.data(), 256, sortie.data() + i, jete.data() + i);
        }
        const std::size_t r = static_cast<std::size_t>(s.retard());
        const Signal a(entree.begin() + 4096 - static_cast<std::ptrdiff_t>(r), entree.end() - static_cast<std::ptrdiff_t>(r));
        const Signal b(sortie.begin() + 4096, sortie.end());
        VERIFIER(nul_db(a, b) < -100);
        VERIFIER(facteur > 1 || s.retard() == 0);
    }
}
