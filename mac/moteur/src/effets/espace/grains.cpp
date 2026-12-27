// TakoTakt Atelier : les Grains. Le son des dernières secondes, relu par petits morceaux : plus haut, plus bas,
// à l'envers, épars ou serrés (nuage.h). Le mode d'emploi et les mesures : LISEZMOI.md.
//
//   - densité : tant de grains par seconde, à intervalles réguliers (l'écart les dérègle) ;
//   - position : d'où ils partent, de « tout de suite » à deux secondes en arrière ; l'écart y ajoute jusqu'à
//     une seconde de hasard, et place chaque grain à gauche ou à droite ;
//   - hauteur et sens : la vitesse à laquelle chaque grain relit son morceau ;
//   - geler : le tampon ne se renouvelle plus, les grains y tournent sans fin.
#include <algorithm>
#include <cmath>
#include <cstdint>
#include <memory>

#include "effets/espace/nuage.h"
#include "effets/espace/queues.h"
#include "noyau/modules.h"
#include "noyau/outils.h"
#include "noyau/ports.h"

namespace atelier::effets::espace {

namespace {

constexpr double TAMPON_S = 5;
constexpr double AUDIBLE = 1e-7;        // −140 dB : le seuil sous lequel la chaîne croit un son fini
enum { AVANT, ARRIERE, HASARD };

class Grains : public Effet {
public:
    void preparer(const Contexte& ctx) override {
        f_ = ctx.frequence;
        graine_ = ctx.graine;
        nuage_.preparer(f_, TAMPON_S);
        tampon_ = static_cast<int>(TAMPON_S * f_);
        vider();
    }
    void vider() noexcept [[clang::nonblocking]] override {
        nuage_.vider();
        attente_ = 1;       // le premier grain naît à la première trame, les suivants à intervalles exacts
        hauteur_vue_ = 1e9;
        neuf_ = true;
        muet_ = tampon_;
        gele_ = false;
    }
    // Gelés sur un tampon où il y a du son, des grains courts et rares peuvent se taire bien plus de huit
    // secondes avant d'en retrouver : ils ne s'arrêtent jamais d'eux-mêmes, et la chaîne ne doit pas les
    // croire éteints. Gelés sur du silence, ou pas gelés (le dernier grain finit en quatre secondes), rien de plus.
    double silence_s() const noexcept [[clang::nonblocking]] override { return gele_ && muet_ < tampon_ ? queues::SANS_FIN : Effet::silence_s(); }

    void traiter(const Lot& lot, double* gauche, double* droite) noexcept [[clang::nonblocking]] override {
        const double* taille = lot.r[N_TAILLE];
        const double* densite = lot.r[N_DENSITE];
        const double* position = lot.r[N_POSITION];
        const double* ecart = lot.r[N_ECART];
        const double* hauteur = lot.r[N_HAUTEUR];
        const double* sens = lot.r[N_SENS];
        const double* geler = lot.r[N_GELER];
        if (neuf_) {
            // Le même hasard à chaque départ, un autre pour chaque tranche.
            hasard_.semer(graine_de(graine_, reg::code_module::grains, static_cast<std::uint64_t>(lot.tranche)));
            neuf_ = false;
        }
        for (int i = 0; i < lot.n; i++) {
            gele_ = geler[i] >= 0.5;
            // Ce que le tampon garde : depuis combien de trames rien d'audible n'y est entré.
            if (!gele_) muet_ = std::fabs(gauche[i]) > AUDIBLE || std::fabs(droite[i]) > AUDIBLE ? 0 : std::min(muet_ + 1, tampon_);
            nuage_.geler(gele_);
            nuage_.ecrire(paire(gauche[i], droite[i]));
            attente_ -= 1;
            while (attente_ <= 0) {
                const double e = 0.01 * ecart[i];
                // L'intervalle : régulier, puis de plus en plus déréglé avec l'écart (de moitié au plus).
                attente_ += std::max(1.0, f_ / densite[i] * (1 + e * (hasard_.unite() - 0.5)));
                if (hauteur[i] != hauteur_vue_) {
                    hauteur_vue_ = hauteur[i];
                    vitesse_ = std::exp2(hauteur_vue_ / 12);
                }
                const int s = static_cast<int>(sens[i]);
                const bool envers = s == ARRIERE || (s == HASARD && hasard_.unite() < 0.5);
                const double duree = 0.001 * taille[i] * f_;
                const double retard = (0.01 * position[i] * queues::GRAINS_POSITION_S + e * hasard_.unite() * queues::GRAINS_ECART_S) * f_;
                const double cote = e * hasard_.signe();
                // Beaucoup de grains à la fois : chacun compte moins, le volume reste celui du son.
                const double ensemble = densite[i] * 0.001 * taille[i];
                const double volume = ensemble <= 2 ? 1 : std::sqrt(2 / ensemble);
                nuage_.naitre(retard, envers ? -vitesse_ : vitesse_, duree, paire(volume * std::min(1.0, 1 - cote), volume * std::min(1.0, 1 + cote)), true);
            }
            const Paire y = nuage_.rendre();
            gauche[i] = y[0];
            droite[i] = y[1];
        }
    }

private:
    static constexpr int N_TAILLE = ports::effet(reg::id::grains_taille);
    static constexpr int N_DENSITE = ports::effet(reg::id::grains_densite);
    static constexpr int N_POSITION = ports::effet(reg::id::grains_position);
    static constexpr int N_ECART = ports::effet(reg::id::grains_ecart);
    static constexpr int N_HAUTEUR = ports::effet(reg::id::grains_hauteur);
    static constexpr int N_SENS = ports::effet(reg::id::grains_sens);
    static constexpr int N_GELER = ports::effet(reg::id::grains_geler);

    double f_ = 48000;
    std::uint64_t graine_ = 0;
    Nuage nuage_;
    Hasard hasard_;
    double attente_ = 0, hauteur_vue_ = 1e9, vitesse_ = 1;
    bool neuf_ = true;
    int tampon_ = 0, muet_ = 0;         // les trames du tampon ; celles de silence qu'il a reçues en dernier
    bool gele_ = false;
};

const fabrique::Inscription inscription(reg::code_module::grains, +[]() -> std::unique_ptr<Effet> { return std::make_unique<Grains>(); });

}  // namespace

}  // namespace atelier::effets::espace
