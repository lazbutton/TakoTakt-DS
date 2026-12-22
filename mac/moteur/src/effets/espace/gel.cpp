// TakoTakt Atelier : le Gel. Quand on gèle, le son du moment est retenu et tenu sans fin ; quand on dégèle, il
// s'en va. Le mode d'emploi et les mesures : LISEZMOI.md.
//
//   - ce qui est tenu : les derniers instants avant le gel (deux fois la « taille »), relus par des grains
//     (nuage.h) ;
//   - sans diffusion, c'est une boucle de la longueur dite, dont le raccord ne s'entend pas (deux grains qui
//     se relaient) ; avec, des grains pris au hasard dans le son retenu s'y ajoutent puis la remplacent :
//     plus de boucle qu'on reconnaît, une nappe ;
//   - tant qu'il n'est pas gelé, le son traité est le son d'entrée : le mélange ne change rien. Gelé, le son
//     traité est le son tenu seul : à 100 % de mélange il remplace le son d'entrée, à 50 % il s'y ajoute.
#include <algorithm>
#include <cmath>
#include <cstdint>
#include <memory>

#include "effets/couleur/filtres.h"
#include "effets/espace/nuage.h"
#include "effets/espace/queues.h"
#include "noyau/modules.h"
#include "noyau/outils.h"
#include "noyau/ports.h"

namespace atelier::effets::espace {

namespace {

constexpr double TAMPON_S = 5;
constexpr double NUAGE_PAR_BOUCLE = 8;      // des grains du nuage naissent huit fois plus souvent que ceux de la boucle
constexpr double NUAGE_NIVEAU = 0.44;       // une douzaine à la fois : leur somme vaut la boucle, et ne bat pas
constexpr double DESACCORD_CENTS = 6;       // ce que la diffusion désaccorde chaque grain du nuage, au plus

class Gel : public Effet {
public:
    void preparer(const Contexte& ctx) override {
        f_ = ctx.frequence;
        graine_ = ctx.graine;
        nuage_.preparer(f_, TAMPON_S);
        coupe_haut_.preparer(f_, couleur::Coupe::Sens::haut, 20000);
        vider();
    }
    void vider() noexcept [[clang::nonblocking]] override {
        nuage_.vider();
        coupe_haut_.vider();
        niveau_ = 0;
        pris_ = false;
        hauteur_vue_ = 1e9;
        neuf_ = true;
    }

    void traiter(const Lot& lot, double* gauche, double* droite) noexcept [[clang::nonblocking]] override {
        const int n = lot.n;
        const double* geler = lot.r[N_GELER];
        const double* taille = lot.r[N_TAILLE];
        const double* fondu = lot.r[N_FONDU];
        const double* diffusion = lot.r[N_DIFFUSION];
        const double* hauteur = lot.r[N_HAUTEUR];
        const double* largeur = lot.r[N_LARGEUR];
        if (neuf_) {
            hasard_.semer(graine_de(graine_, reg::code_module::gel, static_cast<std::uint64_t>(lot.tranche)));
            // Posé déjà gelé (un projet qu'on rouvre) : il n'a rien à tenir, et le dit par du silence.
            neuf_ = false;
        }
        double tenu_g[LOT_MAX], tenu_d[LOT_MAX], part[LOT_MAX];
        for (int i = 0; i < n; i++) {
            const bool veut = geler[i] >= 0.5;
            if (veut && !pris_) {
                // On gèle : le tampon s'arrête là, et les grains commencent tout de suite.
                pris_ = true;
                nuage_.geler(true);
                attente_boucle_ = attente_nuage_ = 1;
            }
            // Gelé, l'écriture finit en 5 ms puis s'arrête d'elle-même (nuage.h).
            nuage_.ecrire(paire(gauche[i], droite[i]));
            niveau_ = couleur::glisser(niveau_, veut ? 1 : 0, 1 / (std::max(queues::GEL_FONDU_MIN_S, 0.001 * fondu[i]) * f_));
            if (pris_ && !veut && niveau_ <= 0) {
                // Dégelé et parti : le tampon se remet à écouter.
                pris_ = false;
                nuage_.taire();
                nuage_.geler(false);
            }
            Paire tenu{};
            if (pris_) {
                if (hauteur[i] != hauteur_vue_) {
                    hauteur_vue_ = hauteur[i];
                    vitesse_ = std::exp2(hauteur_vue_ / 12);
                }
                const double long_ = std::max(Nuage::DUREE_MIN, 0.001 * taille[i] * f_);
                const double angle = 0.005 * couleur::PI * diffusion[i];
                // La boucle : un grain de deux fois la taille à chaque taille, toujours le même morceau, le
                // plus récent. Deux se chevauchent, l'un entre quand l'autre sort.
                attente_boucle_ -= 1;
                if (attente_boucle_ <= 0) {
                    attente_boucle_ += long_;
                    const double g = std::cos(angle);
                    if (g > 1e-3) nuage_.naitre(2 * long_ * vitesse_, vitesse_, 2 * long_, paire(g, g), true);
                }
                // Le nuage : des grains pris n'importe où dans le son retenu, un peu désaccordés, un peu de côté.
                attente_nuage_ -= 1;
                if (attente_nuage_ <= 0) {
                    attente_nuage_ += long_ / NUAGE_PAR_BOUCLE * (0.5 + hasard_.unite());
                    const double g = NUAGE_NIVEAU * std::sin(angle), d = 0.01 * diffusion[i];
                    const double v = vitesse_ * std::exp2(d * DESACCORD_CENTS * hasard_.signe() / 1200);
                    const double cote = 0.5 * d * hasard_.signe(), duree = 2 * long_ * (0.5 + 0.5 * hasard_.unite());
                    const double ou = 2 * long_ * vitesse_ * (1 + hasard_.unite());
                    if (g > 1e-3) nuage_.naitre(ou, v, duree, paire(g * std::min(1.0, 1 - cote), g * std::min(1.0, 1 + cote)), false);
                }
                tenu = nuage_.rendre();
            }
            tenu_g[i] = tenu[0];
            tenu_d[i] = tenu[1];
            part[i] = niveau_;
        }
        coupe_haut_.traiter(lot.r[N_COUPE_HAUT], tenu_g, tenu_d, n);
        for (int i = 0; i < n; i++) {
            // La largeur du son tenu : son côté, plus ou moins fort.
            const double milieu = 0.5 * (tenu_g[i] + tenu_d[i]), cote = 0.005 * largeur[i] * (tenu_g[i] - tenu_d[i]);
            gauche[i] += part[i] * (milieu + cote - gauche[i]);
            droite[i] += part[i] * (milieu - cote - droite[i]);
        }
    }

private:
    static constexpr int N_GELER = ports::effet(reg::id::gel_geler);
    static constexpr int N_TAILLE = ports::effet(reg::id::gel_taille);
    static constexpr int N_FONDU = ports::effet(reg::id::gel_fondu);
    static constexpr int N_DIFFUSION = ports::effet(reg::id::gel_diffusion);
    static constexpr int N_HAUTEUR = ports::effet(reg::id::gel_hauteur);
    static constexpr int N_COUPE_HAUT = ports::effet(reg::id::gel_coupe_haut);
    static constexpr int N_LARGEUR = ports::effet(reg::id::gel_largeur);

    double f_ = 48000;
    std::uint64_t graine_ = 0;
    Nuage nuage_;
    Hasard hasard_;
    couleur::Coupe coupe_haut_;
    double niveau_ = 0, attente_boucle_ = 0, attente_nuage_ = 0;
    double hauteur_vue_ = 1e9, vitesse_ = 1;
    bool pris_ = false, neuf_ = true;
};

const fabrique::Inscription inscription(reg::code_module::gel, +[]() -> std::unique_ptr<Effet> { return std::make_unique<Gel>(); });

}  // namespace

}  // namespace atelier::effets::espace
