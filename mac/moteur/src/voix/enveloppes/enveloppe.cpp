// TakoTakt Atelier : les trois enveloppes d'une voix (env_ampli, env_filtre, env_mod).
//
// Délai, attaque, palier, déclin, maintien, relâche ; la courbe de l'attaque et celle des descentes ; la
// boucle ; la longueur du son (longueur.h), qui multiplie le déclin et la relâche des deux premières. Une étape
// finit entre deux trames : ce qui déborde commence la suivante, et aucune durée n'est arrondie. Le mode d'emploi,
// et ce qui répond à la DS : LISEZMOI.md.
#include <algorithm>
#include <cmath>

#include "noyau/modules.h"
#include "noyau/ports.h"
#include "voix/modulation/courbe.h"

namespace atelier::voix {

namespace {

// Aucune pente ne dure moins : à 0 ms, un volume qui saute claquerait à chaque note.
constexpr double PENTE_MIN_MS = 0.25;
// Le maintien suit son réglage, mais un verrou le fait sauter : il met alors 5 ms à y aller.
constexpr double MAINTIEN_MS = 5;

class Enveloppe : public SourceModulation {
public:
    explicit Enveloppe(std::uint8_t numero) {
        const std::uint16_t module = numero == reg::source::env_ampli ? reg::code_module::env_ampli
                                     : numero == reg::source::env_filtre ? reg::code_module::env_filtre : reg::code_module::env_mod;
        // Les trois modules ont les mêmes réglages : celui de l'ampli donne leurs « n ».
        auto port = [module](std::uint16_t id) { return ports::piste(static_cast<std::uint16_t>(module * 256 + (id & 255))); };
        p_delai_ = port(reg::id::env_ampli_delai);
        p_attaque_ = port(reg::id::env_ampli_attaque);
        p_palier_ = port(reg::id::env_ampli_palier);
        p_declin_ = port(reg::id::env_ampli_declin);
        p_maintien_ = port(reg::id::env_ampli_maintien);
        p_relache_ = port(reg::id::env_ampli_relache);
        p_courbe_ = port(reg::id::env_ampli_courbe);
        p_courbe_attaque_ = port(reg::id::env_ampli_courbe_attaque);
        p_boucle_ = port(reg::id::env_ampli_boucle);
        // Celle de la modulation ne dit pas combien de temps on entend le son : elle garde ses durées.
        p_longueur_ = numero == reg::source::env_mod ? -1 : ports::piste(reg::id::ampli_longueur);
    }

    void preparer(const Contexte& ctx) override {
        par_ms_ = ctx.frequence * 0.001;
        etape_ = Etape::finie;
        valeur_ = 0;
        neuve_ = true;
    }

    void attaquer(const DebutNote& note) noexcept [[clang::nonblocking]] override {
        if (note.liee) return;
        // Une note reprise repart de la valeur où elle en est : pas de saut, donc pas de clic.
        if (!note.reprise) {
            valeur_ = 0;
            neuve_ = true;
        }
        depart_ = 0;
        entrer(Etape::delai);
        rejointe_ = true;
    }

    void relacher() noexcept [[clang::nonblocking]] override {
        if (etape_ == Etape::finie) return;
        depart_ = valeur_;
        entrer(valeur_ > 0 ? Etape::relache : Etape::finie);
    }

    void rendre(const Lot& lot, double* sortie) noexcept [[clang::nonblocking]] override {
        const double pas_maintien = 1 / (MAINTIEN_MS * par_ms_);
        if (p_longueur_ >= 0) longueur_ = lot.r[p_longueur_][0];
        for (int i = 0; i < lot.n; i++) {
            const double vise = 0.01 * lot.r[p_maintien_][i];
            if (neuve_) {
                maintien_ = vise;
                neuve_ = false;
            } else if (maintien_ != vise) {
                maintien_ += std::clamp(vise - maintien_, -pas_maintien, pas_maintien);
            }
            avancer(lot, i);
            sortie[i] = valeur_;
        }
    }

    bool finie() const noexcept [[clang::nonblocking]] override { return etape_ == Etape::finie; }

    OuEnveloppe ou_en_est_elle() const noexcept [[clang::nonblocking]] override {
        switch (etape_) {
            case Etape::delai: return {1, part_attendue(), valeur_};
            case Etape::attaque: return {2, std::min(u_, 1.0), valeur_};
            case Etape::palier: return {3, part_attendue(), valeur_};
            case Etape::declin: return {4, std::min(u_, 1.0), valeur_};
            case Etape::maintien: return {5, 0, valeur_};
            case Etape::relache: return {6, std::min(u_, 1.0), valeur_};
            case Etape::finie: break;
        }
        return {};
    }

private:
    enum class Etape : std::uint8_t { delai, attaque, palier, declin, maintien, relache, finie };

    void entrer(Etape e) noexcept [[clang::nonblocking]] {
        etape_ = e;
        temps_ = u_ = 0;
        reprendre_ = true;
        rejointe_ = false;
    }

    // Une trame de plus. Plusieurs étapes peuvent y finir ; une boucle ne tourne pas sans fin, puisque
    // l'attaque et le déclin durent chacun au moins PENTE_MIN_MS.
    void avancer(const Lot& lot, int i) noexcept [[clang::nonblocking]] {
        double dt = 1;          // ce qui reste de la trame
        for (;;) {
            switch (etape_) {
                case Etape::delai:
                case Etape::palier: {
                    const bool delai = etape_ == Etape::delai;
                    const double duree = lot.r[delai ? p_delai_ : p_palier_][i] * par_ms_;
                    duree_ = duree;
                    temps_ += dt;
                    if (temps_ < duree) return;
                    dt = std::min(dt, temps_ - duree);
                    if (delai) {
                        const bool rejointe = rejointe_;
                        entrer(Etape::attaque);
                        rejointe_ = rejointe;
                    } else {
                        entrer(Etape::declin);
                    }
                    break;
                }
                case Etape::attaque: {
                    const double raideur = modulation::RAIDEUR * 0.01 * lot.r[p_courbe_attaque_][i];
                    if (rejointe_) {
                        // La première attaque d'une note : elle prend sa courbe là où est la valeur.
                        u_ = valeur_ <= 0 ? 0 : (valeur_ >= 1 ? 1 : modulation::chemin_inverse(valeur_, raideur));
                        rejointe_ = false;
                    }
                    if (!descendre(lot.r[p_attaque_][i], raideur, dt)) {
                        valeur_ = depart_ + (1 - depart_) * w_;
                        return;
                    }
                    valeur_ = 1;
                    entrer(Etape::palier);
                    break;
                }
                case Etape::declin:
                    // Dans une boucle, le déclin est une part du tour : l'allonger ralentirait un rythme.
                    if (!descendre(lot.r[p_declin_][i] * (lot.r[p_boucle_][i] < 0.5 ? longueur_ : 1), raideur_descente(lot, i), dt)) {
                        valeur_ = 1 + (maintien_ - 1) * w_;
                        return;
                    }
                    entrer(Etape::maintien);
                    break;
                case Etape::maintien:
                    valeur_ = maintien_;
                    if (lot.r[p_boucle_][i] < 0.5) return;
                    // La boucle : de nouveau l'attaque, du maintien jusqu'en haut, dans toute sa durée.
                    depart_ = maintien_;
                    entrer(Etape::attaque);
                    break;
                case Etape::relache:
                    if (!descendre(lot.r[p_relache_][i] * longueur_, raideur_descente(lot, i), dt)) {
                        valeur_ = depart_ * (1 - w_);
                        return;
                    }
                    entrer(Etape::finie);
                    break;
                case Etape::finie: valeur_ = 0; return;
            }
        }
    }

    // Dans un délai, un palier.
    double part_attendue() const noexcept [[clang::nonblocking]] { return duree_ > 0 ? std::min(temps_ / duree_, 1.0) : 0; }

    double raideur_descente(const Lot& lot, int i) const noexcept [[clang::nonblocking]] {
        return modulation::RAIDEUR * (1 - 0.01 * lot.r[p_courbe_][i]);
    }

    // Avance le segment en cours de dt trames : w_ est son chemin fait (modulation::chemin). Vrai : il est
    // fini, et dt vaut ce qui déborde. L'exponentielle avance par une multiplication tant que ses
    // réglages ne bougent pas : juste à 10⁻¹⁰ au bout de dix secondes.
    bool descendre(double ms, double raideur, double& dt) noexcept [[clang::nonblocking]] {
        if (reprendre_ || ms != ms_ || raideur != raideur_) {
            reprendre_ = false;
            ms_ = ms;
            raideur_ = raideur;
            trames_ = std::max(PENTE_MIN_MS, ms) * par_ms_;
            du_ = 1 / trames_;
            droite_ = std::fabs(raideur) < modulation::RAIDEUR_MIN;
            if (!droite_) {
                reste_ = std::exp(-raideur * u_);
                par_trame_ = std::exp(-raideur * du_);
                echelle_ = -1 / std::expm1(-raideur);
            }
        }
        u_ += du_ * dt;
        if (u_ >= 1) {
            dt = std::min(dt, (u_ - 1) * trames_);
            return true;
        }
        if (droite_) {
            w_ = u_;
        } else {
            reste_ *= dt == 1 ? par_trame_ : std::exp(-raideur * du_ * dt);
            w_ = (1 - reste_) * echelle_;
        }
        return false;
    }

    int p_delai_, p_attaque_, p_palier_, p_declin_, p_maintien_, p_relache_, p_courbe_, p_courbe_attaque_, p_boucle_, p_longueur_;
    double par_ms_ = 48;
    double longueur_ = 1;           // ampli.longueur : ce que valent de fois le déclin et la relâche, pendant ce lot
    Etape etape_ = Etape::finie;
    bool neuve_ = true;             // le maintien prend son réglage d'un coup
    bool rejointe_ = false;         // l'attaque qui vient part de la valeur en cours
    double valeur_ = 0, depart_ = 0, maintien_ = 0;
    double temps_ = 0, duree_ = 0;  // trames passées dans un délai, un palier ; et ce qu'il dure
    // Le segment en cours.
    double u_ = 0, w_ = 0;
    double ms_ = 0, raideur_ = 0, trames_ = 1, du_ = 1;
    double reste_ = 1, par_trame_ = 1, echelle_ = 1;
    bool droite_ = true, reprendre_ = true;
};

std::unique_ptr<SourceModulation> faire(std::uint8_t numero) { return std::make_unique<Enveloppe>(numero); }

const fabrique::Inscription ampli(fabrique::VRAI, reg::source::env_ampli, fabrique::Niveau::voix, faire);
const fabrique::Inscription filtre(fabrique::VRAI, reg::source::env_filtre, fabrique::Niveau::voix, faire);
const fabrique::Inscription mod(fabrique::VRAI, reg::source::env_mod, fabrique::Niveau::voix, faire);

}  // namespace

}  // namespace atelier::voix
