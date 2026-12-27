// TakoTakt Atelier : la Réverbe. Un réseau de seize lignes à retard qui se renvoient le son les unes aux
// autres, sans rien y perdre ni y ajouter (une matrice de Hadamard) ; la seule perte est celle qu'on a
// choisie, sur chaque ligne, en proportion de sa longueur. Toutes les résonances du réseau s'éteignent alors
// à la même vitesse à une fréquence donnée : la durée est celle demandée, bande par bande, et la queue
// descend tout droit. Le mode d'emploi, la loi et les mesures : LISEZMOI.md.
//
//   - devant le réseau : l'avance, les premières réflexions du lieu, ses diffuseurs (et, pour le ressort,
//     sa dispersion : les aigus arrivent après les graves) ;
//   - rien d'autre que des retards dans la boucle : un passe-tout y changerait la durée d'une fréquence à
//     l'autre ;
//   - l'ondulation fait flotter une ligne sur deux, lue finement (lecture.h) ;
//   - la taille change la longueur des lignes : elles glissent, la hauteur de la queue avec. Un lieu n'est
//     jamais plus grand que sa durée ne le permet (lieux.h) ;
//   - changer de lieu : l'ancien finit en 0,3 s pendant que le nouveau s'emplit.
#include <algorithm>
#include <cmath>
#include <cstddef>
#include <cstdint>
#include <memory>
#include <vector>

#include "effets/couleur/filtres.h"
#include "effets/espace/doux.h"
#include "effets/espace/lecture.h"
#include "effets/espace/lieux.h"
#include "noyau/modules.h"
#include "noyau/outils.h"
#include "noyau/ports.h"
#include "voix/modulation/courbe.h"

namespace atelier::effets::espace {

namespace {

constexpr double LN_MILLE = 6.907755278982137;      // perdre 60 dB
constexpr double NIVEAU = 1.6;                      // ce qui entre dans le réseau (voir LISEZMOI.md : le volume)
constexpr double FONDU_LIEU_S = 0.3;
constexpr double GLISSE_S = 0.15;                   // une ligne va vers sa nouvelle longueur en 150 ms…
constexpr double GLISSE_MAX = 0.3;                  // … sans changer la hauteur de plus d'un tiers
constexpr double AVANCE_MAX_S = 0.1;
constexpr double AVANCE_MIN = 8;                    // trames : de quoi lire finement derrière l'écriture
constexpr double RESSORT_HZ = 4800;                 // sous cette fréquence, un ressort disperse
constexpr int MODULEES = LIGNES / 2;

// Où tombent les lignes entre la plus courte et la plus longue : à peu près en progression géométrique,
// jamais dans un rapport simple.
constexpr double PLACES[LIGNES] = {0.00, 0.21, -0.17, 0.30, -0.08, 0.12, -0.29, 0.05, 0.26, -0.13, 0.18, -0.24, 0.09, -0.03, 0.33, -0.20};
constexpr double DIFFUSEURS_MS[DIFFUSEURS] = {1.0, 0.71, 0.53, 0.37, 0.29, 0.19};

// Le signe d'une case de la matrice de Hadamard.
constexpr double signe(int rangee, int i) noexcept { return __builtin_popcount(static_cast<unsigned>(rangee & i)) % 2 == 0 ? 0.25 : -0.25; }
// Par où le son entre dans les lignes et par où il en sort, de chaque côté : quatre rangées différentes.
struct Aiguillage {
    double entre[2][LIGNES], sort[2][LIGNES];
    constexpr Aiguillage() : entre(), sort() {
        for (int i = 0; i < LIGNES; i++) {
            entre[0][i] = signe(5, i);
            entre[1][i] = signe(10, i);
            sort[0][i] = signe(3, i);
            sort[1][i] = signe(12, i);
        }
    }
};
constexpr Aiguillage AIGUILLAGE;

// Le mélange des seize lignes : une matrice de Hadamard, qui ne change pas l'énergie.
inline void melanger(double* v) noexcept [[clang::nonblocking]] {
    for (int pas = 1; pas < LIGNES; pas *= 2)
        for (int i = 0; i < LIGNES; i += 2 * pas)
            for (int j = i; j < i + pas; j++) {
                const double a = v[j], b = v[j + pas];
                v[j] = a + b;
                v[j + pas] = a - b;
            }
    for (int i = 0; i < LIGNES; i++) v[i] *= 0.25;
}

class Reseau {
public:
    struct Reglages {
        const double* duree;
        const double* taille;
        const double* amorti;
        const double* ondulation;
    };

    void preparer(const Contexte& ctx, const Noyaux* noyaux) {
        f_ = ctx.frequence;
        noyaux_ = noyaux;
        for (auto& l : ligne_) l.preparer(static_cast<std::size_t>(1.05 * LIGNE_MAX_MS * 0.001 * f_) + 64);
        premieres_.preparer(static_cast<std::size_t>(1.05 * PREMIERES_MAX_MS * 0.001 * f_) + 64);
        diffuseur_max_ = static_cast<int>(0.022 * f_) + 4;
        diffuseurs_.assign(static_cast<std::size_t>(2 * DIFFUSEURS * diffuseur_max_), 0.0);
        pas_ressort_ = std::max(2, static_cast<int>(std::lround(f_ / (2 * RESSORT_HZ))));
        ressort_.assign(static_cast<std::size_t>(2 * RESSORT_MAX * pas_ressort_), 0.0);
        haut_.preparer(f_, couleur::Coupe::Sens::haut, 1e9);
        part_ = 1 / (GLISSE_S * f_);
        prendre(SALLE, 0);
    }

    // Devient ce lieu, vide. « graine » : le hasard de son ondulation.
    void prendre(int lieu, std::uint64_t graine) noexcept [[clang::nonblocking]] {
        lieu_ = std::clamp(lieu, 0, LIEUX - 1);
        const Lieu& l = LES_LIEUX[lieu_];
        pivot_ = std::tan(couleur::PI * l.pivot_hz / f_);
        for (int i = 0; i < LIGNES; i++)
            base_ms_[i] = l.ligne_min_ms * std::pow(l.ligne_max_ms / l.ligne_min_ms, std::clamp((i + PLACES[i]) / (LIGNES - 1), 0.0, 1.0));
        for (int c = 0; c < 2; c++)
            for (int k = 0; k < DIFFUSEURS; k++)
                diffuseur_long_[c][k] = std::clamp(static_cast<int>(std::lround(l.diffuseur_ms * DIFFUSEURS_MS[k] * (1 + 0.09 * c) * 0.001 * f_)), 2, diffuseur_max_);
        // Les premières réflexions : de plus en plus serrées et de plus en plus faibles, chaque côté les siennes.
        Hasard h(graine_de(977, static_cast<std::uint64_t>(lieu_)));
        Paire energie{};
        for (int k = 0; k < PREMIERES; k++) {
            premiere_ms_[k] = std::max(2.0, l.premieres_ms * std::pow((k + 0.3 + 0.5 * h.unite()) / PREMIERES, 1.3));
            const double force = (1 - 0.6 * k / PREMIERES) * (h.unite() < 0.5 ? -1 : 1);
            premiere_gain_[k] = paire(force * (0.6 + 0.4 * h.unite()), force * (0.6 + 0.4 * h.unite()));
            energie += premiere_gain_[k] * premiere_gain_[k];
        }
        // Leur niveau suit celui du lieu : la queue et elles gardent le même rapport, sinon la décroissance ferait
        // un coude là où l'une prend le relais de l'autre.
        for (int k = 0; k < PREMIERES; k++) premiere_gain_[k] *= l.niveau * l.premieres / paire(std::sqrt(energie[0]), std::sqrt(energie[1]));
        Hasard ondes(graine_de(graine, static_cast<std::uint64_t>(lieu_), 31));
        for (int m = 0; m < MODULEES; m++) {
            phase_[m] = ondes.unite();
            hz_[m] = 0.31 + 0.11 * m + 0.05 * ondes.unite();
        }
        vider();
    }

    void vider() noexcept [[clang::nonblocking]] {
        for (auto& l : ligne_) l.vider();
        premieres_.vider();
        std::fill(diffuseurs_.begin(), diffuseurs_.end(), 0.0);
        std::fill(ressort_.begin(), ressort_.end(), 0.0);
        for (auto& g : glisseur_) g.vider();
        for (auto& g : premiere_) g.vider();
        for (auto& a : absorbe_) a.vider();
        for (auto& a : premieres_absorbe_) a.vider();
        for (auto& c : diffuseur_absorbe_)
            for (Absorbe& a : c) a.vider();
        fond_ = 0;
        for (auto& c : diffuseur_ou_)
            for (int& o : c) o = 0;
        ressort_ou_ = 0;
        haut_.vider();
        echelle_vue_ = duree_vue_ = amorti_vue_ = -1;
        neuf_ = true;
    }

    // n trames : « x », le son déjà retardé de l'avance ; « sortie », ce qu'on entend du lieu.
    void rendre(const Paire* x, const Reglages& r, int n, Paire* sortie) noexcept [[clang::nonblocking]] {
        const Lieu& l = LES_LIEUX[lieu_];
        const double duree = r.duree[n - 1], amorti = r.amorti[n - 1];
        const double echelle = echelle_permise(r.taille[n - 1], std::max(0.05, 0.001 * duree), amorti, 0.001 * l.ligne_max_ms);
        if (echelle != echelle_vue_) {
            echelle_vue_ = echelle;
            for (int i = 0; i < LIGNES; i++) glisseur_[i].viser(std::round(base_ms_[i] * echelle * 0.001 * f_));
            for (int k = 0; k < PREMIERES; k++) premiere_[k].viser(std::round(premiere_ms_[k] * echelle * 0.001 * f_) + 1);
        }
        bool glisse = false;
        for (const Glisseur& g : glisseur_) glisse = glisse || !g.arrive();

        // Ce que perd chaque ligne, en proportion de sa longueur : toutes les résonances s'éteignent ensemble.
        if (glisse || neuf_ || duree != duree_vue_ || amorti != amorti_vue_) {
            duree_vue_ = duree;
            amorti_vue_ = amorti;
            const double t = std::max(0.05, 0.001 * duree), aigus = rapport_aigus(amorti);
            double somme = 0;
            for (int i = 0; i < LIGNES; i++) {
                const double tau = glisseur_[i].retard / f_;
                somme += tau;
                gain_cible_[i] = std::exp(-LN_MILLE * tau / t);
                absorbe_[i].regler(pivot_, std::exp(-LN_MILLE * tau * (aigus - 1) / t));
            }
            // Le volume ne dépend pas de la taille, et peu de la durée (LISEZMOI.md).
            entree_cible_ = NIVEAU * l.niveau * std::sqrt(somme) / std::sqrt(std::sqrt(t));
            // Ce qui précède le réseau obéit à la même loi : un diffuseur qui sonnerait plus longtemps que le lieu,
            // une réflexion qui arriverait plus fort que la queue à son heure, et la durée ne serait plus la bonne.
            for (int c = 0; c < 2; c++)
                for (int k = 0; k < l.etages; k++) {
                    const double tau = diffuseur_long_[c][k] / f_;
                    diffuseur_gain_[c][k] = std::exp(-LN_MILLE * tau / t);
                    diffuseur_absorbe_[c][k].regler(pivot_, std::exp(-LN_MILLE * tau * (aigus - 1) / t));
                }
            double moyen = 0, poids = 0;
            for (int k = 0; k < PREMIERES; k++) {
                const double tau = premiere_[k].retard / f_;
                premiere_perd_[k] = std::exp(-LN_MILLE * tau / t);
                const double e = premiere_perd_[k] * premiere_perd_[k] * premiere_gain_[k][0] * premiere_gain_[k][0];
                moyen += e * tau;
                poids += e;
            }
            for (Absorbe& a : premieres_absorbe_) a.regler(pivot_, std::exp(-LN_MILLE * (poids > 0 ? moyen / poids : 0) * (aigus - 1) / t));
        }
        if (neuf_) {
            fond_ = 0.01 * r.ondulation[n - 1] * l.ondule * ONDULE_MS * 0.001 * f_;
            for (int i = 0; i < LIGNES; i++) gain_[i] = gain_cible_[i];
            entree_ = entree_cible_;
            neuf_ = false;
        }
        double pas_gain[LIGNES];
        for (int i = 0; i < LIGNES; i++) pas_gain[i] = (gain_cible_[i] - gain_[i]) / n;
        const double pas_entree = (entree_cible_ - entree_) / n;

        // L'ondulation : une ligne sur deux flotte, chacune à sa vitesse.
        const double fond = 0.01 * r.ondulation[n - 1] * l.ondule * ONDULE_MS * 0.001 * f_;
        const double pas_fond = (fond - fond_) / n;

        for (int s = 0; s < n; s++) {
            Paire e = x[s];
            if (!l.premieres_apres) premieres_.ecrire(e);
            e = diffuser(e, l);
            if (l.ressort > 0) e = disperser(e, l.ressort);
            if (l.premieres_apres) premieres_.ecrire(e);

            Paire tot{};
            if (l.premieres > 0)
                for (int k = 0; k < PREMIERES; k++) {
                    premiere_[k].avancer(part_, GLISSE_MAX, GLISSE_MAX);
                    const Paire v = lire_au(premieres_, premiere_[k], 0, *noyaux_);
                    // Une sur deux vient de l'autre côté.
                    tot += (premiere_perd_[k] * premiere_gain_[k]) * (k % 2 == 0 ? v : paire(v[1], v[0]));
                }
            if (l.premieres > 0) tot = paire(premieres_absorbe_[0].passer(tot[0]), premieres_absorbe_[1].passer(tot[1]));

            double y[LIGNES], a[LIGNES];
            fond_ = std::max(0.0, fond_ + pas_fond);
            for (int i = 0; i < LIGNES; i++) {
                glisseur_[i].avancer(part_, GLISSE_MAX, GLISSE_MAX);
                double ecart = 0;
                if (i % 2 == 1 && fond_ > 0) {
                    double& phase = phase_[i / 2];
                    phase += hz_[i / 2] / f_;
                    if (phase >= 1) phase -= 1;
                    ecart = std::min(fond_, 0.2 * glisseur_[i].retard) * modulation::sinus_tour(phase);
                }
                y[i] = lire_au(ligne_[i], glisseur_[i], ecart, *noyaux_);
            }
            double sg = 0, sd = 0;
            for (int i = 0; i < LIGNES; i++) {
                sg += AIGUILLAGE.sort[0][i] * y[i];
                sd += AIGUILLAGE.sort[1][i] * y[i];
                gain_[i] += pas_gain[i];
                a[i] = gain_[i] * absorbe_[i].passer(y[i]);
            }
            melanger(a);
            entree_ += pas_entree;
            const double eg = entree_ * e[0], ed = entree_ * e[1];
            for (int i = 0; i < LIGNES; i++) ligne_[i].ecrire(couleur::purger(a[i] + AIGUILLAGE.entre[0][i] * eg + AIGUILLAGE.entre[1][i] * ed));
            sortie[s] = tot + paire(sg, sd);
        }
        for (Absorbe& a : absorbe_) a.purger();
        for (Absorbe& a : premieres_absorbe_) a.purger();
        for (auto& c : diffuseur_absorbe_)
            for (Absorbe& a : c) a.purger();

        if (l.haut_hz > 0) {
            double g[LOT_MAX], d[LOT_MAX], hz[LOT_MAX];
            for (int s = 0; s < n; s++) {
                g[s] = sortie[s][0];
                d[s] = sortie[s][1];
                hz[s] = l.haut_hz;
            }
            haut_.traiter(hz, g, d, n);
            for (int s = 0; s < n; s++) sortie[s] = paire(g[s], d[s]);
        }
    }

private:
    static constexpr int RESSORT_MAX = 96;

    // Les diffuseurs : des passe-tout l'un derrière l'autre, qui étalent une attaque sans rien colorer.
    Paire diffuser(Paire e, const Lieu& l) noexcept [[clang::nonblocking]] {
        for (int c = 0; c < 2; c++) {
            double v = e[c];
            for (int k = 0; k < l.etages; k++) {
                double* t = &diffuseurs_[static_cast<std::size_t>((c * DIFFUSEURS + k) * diffuseur_max_)];
                int& ou = diffuseur_ou_[c][k];
                const double z = diffuseur_gain_[c][k] * diffuseur_absorbe_[c][k].passer(t[ou]), y = z - l.diffusion * v;
                t[ou] = couleur::purger(v + l.diffusion * y);
                if (++ou >= diffuseur_long_[c][k]) ou = 0;
                v = y;
            }
            e[c] = v;
        }
        return e;
    }
    // La dispersion d'un ressort : une suite de passe-tout « étirés », qui retardent d'autant plus qu'on
    // approche de RESSORT_HZ. Une attaque en sort en sifflement montant.
    Paire disperser(Paire e, int etages) noexcept [[clang::nonblocking]] {
        for (int c = 0; c < 2; c++) {
            const double a = c == 0 ? 0.62 : 0.58;
            double v = e[c];
            double* t = &ressort_[static_cast<std::size_t>(c * RESSORT_MAX * pas_ressort_ + ressort_ou_)];
            for (int k = 0; k < etages; k++, t += pas_ressort_) {
                const double z = *t, w = v - a * z;
                *t = couleur::purger(w);
                v = a * w + z;
            }
            e[c] = v;
        }
        if (++ressort_ou_ >= pas_ressort_) ressort_ou_ = 0;
        return e;
    }

    double f_ = 48000, part_ = 0, pivot_ = 0;
    const Noyaux* noyaux_ = nullptr;
    int lieu_ = SALLE;
    Tampon<double> ligne_[LIGNES];
    Glisseur glisseur_[LIGNES];
    Absorbe absorbe_[LIGNES], diffuseur_absorbe_[2][DIFFUSEURS], premieres_absorbe_[2];
    double diffuseur_gain_[2][DIFFUSEURS] = {}, premiere_perd_[PREMIERES] = {};
    double base_ms_[LIGNES] = {}, gain_[LIGNES] = {}, gain_cible_[LIGNES] = {};
    double entree_ = 0, entree_cible_ = 0;
    double phase_[MODULEES] = {}, hz_[MODULEES] = {}, fond_ = 0;
    Tampon<Paire> premieres_;
    Glisseur premiere_[PREMIERES];
    double premiere_ms_[PREMIERES] = {};
    Paire premiere_gain_[PREMIERES] = {};
    std::vector<double> diffuseurs_, ressort_;
    int diffuseur_max_ = 0, diffuseur_long_[2][DIFFUSEURS] = {}, diffuseur_ou_[2][DIFFUSEURS] = {};
    int pas_ressort_ = 5, ressort_ou_ = 0;
    couleur::Coupe haut_;
    double echelle_vue_ = -1, duree_vue_ = -1, amorti_vue_ = -1;
    bool neuf_ = true;
};

class Reverbe : public Effet {
public:
    void preparer(const Contexte& ctx) override {
        f_ = ctx.frequence;
        graine_ = ctx.graine;
        noyaux_ = &Noyaux::communs();
        avance_.preparer(static_cast<std::size_t>(AVANCE_MAX_S * f_) + 32);
        for (Reseau& r : reseau_) r.preparer(ctx, noyaux_);
        coupe_bas_.preparer(f_, couleur::Coupe::Sens::bas, 20);
        pas_entree_ = 1 / (couleur::FONDU_CHOIX_S * f_);
        pas_lieu_ = 1 / (FONDU_LIEU_S * f_);
        part_ = 1 / (0.05 * f_);
        vider();
    }

    void vider() noexcept [[clang::nonblocking]] override {
        avance_.vider();
        glisseur_.vider();
        coupe_bas_.vider();
        // Les réseaux se vident quand ils prennent leur lieu, au premier lot.
        neuf_ = true;
        sortant_ = -1;
    }

    void traiter(const Lot& lot, double* gauche, double* droite) noexcept [[clang::nonblocking]] override {
        const int n = lot.n;
        const int lieu = std::clamp(static_cast<int>(lot.r[N_LIEU][0]), 0, LIEUX - 1);
        const std::uint64_t graine = graine_de(graine_, reg::code_module::reverbe, static_cast<std::uint64_t>(lot.tranche));
        if (neuf_) {
            actif_ = 0;
            lieu_ = lieu;
            reseau_[0].prendre(lieu, graine);
            neuf_ = false;
        } else if (lieu != lieu_ && sortant_ < 0) {
            // Un autre lieu : il s'emplit pendant que l'ancien, qui ne reçoit plus rien, s'en va.
            sortant_ = actif_;
            actif_ = 1 - actif_;
            lieu_ = lieu;
            reseau_[actif_].prendre(lieu, graine);
            entre_ = 0;
            reste_ = 1;
        }

        const double* avance = lot.r[N_AVANCE];
        Paire x[LOT_MAX], sortie[LOT_MAX];
        for (int i = 0; i < n; i++) {
            avance_.ecrire(paire(gauche[i], droite[i]));
            glisseur_.viser(std::max(AVANCE_MIN, std::round(0.001 * avance[i] * f_)));
            glisseur_.avancer(part_, 0.5, 0.5);
            // La dernière écrite est à un de retard.
            x[i] = lire_au(avance_, glisseur_, 1, *noyaux_);
        }

        const Reseau::Reglages r{lot.r[N_DUREE], lot.r[N_TAILLE], lot.r[N_AMORTI], lot.r[N_ONDULATION]};
        if (sortant_ >= 0) {
            Paire pour_lui[LOT_MAX], de_lui[LOT_MAX];
            for (int i = 0; i < n; i++) {
                entre_ = std::min(1.0, entre_ + pas_entree_);
                pour_lui[i] = x[i] * (1 - entre_);
                x[i] *= entre_;
            }
            reseau_[actif_].rendre(x, r, n, sortie);
            reseau_[sortant_].rendre(pour_lui, r, n, de_lui);
            for (int i = 0; i < n; i++) {
                reste_ = std::max(0.0, reste_ - pas_lieu_);
                sortie[i] += reste_ * de_lui[i];
            }
            if (reste_ <= 0) sortant_ = -1;
        } else {
            reseau_[actif_].rendre(x, r, n, sortie);
        }
        for (int i = 0; i < n; i++) {
            gauche[i] = sortie[i][0];
            droite[i] = sortie[i][1];
        }
        coupe_bas_.traiter(lot.r[N_COUPE_BAS], gauche, droite, n);
    }

private:
    static constexpr int N_LIEU = ports::effet(reg::id::reverbe_lieu);
    static constexpr int N_DUREE = ports::effet(reg::id::reverbe_duree);
    static constexpr int N_TAILLE = ports::effet(reg::id::reverbe_taille);
    static constexpr int N_AVANCE = ports::effet(reg::id::reverbe_avance);
    static constexpr int N_AMORTI = ports::effet(reg::id::reverbe_amorti);
    static constexpr int N_ONDULATION = ports::effet(reg::id::reverbe_ondulation);
    static constexpr int N_COUPE_BAS = ports::effet(reg::id::reverbe_coupe_bas);

    double f_ = 48000;
    std::uint64_t graine_ = 0;
    const Noyaux* noyaux_ = nullptr;
    Tampon<Paire> avance_;
    Glisseur glisseur_;
    Reseau reseau_[2];
    couleur::Coupe coupe_bas_;
    int actif_ = 0, sortant_ = -1, lieu_ = SALLE;
    double entre_ = 1, reste_ = 0, pas_entree_ = 0, pas_lieu_ = 0, part_ = 0;
    bool neuf_ = true;
};

const fabrique::Inscription inscription(reg::code_module::reverbe, +[]() -> std::unique_ptr<Effet> { return std::make_unique<Reverbe>(); });

}  // namespace

}  // namespace atelier::effets::espace
