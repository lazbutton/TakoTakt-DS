// TakoTakt Atelier : le journal des messages (voir journal.h).
#include "lien/journal.h"

#include <cstdint>
#include <cstdio>
#include <string>
#include <type_traits>
#include <variant>

namespace atelier::lien {

Journal::~Journal() {
    if (f_ != nullptr) std::fclose(f_);
}

bool Journal::ouvrir(const std::string& chemin) {
    f_ = std::fopen(chemin.c_str(), "w");
    return f_ != nullptr;
}

void Journal::noter(const msg::Message& m, std::uint64_t arrive, std::uint64_t fait) {
    if (f_ == nullptr) return;
    octets_.clear();
    std::visit([this](const auto& x) {
        if constexpr (!std::is_same_v<std::decay_t<decltype(x)>, std::monostate>) msg::coder(x, octets_);
    }, m);
    if (octets_.empty()) return;
    std::fprintf(f_, "%llu %llu ", static_cast<unsigned long long>(arrive), static_cast<unsigned long long>(fait));
    for (std::uint8_t o : octets_) std::fprintf(f_, "%02x", o);
    std::fputc('\n', f_);
    // Le moteur peut être tué : chaque ligne est écrite tout de suite.
    std::fflush(f_);
}

void Journal::dire(const std::string& ligne) {
    if (f_ == nullptr) return;
    std::fprintf(f_, "# %s\n", ligne.c_str());
    std::fflush(f_);
}

}  // namespace atelier::lien
