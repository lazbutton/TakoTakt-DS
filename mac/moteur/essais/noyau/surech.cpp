// TakoTakt Atelier : le suréchantillonnage contre ses visées, mesurées au banc avec de vrais sinus.
//   - plat à ±0,01 dB jusqu'à 20 kHz ;
//   - sous −120 dB pour tout ce qui se replierait, à quelque hauteur que ce soit, et pour les images à la montée ;
//   - un retard entier, et exact.
#include <algorithm>
#include <cmath>
#include <cstddef>
#include <cstdint>
#include <cstdio>
#include <vector>

#include "essai.h"
#include "mesures/banc.h"
#include "noyau/bloc.h"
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
    double pire_replie = -400;  // le plus fort de ce qui vient d'au-dessus de la moitié de la fréquence de la carte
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
    // Ce qui se replierait : tout ce qui est au-dessus de la moitié de la fréquence de la carte, même ce qui
    // retomberait au-dessus de 20 kHz (une saturation le ramènerait plus bas). Le sinus entre, on mesure tout ce
    // qui sort, peu importe à quelle fréquence.
    for (double hz = 0.5 * f + 1; hz < fh / 2; hz += hz < f ? 243.7 : 1487.3) {
        const Signal sortie = descendre(d, sinus(hz, 0.5, fh, n));
        const Signal fin(sortie.begin() + static_cast<std::ptrdiff_t>(sortie.size() / 2), sortie.end());
        m.pire_replie = std::max(m.pire_replie, niveaux(fin).rms_db - en_db(0.5 / std::sqrt(2.0)));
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

ESSAI(surech_la_montee_ne_laisse_aucune_image) {
    // Un sinus tout en haut de ce que porte la carte, monté : rien au-dessus de la moitié de sa fréquence.
    for (double f : {44100.0, 48000.0, 96000.0})
        for (int facteur : {2, 8}) {
            Surech s(f, facteur, 256);
            const double fh = f * facteur;
            for (double part : {0.42, 0.46, 0.49, 0.499}) {
                const Signal entree = sinus(part * f, 0.5, f, 8192);
                Signal hg(8192 * static_cast<std::size_t>(facteur)), hd(hg.size());
                for (std::size_t i = 0; i < 8192; i += 256) {
                    const std::size_t k = i * static_cast<std::size_t>(facteur);
                    s.monter(entree.data() + i, entree.data() + i, 256, hg.data() + k, hd.data() + k);
                }
                const Signal fin(hg.begin() + static_cast<std::ptrdiff_t>(hg.size() / 2), hg.end());
                VERIFIER(spectre(fin, fh).pic(0.5 * f + 200, fh / 2) < en_db(0.5) - 118);
            }
        }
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

// Après un son, la descente rend encore toute la longueur de ses filtres : sa queue, le double de son retard. Passé ce
// temps, elle est vide : elle ne rend plus que le silence exact, et rien du son d'avant ne sortira avec le suivant.
ESSAI(surech_la_descente_est_vide_apres_sa_queue) {
    for (double f : {44100.0, 48000.0, 96000.0})
        for (int facteur : {2, 4, 8, 16}) {
            const auto fois = static_cast<std::size_t>(facteur);
            // Du bruit jusqu'au dernier échantillon, par lots de toutes les tailles, puis « silence » trames de
            // silence : la crête de ce qui sort dans les 64 trames d'après.
            auto reste_apres = [&](int silence) {
                Descente d(f, facteur, 16);
                const Signal haut = bruit(0.5, 512 * fois, 7);
                Signal g(16 * fois), dr(g.size()), sg(16), sd(16);
                std::size_t lu = 0;
                for (int lot = 1; lu < haut.size(); lot = lot % 16 + 1) {
                    const std::size_t n = std::min(static_cast<std::size_t>(lot), (haut.size() - lu) / fois);
                    std::copy_n(haut.begin() + static_cast<std::ptrdiff_t>(lu), n * fois, g.begin());
                    std::copy_n(g.begin(), n * fois, dr.begin());
                    d.passer(g.data(), dr.data(), static_cast<int>(n), sg.data(), sd.data());
                    lu += n * fois;
                }
                double crete = 0;
                for (int fait = 0; fait < silence + 64;) {
                    const int n = std::min(16, (fait < silence ? silence : silence + 64) - fait);
                    std::fill(g.begin(), g.end(), 0.0);
                    std::fill(dr.begin(), dr.end(), 0.0);
                    d.passer(g.data(), dr.data(), n, sg.data(), sd.data());
                    if (fait >= silence)
                        for (int i = 0; i < n; i++) crete = std::max({crete, std::fabs(sg[static_cast<std::size_t>(i)]), std::fabs(sd[static_cast<std::size_t>(i)])});
                    fait += n;
                }
                return crete;
            };
            const Descente d(f, facteur, 16);
            VERIFIER(reste_apres(d.queue()) == 0);
            // Ni trop courte, ni comptée large : deux trames plus tôt, elle rend encore.
            VERIFIER(reste_apres(d.queue() - 2) > 0);
            VERIFIER(d.queue() >= 2 * d.retard() && d.queue() <= 2 * d.retard() + 2);
            // Au retard et un lot de plus, là où le synthé l'arrêtait : à 44,1 et 48 kHz, il lui reste plus de −60 dB
            // de ce bruit coupé net. (À 96 kHz ses filtres sont trois fois plus courts : presque rien.)
            if (f < 60000) VERIFIER(reste_apres(d.retard() + LOT_MAX) > 5e-4);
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

// ---- Les étages, au bit près (S41). Leurs boucles calculent plusieurs sorties de front ; chacune doit rester
// celle du calcul une à une, au bit près : les mêmes opérations, dans le même ordre. Le témoin est ce calcul,
// écrit opération par opération (fma : le produit et l'addition sans arrondi entre eux), sans rien laisser au
// choix du compilateur. C'est aussi, sur la machine des mesures, le nombre que rendait le moteur avant S41.

namespace {

double produit_temoin(const double* h, const double* x, int n) {
    double s[8] = {};
    int k = 0;
    for (; k + 8 <= n; k += 8)
        for (int i = 0; i < 8; i++) s[i] = std::fma(h[k + i], x[k + i], s[i]);
    double y = ((s[0] + s[1]) + (s[2] + s[3])) + ((s[4] + s[5]) + (s[6] + s[7]));
    for (; k < n; k++) y = std::fma(h[k], x[k], y);
    return y;
}

// Un demi-bande qui descend : les produits de chaque huitaine entière de coefficients sont arrondis avant
// l'addition, les derniers non.
double demi_bas_temoin(const DemiBande& f, const double* milieu) {
#pragma STDC FP_CONTRACT OFF
    double y = f.centre * milieu[0];
    const int na = static_cast<int>(f.a.size()), rangees = na & ~7;
    for (int j = 0; j < na; j++) {
        const double somme = milieu[-(2 * j + 1)] + milieu[2 * j + 1], a = f.a[static_cast<std::size_t>(j)];
        if (j < rangees) {
            const double arrondi = a * somme;
            y = y + arrondi;
        } else {
            y = std::fma(a, somme, y);
        }
    }
    return y;
}

std::vector<double> coefficients_temoin(const DemiBande& f, double gain) {
    std::vector<double> h(static_cast<std::size_t>(2 * f.c + 1), 0.0);
    h[static_cast<std::size_t>(f.c)] = gain * f.centre;
    for (int d = 1; d <= f.c; d++) {
        const auto j = static_cast<std::size_t>((d - 1) / 2);
        const std::vector<double>& v = d % 2 == 1 ? f.a : f.pairs;
        if (j < v.size()) h[static_cast<std::size_t>(f.c - d)] = h[static_cast<std::size_t>(f.c + d)] = gain * v[j];
    }
    return h;
}

// Tout le signal d'un coup : « passe » zéros devant, comme un étage qui vient d'être vidé.
Signal bas_temoin(const DemiBande& f, const Signal& entrees) {
    const int c = f.c, n = static_cast<int>(entrees.size());
    Signal t(static_cast<std::size_t>(2 * c), 0.0), sorties(static_cast<std::size_t>(n / 2));
    t.insert(t.end(), entrees.begin(), entrees.end());
    const std::vector<double> h = f.pairs.empty() ? std::vector<double>() : coefficients_temoin(f, 1);
    for (int m = 0; m < n / 2; m++) {
        if (!h.empty()) {
            sorties[static_cast<std::size_t>(m)] = produit_temoin(h.data(), t.data() + 2 * m, static_cast<int>(h.size()));
            continue;
        }
        sorties[static_cast<std::size_t>(m)] = demi_bas_temoin(f, t.data() + 2 * m + c);
    }
    return sorties;
}

Signal haut_temoin(const DemiBande& f, const Signal& entrees) {
    const int c = f.c, passe = c + 1, taille = 2 * c + 1, n = static_cast<int>(entrees.size());
    Signal t(static_cast<std::size_t>(passe), 0.0), sorties(static_cast<std::size_t>(2 * n));
    t.insert(t.end(), entrees.begin(), entrees.end());
    std::vector<double> h = coefficients_temoin(f, 2);
    if (!f.pairs.empty()) {
        const int par = c + 1;
        std::vector<double> rangs(static_cast<std::size_t>(2 * par), 0.0);
        for (int p = 0; p < 2; p++)
            for (int k = p; k <= 2 * c; k += 2) rangs[static_cast<std::size_t>(p * par + par - 1 - k / 2)] = h[static_cast<std::size_t>(k)];
        for (int m = 0; m < n; m++) {
            const double* x = t.data() + passe + m - (par - 1);
            sorties[static_cast<std::size_t>(2 * m)] = produit_temoin(rangs.data(), x, par);
            sorties[static_cast<std::size_t>(2 * m + 1)] = produit_temoin(rangs.data() + par, x, par);
        }
        return sorties;
    }
    const int pc = c & 1;
    for (int m = 0; m < n; m++) {
        const double* x = t.data() + passe + m;
        sorties[static_cast<std::size_t>(2 * m + pc)] = h[static_cast<std::size_t>(c)] * x[-(c - pc) / 2];
        const int p = 1 - pc;
        double y = 0;
        for (int k = p; k < taille; k += 2) y = std::fma(h[static_cast<std::size_t>(k)], x[-(k - p) / 2], y);
        sorties[static_cast<std::size_t>(2 * m + p)] = y;
    }
    return sorties;
}

}  // namespace

ESSAI(surech_les_etages_au_bit_pres) {
    int etages = 0;
    for (double f : {44100.0, 48000.0, 96000.0})
        for (int facteur : {2, 4, 8, 16})
            for (bool raide : {false, true})
                for (const DemiBande& filtre : concevoir_cascade(f, facteur, raide)) {
                    etages++;
                    // Des morceaux de toutes les tailles : la fin d'un morceau qui n'est pas un multiple de quatre
                    // passe par le calcul un à un, et les deux doivent se raccorder.
                    const Signal son = bruit(0.7, 2000, static_cast<std::uint64_t>(etages));
                    EtageBas bas;
                    EtageHaut haut;
                    bas.preparer(filtre, 64);
                    haut.preparer(filtre, 64);
                    Signal du_bas, du_haut, morceau(128);
                    std::size_t lu_bas = 0, lu_haut = 0;
                    for (int tour = 0; lu_bas < son.size() || lu_haut < son.size(); tour++) {
                        const std::size_t n = std::min<std::size_t>(2 * static_cast<std::size_t>(1 + tour % 31), son.size() - lu_bas);
                        if (n > 0) {
                            bas.passer(son.data() + lu_bas, static_cast<int>(n), morceau.data());
                            du_bas.insert(du_bas.end(), morceau.begin(), morceau.begin() + static_cast<std::ptrdiff_t>(n / 2));
                            lu_bas += n;
                        }
                        const std::size_t k = std::min<std::size_t>(static_cast<std::size_t>(1 + tour % 37), son.size() - lu_haut);
                        if (k > 0) {
                            haut.passer(son.data() + lu_haut, static_cast<int>(k), morceau.data());
                            du_haut.insert(du_haut.end(), morceau.begin(), morceau.begin() + static_cast<std::ptrdiff_t>(2 * k));
                            lu_haut += k;
                        }
                    }
                    VERIFIER(du_bas == bas_temoin(filtre, son));
                    VERIFIER(du_haut == haut_temoin(filtre, son));
                }
    VERIFIER(etages >= 40);
}

// Ce que coûtent monter et redescendre, par lots de seize trames comme dans une piste : make -C mac banc. Le
// plus court de cinq passages : la machine porte d'autres sessions.
namespace {

constexpr double SECONDES_COUT = 4;
constexpr int LOT_COUT = 16;

template <typename F>
double au_plus_court(F f) {
    double mieux = 1e9;
    for (int fois = 0; fois < 5; fois++) mieux = std::min(mieux, calcul_s(f));
    return mieux;
}

}  // namespace

BANC(surech_cout) {
    const int lots = static_cast<int>(SECONDES_COUT * 48000 / LOT_COUT);
    for (int facteur : {2, 4, 8}) {
        Surech s(48000, facteur, LOT_COUT);
        const Signal son = bruit(0.5, LOT_COUT, 3);
        Signal hg(static_cast<std::size_t>(LOT_COUT * facteur)), hd(hg.size()), g(LOT_COUT), d(LOT_COUT);
        const double calcul = au_plus_court([&] {
            for (int i = 0; i < lots; i++) {
                s.monter(son.data(), son.data(), LOT_COUT, hg.data(), hd.data());
                s.descendre(hg.data(), hd.data(), LOT_COUT, g.data(), d.data());
            }
        });
        char quoi[80];
        std::snprintf(quoi, sizeof quoi, "Surech : monter et redescendre, %d fois, en stéréo", facteur);
        dire_cout(quoi, calcul, SECONDES_COUT);
    }
    {
        Descente d(48000, 8, LOT_COUT);
        const Signal haut = bruit(0.5, LOT_COUT * 8, 4);
        Signal tg(haut.size()), td(haut.size()), g(LOT_COUT), dr(LOT_COUT);
        const double calcul = au_plus_court([&] {
            for (int i = 0; i < lots; i++) {
                tg = haut;
                td = haut;
                d.passer(tg.data(), td.data(), LOT_COUT, g.data(), dr.data());
            }
        });
        dire_cout("Descente : le retour des voix d'une piste, de huit fois", calcul, SECONDES_COUT);
    }
}
