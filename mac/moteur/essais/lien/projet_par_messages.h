// TakoTakt Atelier : un projet de la DS, tel que l'app l'envoie : son .sds, puis chaque réglage de son
// morceau (contrats/PROJET.md), ses cinq pistes du côté DS.
#pragma once

#include <cstdint>
#include <vector>

#include "protocole_gen.h"
#include "sequence/depuis_ds.h"

namespace atelier::essais {

inline projet_t projet_de(const std::vector<std::uint8_t>& sds) {
    projet_t p;
    if (projet_relire(sds.data(), sds.size(), &p) == 0) projet_vide(&p);
    return p;
}

// Entre projet_debut et projet_fin, que l'essai envoie lui-même : il ajoute ce qu'il veut avant la fin.
// « envoyer » prend un message. Les réglages d'une tranche partent ensemble, comme ceux de l'app.
template <typename F>
void dire_le_projet(const projet_t& p, const std::vector<std::uint8_t>& sds, F envoyer) {
    if (!sds.empty()) envoyer(msg::DsProjet{{sds}});
    for (std::uint8_t t = 0; t < 5; t++) envoyer(msg::Reglage{t, 0, reg::id::piste_cote, 0});
    msg::Reglages lot;
    auto vider = [&] {
        if (!lot.valeurs.empty()) envoyer(lot);
        lot.valeurs.clear();
    };
    sequence::dire_projet_ds(p, [&](std::uint8_t tranche, std::uint16_t rang, std::uint16_t id, double v) {
        if (tranche != lot.tranche) vider();
        lot.tranche = tranche;
        lot.valeurs.push_back({rang, id, v});
    });
    vider();
}
template <typename F>
void dire_le_projet(const std::vector<std::uint8_t>& sds, F envoyer) {
    dire_le_projet(projet_de(sds), sds, envoyer);
}

}  // namespace atelier::essais
