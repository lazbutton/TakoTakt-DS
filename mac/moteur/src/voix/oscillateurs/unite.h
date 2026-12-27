// TakoTakt Atelier : une unité d'oscillateur. Un oscillateur en joue de une à sept (son unisson).
//
// Le chemin d'un échantillon :
//     la phase maîtresse (un tour par période de la note)
//  →  la torsion la déforme : la phase de l'onde, par morceaux (deformer)
//  →  l'onde : scie, carré, triangle, sinus, ou une table
//  →  le pli, si c'est la torsion choisie
// La valeur est calculée telle quelle (« naïve »), exacte à l'instant de l'échantillon. Partout où ce
// chemin saute ou casse (le tour de la phase, le coude d'une torsion, un bord de l'onde, un retour à
// zéro commandé par la synchro), un « fait » : on calcule la valeur et la pente juste avant et juste
// après, et le résidu de corrections.h remplace le saut brut par un saut sans repliement.
//
// Rien ici ne dépend de la sorte de fait : un bord d'onde, un coude, un tour passent par la même
// fonction (fait). C'est ce qui permet à toute onde de prendre toute torsion, et à la synchro, à la FM
// et à l'anneau de s'y ajouter sans cas particulier.
//
// Ce qui reste : là où la courbure de l'onde saute aussi (une table ou un sinus coupés en plein vol par
// une synchro), un repliement en 1 / rang³, que rien ne corrige. Les mesures : LISEZMOI.md.
#pragma once

#include <algorithm>
#include <cmath>
#include <cstddef>
#include <numbers>

#include "voix/oscillateurs/corrections.h"
#include "voix/oscillateurs/sinus.h"
#include "voix/oscillateurs/tables.h"

namespace atelier::voix::osc {

// Dans l'ordre des choix de « osc.onde » et de « osc.torsion ».
enum Onde : int { SCIE, CARRE, TRIANGLE, SINUS, BRUIT, TABLE, NB_ONDES };
enum Torsion : int { NON, COURBURE, PLI, SYNCHRO, MIROIR, LARGEUR, NB_TORSIONS };

inline constexpr double DEUX_PI = 2 * std::numbers::pi;
// L'avance de phase la plus grande par échantillon haut : une note au-delà (173 kHz à 384) n'a plus de sens.
inline constexpr double PAS_MAX = 0.45;

// Les bords d'une onde par tour : là où elle saute ou casse d'elle-même (aux multiples de 1 / bords).
constexpr int bords(int onde) noexcept { return onde == SCIE ? 1 : (onde == CARRE || onde == TRIANGLE ? 2 : 0); }

// ---- La torsion : la phase de l'onde d'après la phase maîtresse (de 0 à 1), en un ou deux morceaux.
//
//   Courbure : phi / (phi + k·(1 − phi)), k de 1 à 1/8. L'onde est serrée vers son début.
//   Pli      : la phase n'est pas touchée ; c'est la valeur qui passe par un sinus (voir jouer).
//   Synchro  : r·phi, r de 1 à 8. L'onde est relue r fois plus vite et repart à chaque tour.
//   Miroir   : phi jusqu'à s, puis à reculons (2s − phi) ; s de 1 à 1/2. À fond, l'onde va et revient.
//   Largeur  : la première moitié de l'onde dure w, la seconde 1 − w ; w de 1/2 à 5 %. C'est la largeur
//              du carré de la DS.
// « par » est k, r, s, w, ou l'angle du pli.
constexpr int morceaux(int torsion) noexcept { return torsion == MIROIR || torsion == LARGEUR ? 2 : 1; }

inline double fin_morceau(int torsion, int morceau, double par) noexcept [[clang::nonblocking]] {
    return morceau == 0 && (torsion == MIROIR || torsion == LARGEUR) ? par : 1.0;
}

inline double deformer(int torsion, int morceau, double phi, double par) noexcept [[clang::nonblocking]] {
    switch (torsion) {
        case COURBURE: return phi / (phi + par * (1 - phi));
        case SYNCHRO: return par * phi;
        case MIROIR: return morceau == 0 ? phi : 2 * par - phi;
        case LARGEUR: return morceau == 0 ? phi * (0.5 / par) : 0.5 + (phi - par) * (0.5 / (1 - par));
        default: return phi;
    }
}

// L'inverse : la phase maîtresse où la phase de l'onde vaut psi, dans ce morceau.
inline double inverser(int torsion, int morceau, double psi, double par) noexcept [[clang::nonblocking]] {
    switch (torsion) {
        case COURBURE: return par * psi / (1 - psi + par * psi);
        case SYNCHRO: return psi / par;
        case MIROIR: return morceau == 0 ? psi : 2 * par - psi;
        case LARGEUR: return morceau == 0 ? 2 * par * psi : par + (psi - 0.5) * 2 * (1 - par);
        default: return psi;
    }
}

// La pente de la déformation : les tours d'onde par tour de phase maîtresse.
inline double pente(int torsion, int morceau, double phi, double par) noexcept [[clang::nonblocking]] {
    switch (torsion) {
        case COURBURE: {
            const double d = phi + par * (1 - phi);
            return par / (d * d);
        }
        case SYNCHRO: return par;
        case MIROIR: return morceau == 0 ? 1.0 : -1.0;
        case LARGEUR: return morceau == 0 ? 0.5 / par : 0.5 / (1 - par);
        default: return 1.0;
    }
}

// De combien la torsion élargit le spectre dans ce morceau : la table s'y lit à l'étage d'une note autant
// de fois plus haute (ou plus basse : la moitié lente de la largeur a droit à plus d'harmoniques). La
// courbure presse le début du cycle jusqu'à 1 / k : c'est lui qui compte, la fin en sort plus sourde.
inline double elargit(int torsion, int morceau, double par) noexcept [[clang::nonblocking]] {
    switch (torsion) {
        case COURBURE: return 1 / par;
        case PLI: return 0.5 * (1 + par);
        case SYNCHRO: return par;
        case LARGEUR: return morceau == 0 ? 0.5 / par : 0.5 / (1 - par);
        default: return 1.0;
    }
}

// Le pli : la valeur v devient sin(angle·v), ramené à la crête 1 tant que l'angle n'atteint pas le quart
// de tour (sin(angle·v) / sin(angle) : à zéro, rien ne change). L'angle va de 0 à 4π.
inline double norme_du_pli(double angle) noexcept [[clang::nonblocking]] {
    return angle < 0.5 * std::numbers::pi ? 1 / sin_tour(angle * (1 / DEUX_PI)) : 1.0;
}

// ---- Un fait d'une unité, gardé pour ce qui la combine à une autre (la FM, l'anneau) : à l'échantillon
// j, « tau » échantillon plus tôt, sa valeur et sa pente (par échantillon) juste avant et juste après.
struct Fait {
    int j = 0;
    double tau = 0;
    double avant = 0, apres = 0, pente_avant = 0, pente_apres = 0;
};
struct Faits {
    static constexpr int MAX = 96;
    int nombre = 0;
    Fait f[MAX];
};

// ---- L'état d'une unité.
struct Unite {
    double phase = 0;           // maîtresse, de 0 à 1
    double psi = 0;             // la phase de l'onde au dernier échantillon
    long long cellule = 0;      // entre quels bords de l'onde elle est : de cellule / bords à (cellule + 1) / bords
    int morceau = 0;
    int onde = -1, torsion = -1;        // ceux du dernier lot : s'ils changent, l'état se recale
    int etage[2] = {-1, -1};    // l'étage de la table qu'elle lit, dans chaque morceau
    double pas = 0;             // l'avance de phase, les gains et la modulation de phase du dernier échantillon
    double gg = 0, gd = 0;
    double pm = 0;
    bool neuve = true;          // pas d'échantillon d'avant : ses rampes partent de leur cible
};

// (psi, cellule, morceau) d'après la phase : après une note neuve, ou quand l'onde ou la torsion changent.
inline void recaler(Unite& u, int onde, int torsion, double par) noexcept [[clang::nonblocking]] {
    u.onde = onde;
    u.torsion = torsion;
    u.morceau = morceaux(torsion) == 2 && u.phase >= fin_morceau(torsion, 0, par) ? 1 : 0;
    u.psi = deformer(torsion, u.morceau, u.phase, par);
    const int m = bords(onde);
    const double x = u.psi * m;
    u.cellule = pente(torsion, u.morceau, u.phase, par) >= 0 ? static_cast<long long>(std::floor(x)) : static_cast<long long>(std::ceil(x)) - 1;
}

// ---- Un échantillon où il se passe quelque chose : tout ce qui y vaut, pour calculer les faits.
struct Instant {
    int onde = SINUS, torsion = NON;
    double par = 0;             // le paramètre de la torsion
    double continu = 0;         // la composante continue retirée
    double pas = 0;             // l'avance de la phase maîtresse
    double pm = 0, dpm = 0;     // la modulation de phase à l'instant de l'échantillon, et sa variation
    double gg = 0, gd = 0;
    const Lecture* tables = nullptr;    // la table : une lecture par morceau
    double* wg = nullptr;       // les quatre échantillons que touche une correction, de chaque côté
    double* wd = nullptr;
    Faits* faits = nullptr;     // où garder les faits (nul : nulle part)
    int j = 0;
    double* tour = nullptr;     // où noter le tour de la phase maîtresse (pour la synchro ; nul : nulle part)
};

// La valeur de l'onde et sa pente (par tour d'onde) à la phase x, vue d'un côté : −1 en arrivant par
// en dessous, +1 en repartant vers le dessus. Le côté ne compte que sur un bord.
inline void onde_au_bord(const Instant& p, int morceau, double x, int cote, double& v, double& dv) noexcept [[clang::nonblocking]] {
    if (p.onde == TABLE) {
        const Lecture& table = p.tables[morceau];
        const double h = 0.25 / table.longueur;
        v = lire(table, x);
        dv = (lire(table, x + h) - lire(table, x - h)) / (2 * h);
        return;
    }
    double u = x - std::floor(x);
    if (cote < 0 && u == 0) u = 1;
    const bool debut = cote < 0 ? u <= 0.5 : u < 0.5;
    switch (p.onde) {
        case SCIE:
            v = 2 * u - 1;
            dv = 2;
            break;
        case CARRE:
            v = debut ? 1 : -1;
            dv = 0;
            break;
        case TRIANGLE:
            v = 2 * std::fabs(2 * u - 1) - 1;
            dv = debut ? -4 : 4;
            break;
        default:
            v = sin_tour(u);
            dv = DEUX_PI * cos_tour(u);
            break;
    }
}

// La valeur de l'unité et sa pente par échantillon, d'un côté d'un fait. « x » : la phase de l'onde,
// modulation comprise ; « vitesse » : son avance par échantillon.
inline void au_bord(const Instant& p, int morceau, double x, int cote, double vitesse, double& y, double& dy) noexcept [[clang::nonblocking]] {
    double v, dv;
    onde_au_bord(p, morceau, x, cote, v, dv);
    if (p.torsion == PLI) {
        const double angle = p.par * v * (1 / DEUX_PI), norme = norme_du_pli(p.par);
        y = norme * sin_tour(angle) - p.continu;
        dy = norme * p.par * cos_tour(angle) * dv * vitesse;
    } else {
        y = v - p.continu;
        dy = dv * vitesse;
    }
}

// Corrige un saut et une cassure survenus « tau » échantillon avant l'échantillon courant, et les garde.
inline void corriger(const Instant& p, double tau, double y0, double d0, double y1, double d1) noexcept [[clang::nonblocking]] {
    const double saut = y1 - y0, cassure = d1 - d0;
    if (saut == 0 && cassure == 0) return;
    if (p.faits != nullptr && p.faits->nombre < Faits::MAX) p.faits->f[p.faits->nombre++] = {p.j, tau, y0, y1, d0, d1};
    if (p.gg == 0 && p.gd == 0) return;
    const Residus r = residus(tau);
    for (int k = 0; k < PORTEE; k++) {
        const double c = saut * r.saut[k] + cassure * r.cassure[k];
        p.wg[k] += c * p.gg;
        p.wd[k] += c * p.gd;
    }
}

// Un fait de l'unité : de (psi_avant, vitesse_avant) dans un morceau à (psi_apres, vitesse_apres) dans un
// autre (ou le même), les vitesses en tours d'onde par échantillon, sans la modulation de phase.
inline void fait(const Instant& p, double tau, int morceau_avant, double psi_avant, double vitesse_avant, int morceau_apres, double psi_apres,
                 double vitesse_apres) noexcept [[clang::nonblocking]] {
    const double pm = p.pm - tau * p.dpm;
    double y0, d0, y1, d1;
    au_bord(p, morceau_avant, psi_avant + pm, vitesse_avant >= 0 ? -1 : 1, vitesse_avant + p.dpm, y0, d0);
    au_bord(p, morceau_apres, psi_apres + pm, vitesse_apres >= 0 ? 1 : -1, vitesse_apres + p.dpm, y1, d1);
    corriger(p, tau, y0, d0, y1, d1);
}

// Mène l'unité jusqu'à la phase maîtresse « cible » (comptée sans le tour : elle peut dépasser 1), qui
// est atteinte « tau_fin » échantillon avant l'échantillon courant. Chaque fait rencontré est corrigé.
inline void avancer(Unite& u, const Instant& p, double cible, double tau_fin) noexcept [[clang::nonblocking]] {
    const int m = bords(p.onde);
    const double inv_pas = p.pas > 0 ? 1 / p.pas : 0;
    for (int garde = 0; garde < 24; garde++) {
        const double fin = fin_morceau(p.torsion, u.morceau, p.par);
        const bool bout = cible >= fin;
        // Jusqu'où va ce morceau dans cet échantillon. Un coude que son réglage a fait reculer derrière
        // l'unité est passé sur place.
        const double jusque = std::max(u.phase, bout ? fin : cible);
        const double psi_b = deformer(p.torsion, u.morceau, jusque, p.par);
        if (m > 0) {
            // Les bords de l'onde franchis en chemin. Au bout d'un morceau, on s'arrête juste avant.
            const double x = psi_b * m;
            const long long c_b = !bout ? static_cast<long long>(std::floor(x))
                                        : (psi_b >= u.psi ? static_cast<long long>(std::ceil(x)) - 1 : static_cast<long long>(std::floor(x)));
            if (c_b != u.cellule) {
                const int sens = c_b > u.cellule ? 1 : -1;
                int n = 0;
                for (long long c = u.cellule; c != c_b && n < 16; c += sens, n++) {
                    const double bord = static_cast<double>(sens > 0 ? c + 1 : c) / m;
                    // Où : par l'inverse de la déformation, exact. Si le bord n'est pas sur ce chemin (c'est
                    // le réglage qui a bougé), au prorata.
                    double phi = inverser(p.torsion, u.morceau, bord, p.par);
                    if (!(phi >= u.phase && phi <= jusque)) {
                        const double part = psi_b != u.psi ? std::clamp((bord - u.psi) / (psi_b - u.psi), 0.0, 1.0) : 1.0;
                        phi = u.phase + part * (jusque - u.phase);
                    }
                    double vitesse = pente(p.torsion, u.morceau, phi, p.par) * p.pas;
                    // Franchi parce que le réglage a bougé, à rebours de la marche : la vitesse est la sienne.
                    if ((vitesse > 0) != (sens > 0) || vitesse == 0) vitesse = sens * std::max(std::fabs(psi_b - u.psi), 1e-12);
                    fait(p, tau_fin + (cible - phi) * inv_pas, u.morceau, bord, vitesse, u.morceau, bord, vitesse);
                }
                u.cellule = c_b;
            }
        }
        if (!bout) {
            u.phase = cible;
            u.psi = psi_b;
            return;
        }
        // Le bout du morceau : le coude, ou le tour de la phase maîtresse.
        const double tau = tau_fin + (cible - jusque) * inv_pas;
        const double vitesse_avant = pente(p.torsion, u.morceau, jusque, p.par) * p.pas;
        const int morceau_avant = u.morceau;
        if (u.morceau == morceaux(p.torsion) - 1) {
            u.morceau = 0;
            u.phase = 0;
            cible -= jusque;
            if (p.tour != nullptr) *p.tour = tau;
        } else {
            u.morceau++;
            u.phase = jusque;
        }
        const double psi_a = deformer(p.torsion, u.morceau, u.phase, p.par);
        const double vitesse_apres = pente(p.torsion, u.morceau, u.phase, p.par) * p.pas;
        fait(p, tau, morceau_avant, psi_b, vitesse_avant, u.morceau, psi_a, vitesse_apres);
        u.psi = psi_a;
        if (m > 0) u.cellule = vitesse_apres >= 0 ? static_cast<long long>(std::floor(psi_a * m)) : static_cast<long long>(std::ceil(psi_a * m)) - 1;
    }
    // Trop de faits pour un seul échantillon (une note hors de portée) : l'unité est posée à sa cible.
    u.phase = cible - std::floor(cible);
    recaler(u, p.onde, p.torsion, p.par);
}

// L'échantillon entier. « tau_synchro » ≥ 0 : la synchro remet la phase à zéro, tant d'échantillon
// avant l'échantillon courant.
inline void pas_lent(Unite& u, const Instant& p, double tau_synchro) noexcept [[clang::nonblocking]] {
    if (tau_synchro < 0) {
        avancer(u, p, u.phase + p.pas, 0);
        return;
    }
    const double tau = std::min(tau_synchro, 1.0);
    avancer(u, p, u.phase + p.pas * (1 - tau), tau);
    const double psi_avant = u.psi, vitesse_avant = pente(p.torsion, u.morceau, u.phase, p.par) * p.pas;
    const int morceau_avant = u.morceau;
    u.phase = 0;
    u.morceau = 0;
    const double psi_apres = deformer(p.torsion, 0, 0, p.par), vitesse_apres = pente(p.torsion, 0, 0, p.par) * p.pas;
    fait(p, tau, morceau_avant, psi_avant, vitesse_avant, 0, psi_apres, vitesse_apres);
    u.psi = psi_apres;
    u.cellule = static_cast<long long>(std::floor(psi_apres * bords(p.onde)));
    avancer(u, p, p.pas * tau, 0);
}

// ---- Un oscillateur pendant un lot, vu par une de ses unités.
struct Jeu {
    int trames = 0, facteur = 8;
    double inv_facteur = 0.125, frequence_haute = 384000;
    // Une valeur par trame, pour l'oscillateur entier. « _avant » : celle de la dernière trame du lot d'avant.
    const double* pas = nullptr;        // l'avance de phase par échantillon haut, sans l'écart de l'unisson
    const double* niveau = nullptr;     // son niveau, gain de l'unisson compris
    const double* par = nullptr;        // le paramètre de sa torsion
    const double* continu = nullptr;    // la composante continue à retirer
    const double* position = nullptr;   // dans la table, en cadres
    const double* ecart = nullptr;      // l'écart de l'unisson, en centièmes de demi-ton
    const double* stereo = nullptr;     // sa largeur, de 0 à 1
    const double* indice = nullptr;     // FM : l'indice, en tours
    double par_avant = 0, continu_avant = 0, position_avant = 0, indice_avant = 0;
    // L'unité.
    double place = 0;                   // de −1 à 1 : sa part de l'écart
    int cote = 0;                       // −1 à gauche, 0 au centre, 1 à droite
    // La table.
    const Banque* banque = nullptr;
    int table = 0;
    // Les sorties. La valeur de l'échantillon j s'ajoute à wg[j + RETARD] et wd[j + RETARD].
    double* wg = nullptr;
    double* wd = nullptr;
    double* naif = nullptr;             // nul, ou où écrire sa valeur naïve, sans ses gains
    double* gains_g = nullptr;          // nuls, ou où écrire ses gains à chaque échantillon
    double* gains_d = nullptr;
    Faits* faits = nullptr;
    double* tours = nullptr;            // nul, ou où noter les tours de sa phase (−1 : aucun)
    const double* synchro = nullptr;    // nul, ou les tours de son maître
    // La modulation de phase (la FM) : la valeur naïve du modulant, ses faits, son avance de phase par trame.
    const double* pm = nullptr;
    const Faits* pm_faits = nullptr;
    const double* pm_pas = nullptr;
};

// Le rapport de fréquences d'un écart de « c » centièmes (au plus une centaine) : 2^(c / 1200).
inline double rapport(double c) noexcept [[clang::nonblocking]] {
    const double x = c * (0.693147180559945309417 / 1200);
    return 1 + x * (1 + x * (1.0 / 2) * (1 + x * (1.0 / 3) * (1 + x * (1.0 / 4) * (1 + x * (1.0 / 5)))));
}

// Joue une unité pendant un lot. ONDE et TORSION sont fixés à la compilation : une boucle par couple,
// sans test de sorte à chaque échantillon. AVEC_PM : sa phase est modulée (la porteuse de la FM).
template <int ONDE, int TORSION, bool AVEC_PM>
void jouer(Unite& u, const Jeu& jeu) noexcept [[clang::nonblocking]] {
    constexpr int M = bords(ONDE);
    constexpr int MORCEAUX = morceaux(TORSION);
    const int facteur = jeu.facteur;
    const double inv = jeu.inv_facteur;
    double par = jeu.par_avant, continu = jeu.continu_avant, position = jeu.position_avant, indice = jeu.indice_avant;
    if (u.onde != ONDE || u.torsion != TORSION) recaler(u, ONDE, TORSION, par);

    // La table : dans chaque morceau, l'étage de ce lot, d'après la note la plus haute du lot et ce que la
    // torsion y ajoute.
    Lecture lectures[2];
    [[maybe_unused]] const float* cadres[2] = {nullptr, nullptr};
    [[maybe_unused]] std::size_t pas_cadre = 0;
    [[maybe_unused]] int dernier_cadre = 0;
    if constexpr (ONDE == TABLE) {
        for (int m = 0; m < MORCEAUX; m++) {
            double haut = u.neuve ? 0 : u.pas * elargit(TORSION, m, par);
            for (int i = 0; i < jeu.trames; i++) {
                double h = jeu.pas[i] * rapport(jeu.place * jeu.ecart[i]) * elargit(TORSION, m, jeu.par[i]);
                // La FM déplace la fréquence d'autant que l'indice (en radians) fois la fréquence du modulant.
                if constexpr (AVEC_PM) h += DEUX_PI * jeu.indice[i] * jeu.pm_pas[i];
                haut = std::max(haut, h);
            }
            u.etage[m] = Banque::etage_pour(haut * jeu.frequence_haute, u.etage[m]);
            cadres[m] = jeu.banque->cycle(jeu.table, 0, u.etage[m]);
            lectures[m].longueur = Banque::longueur(u.etage[m]);
        }
        pas_cadre = jeu.banque->pas_cadre();
        dernier_cadre = jeu.banque->cadres() - 2;
    }

    int j = 0;
    [[maybe_unused]] int vu = 0;
    for (int i = 0; i < jeu.trames; i++) {
        // Les cibles de la trame, puis une ligne droite de la valeur d'avant à celle-ci.
        const double pas_c = std::min(jeu.pas[i] * rapport(jeu.place * jeu.ecart[i]), PAS_MAX);
        const double niveau = jeu.niveau[i], etale = jeu.stereo[i];
        const double gg_c = jeu.cote > 0 ? niveau * (1 - etale) : niveau, gd_c = jeu.cote < 0 ? niveau * (1 - etale) : niveau;
        if (u.neuve) {
            u.pas = pas_c;
            u.gg = gg_c;
            u.gd = gd_c;
            u.neuve = false;
        }
        const double d_pas = (pas_c - u.pas) * inv, d_gg = (gg_c - u.gg) * inv, d_gd = (gd_c - u.gd) * inv;
        const double d_par = (jeu.par[i] - par) * inv, d_continu = (jeu.continu[i] - continu) * inv;
        const double d_position = (jeu.position[i] - position) * inv;
        [[maybe_unused]] double d_indice = 0;
        if constexpr (AVEC_PM) d_indice = (jeu.indice[i] - indice) * inv;
        double pas = u.pas, gg = u.gg, gd = u.gd;
        for (int k = 0; k < facteur; k++, j++) {
            pas += d_pas;
            gg += d_gg;
            gd += d_gd;
            par += d_par;
            continu += d_continu;
            position += d_position;
            if constexpr (ONDE == TABLE) {
                const int c = std::clamp(static_cast<int>(position), 0, dernier_cadre);
                for (int m = 0; m < MORCEAUX; m++) {
                    lectures[m].un = cadres[m] + static_cast<std::size_t>(c) * pas_cadre;
                    lectures[m].deux = lectures[m].un + pas_cadre;
                    lectures[m].fondu = position - c;
                }
            }
            [[maybe_unused]] double pm = 0;
            if constexpr (AVEC_PM) {
                indice += d_indice;
                pm = indice * jeu.pm[j];
            }
            // L'échantillon : tout droit s'il ne s'y passe rien, sinon par le chemin des faits.
            const double phi = u.phase + pas;
            double psi = 0;
            bool lent = phi >= fin_morceau(TORSION, u.morceau, par);
            if (!lent) {
                psi = deformer(TORSION, u.morceau, phi, par);
                if constexpr (M > 0) lent = static_cast<long long>(std::floor(psi * M)) != u.cellule;
            }
            const double tau_synchro = jeu.synchro != nullptr ? jeu.synchro[j] : -1.0;
            bool modulant = false;
            if constexpr (AVEC_PM) modulant = jeu.pm_faits != nullptr && vu < jeu.pm_faits->nombre && jeu.pm_faits->f[vu].j == j;
            if (lent || tau_synchro >= 0 || modulant) [[unlikely]] {
                Instant p;
                p.onde = ONDE;
                p.torsion = TORSION;
                p.par = par;
                p.continu = continu;
                p.pas = pas;
                p.pm = pm;
                p.dpm = pm - u.pm;
                p.gg = gg;
                p.gd = gd;
                p.tables = lectures;
                p.wg = jeu.wg + j;
                p.wd = jeu.wd + j;
                p.faits = jeu.faits;
                p.j = j;
                p.tour = jeu.tours != nullptr ? jeu.tours + j : nullptr;
                if (lent || tau_synchro >= 0) {
                    pas_lent(u, p, tau_synchro);
                    psi = u.psi;
                } else {
                    u.phase = phi;
                    u.psi = psi;
                }
                if constexpr (AVEC_PM) {
                    // Un fait du modulant est un fait de la porteuse : sa phase saute ou casse avec lui.
                    const double vitesse = pente(TORSION, u.morceau, u.phase, par) * pas;
                    while (jeu.pm_faits != nullptr && vu < jeu.pm_faits->nombre && jeu.pm_faits->f[vu].j == j) {
                        const Fait& f = jeu.pm_faits->f[vu++];
                        const double x = psi - vitesse * f.tau;
                        double y0, d0, y1, d1;
                        au_bord(p, u.morceau, x + indice * f.avant, -1, vitesse + indice * f.pente_avant, y0, d0);
                        au_bord(p, u.morceau, x + indice * f.apres, 1, vitesse + indice * f.pente_apres, y1, d1);
                        corriger(p, f.tau, y0, d0, y1, d1);
                    }
                }
            } else {
                u.phase = phi;
                u.psi = psi;
            }
            if constexpr (AVEC_PM) u.pm = pm;
            // La valeur naïve.
            double v;
            if constexpr (ONDE == SCIE) {
                v = 2 * (psi - static_cast<double>(u.cellule)) - 1;
            } else if constexpr (ONDE == CARRE) {
                v = (u.cellule & 1) != 0 ? -1.0 : 1.0;
            } else if constexpr (ONDE == TRIANGLE) {
                const double x = 2 * psi - static_cast<double>(u.cellule);
                v = (u.cellule & 1) != 0 ? 2 * x - 1 : 1 - 2 * x;
            } else if constexpr (ONDE == TABLE) {
                v = lire(lectures[u.morceau], psi + pm);
            } else {
                v = sin_tour(psi + pm);
            }
            if constexpr (TORSION == PLI) v = norme_du_pli(par) * sin_tour(par * v * (1 / DEUX_PI));
            v -= continu;
            jeu.wg[j + RETARD] += v * gg;
            jeu.wd[j + RETARD] += v * gd;
            if (jeu.naif != nullptr) jeu.naif[j] = v;
            if (jeu.gains_g != nullptr) {
                jeu.gains_g[j] = gg;
                jeu.gains_d[j] = gd;
            }
        }
        u.pas = pas_c;
        u.gg = gg_c;
        u.gd = gd_c;
        par = jeu.par[i];
        continu = jeu.continu[i];
        position = jeu.position[i];
        if constexpr (AVEC_PM) indice = jeu.indice[i];
    }
}

}  // namespace atelier::voix::osc
