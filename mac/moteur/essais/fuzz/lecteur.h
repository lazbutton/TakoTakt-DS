// TakoTakt Atelier : des octets du fuzz à des valeurs. Épuisés, ils donnent zéro : toute suite d'octets vaut quelque chose.
#pragma once

#include <array>
#include <bit>
#include <cstddef>
#include <cstdint>
#include <limits>
#include <span>
#include <string>
#include <vector>

#include "protocole_gen.h"
#include "registre_gen.h"

namespace atelier::fuzz {

class Lecteur {
public:
    explicit Lecteur(std::span<const std::uint8_t> o) : o_(o) {}
    bool fini() const { return i_ >= o_.size(); }
    std::span<const std::uint8_t> reste() const { return o_.subspan(i_ < o_.size() ? i_ : o_.size()); }

    std::uint8_t u8() { return i_ < o_.size() ? o_[i_++] : std::uint8_t{0}; }
    std::uint16_t u16() {
        const unsigned bas = u8();
        return static_cast<std::uint16_t>(bas | static_cast<unsigned>(u8()) << 8);
    }
    std::uint64_t u64() {
        std::uint64_t v = 0;
        for (int k = 0; k < 8; k++) v |= static_cast<std::uint64_t>(u8()) << (8 * k);
        return v;
    }
    int entre(int bas, int haut) { return bas + u16() % (haut - bas + 1); }
    // Le plus souvent un rang qui existe ; une fois sur seize, n'importe lequel.
    std::uint8_t rang8(int nombre) {
        const std::uint8_t v = u8();
        return v < 240 ? static_cast<std::uint8_t>(v % nombre) : v;
    }
    std::uint16_t rang16(int nombre) {
        const std::uint8_t v = u8();
        return v < 240 ? static_cast<std::uint16_t>((v | u8() << 8) % nombre) : u16();
    }

    const reg::Reglage& reglage() { return reg::REGLAGES[u16() % reg::NB_REGLAGES]; }
    // Dans ses bornes, à leurs bouts, ou une valeur qu'aucun écran ne donnerait.
    double valeur(double min, double max) {
        const std::uint8_t sorte = u8();
        switch (sorte) {
            case 0: return min;
            case 1: return max;
            case 2: return std::numeric_limits<double>::quiet_NaN();
            case 3: return std::numeric_limits<double>::infinity();
            case 4: return -std::numeric_limits<double>::infinity();
            case 5: return std::numeric_limits<double>::max();
            case 6: return std::numeric_limits<double>::lowest();
            case 7: return std::numeric_limits<double>::denorm_min();
            case 8: return -0.0;
            case 9: return std::bit_cast<double>(u64());
            default: return min + (max - min) * (u16() / 65535.0);
        }
    }

private:
    std::span<const std::uint8_t> o_;
    std::size_t i_ = 0;
};

// Un message bien formé, aux valeurs hostiles : ce qu'un .atelier peut faire envoyer à l'app, et tout ce qu'une page
// peut envoyer. Jamais « exporter », qui écrit un fichier et lance un processus ; « exporter_deroule », toujours refusé. « sds » : le projet de la DS que prend
// ds_projet, une fois sur deux abîmé.
msg::Message un_message(Lecteur& l, std::span<const std::uint8_t> sds);

}  // namespace atelier::fuzz
