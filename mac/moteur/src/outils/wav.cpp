// TakoTakt Atelier : l'écriture WAV (voir wav.h).
#include "outils/wav.h"

#include <algorithm>
#include <bit>
#include <cerrno>
#include <cmath>
#include <cstring>

#include <unistd.h>

namespace atelier::outils {

namespace {

void u16(std::vector<std::uint8_t>& o, unsigned v) {
    o.push_back(static_cast<std::uint8_t>(v));
    o.push_back(static_cast<std::uint8_t>(v >> 8));
}

void u32(std::vector<std::uint8_t>& o, std::uint32_t v) {
    u16(o, v & 0xFFFF);
    u16(o, v >> 16);
}

void marque(std::vector<std::uint8_t>& o, const char* m) { o.insert(o.end(), m, m + 4); }

unsigned octets_par_valeur(FormatWav f) { return f == FormatWav::entier16 ? 2 : (f == FormatWav::entier24 ? 3 : 4); }

}  // namespace

EcritureWav::~EcritureWav() {
    if (f_ != nullptr) {
        std::fclose(f_);
        std::remove(partiel_.c_str());
    }
}

// L'en-tête : « fmt » (et « fact », que demande un format flottant), puis « data ».
bool EcritureWav::entete() {
    const unsigned octets = octets_par_valeur(format_);
    const bool flottant = format_ == FormatWav::flottant32;
    const auto donnees = static_cast<std::uint32_t>(trames_ * 2 * octets);
    std::vector<std::uint8_t> o;
    marque(o, "RIFF");
    u32(o, donnees + (flottant ? 50 : 36));
    marque(o, "WAVE");
    marque(o, "fmt ");
    u32(o, flottant ? 18 : 16);
    u16(o, flottant ? 3 : 1);
    u16(o, 2);
    u32(o, frequence_);
    u32(o, frequence_ * 2 * octets);
    u16(o, 2 * octets);
    u16(o, 8 * octets);
    if (flottant) {
        u16(o, 0);
        marque(o, "fact");
        u32(o, 4);
        u32(o, static_cast<std::uint32_t>(trames_));
    }
    marque(o, "data");
    u32(o, donnees);
    return std::fwrite(o.data(), 1, o.size(), f_) == o.size();
}

bool EcritureWav::ouvrir(const std::string& chemin, std::uint32_t frequence, FormatWav format, std::string& pourquoi, bool dispersion) {
    chemin_ = chemin;
    dispersion_ = dispersion;
    hasard_.semer(24);
    // À côté, sous un nom à ce processus : deux rendus vers le même fichier ne se mêlent pas.
    partiel_ = chemin + "." + std::to_string(getpid()) + ".partiel";
    frequence_ = frequence;
    format_ = format;
    // Neuf, toujours (« x ») : dans un dossier partagé, un lien posé d'avance sous ce nom ferait écrire ailleurs. Celui
    // qu'aurait laissé un rendu tué, au même numéro de processus, s'en va d'abord.
    std::remove(partiel_.c_str());
    f_ = std::fopen(partiel_.c_str(), "wbx");
    if (f_ == nullptr || !entete()) {
        pourquoi = chemin + " : " + std::strerror(errno);
        return false;
    }
    return true;
}

bool EcritureWav::ecrire(const double* gauche, const double* droite, std::size_t n) {
    if (f_ == nullptr || rate_) return false;
    // La taille d'un WAV tient sur 32 bits.
    const std::uint64_t octets = octets_par_valeur(format_);
    const double plein = format_ == FormatWav::entier16 ? 32768.0 : 8388608.0;
    if ((trames_ + n) * 2 * octets > 0xFFFFFF00u) {
        errno = EFBIG;
        rate_ = true;
        return false;
    }
    tampon_.clear();
    for (std::size_t i = 0; i < n; i++)
        for (double v : {gauche[i], droite[i]}) {
            crete_ = std::max(crete_, std::fabs(v));
            if (format_ == FormatWav::flottant32) {
                u32(tampon_, std::bit_cast<std::uint32_t>(static_cast<float>(v)));
                continue;
            }
            const double bruit = dispersion_ && v != 0 ? hasard_.unite() - hasard_.unite() : 0;
            double e = std::nearbyint(v * plein + bruit);
            if (e > plein - 1 || e < -plein) {
                e = std::clamp(e, -plein, plein - 1);
                ecretees_++;
            }
            auto x = static_cast<std::uint32_t>(static_cast<std::int32_t>(e));
            u16(tampon_, x & 0xFFFF);
            if (octets == 3) tampon_.push_back(static_cast<std::uint8_t>(x >> 16));
        }
    trames_ += n;
    if (std::fwrite(tampon_.data(), 1, tampon_.size(), f_) != tampon_.size()) rate_ = true;
    return !rate_;
}

bool EcritureWav::terminer(std::string& pourquoi) {
    if (f_ == nullptr) {
        pourquoi = "le fichier n'est pas ouvert";
        return false;
    }
    // Les vraies tailles, maintenant connues.
    bool bon = !rate_ && std::fseek(f_, 0, SEEK_SET) == 0 && entete() && std::fflush(f_) == 0;
    int erreur = errno;
    bon = std::fclose(f_) == 0 && bon;
    f_ = nullptr;
    if (bon && std::rename(partiel_.c_str(), chemin_.c_str()) != 0) {
        erreur = errno;
        bon = false;
    }
    if (!bon) {
        std::remove(partiel_.c_str());
        pourquoi = chemin_ + " : " + std::strerror(erreur);
    }
    return bon;
}

}  // namespace atelier::outils
