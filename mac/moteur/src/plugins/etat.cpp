// TakoTakt Atelier : l'état d'un plugin (voir etat.h).
#include "plugins/etat.h"

#include <cstring>

namespace atelier::plugins {

namespace {

constexpr std::size_t ENTETE = 48, LIGNE = 20;
constexpr std::uint64_t LIGNES_MAX = 128;

void nombre(std::vector<std::uint8_t>& o, std::uint64_t v, int octets) {
    for (int i = 0; i < octets; i++) o.push_back(static_cast<std::uint8_t>(v >> (8 * i)));
}

void mot(std::vector<std::uint8_t>& o, const char* m) { o.insert(o.end(), m, m + 4); }

std::uint64_t lire(std::span<const std::uint8_t> o, std::size_t ou, int octets) {
    std::uint64_t v = 0;
    for (int i = 0; i < octets; i++) v |= static_cast<std::uint64_t>(o[ou + static_cast<std::size_t>(i)]) << (8 * i);
    return v;
}

bool est(std::span<const std::uint8_t> o, std::size_t ou, const char* m) { return std::memcmp(o.data() + ou, m, 4) == 0; }

}  // namespace

std::vector<std::uint8_t> ecrire_etat(const std::string& id, std::span<const std::uint8_t> calcul, std::span<const std::uint8_t> fenetre) {
    std::vector<std::uint8_t> o;
    o.reserve(ENTETE + calcul.size() + fenetre.size() + 8 + 2 * LIGNE);
    mot(o, "VST3");
    nombre(o, 1, 4);
    std::string classe = id;
    classe.resize(32, '0');
    o.insert(o.end(), classe.begin(), classe.end());
    nombre(o, ENTETE + calcul.size() + fenetre.size(), 8);
    o.insert(o.end(), calcul.begin(), calcul.end());
    o.insert(o.end(), fenetre.begin(), fenetre.end());
    mot(o, "List");
    nombre(o, fenetre.empty() ? 1 : 2, 4);
    mot(o, "Comp");
    nombre(o, ENTETE, 8);
    nombre(o, calcul.size(), 8);
    if (!fenetre.empty()) {
        mot(o, "Cont");
        nombre(o, ENTETE + calcul.size(), 8);
        nombre(o, fenetre.size(), 8);
    }
    return o;
}

bool lire_etat(std::span<const std::uint8_t> o, EtatLu& lu) {
    lu = {};
    if (o.size() < ENTETE || !est(o, 0, "VST3")) return false;
    lu.id.assign(reinterpret_cast<const char*>(o.data()) + 8, 32);
    const std::uint64_t table = lire(o, 40, 8);
    if (table > o.size() || o.size() - table < 8 || !est(o, table, "List")) return false;
    const std::uint64_t lignes = lire(o, table + 4, 4);
    if (lignes > LIGNES_MAX || (o.size() - table - 8) / LIGNE < lignes) return false;
    bool calcul = false;
    for (std::uint64_t i = 0; i < lignes; i++) {
        const std::size_t l = table + 8 + i * LIGNE;
        const std::uint64_t ou = lire(o, l + 4, 8), taille = lire(o, l + 12, 8);
        if (ou > o.size() || taille > o.size() - ou) return false;
        const auto part = o.subspan(ou, taille);
        if (est(o, l, "Comp")) {
            lu.calcul = part;
            calcul = true;
        } else if (est(o, l, "Cont")) {
            lu.fenetre = part;
        }
    }
    return calcul;
}

}  // namespace atelier::plugins
