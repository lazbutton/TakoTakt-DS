// TakoTakt Atelier : ce que coûte un second kit à côté du premier (S116). « atelier-essais --banc charge_des_kits » ; comme
// charge_a_huit.cpp, le temps est celui du processeur, le plus court de plusieurs passages bloc par bloc.
#include <algorithm>
#include <array>
#include <cstddef>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <initializer_list>
#include <string>
#include <utility>
#include <vector>

#include "essai.h"
#include "mesures/banc.h"
#include "mesures/morceau.h"
#include "outils/lecture.h"
#include "outils/rendre.h"

using namespace atelier;
using namespace atelier::banc;

namespace {

namespace id = reg::id;

constexpr double SECONDES = 3, F = 48000;
const int PASSAGES = std::getenv("PASSAGES") != nullptr ? std::max(1, std::atoi(std::getenv("PASSAGES"))) : 5;

TempsDesBlocs mesurer(const lien::ProjetDit& projet, int bloc) {
    TempsDesBlocs mieux;
    for (int p = 0; p < PASSAGES; p++) {
        MorceauJoue m(projet, F, 0);
        m.lire();
        m.rendre(0.3, bloc);
        TempsDesBlocs t;
        m.rendre(SECONDES, bloc, nullptr, nullptr, &t);
        if (mieux.empty()) mieux = t;
        for (std::size_t i = 0; i < mieux.size(); i++) mieux[i] = std::min(mieux[i], t[i]);
    }
    return mieux;
}
struct Part {
    double moyenne = 0, centieme = 0, pire = 0;
};
Part en_part(TempsDesBlocs t, int bloc) {
    Part p;
    for (const double x : t) p.moyenne += x / static_cast<double>(t.size());
    std::sort(t.begin(), t.end());
    const double duree = bloc / F;
    return {100 * p.moyenne / duree, 100 * t[t.size() * 99 / 100] / duree, 100 * t.back() / duree};
}

// Le projet où il ne reste que cette piste (−1 : aucune).
lien::ProjetDit seulement(lien::ProjetDit p, int piste) {
    for (const std::uint8_t t : LES_PISTES) {
        if (t == piste) continue;
        for (std::uint16_t k = 0; k < 512; k++) p.noter(msg::Reglage{t, k, id::frappe_actif, 0});
        for (std::uint16_t k = 0; k < 64; k++) p.noter(msg::Reglage{t, k, id::pas_actif, 0});
        for (std::uint8_t e = 0; e < EMPLACEMENTS; e++) p.noter(msg::Effet{t, e, 0});
    }
    return p;
}

// Des kits pleins et rien d'autre : huit fûts de l'Atelier frappés quatre fois par seconde.
lien::ProjetDit des_kits(std::initializer_list<std::pair<std::uint8_t, const char*>> lesquels, bool effets) {
    lien::ProjetDit p = seulement(la_demo_cote_atelier(), -1);
    for (const auto& [t, son] : lesquels) {
        poser_un_kit(p, t, son, effets);
        for (std::uint8_t e = 0; e < EMPLACEMENTS && !effets; e++) p.noter(msg::Effet{t, e, 0});
    }
    return p;
}

// Un morceau à deux kits : la batterie bat à la noire, le second fait les contretemps et les roulements, à droite et loin.
lien::ProjetDit un_morceau() {
    lien::ProjetDit p = la_demo_poussee();
    for (const std::uint8_t t : LES_PISTES)
        for (std::uint8_t e = 2; e < EMPLACEMENTS; e++) p.noter(msg::Effet{t, e, 0});
    poser_un_kit(p, 8, "kits/poussiere", false);
    const auto pas = [&p](std::uint8_t t, int fut, std::initializer_list<std::pair<int, double>> l) {
        for (int k = 0; k < 16; k++) p.noter(msg::Reglage{t, static_cast<std::uint16_t>(fut * 64 + k), id::frappe_actif, 0});
        for (const auto& [k, force] : l) {
            p.noter(msg::Reglage{t, static_cast<std::uint16_t>(fut * 64 + k), id::frappe_actif, 1});
            p.noter(msg::Reglage{t, static_cast<std::uint16_t>(fut * 64 + k), id::frappe_velocite, force});
        }
    };
    for (int f = 0; f < FUTS; f++) pas(8, f, {});
    pas(8, 0, {{7, 80}, {10, 60}});
    pas(8, 2, {{2, 70}, {6, 90}, {10, 70}, {14, 100}, {15, 50}});
    pas(8, 5, {{11, 90}, {13, 70}});
    pas(8, 6, {{3, 80}, {9, 60}, {12, 90}});
    p.noter(msg::Reglage{8, 13, id::frappe_roulement, 3});
    p.noter(msg::Reglages{8, {{0, id::tranche_pano, 35}, {0, id::tranche_volume, -4}, {0, id::tranche_envoi_reverbe, 35}, {0, id::tranche_envoi_echo, 25}, {0, id::motif_swing, 58}}});
    return p;
}

}  // namespace

BANC(charge_des_kits) {
    std::printf("    48 kHz, un fil ; chaque kit : huit fûts de l'Atelier, quatre frappes de chacun par seconde.\n");
    const auto dire = [](const char* quoi, const lien::ProjetDit& p) {
        const Part c = en_part(mesurer(p, 128), 128);
        std::printf("    %-52s %6.2f %% d'un cœur ; 99 blocs de 128 sur 100 sous %5.1f %% de leur durée, le pire %5.1f %%\n", quoi, c.moyenne, c.centieme, c.pire);
        std::fflush(stdout);
    };
    dire("aucune piste ne joue", des_kits({}, false));
    dire("un kit (la batterie), sans effet", des_kits({{4, "kits/neon"}}, false));
    dire("deux kits, sans effet", des_kits({{4, "kits/neon"}, {8, "kits/neon"}}, false));
    dire("un kit plein, huit effets", des_kits({{4, "kits/neon"}}, true));
    dire("deux kits pleins, huit effets chacun", des_kits({{4, "kits/neon"}, {8, "kits/neon"}}, true));
    dire("huit pistes pleines, dont un kit", la_demo_poussee_a_huit());
    dire("huit pistes pleines, dont deux kits", la_demo_poussee_a_huit(2));
}

// Avec l'équipe : ce que coûte chaque piste à chaque tour, seule, puis les tours refaits sur le papier à cinq fils, comme
// charge_a_huit.cpp le fait et l'explique.
BANC(charge_des_kits_avec_l_equipe) {
    constexpr std::size_t CINQ = 5;
    for (const int kits : {1, 2}) {
        const lien::ProjetDit projet = la_demo_poussee_a_huit(kits);
        const TempsDesBlocs reste = mesurer(seulement(projet, -1), TOUR);
        std::array<TempsDesBlocs, PISTES> pistes;
        for (std::size_t k = 0; k < pistes.size(); k++) pistes[k] = mesurer(seulement(projet, LES_PISTES[k]), TOUR);
        TempsDesBlocs tours;
        for (std::size_t i = 0; i < reste.size(); i++) {
            std::array<double, CINQ> libre{};
            for (const TempsDesBlocs& p : pistes) *std::min_element(libre.begin(), libre.end()) += std::max(0.0, p[i] - reste[i]);
            tours.push_back(reste[i] + *std::max_element(libre.begin(), libre.end()));
        }
        const Part c = en_part(tours, TOUR);
        std::printf("    huit pistes pleines, dont %d kit%s, cinq fils : 99 tours sur 100 sous %4.1f %% de leur durée, le pire %4.1f %%\n", kits, kits > 1 ? "s" : "", c.centieme, c.pire);
        std::fflush(stdout);
    }
}

// La fin que rend d'un coup une piste qui change de sorte (Tranche::rendre_la_fin) : le tour où elle change, à côté d'un
// tour ordinaire.
BANC(charge_des_kits_changer_de_sorte) {
    for (const auto& [t, quoi] : {std::pair{std::uint8_t{1}, "une super-scie poussée et ses huit effets"}, std::pair{std::uint8_t{8}, "un kit plein"}}) {
        double ordinaire = 1e9, change = 1e9;
        for (int p = 0; p < PASSAGES; p++) {
            MorceauJoue m(seulement(la_demo_poussee_a_huit(2), t), F, 0);
            m.lire();
            m.rendre(1.0, TOUR);
            TempsDesBlocs avant, pendant;
            m.rendre(0.05, TOUR, nullptr, nullptr, &avant);
            m.moteur().regler(t, 0, id::piste_sorte, t == 8 ? 0 : 1);
            m.rendre(TOUR / F, TOUR, nullptr, nullptr, &pendant);
            ordinaire = std::min(ordinaire, *std::max_element(avant.begin(), avant.end()));
            change = std::min(change, pendant.at(0));
        }
        std::printf("    %-50s un tour ordinaire, au plus %5.1f %% de sa durée ; celui où elle change %5.1f %%, une fois\n", quoi, 100 * ordinaire * F / TOUR, 100 * change * F / TOUR);
    }
}

// À écouter : huit mesures, sans le second kit puis avec ; et ce second kit seul.
ECOUTE(charge_des_kits_deux_kits) {
    lien::ProjetDit avec = un_morceau(), sans = avec, seul = avec;
    sans.noter(msg::Reglage{8, 0, id::tranche_muet, 1});
    seul.noter(msg::Reglage{8, 0, id::tranche_solo, 1});
    for (const auto& [nom, p] : {std::pair{"un-kit", &sans}, std::pair{"deux-kits", &avec}, std::pair{"le-second-seul", &seul}}) {
        outils::Rendu quoi;
        quoi.mesures = 8;
        outils::Rendus faits;
        std::string pourquoi;
        if (!outils::rendre_projet(p->en_trames(), essais::dossier_ecoute() + "/deux-kits-" + nom + ".wav", quoi, faits, pourquoi)) essais::echec(__FILE__, __LINE__, pourquoi);
        else std::printf("    %s : %.1f s, %.1f LUFS\n", faits.fichiers.at(0).c_str(), faits.secondes, faits.intensite);
    }
}
