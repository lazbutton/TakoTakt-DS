// TakoTakt Atelier : un long sample rangé en AAC (voir serre.h).
#include "impression/serre.h"

#include <algorithm>
#include <array>
#include <cmath>
#include <cstring>
#include <mutex>
#include <string>

#include "impression/aac.h"
#include "impression/boucle.h"
#include "mixage/fondu.h"

extern "C" {
#include "fichier_son.h"
}

namespace atelier::impression {

namespace {

// Celles qu'un flux ADTS sait dire, de la plus haute à la plus basse. Le sample garde la sienne à côté : 32 728 Hz s'y dit
// 32 000, et seul le modèle d'écoute du codeur s'y trompe, d'un quart de ton.
constexpr std::array<double, 9> DITES = {48000, 44100, 32000, 24000, 22050, 16000, 12000, 11025, 8000};
double la_plus_proche(double f) {
    return *std::min_element(DITES.begin(), DITES.end(), [f](double a, double b) { return std::fabs(std::log(a / f)) < std::fabs(std::log(b / f)); });
}

std::uint32_t lire32(const std::uint8_t* o) {
    return o[0] | static_cast<std::uint32_t>(o[1]) << 8 | static_cast<std::uint32_t>(o[2]) << 16 | static_cast<std::uint32_t>(o[3]) << 24;
}
void ecrire32(std::uint8_t* o, std::uint32_t v) {
    for (int k = 0; k < 4; k++) o[k] = static_cast<std::uint8_t>(v >> 8 * k);
}
std::int16_t entier(double x) { return static_cast<std::int16_t>(std::lrint(std::clamp(x * 32768, -32768.0, 32767.0))); }

// Tout le flux, amorce ôtée, un canal ou deux. Le dernier reste là : une coupe qu'on glisse renvoie le même à chaque pas.
std::vector<float> flux(std::span<const std::uint8_t> aac, int canaux, std::uint32_t trames, std::uint32_t tete) {
    if (trames == 0 || trames > TRAMES_SERREES_MAX || tete > 1u << 16 || (canaux != 1 && canaux != 2) || aac.empty()) return {};
    static std::mutex garde;
    static std::vector<std::uint8_t> vu;
    static std::vector<float> rendu;
    const std::lock_guard<std::mutex> seul(garde);
    if (!std::equal(aac.begin(), aac.end(), vu.begin(), vu.end())) {
        rendu = decoder_aac(aac, static_cast<std::size_t>(tete) + trames + (1u << 16)).son;
        vu.assign(aac.begin(), aac.end());
    }
    const std::size_t n = trames, t = tete;
    if (rendu.size() / 2 < t + n) return {};
    const float* de = rendu.data() + 2 * t;
    if (canaux == 2) return {de, de + 2 * n};
    std::vector<float> x(n);
    for (std::size_t i = 0; i < n; i++) x[i] = 0.5F * (de[2 * i] + de[2 * i + 1]);
    return x;
}

struct Morceau {
    std::string etiquette;
    std::span<const std::uint8_t> entier, contenu;
};
// Les morceaux d'un .son, leurs CRC vérifiés. Vide : il est coupé ou abîmé.
std::vector<Morceau> morceaux(std::span<const std::uint8_t> o) {
    std::vector<Morceau> l;
    if (o.size() < FSON_ENTETE || lire32(&o[8]) != o.size() || fson_crc(0, o.data(), 60) != lire32(&o[60])) return {};
    for (std::size_t la = FSON_ENTETE; la < o.size();) {
        if (o.size() - la < 16 || l.size() >= FSON_MORCEAUX_MAX) return {};
        const std::size_t n = lire32(&o[la + 4]), plein = (n + 3) / 4 * 4;
        if (n > o.size() || o.size() - la - 16 < plein) return {};
        const std::span<const std::uint8_t> entier = o.subspan(la, 16 + plein);
        if (fson_crc(0, entier.data(), 8) != lire32(&entier[8]) ||
            fson_crc(0, &entier[12], static_cast<std::uint32_t>(plein)) != lire32(&entier[12 + plein])) return {};
        l.push_back({std::string(entier.begin(), entier.begin() + 4), entier, entier.subspan(12, n)});
        la += entier.size();
    }
    return l;
}
void ajouter(std::vector<std::uint8_t>& o, const std::string& etiquette, std::span<const std::int16_t> x) {
    const std::size_t la = o.size(), n = 2 * x.size(), plein = (n + 3) / 4 * 4;
    o.resize(la + 16 + plein);
    std::copy(etiquette.begin(), etiquette.end(), o.begin() + static_cast<std::ptrdiff_t>(la));
    ecrire32(&o[la + 4], static_cast<std::uint32_t>(n));
    ecrire32(&o[la + 8], fson_crc(0, &o[la], 8));
    for (std::size_t i = 0; i < x.size(); i++) {
        const auto v = static_cast<std::uint16_t>(x[i]);
        o[la + 12 + 2 * i] = static_cast<std::uint8_t>(v);
        o[la + 13 + 2 * i] = static_cast<std::uint8_t>(v >> 8);
    }
    ecrire32(&o[la + 12 + plein], fson_crc(0, &o[la + 12], static_cast<std::uint32_t>(plein)));
}

// La boucle se raccorde à elle-même : son début devient, en FONDU_S, ce que le flux porte après sa fin. La tête, qui la
// précède, rejoint ce nouveau début de la même façon : l'écart est celui de l'AAC, elle ne fait que le répartir.
void raccorder_la_zone(std::span<float> z, std::span<const float> suite, std::size_t c, std::size_t tete, double frequence) {
    const std::size_t boucle = z.size() / c - tete;
    const std::size_t n = std::min({static_cast<std::size_t>(FONDU_S * frequence), boucle, suite.size() / c}), avant = std::min(n, tete);
    for (std::size_t k = 0; k < c; k++) {
        const float ecart = suite[k] - z[tete * c + k];
        for (std::size_t i = 0; i < n; i++) {
            const auto w = static_cast<float>(mixage::doux(static_cast<double>(i) / static_cast<double>(n)));
            float& x = z[(tete + i) * c + k];
            x = w * x + (1 - w) * suite[i * c + k];
        }
        for (std::size_t i = 1; i <= avant; i++) z[(tete - i) * c + k] += ecart * static_cast<float>(1 - mixage::doux(static_cast<double>(i) / static_cast<double>(n)));
    }
}

}  // namespace

Serre serrer(std::span<const std::uint8_t> o, double frequence, int canaux) {
    if ((canaux != 1 && canaux != 2) || !(frequence >= 4000 && frequence <= 96000)) return {};
    const auto c = static_cast<std::size_t>(canaux);
    const std::size_t n = o.size() / (2 * c);
    if (n == 0 || n > TRAMES_SERREES_MAX) return {};
    // Un silence derrière : la dernière trame sort entière du codeur.
    std::vector<float> x(2 * (n + AMORCE), 0.0F);
    for (std::size_t i = 0; i < n; i++)
        for (std::size_t k = 0; k < 2; k++) {
            const std::uint8_t* de = &o[2 * (i * c + (c == 2 ? k : 0))];
            x[2 * i + k] = static_cast<float>(static_cast<std::int16_t>(static_cast<std::uint16_t>(de[0] | de[1] << 8))) / 32768.0F;
        }
    const double dite = la_plus_proche(frequence);
    // Trop pour cette fréquence, le système refuse : on descend.
    for (int debit = canaux == 2 ? DEBIT : DEBIT / 2; debit >= 16'000; debit -= debit > 64'000 ? 32'000 : 8'000)
        if (std::vector<std::uint8_t> aac = coder_aac(x, dite, debit); !aac.empty()) return {static_cast<std::uint32_t>(n), AMORCE, std::move(aac)};
    return {};
}

std::vector<std::int16_t> deplier(std::span<const std::uint8_t> aac, int canaux, std::uint32_t trames, std::uint32_t tete) {
    const std::vector<float> x = flux(aac, canaux, trames, tete);
    std::vector<std::int16_t> o(x.size());
    std::transform(x.begin(), x.end(), o.begin(), [](float v) { return entier(static_cast<double>(v)); });
    return o;
}

bool est_serre(std::span<const std::uint8_t> son) { return son.size() > FSON_ENTETE && std::memcmp(son.data(), "TSON", 4) == 0 && son[36] == FORME_SERREE; }

std::vector<std::uint8_t> deplier_son(std::span<const std::uint8_t> son) {
    const std::vector<Morceau> l = est_serre(son) ? morceaux(son) : std::vector<Morceau>{};
    const auto trouver = [&l](const char* quoi) {
        const auto m = std::find_if(l.begin(), l.end(), [quoi](const Morceau& x) { return x.etiquette == quoi; });
        return m == l.end() ? std::span<const std::uint8_t>{} : m->contenu;
    };
    const std::span<const std::uint8_t> samp = trouver("SAMP"), aac = trouver("AAC ");
    if (samp.size() < 4 || aac.size() < 12) return {};
    const std::size_t c = samp[2], zones = samp[3];
    if (zones < 1 || zones > FSON_ZONES_MAX || samp.size() < 4 + 12 * zones) return {};
    const std::uint32_t croise = lire32(&aac[0]);
    const double frequence = samp[0] | samp[1] << 8;
    std::vector<float> x = flux(aac.subspan(12), static_cast<int>(c), lire32(&aac[8]), lire32(&aac[4]));
    if (x.empty() || croise > 4096) return {};

    std::vector<std::uint8_t> o(son.begin(), son.begin() + FSON_ENTETE);
    for (const Morceau& m : l)
        if (m.etiquette != "AAC ") o.insert(o.end(), m.entier.begin(), m.entier.end());
    std::size_t ici = 0;
    std::vector<std::int16_t> z;
    for (std::size_t k = 0; k < zones; k++) {
        const std::size_t tete = lire32(&samp[4 + 12 * k + 4]), boucle = lire32(&samp[4 + 12 * k + 8]), n = tete + boucle;
        const std::size_t suite = croise == 0 && boucle > 0 ? SUITE : 0;
        if (tete > TRAMES_SERREES_MAX || boucle > TRAMES_SERREES_MAX || n == 0 || (ici + n + suite) * c > x.size()) return {};
        std::vector<float> la(x.begin() + static_cast<std::ptrdiff_t>(ici * c), x.begin() + static_cast<std::ptrdiff_t>((ici + n) * c));
        if (suite > 0) raccorder_la_zone(la, std::span<const float>(x).subspan((ici + n) * c, suite * c), c, tete, frequence);
        ici += n + suite;
        if (croise > 0) {
            // (La loi de decoupe.ts : ce que prend la tranche qui entre, la précédente le laisse.)
            const bool entre = k > 0, sort = k + 1 < zones;
            if (n < (entre ? croise : 0) + (sort ? croise : 0)) return {};
            for (std::size_t i = 0; i < croise; i++) {
                const auto w = static_cast<float>(mixage::doux(static_cast<double>(i + 1) / (croise + 1)));
                for (std::size_t v = 0; v < c; v++) {
                    if (entre) la[i * c + v] *= w;
                    if (sort) la[(n - croise + i) * c + v] *= 1 - w;
                }
            }
            if (sort) ici -= croise;
        }
        z.resize(la.size());
        std::transform(la.begin(), la.end(), z.begin(), [](float v) { return entier(static_cast<double>(v)); });
        ajouter(o, std::string("ZON") + "123456789ABCDEFG"[k], z);
    }
    o[36] = FSON_SAMPLE;
    ecrire32(&o[8], static_cast<std::uint32_t>(o.size()));
    ecrire32(&o[60], fson_crc(0, o.data(), 60));
    return o;
}

}  // namespace atelier::impression
