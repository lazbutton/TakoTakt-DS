// TakoTakt Atelier : Rumble (voir grondement.h). La loi est celle de la maquette (outils/maquettes_batterie/son.js, au mot
// « grondement ») ; sa salle, faite là de bruit qui s'éteint, est ici un réseau de seize retards.
#include "batterie/grondement.h"

#include <algorithm>
#include <cmath>
#include <numbers>

namespace atelier::batterie {

namespace {

constexpr double PI = std::numbers::pi;
// Les retards de la salle, en secondes : de dix à quarante-cinq mètres, sans rapport simple entre eux. Leur somme (1,3 s)
// donne plus d'un mode par hertz : aucune note du kick n'y sonne plus fort qu'une autre.
constexpr double RETARDS[16] = {0.0311, 0.0367, 0.0419, 0.0473, 0.0533, 0.0593, 0.0653, 0.0719, 0.0787, 0.0853, 0.0919, 0.0991, 0.1063, 0.1129, 0.1213, 0.1297};
// Le filtre qui descend à la fréquence de la salle, puis celui qui en remonte : six pôles à 500 Hz. Ce qui se replierait
// dans le grave, à 2 700 Hz et plus, y perd 87 dB.
constexpr double PORTE_HZ = 500;
// Ce que la salle rend plus fort que ce qui y entre, la saturation (celle de la maquette) et le niveau à fond : la moitié de
// la pleine échelle, un peu sous un kick.
constexpr double SALLE = 5, POUSSE = 3.2, PLEIN_GRONDEMENT = 0.5;
// La baisse : elle plonge en 4 ms, tient un pas et un dixième, revient en trois quarts de pas (des constantes de temps).
constexpr double PLONGE_S = 0.004, TIENT_PAS = 1.1, REVIENT_PAS = 0.75;

}  // namespace

void Grondement::PasseBas::regler(double hz, double q, double frequence) noexcept [[clang::nonblocking]] {
    const double g = std::tan(PI * std::min(hz / frequence, 0.45)), k = 1 / q;
    a1 = 1 / (1 + g * (g + k));
    a2 = g * a1;
    a3 = g * a2;
}

void Grondement::preparer(const Contexte& ctx) {
    frequence_ = ctx.frequence;
    part_ = std::max(1, static_cast<int>(std::lround(ctx.frequence / 3000)));
    basse_ = ctx.frequence / part_;
    // Les Q d'un Butterworth de six pôles.
    constexpr double Q[ETAGES] = {0.5176380902050415, 0.7071067811865476, 1.931851652578137};
    for (int e = 0; e < ETAGES; e++) {
        avant_[e].regler(PORTE_HZ, Q[e], frequence_);
        apres_[e].regler(PORTE_HZ, Q[e], frequence_);
    }
    int place = 0;
    for (int l = 0; l < LIGNES; l++) {
        debut_[l] = place;
        longueur_[l] = std::max(1, static_cast<int>(std::lround(RETARDS[l] * basse_)));
        place += longueur_[l];
    }
    memoire_.assign(static_cast<std::size_t>(place), 0.0);
    repos_ = 2 * longueur_[LIGNES - 1];
    k_haut_ = 1 - std::exp(-2 * PI * 25 / basse_);
    k_creuse_ = 1 - std::exp(-1 / (PLONGE_S * frequence_));
    duree_vue_ = coupure_vue_ = -1;
    vider();
}

void Grondement::vider() noexcept [[clang::nonblocking]] {
    std::fill(memoire_.begin(), memoire_.end(), 0.0);
    std::fill_n(tete_, LIGNES, 0);
    for (PasseBas* l : {avant_, apres_})
        for (int e = 0; e < ETAGES; e++) l[e].ic1 = l[e].ic2 = 0;
    for (PasseBas& b : bas_) b.ic1 = b.ic2 = 0;
    haut_ = de_ = vers_ = creuse_ = reste_ = 0;
    phase_ = calme_ = 0;
    attente_ = -1;
    sonne_ = false;
}

// Une trame de la salle : seize retards qui se rendent les uns aux autres (une matrice de Hadamard : rien ne s'y perd que
// ce que « duree » en ôte). Son énergie ne dépend pas de sa durée.
double Grondement::salle(double x, double duree_ms) noexcept [[clang::nonblocking]] {
    if (duree_ms != duree_vue_) {
        duree_vue_ = duree_ms;
        double g2 = 0;
        for (int l = 0; l < LIGNES; l++) {
            retour_[l] = std::pow(10.0, -3000.0 * longueur_[l] / (std::max(duree_ms, 1.0) * basse_));
            g2 += retour_[l] * retour_[l] / LIGNES;
        }
        force_ = SALLE * std::sqrt(LIGNES * (1 - g2));
    }
    double s[LIGNES], y = 0;
    for (int l = 0; l < LIGNES; l++) {
        s[l] = memoire_[static_cast<std::size_t>(debut_[l] + tete_[l])];
        // Les signes de la sortie ne sont ceux d'aucune ligne de la matrice, ni ceux de l'entrée.
        y += ((0x6A35 >> l & 1) != 0 ? 0.25 : -0.25) * s[l];
        s[l] *= 0.25 * retour_[l];
    }
    for (int pas = 1; pas < LIGNES; pas *= 2)
        for (int a = 0; a < LIGNES; a += 2 * pas)
            for (int l = a; l < a + pas; l++) {
                const double p = s[l], q = s[l + pas];
                s[l] = p + q;
                s[l + pas] = p - q;
            }
    for (int l = 0; l < LIGNES; l++) {
        memoire_[static_cast<std::size_t>(debut_[l] + tete_[l])] = s[l] + ((0x1D8B >> l & 1) != 0 ? 0.25 : -0.25) * x;
        if (++tete_[l] >= longueur_[l]) tete_[l] = 0;
    }
    return force_ * y;
}

void Grondement::rendre(const Lot& lot, const Reglages& r, const double* kick, double* gauche, double* droite) noexcept [[clang::nonblocking]] {
    // Un pas du morceau : la double-croche.
    const double pas = 15 / std::max(lot.ctx->tempo, 1.0) * frequence_, k_revient = 1 - std::exp(-1 / (REVIENT_PAS * pas));
    const double course = PLEIN_GRONDEMENT / std::tanh(POUSSE);
    for (int i = 0; i < lot.n; i++) {
        double x = kick[i];
        for (PasseBas& f : avant_) x = f.passer(x);
        if (phase_ == 0) {
            if (r.coupure[i] != coupure_vue_) {
                coupure_vue_ = r.coupure[i];
                // Les deux passe-bas de la maquette, 105 et 120 Hz pour une coupure de 95.
                bas_[0].regler(coupure_vue_ * 105 / 95, 1.12, basse_);
                bas_[1].regler(coupure_vue_ * 120 / 95, 1.12, basse_);
            }
            double y = salle(x, r.duree[i]);
            const bool rien = std::fabs(y) < 1e-6 && std::fabs(x) < 1e-6;
            calme_ = rien ? std::min(calme_ + 1, repos_) : 0;
            for (PasseBas& f : bas_) y = f.passer(y);
            haut_ += k_haut_ * (y - haut_);
            y -= haut_;
            const double q = 0.01 * r.quantite[i];
            de_ = vers_;
            vers_ = course * std::tanh(POUSSE * q * std::sqrt(q) * y);
        }
        double y = de_ + (vers_ - de_) * phase_ / part_;
        if (++phase_ >= part_) phase_ = 0;
        for (PasseBas& f : apres_) y = f.passer(y);
        if (attente_ >= 0 && attente_-- == 0) reste_ = TIENT_PAS * pas;
        if (reste_ > 0) {
            reste_ -= 1;
            creuse_ += k_creuse_ * (1 - creuse_);
        } else {
            creuse_ -= k_revient * creuse_;
        }
        y *= 1 - 0.01 * r.creux[i] * creuse_;
        gauche[i] += y;
        droite[i] += y;
    }
    // À 0, ce qui restait dans la salle ne reviendra pas : elle se vide dès que son dernier son est sorti. Sinon, elle
    // s'arrête quand elle s'est tue assez longtemps pour que rien n'en revienne.
    sonne_ = calme_ < repos_;
    if (r.quantite[lot.n - 1] <= 0 && de_ == 0 && vers_ == 0 && std::fabs(apres_[ETAGES - 1].ic2) < 1e-7 && std::fabs(apres_[ETAGES - 1].ic1) < 1e-7) sonne_ = false;
    if (!sonne_) vider();
}

}  // namespace atelier::batterie
