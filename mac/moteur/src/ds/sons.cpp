// TakoTakt Atelier : les sons du Lab (voir sons.h).
#include "ds/sons.h"

#include <cctype>
#include <cmath>
#include <cstddef>
#include <cstring>
#include <utility>

#include "ds/console.h"
#include "ds/sons_coeur.h"
#include "impression/serre.h"
#include "voix/oscillateurs/sample.h"

namespace atelier::ds {

namespace {

bool lire_octets(void* ctx, std::uint32_t position, void* octets, std::uint32_t n) {
    const auto& o = *static_cast<const std::span<const std::uint8_t>*>(ctx);
    if (position > o.size() || n > o.size() - position) return false;
    std::memcpy(octets, o.data() + position, n);
    return true;
}

}  // namespace

SonDuLab::SonDuLab() : c_(std::make_unique<Coeur>()) {}
SonDuLab::~SonDuLab() = default;

std::shared_ptr<const SonDuLab> SonDuLab::lire(std::span<const std::uint8_t> octets) {
    if (impression::est_serre(octets)) {
        const std::vector<std::uint8_t> entier = impression::deplier_son(octets);
        return entier.empty() ? nullptr : lire(entier);
    }
    if (octets.size() > FSON_OCTETS_MAX) return nullptr;
    fson_lecteur_t l;
    if (fson_ouvrir(&l, lire_octets, &octets, static_cast<std::uint32_t>(octets.size())) != FSON_OK || l.entete.forme != FSON_SAMPLE) return nullptr;
    std::shared_ptr<SonDuLab> son(new SonDuLab());
    Coeur& c = *son->c_;
    c.sample.frequence = l.sample.frequence;
    c.sample.canaux = l.sample.canaux;
    c.sample.nb_zones = l.sample.nb_zones;
    c.sample.cycle = l.table.cycle;
    c.sample.nb_cycles = l.table.nb_cycles;
    c.tempo = l.tempo;
    c.zones.resize(l.sample.nb_zones);
    for (int z = 0; z < l.sample.nb_zones; z++) {
        const fson_zone_t& de = l.sample.zones[z];
        std::vector<std::int16_t>& ech = c.zones[static_cast<std::size_t>(z)];
        const std::uint32_t n = fson_octets_zone(&l.sample, z);
        ech.resize(n / sizeof(std::int16_t));
        if (fson_lire_zone(&l, z, ech.data(), n) != FSON_OK) return nullptr;
        sample_zone_t& vers = c.sample.zones[z];
        vers.ech = ech.data();
        vers.tete = de.tete;
        vers.boucle = de.boucle;
        vers.racine = de.racine;
        vers.centiemes = de.centiemes;
        vers.derniere = de.derniere;
    }
    return sample_valide(&c.sample) ? son : nullptr;
}

std::shared_ptr<const voix::osc::SonDePiste> SonDuLab::pour_les_voix(bool boucle, int envers) const {
    const sample_t& s = c_->sample;
    std::vector<voix::osc::SonDePiste::Brute> zones;
    for (int z = 0; z < s.nb_zones; z++) {
        const sample_zone_t& de = s.zones[z];
        zones.push_back({c_->zones[static_cast<std::size_t>(z)], de.tete, de.boucle, de.racine + de.centiemes / 100.0, de.derniere});
    }
    // La console relit une zone à sa racine trame pour trame, ou en deux trames pour une : c'est sa fréquence, ou la moitié.
    const double frequence = s.frequence == SAMPLE_FREQ_DEMI ? FREQUENCE_DS / 2 : FREQUENCE_DS;
    auto son = voix::osc::SonDePiste::faire(zones, s.canaux, frequence, boucle, envers, shared_from_this());
    // Le tempo d'une boucle, pour un nuage qui le suit : ses trames par double croche, comme synthe_grain_boucle.
    if (son && c_->tempo.milli_bpm > 0) son->trames_par_pas = FREQUENCE_DS * 60000 / c_->tempo.milli_bpm / 4;
    if (son && s.cycle > 0) {
        son->table = voix::osc::Banque::d_un_son(c_->zones[0], s.canaux, s.cycle, s.nb_cycles);
        // La console le relit d'après sa racine, comme un sample. À moins d'un demi-centième, c'est l'arrondi du fichier.
        const double ecart = 69 + 12 * std::log2(frequence / s.cycle / 440) - zones[0].racine;
        son->table_ecart = std::fabs(ecart) < 0.006 ? 0 : ecart;
    }
    return son;
}

std::string SonsDuLab::cle(const std::string& nom) {
    std::string c = nom;
    for (char& x : c) x = static_cast<char>(std::tolower(static_cast<unsigned char>(x)));
    return c;
}

void SonsDuLab::poser(const std::string& nom, std::shared_ptr<const SonDuLab> son) {
    if (nom.empty()) return;
    if (son) sons_[cle(nom)] = std::move(son);
    else sons_.erase(cle(nom));
}

std::shared_ptr<const SonDuLab> SonsDuLab::de(const std::string& nom) const {
    const auto i = sons_.find(cle(nom));
    return i == sons_.end() ? nullptr : i->second;
}

}  // namespace atelier::ds
