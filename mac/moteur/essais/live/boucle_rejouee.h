// TakoTakt Atelier : attraper une boucle dans un moteur entier, par ses messages, et la rejouer dans un autre, dans le kit
// que l'app en fait (modele/boucle.ts).
#pragma once

#include <algorithm>
#include <array>
#include <cmath>
#include <cstddef>
#include <cstdint>
#include <vector>

#include "essai.h"
#include "lien/regie.h"
#include "mesures/banc.h"
#include "sequence/maquettes.h"

namespace atelier::essais_live {

inline constexpr std::uint8_t MORCEAU = 255, KIT = 4;

struct Prise {
    msg::Attrapee dite;
    int mesure = -1;            // celle du morceau où elle commence
    std::array<std::vector<std::uint8_t>, 8> octets;
    std::size_t messages = 0;
    bool faite() const { return dite.suite == 0; }
    std::size_t poids() const {
        std::size_t n = 0;
        for (const auto& o : octets) n += (o.size() + 2) / 3 * 4;
        return n;
    }
    // Un échantillon d'une tranche, de −1 à 1.
    double lire(std::size_t tranche, std::size_t trame, std::size_t cote) const {
        const std::size_t canaux = dite.canaux, p = 2 * (trame * canaux + std::min(cote, canaux - 1));
        const auto& o = octets[tranche];
        return static_cast<std::int16_t>(static_cast<std::uint16_t>(o[p] | o[p + 1] << 8)) / 32768.0;
    }
};

// Le demande au moteur, et prend tout ce qu'il en dit. Le morceau joue pendant ce temps.
// « tranche » : une seule piste ; −1, tout.
inline Prise attraper(essais::Regie& r, std::uint8_t mesures = 2, int blocs = 0, int tranche = -1) {
    Prise p;
    std::vector<msg::Attrapee> dites;
    std::vector<msg::AttrapeeSon> sons;
    std::vector<msg::AttrapeeMesure> mesures_;
    const auto avant = r.serveur.temoin;
    r.noter_les(dites);
    r.noter_les(sons);
    r.noter_les(mesures_);
    if (tranche < 0) r.dire(msg::Attraper{7, mesures});
    else r.dire(msg::AttraperPiste{7, mesures, static_cast<std::uint8_t>(tranche)});
    if (dites.size() != 1) essais::echec(__FILE__, __LINE__, "une demande, une réponse");
    if (!dites.empty()) p.dite = dites.front();
    // Dite tout de suite, avant le son ; et seulement s'il y en a une.
    if (mesures_.size() != (p.faite() ? 1 : 0) || (!sons.empty())) essais::echec(__FILE__, __LINE__, "sa mesure suit sa réponse");
    if (!mesures_.empty()) p.mesure = static_cast<int>(mesures_.front().mesure);
    if (p.faite() && dites.size() == 1) {
        for (int k = 0; k < 400; k++) {
            if (blocs > 0) r.rendre(blocs);
            else r.moteur->ronde();
        }
        for (const msg::AttrapeeSon& s : sons) p.octets[s.tranche].insert(p.octets[s.tranche].end(), s.octets.octets.begin(), s.octets.octets.end());
        p.messages = sons.size();
        for (std::size_t k = 0; k < 8; k++)
            if (p.octets[k].size() != 2 * std::size_t{p.dite.canaux} * p.dite.trames[k]) essais::echec(__FILE__, __LINE__, "une tranche n'a pas sa longueur");
    }
    r.serveur.temoin = avant;
    return p;
}

// Un projet qui n'a qu'elle : un kit de huit fûts, un sample chacun, une frappe chacun.
inline void poser_la_boucle(essais::Regie& r, const Prise& p, double tempo) {
    namespace id = reg::id;
    r.dire(msg::ProjetDebut{});
    r.dire(msg::Reglage{MORCEAU, 0, id::morceau_tempo, tempo});
    const int entre = 2 * p.dite.mesures;
    r.dire(msg::Reglage{KIT, 0, id::motif_longueur, 16.0 * p.dite.mesures});
    for (std::uint8_t f = 0; f < 8; f++) {
        r.dire(msg::Reglage{KIT, f, id::fut_echantillon_actif, 1});
        r.dire(msg::Reglage{KIT, f, id::fut_echantillon_gain, static_cast<double>(p.dite.gain)});
        r.dire(msg::Reglage{KIT, f, id::fut_groupe, 1});
        // Les soixante-quatre premiers pas des huit fûts, puis les suivants.
        const int k = f * entre;
        const auto pas = static_cast<std::uint16_t>(k / 64 * 512 + f * 64 + k % 64);
        r.dire(msg::Reglage{KIT, pas, id::frappe_actif, 1});
        r.dire(msg::Reglage{KIT, pas, id::frappe_velocite, 127});
        r.dire(msg::FutEchantillon{KIT, f, "Loop", p.dite.frequence, p.dite.canaux, {p.octets[f]}});
    }
    r.dire(msg::ProjetFin{});
    r.rendre(4);
}

// Le morceau des maquettes : cinq pistes, des accords ; deux d'entre elles de côté, et de l'écho.
inline void poser_les_maquettes(essais::Regie& r, double tempo) {
    r.dire(msg::ProjetDebut{});
    for (std::uint8_t t = 0; t < 5; t++) r.dire(msg::Reglage{t, 0, reg::id::piste_cote, 1});
    essais::dire_les_maquettes([&r](std::uint8_t t, std::uint16_t rang, std::uint16_t i, double v) { r.dire(msg::Reglage{t, rang, i, v}); });
    r.dire(msg::Reglage{MORCEAU, 0, reg::id::morceau_tempo, tempo});
    r.dire(msg::Reglage{0, 0, reg::id::tranche_pano, -40});
    r.dire(msg::Reglage{3, 0, reg::id::tranche_pano, 55});
    r.dire(msg::ProjetFin{});
    r.rendre(4);
}

// Lit depuis le début jusqu'à avoir rendu tant de mesures (et un peu plus). Rend la place, dans ce qu'a reçu la carte, de
// la première trame du morceau.
inline std::size_t lire_jusqu_a(essais::Regie& r, double tempo, double mesures) {
    r.dire(msg::Transport{1, 0});
    const std::size_t debut = r.g.size();
    const auto retard = [&r] { return static_cast<std::size_t>(r.moteur->atelier().retard()); };
    r.rendre(1);
    const double trames = mesures * 4 * 60 * 48000 / tempo;
    while (static_cast<double>(r.g.size() - debut) < trames + static_cast<double>(retard())) r.rendre(1);
    return debut + retard();
}

inline banc::Son extrait(const essais::Regie& r, std::size_t de, std::size_t n) {
    const auto a = static_cast<std::ptrdiff_t>(de), b = static_cast<std::ptrdiff_t>(de + n);
    return {{r.g.begin() + a, r.g.begin() + b}, {r.d.begin() + a, r.d.begin() + b}, 48000};
}

// L'écart entre deux sons, en dB sous le premier : loin des coutures ; sur celles d'entre deux tranches ; et là où la boucle
// se referme (elle y croise ce qui a vraiment suivi avec son propre début : l'original n'en a pas).
struct Ecart {
    double loin = 0, dessus = 0, fermeture = 0;
};
inline Ecart comparer(const banc::Son& a, const banc::Son& b, const std::vector<double>& coupes) {
    double son = 0, e[3] = {0, 0, 0};
    std::size_t n[3] = {0, 0, 0};
    std::vector<std::uint8_t> ou(a.g.size(), 0);
    for (std::size_t k = 0; k < coupes.size(); k++)
        for (auto i = static_cast<std::ptrdiff_t>(coupes[k]) - 16; i < static_cast<std::ptrdiff_t>(coupes[k]) + 96; i++)
            if (i >= 0 && static_cast<std::size_t>(i) < ou.size()) ou[static_cast<std::size_t>(i)] = k == 0 || k + 1 == coupes.size() ? 2 : 1;
    for (std::size_t i = 0; i < a.g.size(); i++) {
        const double g = a.g[i] - b.g[i], d = a.d[i] - b.d[i];
        son += a.g[i] * a.g[i] + a.d[i] * a.d[i];
        e[ou[i]] += g * g + d * d;
        n[ou[i]]++;
    }
    son /= static_cast<double>(a.g.size());
    const auto db = [&](int k) { return 10 * std::log10(std::max(e[k] / static_cast<double>(std::max<std::size_t>(n[k], 1)) / son, 1e-30)); };
    return {db(0), db(1), db(2)};
}

}  // namespace atelier::essais_live
