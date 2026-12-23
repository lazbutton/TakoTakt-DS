// TakoTakt Atelier : le morceau des maquettes de la nouvelle interface (mac/maquettes/grille/donnees.json), en
// réglages : ses accords, ses cinq motifs, ses six scènes de 72 mesures. Lu dans le fichier, jamais recopié.
#pragma once

#include <array>
#include <cmath>
#include <cstdint>
#include <string>

#include "essai.h"
#include "outils/lecture.h"
#include "registre_gen.h"

namespace atelier::essais {

inline constexpr std::array<int, 6> SCENES_MAQUETTES = {8, 16, 16, 8, 16, 8};

// « dire » reçoit chaque réglage : la tranche, le rang, le code, la valeur.
template <typename F>
void dire_les_maquettes(F dire) {
    namespace id = reg::id;
    const std::vector<std::uint8_t> octets = octets_de(std::string(ATELIER_VECTEURS) + "/../../maquettes/grille/donnees.json");
    const Json d = Json::lire({octets.begin(), octets.end()});
    if (d.genre != Json::objet) {
        echec(__FILE__, __LINE__, "le morceau des maquettes est illisible");
        return;
    }
    const auto regler = [&dire](int tranche, std::size_t rang, std::uint16_t i, double v) {
        dire(static_cast<std::uint8_t>(tranche), static_cast<std::uint16_t>(rang), i, v);
    };
    const auto rang_de = [](const Json& liste, const std::string& s) {
        std::size_t i = 0;
        while (i < liste.taille() && liste[i].s != s) i++;
        return i;
    };
    constexpr int MORCEAU = 255, ACCORDS = 0, BASSE = 1, ARPEGE = 2, MELODIE = 3, BATTERIE = 4;
    regler(MORCEAU, 0, id::morceau_tempo, std::stod(d["tempo"].s));
    // Les accords : Bmaj7 pendant deux mesures, Bm7, D.
    constexpr double FONDAMENTALES[] = {11, 11, 2}, QUALITES[] = {3, 4, 0};
    regler(MORCEAU, 0, id::morceau_nb_accords, 3);
    for (std::size_t i = 0; i < 3; i++) {
        regler(MORCEAU, i, id::accord_fondamentale, FONDAMENTALES[i]);
        regler(MORCEAU, i, id::accord_qualite, QUALITES[i]);
        regler(MORCEAU, i, id::accord_duree, d["accords"][i]["duree_temps"].n);
    }
    constexpr double SENS[] = {4, 5, 0, 5};
    for (int t = ACCORDS; t <= BATTERIE; t++) {
        regler(t, 0, id::motif_longueur, 64);
        if (t < BATTERIE) regler(t, 0, id::motif_sens, SENS[t]);
    }
    regler(MELODIE, 0, id::motif_suit, 0);
    regler(ARPEGE, 0, id::motif_octaves, d["arpege"]["octaves"].n);
    const auto force = [](const Json& x) { return std::round(110 * x["force"].n); };
    const auto pas = [&](int tranche, const Json& x) {
        const auto k = static_cast<std::size_t>(x["pas"].n);
        regler(tranche, k, id::pas_actif, 1);
        regler(tranche, k, id::pas_duree, x["duree"].n);
        regler(tranche, k, id::pas_velocite, force(x));
        return k;
    };
    for (const Json& x : d["accords_pas"].valeurs) pas(ACCORDS, x);
    const std::string degres[] = {"R", "3", "5", "7", "8", "5b"};       // pas.degre
    for (const Json& x : d["basse"]["notes"].valeurs) {
        const std::size_t k = pas(BASSE, x);
        for (std::size_t i = 0; i < 6; i++)
            if (degres[i] == x["degre"].s) regler(BASSE, k, id::pas_degre, static_cast<double>(i));
    }
    constexpr int GAMME[] = {0, 2, 4, 5, 7, 9, 11, 12};
    for (const Json& x : d["melodie"]["notes"].valeurs) regler(MELODIE, pas(MELODIE, x), id::pas_note, 71 + GAMME[static_cast<std::size_t>(x["rangee"].n)]);
    for (std::size_t k = 0; k < 64; k++) regler(ARPEGE, k, id::pas_actif, k % 16 == 7 || k % 16 == 15 ? 0 : 1);
    for (std::size_t f = 0; f < d["batterie"].taille(); f++)
        for (const Json& x : d["batterie"][f]["frappes"].valeurs) {
            const std::size_t k = f * 64 + static_cast<std::size_t>(x["pas"].n);
            regler(BATTERIE, k, id::frappe_actif, 1);
            regler(BATTERIE, k, id::frappe_velocite, force(x));
        }
    const Json& scenes = d["scenes"];
    regler(MORCEAU, 0, id::morceau_nb_scenes, static_cast<double>(scenes.taille()));
    for (std::size_t s = 0; s < scenes.taille(); s++) {
        regler(MORCEAU, s, id::scene_cycle, scenes[s]["mesures"].n);
        for (std::size_t c = 0; c < d["colonnes"].taille(); c++)
            regler(MORCEAU, s, static_cast<std::uint16_t>(id::scene_accords + c), scenes[s]["jouent"][d["colonnes"][c].s].n);
    }
    VERIFIER(rang_de(d["colonnes"], "Kick") == 5 && scenes.taille() == SCENES_MAQUETTES.size());
}

}  // namespace atelier::essais
