// TakoTakt Atelier : le Hachoir. Il ouvre et ferme le son, pas par pas, d'après un motif de seize pas. Le mode
// d'emploi : LISEZMOI.md.
//
// Un pas dure un cycle de l'horloge. Calé pendant la lecture, il se compte depuis le début du morceau : le premier
// pas du motif tombe sur le premier temps. L'effet ne retarde rien.
#include <algorithm>
#include <cmath>
#include <cstdint>
#include <memory>

#include "effets/dynamique/volet.h"
#include "effets/mouvement/horloge.h"
#include "effets/mouvement/motifs.h"
#include "noyau/modules.h"
#include "noyau/ports.h"

namespace atelier::effets::mouvement {

namespace {

constexpr double LISSAGE_MIN_MS = 0.5;

struct Masques {
    std::uint16_t v[MOTIFS] = {};
    constexpr Masques() noexcept {
        for (int m = 0; m < MOTIFS; m++) v[m] = masque_motif(m);
    }
};
constexpr Masques MASQUES;

class Hachoir : public Effet {
public:
    void preparer(const Contexte& ctx) override {
        par_ms_ = 0.001 * ctx.frequence;
        pas_ = pas_de(ctx.frequence);
        horloge_.preparer(ctx.frequence);
        vider();
    }
    void vider() noexcept [[clang::nonblocking]] override {
        horloge_.vider();
        creux_.vider();
        for (auto& v : volets_) v.vider();
    }

    void traiter(const Lot& lot, double* gauche, double* droite) noexcept [[clang::nonblocking]] override {
        const double* const* r = lot.r;
        double x[LOT_MAX];
        horloge_.avancer(lot, N_VITESSE, N_SYNCHRO, N_DIVISION, x);
        const unsigned motif = MASQUES.v[std::clamp(static_cast<int>(std::lround(r[N_MOTIF][0])) - 1, 0, MOTIFS - 1)];
        for (int i = 0; i < lot.n; i++) {
            const double swing = 0.01 * r[N_SWING][i], largeur = 0.01 * r[N_LARGEUR][i], stereo = 0.005 * r[N_STEREO][i];
            const double lissage = std::max(LISSAGE_MIN_MS, r[N_LISSAGE][i]) * par_ms_, creux = creux_.vers(0.01 * r[N_PROFONDEUR][i], pas_);
            const double g = volets_[0].avancer(ouvert(motif, x[i], swing, largeur), lissage, 0, lissage, 1);
            const double d = volets_[1].avancer(ouvert(motif, x[i] - stereo, swing, largeur), lissage, 0, lissage, 1);
            gauche[i] *= 1 - creux * (1 - g);
            droite[i] *= 1 - creux * (1 - d);
        }
    }

private:
    // « x » : la place, en pas. Le swing retarde un pas sur deux : le premier de la paire dure sa part des deux.
    static bool ouvert(unsigned motif, double x, double swing, double largeur) noexcept [[clang::nonblocking]] {
        const double deux = 0.5 * x + 1e-9, paires = std::floor(deux), p = deux - paires;
        const bool second = p >= swing;
        const double u = second ? (p - swing) / (1 - swing) : p / swing;
        const int rang = (static_cast<int>(paires - 8 * std::floor(paires / 8)) * 2 + (second ? 1 : 0)) & (PAS_MOTIF - 1);
        return ((motif >> rang) & 1u) != 0 && u < largeur;
    }

    static constexpr int N_VITESSE = ports::effet(reg::id::hachoir_vitesse), N_MOTIF = ports::effet(reg::id::hachoir_motif),
                         N_PROFONDEUR = ports::effet(reg::id::hachoir_profondeur), N_LARGEUR = ports::effet(reg::id::hachoir_largeur),
                         N_LISSAGE = ports::effet(reg::id::hachoir_lissage), N_SWING = ports::effet(reg::id::hachoir_swing),
                         N_STEREO = ports::effet(reg::id::hachoir_stereo), N_SYNCHRO = ports::effet(reg::id::hachoir_synchro),
                         N_DIVISION = ports::effet(reg::id::hachoir_division);

    double par_ms_ = 48, pas_ = 0;
    Pente creux_;
    Horloge horloge_;
    dynamique::Volet volets_[2];
};

const fabrique::Inscription inscription(reg::code_module::hachoir, +[]() -> std::unique_ptr<Effet> { return std::make_unique<Hachoir>(); });

}  // namespace

}  // namespace atelier::effets::mouvement
