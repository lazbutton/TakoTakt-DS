// TakoTakt Atelier : ce que coûte un vrai morceau (S41). « atelier-essais --banc morceau » : la démo du côté
// Atelier, puis la démo poussée (quatre sons poussés, huit effets par piste), par blocs de 64 à 1 024 trames. Le
// temps est celui du processeur : la part d'un cœur, et le pire bloc en part de sa durée (au-dessus de 100 %,
// la carte décrocherait ; la visée de la fiche : la moitié).
#include <algorithm>
#include <chrono>
#include <cstddef>
#include <cstdint>
#include <cstdio>
#include <ctime>
#include <utility>
#include <vector>

#include "essai.h"
#include "mesures/banc.h"
#include "mesures/charge.h"
#include "mesures/morceau.h"

using namespace atelier;
using namespace atelier::banc;

namespace {

constexpr double SECONDES = 20;

void dire(const char* quoi, const lien::ProjetDit& projet, double frequence, int fils, int bloc) {
    MorceauJoue m(projet, frequence, fils);
    m.lire();
    m.rendre(1, bloc);
    const auto debut = std::chrono::steady_clock::now();
    CoutDesBlocs c;
    const double tout = calcul_s([&] { c = m.rendre(SECONDES, bloc); }, true);
    const double horloge = std::chrono::duration<double>(std::chrono::steady_clock::now() - debut).count();
    std::printf("    %-22s %6.0f Hz %5d trames, %d fil%s : %6.2f %% d'un cœur ; 999 blocs sur 1 000 sous %5.1f %% de leur durée, le pire %5.1f %%",
                quoi, frequence, bloc, fils + 1, fils > 0 ? "s" : " ", 100 * c.part(), 100 * c.millieme, 100 * c.pire);
    if (fils > 0) std::printf(" ; tous fils %6.2f %%, à l'horloge %5.1f %%", 100 * tout / SECONDES, 100 * horloge / SECONDES);
    std::printf("\n");
}

}  // namespace

BANC(morceau_charge) {
    const lien::ProjetDit demo = la_demo_cote_atelier(), poussee = la_demo_poussee();
    std::printf("    Le temps de calcul du fil qui rend. Avec une équipe, il attend aussi les autres : « tous fils » compte\n");
    std::printf("    le calcul de tous, « à l'horloge » dépend de ce que fait la machine.\n");
    for (int bloc : {64, 128, 256, 512, 1024}) dire("la démo, côté Atelier", demo, 48000, 0, bloc);
    for (int bloc : {64, 128, 256, 512, 1024}) dire("la démo poussée", poussee, 48000, 0, bloc);
    for (int bloc : {64, 128, 512}) dire("la démo poussée", poussee, 48000, 4, bloc);
    for (double f : {44100.0, 96000.0}) dire("la démo poussée", poussee, f, 0, 128);
}

// De quoi échantillonner le moteur (« sample <pid> ») : la démo poussée, en un fil, une minute de son.
BANC(morceau_profil) {
    MorceauJoue m(la_demo_poussee(), 48000, 0);
    m.lire();
    const CoutDesBlocs c = m.rendre(60, 128);
    std::printf("    la démo poussée, 128 trames, un fil : %.2f %% d'un cœur\n", 100 * c.part());
}

// Ouvrir un projet : construire le moteur, ses 40 effets et leurs filtres. Le premier conçoit les filtres.
BANC(morceau_ouvrir) {
    const lien::ProjetDit poussee = la_demo_poussee();
    for (const char* quoi : {"ouvrir la démo poussée, la première fois", "ouvrir la démo poussée, les suivantes"}) {
        const double calcul = calcul_s([&] { const MorceauJoue m(poussee, 48000, 0); }, true);
        std::printf("    %-42s : %6.1f ms de calcul\n", quoi, 1000 * calcul);
    }
}

// ---- Le même son quelle que soit la carte.

ESSAI(morceau_le_meme_son_a_toutes_les_tailles_de_bloc) {
    // La démo poussée, une seconde : par blocs de 64, 128, 1 024 trames, par blocs qui ne tombent pas sur un tour
    // (100), et avec un fil par piste. Le même son, au bit près : le moteur calcule par tours de 64 trames, quoi
    // qu'on lui demande. C'est aussi tout le chemin du fil du son, d'un vrai morceau, sous les sanitaires.
    const lien::ProjetDit projet = la_demo_poussee();
    std::uint64_t reference = 0;
    bool premier = true;
    for (const auto& [bloc, fils] : {std::pair{64, 0}, std::pair{128, 0}, std::pair{1024, 0}, std::pair{100, 0}, std::pair{128, 4}}) {
        MorceauJoue m(projet, 48000, fils);
        m.lire();
        Son s;
        s.frequence = 48000;
        m.rendre(1.0, bloc, &s.g, &s.d);
        s.g.resize(44800);
        s.d.resize(44800);
        VERIFIER(niveaux(s.g).crete_db > -40);
        const std::uint64_t e = empreinte(s);
        if (premier) reference = e;
        premier = false;
        VERIFIER(e == reference);
    }
}

// ---- Le projet de charge de l'ossature, bloc par bloc : la visée de la fiche S41 (sous la moitié du temps
// disponible à 128 trames), et le vol de voix.

namespace {

template <typename F>
CoutDesBlocs par_blocs(Atelier& a, double frequence, double secondes, int bloc, F entre_deux) {
    const auto n = static_cast<std::size_t>(bloc);
    const auto blocs = static_cast<std::size_t>(secondes * frequence / bloc);
    std::vector<double> g(n), d(n), temps;
    CoutDesBlocs c;
    for (std::size_t b = 0; b < blocs; b++) {
        entre_deux(b);
        const double debut = static_cast<double>(clock_gettime_nsec_np(CLOCK_THREAD_CPUTIME_ID)) * 1e-9;
        a.rendre(g.data(), d.data(), n);
        temps.push_back(static_cast<double>(clock_gettime_nsec_np(CLOCK_THREAD_CPUTIME_ID)) * 1e-9 - debut);
        c.calcul += temps.back();
        Releve r;
        while (a.relever(r)) {}
    }
    c.secondes = static_cast<double>(blocs * n) / frequence;
    std::sort(temps.begin(), temps.end());
    c.pire = temps.back() / (bloc / frequence);
    c.millieme = temps[temps.size() * 999 / 1000] / (bloc / frequence);
    return c;
}

void dire_blocs(const char* quoi, int bloc, const CoutDesBlocs& c) {
    std::printf("    %-46s %5d trames : %6.2f %% d'un cœur ; 999 blocs sur 1 000 sous %5.1f %% de leur durée, le pire %5.1f %%\n", quoi, bloc,
                100 * c.part(), 100 * c.millieme, 100 * c.pire);
}

}  // namespace

BANC(charge_par_blocs) {
    std::printf("    Le projet de charge de l'ossature (32 voix d'exemple, charge.h), en un fil, à 48 kHz.\n");
    {
        const GainALaPlaceDeLaSaturation gain;
        for (int bloc : {64, 128, 256, 512, 1024}) {
            Etabli e(options_de_charge(48000, 0));
            poser_la_charge(e);
            rendre_la_charge(e, 0.5);
            int quart = 0;
            const int par_quart = 12000 / bloc;
            dire_blocs("le projet de charge", bloc, par_blocs(e.moteur(), 48000, 20, bloc, [&](std::size_t b) {
                if (b % static_cast<std::size_t>(std::max(par_quart, 1)) == 0) e.frapper(quart++ % FUTS, 100);
            }));
        }
    }
    std::printf("    Le vol de voix : 32 vraies voix tenues (une scie, son filtre), puis un accord de quatre notes de plus\n");
    std::printf("    tous les dixièmes de seconde, qui en vole quatre.\n");
    for (bool vole : {false, true}) {
        Etabli e({48000, 0, false, 1});
        for (int t = 0; t < 4; t++) {
            e.regler(t, "filtre1.coupure", 2000);
            e.regler(t, "ampli.volume", 5);
            for (int k = 0; k < 8; k++) e.note(t, 36 + 12 * t + 3 * k, 100);
        }
        e.rendre(0.5);
        int accord = 0;
        dire_blocs(vole ? "32 voix, et quatre volées dix fois par seconde" : "32 voix tenues", 128, par_blocs(e.moteur(), 48000, 20, 128, [&](std::size_t b) {
            if (!vole || b % 37 != 0) return;
            const int t = accord % 4;
            for (int k = 0; k < 4; k++) e.note(t, 40 + (accord * 5 + 7 * k) % 40, 100);
            accord++;
        }));
    }
}

// Ce que coûte une voix de quelques sons de la DS, et ce que coûte d'en tenir huit (S35 comptait « par note » le
// coût de huit notes divisé par huit : un son mono n'en joue qu'une).
BANC(sons_cout_par_voix) {
    for (const char* son : {"basses/reese", "solos/accordeon", "claviers/stab_quinte", "claviers/pluck", "nappes/super_scie"}) {
        double couts[2] = {};
        int voix[2] = {};
        for (int k = 0; k < 2; k++) {
            lien::ProjetDit p = la_demo_cote_atelier();
            poser_le_son(p, 0, son, false);
            MorceauJoue m(p, 48000, 0);
            Evenement e;
            e.sorte = Sorte::NoteJouee;
            e.tranche = 0;
            e.valeur = 100;      // sa vélocité
            for (int n = 0; n < (k == 0 ? 1 : 8); n++) {
                e.note = static_cast<std::uint8_t>(48 + 3 * n);
                m.moteur().jouer(e);
            }
            m.rendre(0.5, 128);
            voix[k] = m.voix(0);
            couts[k] = m.rendre(10, 128).part();
        }
        std::printf("    %-22s une note : %d voix, %5.2f %% d'un cœur ; huit notes : %d voix, %5.2f %%\n", son, voix[0], 100 * couts[0], voix[1], 100 * couts[1]);
    }
}
