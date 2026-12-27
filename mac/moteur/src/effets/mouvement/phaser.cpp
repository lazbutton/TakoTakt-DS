// TakoTakt Atelier : le Phaser. Deux à douze étages qui tournent la phase sans toucher au volume : mêlés au son
// d'entrée, ils y creusent un trou pour deux étages, qui balaie. Le mode d'emploi : LISEZMOI.md.
//
// Chaque étage est un passe-tout d'un pôle, sans retard, et la boucle du retour se résout exactement à chaque
// trame. Le centre ne saute jamais : un saut de plusieurs octaves (un pas qui verrouille la fréquence) gonflerait ce
// qui tourne dans la boucle. L'effet ne retarde rien.
#include <algorithm>
#include <cmath>
#include <iterator>
#include <memory>
#include <numbers>

#include "effets/couleur/filtres.h"
#include "effets/couleur/relais.h"
#include "effets/mouvement/horloge.h"
#include "noyau/modules.h"
#include "noyau/ports.h"
#include "voix/modulation/courbe.h"

namespace atelier::effets::mouvement {

namespace {

using couleur::paire;
using couleur::Paire;

constexpr int ETAGES[] = {2, 4, 6, 8, 12};
constexpr int ETAGES_MAX = 12;
constexpr double RETOUR_MAX = 0.96;
constexpr double REJOINT_S = 0.03;
constexpr double OCTAVES_PAR_S = 150;       // le centre et la course ne vont pas plus vite

class CheminPhaser {
public:
    struct Recette {
        int etages = 4;
        bool operator==(const Recette&) const = default;
    };
    struct Entrees {
        const double* gauche = nullptr;
        const double* droite = nullptr;
        const Paire* part = nullptr;        // G = g / (1 + g), de chaque côté, une par trame
        const double* retour = nullptr;     // de −1 à 1
    };
    void preparer(const Contexte& ctx) { chauffe_ = static_cast<int>(0.01 * ctx.frequence); }
    int chauffe() const noexcept [[clang::nonblocking]] { return chauffe_; }
    void prendre(const Recette& r) noexcept [[clang::nonblocking]] {
        etages_ = r.etages;
        for (Paire& s : s_) s = {};
    }
    void rendre(const Entrees& e, int n, double* gauche, double* droite) noexcept [[clang::nonblocking]] {
        for (int i = 0; i < n; i++) {
            // La sortie d'un étage vaut a x + c s : toute la chaîne vaut donc A x + B, et la boucle se résout.
            const Paire part = e.part[i], a = 2 * part - 1, c = 2 * (1 - part);
            Paire tout = a * a, b{};
            tout = etages_ == 2 ? tout : (etages_ == 4 ? tout * tout : (etages_ == 6 ? tout * tout * tout : tout * tout * tout * tout));
            if (etages_ == 12) tout = tout * a * a * a * a;
            for (int k = 0; k < etages_; k++) b = a * b + c * s_[k];
            const double retour = e.retour[i];
            Paire y = (paire(e.gauche[i], e.droite[i]) + retour * b) / (1 - retour * tout);
            for (int k = 0; k < etages_; k++) {
                const Paire v = part * (y - s_[k]), bas = v + s_[k];
                s_[k] = bas + v;
                y = 2 * bas - y;
            }
            const double sortie = std::sqrt(1 - retour * retour);
            gauche[i] = sortie * y[0];
            droite[i] = sortie * y[1];
        }
        for (int k = 0; k < etages_; k++) couleur::purger(s_[k]);
    }

private:
    int etages_ = 4, chauffe_ = 480;
    Paire s_[ETAGES_MAX] = {};
};

class Phaser : public Effet {
public:
    void preparer(const Contexte& ctx) override {
        relais_.preparer(ctx);
        inv_ = 1 / ctx.frequence;
        pas_ = pas_de(ctx.frequence, 2);
        pas_octaves_ = OCTAVES_PAR_S * inv_;
        horloge_.preparer(ctx.frequence);
        for (Rattrapage& r : rattrape_) r.preparer(REJOINT_S * ctx.frequence);
        vider();
    }
    void vider() noexcept [[clang::nonblocking]] override {
        relais_.vider();
        horloge_.vider();
        for (Rattrapage& r : rattrape_) r.vider();
        centre_.vider();
        course_.vider();
        retour_.vider();
    }

    void traiter(const Lot& lot, double* gauche, double* droite) noexcept [[clang::nonblocking]] override {
        const int n = lot.n;
        const double* const* r = lot.r;
        double x[LOT_MAX], retour[LOT_MAX];
        Paire part[LOT_MAX];
        const bool saute = horloge_.avancer(lot, N_VITESSE, N_SYNCHRO, N_DIVISION, x);
        for (int i = 0; i < n; i++) {
            if (r[N_FREQUENCE][i] != hz_) {
                hz_ = r[N_FREQUENCE][i];
                octave_ = std::log2(hz_);
            }
            retour[i] = RETOUR_MAX * retour_.vers(0.01 * r[N_RETOUR][i], pas_);
            const double centre = centre_.vers(octave_, pas_octaves_), octaves = course_.vers(0.005 * r[N_PROFONDEUR][i] * r[N_LARGEUR][i], pas_octaves_);
            const double ecart = 0.005 * r[N_STEREO][i];
            const double g = rattrape_[0].passer(modulation::sinus_tour(fraction(x[i])), i == 0 && saute);
            const double d = rattrape_[1].passer(modulation::sinus_tour(fraction(x[i] - ecart)), i == 0 && saute);
            const double pg = tourner(centre + octaves * g);
            part[i] = paire(pg, g == d ? pg : tourner(centre + octaves * d));
        }
        CheminPhaser::Entrees e;
        e.gauche = gauche;
        e.droite = droite;
        e.part = part;
        e.retour = retour;
        CheminPhaser::Recette recette;
        recette.etages = ETAGES[std::clamp(static_cast<int>(r[N_ETAGES][0]), 0, static_cast<int>(std::size(ETAGES)) - 1)];
        relais_.traiter(recette, e, n, gauche, droite);
    }

private:
    // Le coefficient d'un étage dont la phase a fait un quart de tour à cette fréquence (en octaves au-dessus de 1 Hz).
    double tourner(double octaves) const noexcept [[clang::nonblocking]] {
        const double g = std::tan(std::numbers::pi * std::clamp(std::exp2(octaves) * inv_, 1e-4, 0.45));
        return g / (1 + g);
    }

    static constexpr int N_ETAGES = ports::effet(reg::id::phaser_etages), N_VITESSE = ports::effet(reg::id::phaser_vitesse),
                         N_PROFONDEUR = ports::effet(reg::id::phaser_profondeur), N_FREQUENCE = ports::effet(reg::id::phaser_frequence),
                         N_RETOUR = ports::effet(reg::id::phaser_retour), N_STEREO = ports::effet(reg::id::phaser_stereo),
                         N_LARGEUR = ports::effet(reg::id::phaser_largeur), N_SYNCHRO = ports::effet(reg::id::phaser_synchro),
                         N_DIVISION = ports::effet(reg::id::phaser_division);

    couleur::Relais<CheminPhaser> relais_;
    double inv_ = 1.0 / 48000, pas_ = 0, pas_octaves_ = 0;
    Horloge horloge_;
    Rattrapage rattrape_[2];
    Pente centre_, course_, retour_;
    double hz_ = -1, octave_ = 0;
};

const fabrique::Inscription inscription(reg::code_module::phaser, +[]() -> std::unique_ptr<Effet> { return std::make_unique<Phaser>(); });

}  // namespace

}  // namespace atelier::effets::mouvement
