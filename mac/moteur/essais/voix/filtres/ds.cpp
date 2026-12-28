// TakoTakt Atelier : le type DS contre le filtre de la DS. La visée de la fiche : ±0,5 dB.
//
// Le filtre de la console n'est pas appelable seul (il est dans rendre_voix). On le mesure donc par ce
// qu'il rend : le même son joué trois fois par le cœur de la DS, en passe-bas, en passe-bande et en
// passe-haut. Comme son passe-haut est « entrée − k × bande − bas », la somme haut + k × bande + bas
// redonne l'entrée du filtre, échantillon par échantillon ; le rapport de chaque sortie à cette entrée
// est sa réponse, lue sur chaque harmonique d'une scie grave. En face : la réponse du type DS de
// l'Atelier, réglé par les conversions de depuis_ds.h, aux fréquences où la console fait entendre ces
// harmoniques (elle tourne à 32 728,5 Hz, pas à 32 768).
#include <algorithm>
#include <cmath>
#include <cstddef>
#include <cstdint>
#include <cstdio>
#include <numbers>
#include <vector>

#include "essai.h"
#include "mesures/banc.h"
#include "voix/filtres/depuis_ds.h"
#include "voix/filtres/lois.h"
#include "voix/filtres/paillasse.h"
#include "voix/filtres/sature.h"

extern "C" {
#include <synthe.h>
}

using namespace atelier;
using namespace atelier::banc;
using namespace atelier::essais_filtres;
namespace f = atelier::voix::filtres;

namespace {

constexpr int NOTE = 36;                    // C1 : 65,4 Hz, une harmonique tous les 65 Hz
constexpr std::size_t ATTAQUE = 16384;      // une demi-seconde, le temps que le volume de la voix arrive
constexpr std::size_t TENUE = 32768;

// Ce que rend le cœur de la DS pour une scie seule passée dans son filtre : le côté gauche, de −1 à 1.
Signal jouer_ds(int filtre, int coupure, int reso, int saturation, int volume) {
    synthe_init();
    // Chaque réglage à son milieu (ni désaccord, ni enveloppe de hauteur, ni pano), puis : une scie
    // seule (P_MIX à 0 : le second oscillateur est muet), tenue.
    patch_t p = {};
    for (int id = 0; id < NB_PARAMS; id++) p.p[id] = static_cast<std::uint8_t>(std::max(0, synthe_param_centre(id)));
    p.p[P_FORME1] = 0;
    p.p[P_FILTRE] = static_cast<std::uint8_t>(filtre);
    p.p[P_COUPURE] = static_cast<std::uint8_t>(coupure);
    p.p[P_RESO] = static_cast<std::uint8_t>(reso);
    p.p[P_ENV_FILTRE] = 64;     // l'enveloppe ne déplace pas la coupure
    p.p[P_SATURATION] = static_cast<std::uint8_t>(saturation);
    p.p[P_FS] = 127;
    p.p[P_AS] = 127;
    p.p[P_VOLUME] = static_cast<std::uint8_t>(volume);
    synthe_patch(0, &p);
    synthe_note_on(0, NOTE, 127);
    const std::size_t blocs = (ATTAQUE + TENUE) / BLOC;
    std::vector<std::int16_t> s(blocs * 2 * BLOC);
    for (std::size_t i = 0; i < blocs; i++) synthe_bloc(&s[i * 2 * BLOC]);
    Signal g(TENUE);
    for (std::size_t i = 0; i < TENUE; i++) g[i] = s[2 * (ATTAQUE + i)] / 32768.0;
    return g;
}

// Les trois sorties du filtre de la DS pour ces réglages, et son entrée retrouvée.
struct TroisSorties {
    Signal sortie[3];       // bas, bande, haut
    Signal entree;
    double crete = 0;
    int volume = 127;
};
TroisSorties trois(int coupure, int reso, int saturation) {
    TroisSorties t;
    // Le volume de la voix : le plus fort qui laisse les trois sorties sous la saturation douce de la
    // sortie de la console (linéaire jusqu'aux trois quarts de la pleine échelle).
    for (int volume : {127, 90, 64, 45, 32, 22, 16, 11, 8}) {
        t.volume = volume;
        t.crete = 0;
        for (int k = 0; k < 3; k++) {
            t.sortie[k] = jouer_ds(k, coupure, reso, saturation, volume);
            for (double x : t.sortie[k]) t.crete = std::max(t.crete, std::fabs(x));
        }
        if (t.crete < 0.6) break;
    }
    // L'amortissement, tel que le passe-haut de la console le lit (sur 14 bits).
    const int k16 = 131072 - reso * (131072 - 5243) / 127;
    const double k = (k16 >= 131072 ? 32767 : k16 >> 2) / 16384.0;
    t.entree.resize(TENUE);
    for (std::size_t i = 0; i < TENUE; i++) t.entree[i] = t.sortie[2][i] + k * t.sortie[1][i] + t.sortie[0][i];
    return t;
}

struct Ecart {
    double pire = 0, hz = 0;
    int points = 0;
};

// L'écart, harmonique par harmonique, entre le filtre de la DS et le type DS de l'Atelier, jusqu'à
// « jusqu_a » Hz. Deux bornes, au-delà desquelles c'est l'arrondi des entiers de la console qu'on
// mesurerait (ses 16 bits de sortie, les produits tronqués de son filtre) : l'harmonique est à moins de
// 40 dB sous la plus forte de la sortie, et le filtre ne l'atténue pas de plus de 30 dB.
constexpr double PLANCHER = 40, PLANCHER_REPONSE = 30;
Ecart comparer(int filtre, int coupure, int reso, const TroisSorties& t, double jusqu_a = 12000) {
    Paillasse p;
    p.regler("filtre1.type", f::ds_vers_type(filtre));
    p.regler("filtre1.coupure", f::ds_vers_coupure(coupure));
    p.regler("filtre1.reso", f::ds_vers_reso(reso));
    p.note(NOTE);
    const double a = 0.05;
    // Une coupure grave et résonante sonne longtemps : l'impulsion doit s'être éteinte.
    const Signal impulsion_rendue = p.passer(impulsion(a, coupure < 60 ? 1u << 18 : 1u << 16));
    // La fondamentale de la console, au plus juste, dans sa propre échelle (32 768 trames par seconde).
    const double f0 = hauteur_hz(t.entree, f::DS_FREQUENCE_TABLE, 440 * std::exp2((NOTE - 69) / 12.0));
    std::vector<double> niveau, ds;
    double plus_forte = SILENCE_DB;
    for (int h = 1; h * f0 <= jusqu_a; h++) {
        niveau.push_back(raie_db(t.sortie[filtre], f::DS_FREQUENCE_TABLE, h * f0));
        plus_forte = std::max(plus_forte, niveau.back());
        ds.push_back(niveau.back() - raie_db(t.entree, f::DS_FREQUENCE_TABLE, h * f0));
    }
    Ecart e;
    for (std::size_t i = 0; i < ds.size(); i++) {
        const int h = static_cast<int>(i) + 1;
        if (niveau[i] < plus_forte - PLANCHER || ds[i] < -PLANCHER_REPONSE) continue;
        // Là où la console fait entendre cette harmonique.
        const double hz = h * f0 * f::DS_FREQUENCE / f::DS_FREQUENCE_TABLE;
        const double ecart = en_db(std::abs(transformee(impulsion_rendue, p.haute(), hz)) / a) - ds[i];
        e.points++;
        if (std::fabs(ecart) > std::fabs(e.pire)) {
            e.pire = ecart;
            e.hz = h * f0;
        }
    }
    return e;
}

const char* const SORTIES[] = {"bas", "bande", "haut"};

}  // namespace

ESSAI_DE_MESURE(filtres_le_type_ds_suit_le_filtre_de_la_ds) {
    // Coupure de 40 à 127 (82 Hz à 14,7 kHz), résonance de rien à tout, les trois sorties, jusqu'à 12 kHz.
    // (Le banc parcourt plus de cas : make -C mac banc.)
    for (int coupure : {40, 90, 127})
        for (int reso : {0, 100, 127}) {
            const TroisSorties t = trois(coupure, reso, 0);
            VERIFIER(t.crete > 0.02 && t.crete < 0.75);
            for (int filtre = 0; filtre < 3; filtre++) {
                const Ecart e = comparer(filtre, coupure, reso, t);
                VERIFIER(e.points >= 3);
                VERIFIER(std::fabs(e.pire) < 0.5);
            }
        }
}

ESSAI(filtres_les_conversions_depuis_la_ds) {
    // Ce que « cuire » calcule en entiers, retrouvé dans les unités du registre.
    VERIFIER(f::ds_vers_type(0) == f::DS_BAS && f::ds_vers_type(1) == f::DS_BANDE && f::ds_vers_type(2) == f::DS_HAUT);
    for (int p = 0; p <= 127; p++) {
        // La coupure : T_COUPURE_HZ de la DS, à l'arrondi de la note près (un 256e de demi-ton).
        const double hz = 440.0 * std::pow(2.0, (20.0 + p * 112.0 / 127.0 - 69.0) / 12.0);
        VERIFIER(std::fabs(cents(f::ds_vers_coupure(p), hz)) < 0.4);
        VERIFIER(f::ds_vers_coupure(p) >= 20 && f::ds_vers_coupure(p) <= 20000);
        // L'amortissement, la poussée de la saturation : ceux de la console, exactement.
        const int k = 131072 - p * (131072 - 5243) / 127;
        VERIFIER_PROCHE(f::ds_amortissement(f::ds_vers_reso(p) / 100), k / 65536.0, 1e-12);
        // (Sous le premier cran de l'Atelier, la poussée se dit en fondu.)
        const double pousse = f::ds_pousse_de(p);
        if (pousse >= f::ds_pousse(f::DS_SATURE_PREMIER_CRAN)) VERIFIER_PROCHE(f::ds_pousse(f::ds_vers_saturation(p) / 100), pousse, 1e-12);
        else if (p > 1) VERIFIER(f::ds_vers_saturation(p) > f::ds_vers_saturation(p - 1) && f::ds_vers_saturation(p) < 100 * f::DS_SATURE_PREMIER_CRAN);
        VERIFIER(f::ds_vers_reso(p) >= 0 && f::ds_vers_reso(p) <= 100);
        VERIFIER(f::ds_vers_saturation(p) >= 0 && f::ds_vers_saturation(p) <= 100);
        VERIFIER(std::fabs(f::ds_vers_env(p)) <= 72 && f::ds_vers_suivi(p) <= 100 && f::ds_vers_velocite(p) <= 100);
    }
    VERIFIER(f::ds_vers_saturation(0) == 0 && f::ds_vers_env(64) == 0 && f::ds_vers_suivi(127) == 100);
    VERIFIER_PROCHE(f::ds_pousse_de(127), 16, 1e-12);
    VERIFIER(f::ds_vers_type(3) == 1 && f::ds_vers_type(4) == 4);
    VERIFIER(f::ds_vers_bruit(0) == 0 && f::ds_vers_bruit(127) == 100);
    // L'enveloppe, le clavier et la vélocité déplacent la coupure comme sur la console (rendre_voix),
    // au 256e de demi-ton près : son calcul en entiers, refait ici.
    for (int env : {0, 40, 64, 100, 127})
        for (int suivi : {0, 64, 127})
            for (int velo : {0, 77, 127})
                for (int note : {36, 60, 84})
                    for (int vel : {1, 64, 127}) {
                        const int ds = (env - 64) * 288 + (((note - 60) * 256 * (suivi * 128 / 127)) >> 7) + (((vel - 64) * velo * 3) >> 2);
                        const double dt = f::decalage_dt(f::ds_vers_env(env), 1.0, f::ds_vers_suivi(suivi), note, f::ds_vers_velocite(velo), vel / 127.0);
                        VERIFIER_PROCHE(dt, ds / 256.0, 1.5 / 256);
                    }
}

ESSAI(filtres_la_saturation_de_la_ds) {
    // La courbe de la console, lue dans ce qu'elle rend : l'entrée de son filtre avec et sans saturation.
    // Sans : la scie. Avec : la scie multipliée, bornée, puis 1,5 y − 0,5 y³. On compare les harmoniques
    // (la sortie de la console passe par un passe-haut à 5 Hz, qui penche l'onde mais touche à peine
    // leur niveau, et de la même façon des deux côtés du rapport).
    const TroisSorties sans = trois(100, 40, 0);
    const double f0 = hauteur_hz(sans.entree, f::DS_FREQUENCE_TABLE, 65.4);
    // La fondamentale d'une scie vaut 2 / π fois sa crête : ce que vaut la pleine échelle dans ce rendu.
    const double echelle_sans = std::pow(10.0, raie_db(sans.entree, f::DS_FREQUENCE_TABLE, f0) / 20) * std::numbers::pi / 2;
    for (int saturation : {20, 40, 80, 127}) {
        const TroisSorties avec = trois(100, 40, saturation);
        const double echelle = echelle_sans * (avec.volume * avec.volume) / static_cast<double>(sans.volume * sans.volume);
        // Ce qu'on attend : une période de scie passée dans la courbe.
        const double pousse = f::ds_pousse(f::ds_vers_saturation(saturation) / 100);
        constexpr std::size_t N = 1u << 16;
        Signal attendu(N);
        for (std::size_t i = 0; i < N; i++) {
            const double y = std::clamp(pousse * (2.0 * (static_cast<double>(i) + 0.5) / N - 1), -1.0, 1.0);
            attendu[i] = 1.5 * y - 0.5 * y * y * y;
        }
        int compares = 0;
        for (int h = 1; h <= 24; h++) {
            const double theorie = en_db(2 * std::abs(transformee(attendu, static_cast<double>(N), h)) / N);
            if (theorie < -40) continue;        // une harmonique que la courbe ne fait presque pas
            const double mesure = raie_db(avec.entree, f::DS_FREQUENCE_TABLE, h * f0) - en_db(echelle);
            VERIFIER_PROCHE(mesure, theorie, 0.25);
            compares++;
        }
        VERIFIER(compares >= 8);
    }
    // Et la même courbe dans le type DS de l'Atelier : un sinus grave, le filtre grand ouvert. Ses
    // harmoniques sont celles de la courbe appliquée au sinus.
    for (int saturation : {20, 40, 80, 127}) {
        Paillasse p;
        p.regler("filtre1.type", f::DS_BAS);
        p.regler("filtre1.coupure", f::ds_vers_coupure(127));
        p.regler("filtre1.reso", 0);
        p.regler("filtre1.saturation", f::ds_vers_saturation(saturation));
        const std::size_t n = 1u << 18;
        const Signal entree = sinus(110, 0.8, p.haute(), n);
        const Signal sortie = p.passer(entree);
        const double pousse = f::ds_pousse(f::ds_vers_saturation(saturation) / 100);
        Signal attendu(n);
        for (std::size_t i = 0; i < n; i++) {
            const double y = std::clamp(pousse * entree[i], -1.0, 1.0);
            attendu[i] = 1.5 * y - 0.5 * y * y * y;
        }
        const Signal a(sortie.begin() + static_cast<std::ptrdiff_t>(n / 2), sortie.end());
        const Signal b(attendu.begin() + static_cast<std::ptrdiff_t>(n / 2), attendu.end());
        for (int h : {1, 3, 5}) {
            if (raie_db(b, p.haute(), h * 110.0) < -100) continue;      // la courbe ne fait pas cette harmonique
            // Le filtre de la DS, même grand ouvert, retire un peu : sa réponse à cette fréquence.
            const double o = h * 110.0 / f::DS_COUPURE_MAX;
            VERIFIER_PROCHE(raie_db(a, p.haute(), h * 110.0), raie_db(b, p.haute(), h * 110.0) - en_db(1 + o * o), 0.1);
        }
    }
}

BANC(filtres_ds) {
    std::printf("  le type DS contre le filtre de la DS, l'écart au pire jusqu'à 12 kHz (visée : ±0,5 dB) :\n");
    std::printf("    coupure  réso     bas          bande        haut\n");
    double pire = 0;
    for (int coupure : {0, 10, 20, 30, 40, 64, 90, 110, 127})
        for (int reso : {0, 64, 110, 127}) {
            const TroisSorties t = trois(coupure, reso, 0);
            std::printf("    %7d  %4d ", coupure, reso);
            for (int filtre = 0; filtre < 3; filtre++) {
                const Ecart e = comparer(filtre, coupure, reso, t);
                std::printf("  %+6.2f (%3d)", e.pire, e.points);
                if (coupure >= 40) pire = std::max(pire, std::fabs(e.pire));
            }
            std::printf("\n");
        }
    std::printf("    au pire, de 40 à 127 de coupure : %.2f dB (%s, %s, %s)\n", pire, SORTIES[0], SORTIES[1], SORTIES[2]);
}
