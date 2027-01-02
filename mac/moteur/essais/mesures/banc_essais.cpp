// TakoTakt Atelier : le banc mesuré lui-même. Chaque mesure retrouve un signal connu : s'il se trompe,
// tout ce qu'on mesure avec lui est faux.
#include <algorithm>
#include <array>
#include <cmath>
#include <numbers>

#include "essai.h"
#include "mesures/banc.h"

using namespace atelier;
using namespace atelier::banc;

namespace {
constexpr double F = 48000;
constexpr std::size_t N = 65536;

// Un produit qui tombe chez les dénormaux, fait pour de bon au moment de l'appel.
[[gnu::noinline]] double tout_petit(const volatile double& a) { return a * 1e-10; }
}  // namespace

ESSAI(banc_niveaux_d_un_sinus) {
    const Niveaux n = niveaux(sinus(997, 0.5, F, N));
    VERIFIER_PROCHE(n.crete_db, -6.0206, 0.001);
    VERIFIER_PROCHE(n.rms_db, -9.0309, 0.001);
    VERIFIER(niveaux(silence(100)).crete_db == SILENCE_DB && niveaux({}).rms_db == SILENCE_DB);
}

ESSAI(banc_raie_et_spectre) {
    // Un sinus à −20 dB, qui ne tombe sur aucune case du spectre, et un autre à −130 dB : les deux se lisent.
    const Signal s = somme(sinus(997.3, 0.1, F, N), sinus(7001.7, std::pow(10.0, -130.0 / 20), F, N));
    VERIFIER_PROCHE(raie_db(s, F, 997.3), -20, 0.001);
    VERIFIER_PROCHE(raie_db(s, F, 7001.7), -130, 0.05);
    const Spectre sp = spectre(s, F);
    double ou = 0;
    VERIFIER_PROCHE(sp.pic(500, 2000, &ou), -20, 0.1);
    VERIFIER(std::fabs(ou - 997.3) <= sp.pas);
    VERIFIER_PROCHE(sp.pic(6000, 8000), -130, 0.1);
    // Entre les deux, rien au-dessus de −170 dB : la fenêtre ne bave pas.
    VERIFIER(sp.pic(2000, 6000) < -170 && sp.pic(9000, 24000) < -170);
}

ESSAI(banc_hauteur_au_centieme_de_cent) {
    for (double hz : {32.7032, 440.0, 441.3, 4186.01, 12543.85}) {
        VERIFIER_PROCHE(cents(hauteur_hz(sinus(hz, 0.3, F, N), F, hz * 1.02), hz), 0, 0.01);
    }
    VERIFIER_PROCHE(cents(880, 440), 1200, 1e-9);
}

ESSAI(banc_repliement_retrouve_une_raie_etrangere) {
    // Une scie de 16 harmoniques, et une raie qui n'en est pas une, à −80 dB de la plus forte.
    const double f0 = 1234.5;
    Signal s = silence(N);
    for (int k = 1; k <= 16; k++) s = somme(s, sinus(k * f0, 0.5 / k, F, N));
    const Repliement propre = repliement(s, F, f0);
    VERIFIER(propre.pire_db < -160 && propre.total_db < -150);
    s = somme(s, sinus(3333.3, 0.5e-4, F, N));
    const Repliement r = repliement(s, F, f0);
    VERIFIER_PROCHE(r.pire_db, -80, 0.1);
    VERIFIER(std::fabs(r.pire_hz - 3333.3) < 2);
    // La part de toute l'énergie étrangère : une seule raie à −80 dB, contre des harmoniques qui font 1 + 1/4 + 1/9…
    double harmoniques = 0;
    for (int k = 1; k <= 16; k++) harmoniques += 1.0 / (k * k);
    VERIFIER_PROCHE(r.total_db, -80 - 10 * std::log10(harmoniques), 0.1);
    // Au-delà de ce qu'on demande d'écouter, elle ne compte pas.
    VERIFIER(repliement(s, F, f0, 3000).pire_db < -160);
}

ESSAI(banc_distorsion_d_un_sinus) {
    const Signal s = somme(sinus(1000, 0.5, F, N), somme(sinus(2000, 0.5e-2, F, N), sinus(3000, 0.5e-3, F, N)));
    VERIFIER_PROCHE(distorsion_db(s, F, 1000), 20 * std::log10(std::sqrt(1e-4 + 1e-6)), 0.01);
    VERIFIER(distorsion_db(sinus(1000, 0.5, F, N), F, 1000) < -200);
}

ESSAI(banc_reponse_d_un_filtre_connu) {
    // Un passe-bas à un pôle : y = y + a (x − y). Sa réponse se calcule.
    const double a = 0.2;
    const Traitement filtre = [a](const Signal& x) {
        Signal y(x.size());
        double m = 0;
        for (std::size_t i = 0; i < x.size(); i++) y[i] = m += a * (x[i] - m);
        return y;
    };
    for (const auto& [hz, db] : reponse(filtre, F, frequences_log(20, 20000, 24))) {
        const double w = 2 * std::numbers::pi * hz / F;
        const double theorie = 20 * std::log10(a / std::sqrt(1 + (1 - a) * (1 - a) - 2 * (1 - a) * std::cos(w)));
        VERIFIER_PROCHE(db, theorie, 0.001);
    }
    VERIFIER_PROCHE(gain_db([](const Signal& x) { return x; }, F, 1000), 0, 1e-6);
}

ESSAI(banc_enveloppe_et_instants) {
    // Un sinus qui monte en 50 ms, tient, et descend en 200 ms.
    Signal s = sinus(2000, 1, F, static_cast<std::size_t>(F));
    for (std::size_t i = 0; i < s.size(); i++) {
        const double t = 1000.0 * static_cast<double>(i) / F;
        s[i] *= t < 50 ? t / 50 : (t < 600 ? 1 : std::max(0.0, 1 - (t - 600) / 200));
    }
    VERIFIER_PROCHE(instant_ms(s, F, 0.5), 25, 0.5);
    VERIFIER_PROCHE(instant_ms(s, F, 0.9), 45, 0.5);
    VERIFIER_PROCHE(instant_ms(s, F, 0.5, true), 700, 0.5);
    VERIFIER(instant_ms(silence(100), F, 0.5) == -1);
    const Signal e = enveloppe(s, F, 10);
    VERIFIER(e.size() == 100);
    VERIFIER_PROCHE(e[2], 0.6, 0.02);
    VERIFIER_PROCHE(e[30], 1, 1e-3);
}

ESSAI(banc_clics) {
    // Un sinus ne saute pas de plus de 2π·f·A / fréquence ; coupé net, il saute de son amplitude.
    Signal s = sinus(100, 0.5, F, N);
    VERIFIER_PROCHE(saut_db(s), en_db(2 * std::numbers::pi * 100 * 0.5 / F), 0.01);
    const double lisse = cassure_db(s);
    VERIFIER(lisse < -80);
    for (std::size_t i = 30000; i < s.size(); i++) s[i] = 0.25;
    VERIFIER(saut_db(s) > -20 && cassure_db(s) > lisse + 50);
}

ESSAI(banc_nul_et_retard) {
    const Signal a = bruit(0.5, N, 3);
    VERIFIER(nul_db(a, a) == SILENCE_DB);
    // Le même, 37 échantillons plus tard, plus un bruit à −100 dB du premier.
    Signal b(N + 37, 0.0);
    const Signal fond = bruit(0.5e-5, N, 4);
    for (std::size_t i = 0; i < N; i++) b[i + 37] = a[i] + fond[i];
    VERIFIER(retard_de(a, b, 200) == 37);
    VERIFIER_PROCHE(nul_db(a, b, 37), -100, 0.1);
    VERIFIER(nul_db(a, b, 36) > -10);
}

ESSAI(banc_denormaux) {
    Signal s = sinus(100, 0.5, F, 1000);
    VERIFIER(denormaux(s) == 0);
    s[10] = 1e-310;
    s[20] = -4.9e-324;
    s[30] = 0;
    VERIFIER(denormaux(s) == 2);
    // Sans la coupe, un calcul en fabrique ; avec, non.
    volatile double petit = 1e-300;
    double avec = 0, sans = 0;
    avec_denormaux([&] { avec = tout_petit(petit); });
    {
        const SansDenormaux coupe;
        sans = tout_petit(petit);
    }
    VERIFIER(avec != 0);
    VERIFIER(sans == 0);
}

ESSAI(banc_empreinte) {
    Son a{bruit(0.5, 1000, 1), bruit(0.5, 1000, 2), F};
    Son b = a;
    VERIFIER(empreinte(a) == empreinte(b));
    b.d[999] = std::nextafter(b.d[999], 1.0);       // un seul bit
    VERIFIER(empreinte(a) != empreinte(b));
    // Zéro et moins zéro sonnent pareil.
    a.g[0] = 0.0;
    b = a;
    b.g[0] = -0.0;
    VERIFIER(empreinte(a) == empreinte(b));
}

ESSAI(banc_cout_compte_le_calcul) {
    // Deux fois le même travail : deux fois le temps de calcul, à peu près, quelle que soit la charge de la machine.
    // Cent une mesures brèves, prises deux à deux, et le rapport du milieu : un fil déplacé vers un cœur plus lent,
    // ou une machine virtuelle qui cède son temps, en faussent quelques-uns, jamais la moitié. Les deux meilleurs
    // temps de tous les passages, eux, ne se comparent pas : là où la machine n'est rapide que par instants, le
    // court y tient parfois en entier, le long jamais, et quarante passages n'y changeaient rien.
    volatile double x = 0;
    auto travail = [&x] {
        for (int i = 0; i < 50000; i++) x = x + std::sin(i * 1e-3);
    };
    travail();
    std::array<double, 101> rapports{};
    for (double& r : rapports) {
        const double un = calcul_s(travail);
        const double deux = calcul_s([&] { travail(), travail(); });
        r = un > 0 ? deux / un : 0;
    }
    std::nth_element(rapports.begin(), rapports.begin() + 50, rapports.end());
    VERIFIER_PROCHE(rapports[50], 2, 0.4);
}
