// TakoTakt Atelier : où étaient les fenêtres des plugins (voir places.h). Une ligne chacune : le plugin, la gauche, le haut.
#include "plugins/places.h"

#include <algorithm>
#include <cstddef>
#include <cstdio>
#include <cstdlib>
#include <fstream>

#include <sys/stat.h>
#include <unistd.h>

namespace atelier::plugins {

namespace {
constexpr const char* FICHIER = "/fenetres.txt";
constexpr int LOIN = 100000;                // aucun écran n'est là
constexpr std::size_t AU_PLUS = 4096;
}  // namespace

void Places::lire(const std::string& garde) {
    places_.clear();
    fichier_ = garde.empty() ? "" : garde + FICHIER;
    if (fichier_.empty()) return;
    std::ifstream f(fichier_);
    std::string id;
    for (Place p; places_.size() < AU_PLUS && f >> id >> p.gauche >> p.haut;)
        if (id.size() == 32 && std::abs(p.gauche) < LOIN && std::abs(p.haut) < LOIN) places_[id] = p;
}

std::optional<Place> Places::de(const std::string& plugin) const {
    const auto i = places_.find(plugin);
    return i != places_.end() ? std::optional(i->second) : std::nullopt;
}

void Places::retenir(const std::string& plugin, const Place& place) {
    if (const auto i = places_.find(plugin); i != places_.end() && i->second == place) return;
    places_[plugin] = place;
    if (fichier_.empty()) return;
    // À côté, puis d'un coup, comme la liste : un moteur tué au milieu ne laisse pas un fichier coupé.
    mkdir(fichier_.substr(0, fichier_.rfind('/')).c_str(), 0755);
    const std::string neuf = fichier_ + "." + std::to_string(getpid());
    {
        std::ofstream f(neuf, std::ios::trunc);
        for (const auto& [id, p] : places_) f << id << ' ' << p.gauche << ' ' << p.haut << '\n';
        if (!f.flush()) {
            std::remove(neuf.c_str());
            return;
        }
    }
    if (std::rename(neuf.c_str(), fichier_.c_str()) != 0) std::remove(neuf.c_str());
}

}  // namespace atelier::plugins
