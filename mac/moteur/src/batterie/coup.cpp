// TakoTakt Atelier : un coup (voir coup.h).
#include "batterie/coup.h"

#include <algorithm>
#include <cmath>
#include <numbers>

namespace atelier::batterie {

const std::uint16_t CODES[CLES] = {
#define X(nom) reg::id::nom,
    ATELIER_REGLAGES_FUT(X)
#undef X
};

namespace {

constexpr double PI = std::numbers::pi;
constexpr double DEMI_TON = 1.0 / 12;
// 60 dB par « déclin » : 10^(−3 x), x compté en déclins.
constexpr double SOIXANTE = 6.907755278982137;
// Une couche s'arrête à −100 dB.
constexpr double FIN_X = 5.0 / 3;
constexpr double METAL[6] = {205.3, 304.4, 369.6, 522.7, 540.0, 800.0};      // les six carrés de la TR-808
constexpr double FORCE_METAL = 5000.0 / 32768;                              // chacun, sur la DS
// Un son de la DS culmine à 26 000 sur 32 768 : ramené à 1 pour la couleur, et le gain de la console
// (son volume général à 100) rendu à la sortie.
constexpr double CRETE_DS = 26000.0 / 32768, SORTIE_DS = CRETE_DS * 200 / 512 / 64;

enum { BLANC, ROSE, SORTE_METAL };
enum { CLIC, BOIS, CLAQUE_METAL, SOUFFLE };
enum { LAMPE, BANDE, DIODE, DURE };

inline bool allume(const double* v) noexcept { return v[0] >= 0.5; }

// La courbe d'une saturation, de pente positive en zéro, et sa primitive (pour l'ADAA).
constexpr double BIAIS = 0.35;
inline double ln_cosh(double x) noexcept {
    const double a = std::fabs(x);
    return a + std::log1p(std::exp(-2 * a)) - std::numbers::ln2;
}
inline double courbe(int genre, double x) noexcept {
    switch (genre) {
        case LAMPE: return std::tanh(x + BIAIS) - std::tanh(BIAIS);
        case BANDE: return x / std::sqrt(1 + x * x);
        case DIODE: return x > 0 ? -std::expm1(-x) : std::expm1(0.5 * x) * 2;
        default: {
            // Celle de la DS : ±1 atteint à ±1,5, sans coude.
            const double a = std::clamp(x, -1.5, 1.5);
            return a - a * a * a * (4.0 / 27);
        }
    }
}
inline double primitive(int genre, double x) noexcept {
    switch (genre) {
        case LAMPE: return ln_cosh(x + BIAIS) - x * std::tanh(BIAIS);
        case BANDE: return std::sqrt(1 + x * x);
        case DIODE: return x > 0 ? x + std::expm1(-x) : 4 * std::expm1(0.5 * x) - 2 * x;
        default: {
            const double a = std::fabs(x), b = std::min(a, 1.5), c = b * b;
            return 0.5 * c - c * c / 27 + (a - b);
        }
    }
}

}  // namespace

double gain_du_sample(double niveau, double db) noexcept [[clang::nonblocking]] { return db > 0 ? gain_de(niveau) * std::pow(10.0, db / 20) : gain_de(niveau); }
double niveau_de(double gain) { return 100 * std::sqrt(std::max(gain, 0.0)); }
double q_de(double reso) noexcept [[clang::nonblocking]] { return 0.25 * std::exp2(reso / 12.5); }
double reso_de(double q) { return 12.5 * std::log2(q / 0.25); }
double pousse_de(double saturation) noexcept [[clang::nonblocking]] { return 16 * saturation * saturation * 1e-4; }
double saturation_de(double pousse) { return 100 * std::sqrt(pousse / 16); }

void Coup::preparer(const Contexte& ctx, const std::vector<DemiBande>& cascade) {
    par_ms_ = ctx.frequence * 0.001;
    fh_ = ctx.frequence_haute;
    facteur_ = ctx.facteur;
    // Le bruit a la même force par hertz que celui de la DS, quelle que soit la carte.
    force_bruit_ = std::sqrt(ctx.frequence / FREQ_CALCUL_DS);
    // Le rose : une somme de passe-bas espacés de deux octaves, chacun deux fois moins fort que le précédent ;
    // de même force que le blanc entre 20 Hz et 16 kHz.
    double f = 10;
    for (int k = 0; k < 7; k++, f *= 4) {
        pole_rose_[k] = 1 - std::exp(-2 * PI * std::min(f, 0.49 * ctx.frequence) / ctx.frequence);
        poids_rose_[k] = 1.55 * std::exp2(1.7 - k);
    }
    c_montee_.preparer(cascade, LOT_MAX);
    for (Montee& m : b_montee_) m.preparer(cascade, LOT_MAX);
    for (Montee& m : e_montee_) m.preparer(cascade, LOT_MAX);
    echantillon_.preparer(ctx.frequence);
    for (Retour& r : retour_) r.preparer(cascade, LOT_MAX);
    retard_ = c_montee_.retard();
    lecture_.preparer(ctx.frequence);
    auto pole = [&](double hz) { return 1 - std::exp(-2 * PI * hz / ctx.frequence); };
    k_grave_ = pole(120);
    k_aigu_ = pole(5000);
    k_continu_ = pole(5);
    k_monte_ = 1 - std::exp(-1 / (0.3 * par_ms_));
    k_descend_ = 1 - std::exp(-1 / (60 * par_ms_));
    for (int k = 0; k < CLES; k++) vue_figee_[k] = figes_[k];
    sonne_ = false;
}

// Du bruit blanc à la fréquence de la carte : le même à chaque frappe, un autre, ou un mélange des deux.
void Coup::souffler(double* s, int n, Hasard& meme, Hasard& autre, const double* hasard) noexcept [[clang::nonblocking]] {
    for (int i = 0; i < n; i++) {
        const double h = 0.01 * hasard[i], a = meme.signe(), b = autre.signe();
        s[i] = force_bruit_ * (h <= 0 ? a : std::sqrt(1 - h * h) * a + h * b);
    }
}

// Le son de la DS, sa crête ramenée à 1.
void Coup::lire_ds(double* s, int n) noexcept [[clang::nonblocking]] {
    lecture_.lire(s, n);
    for (int i = 0; i < n; i++) s[i] *= 1 / CRETE_DS;
}

void Coup::rosir(double* s, int n, double* etat) noexcept [[clang::nonblocking]] {
    for (int i = 0; i < n; i++) {
        double y = 0;
        for (int k = 0; k < 7; k++) {
            etat[k] += pole_rose_[k] * (s[i] - etat[k]);
            y += poids_rose_[k] * etat[k];
        }
        s[i] = y;
    }
}

void Coup::souffle_du_bruit(double* s, int n, int cote, const double* const* v) noexcept [[clang::nonblocking]] {
    souffler(s, n, b_meme_[cote], b_autre_[cote], v[K_fut_bruit_hasard]);
    if (static_cast<int>(v[K_fut_bruit_sorte][0]) == ROSE) rosir(s, n, rose_[cote]);
}

void Coup::frapper(const Frappe& f, const double* const* v) noexcept [[clang::nonblocking]] {
    sonne_ = true;
    tel_quel_ = f.ds != nullptr;
    pur_ = tel_quel_ && !allume(v[K_fut_ds_couleur]);
    velocite_ = std::clamp(f.velocite, 1.0 / 127, 1.0);
    fondu_ = 1;
    pas_fondu_ = 0;
    attente_fondu_ = 0;
    fige_ = false;
    queue_ = retard_ + LOT_MAX;
    for (Retour& r : retour_) r.vider();
    for (double& u : u_) u = 0;
    sature_ = false;
    ecrase_ = 1;
    for (int c = 0; c < 2; c++) grave_[c] = aigu_[c] = continu_[c] = 0;

    double tampon[LOT_MAX], haut[HAUT_MAX];
    c_montee_.vider();
    remplace_ = false;
    echantillon_.lacher();
    if (tel_quel_) {
        // Exactement le gain de la DS, avec ses arrondis.
        const int vol = f.volume_ds * f.volume_ds / 63, vel = std::clamp(static_cast<int>(std::lround(f.velocite * 127)), 1, 127);
        avant_ = 1;
        apres_ = ((vel * vol) >> 8) * SORTIE_DS;
        large_ = false;
        lecture_.commencer(f.ds, retard_);
        // Le filtre qui monte est en retard : son début est déjà là, on le lui donne d'avance.
        for (int reste = 2 * retard_; reste > 0; reste -= LOT_MAX) {
            const int n = std::min(reste, LOT_MAX);
            lire_ds(tampon, n);
            c_montee_.passer(tampon, n, haut);
        }
        return;
    }

    const double part = 0.01 * v[K_fut_couleur_velocite][0];
    avant_ = std::pow(velocite_, part);
    apres_ = PLEIN * std::pow(velocite_, 1 - part);
    remplace_ = allume(v[K_fut_echantillon_actif]);
    e_reste_ = 0;
    if (remplace_ && f.echantillon != nullptr) {
        echantillon_.commencer(f.echantillon, v[K_fut_echantillon_debut][0], v[K_fut_echantillon_fin][0], v[K_fut_echantillon_sens][0] >= 0.5);
        e_cotes_ = echantillon_.stereo() ? 2 : 1;
        e_reste_ = 2 * retard_;
        for (int c = 0; c < e_cotes_; c++) e_montee_[c].vider();
        // Le filtre qui monte est en retard : le début du sample y entre d'avance, et sort à la première trame.
        double accord[LOT_MAX], declin[LOT_MAX], cote[LOT_MAX];
        std::fill_n(accord, LOT_MAX, v[K_fut_huit_accord][0]);
        std::fill_n(declin, LOT_MAX, v[K_fut_huit_declin][0]);
        const double niveau = gain_du_sample(v[K_fut_echantillon_niveau][0], v[K_fut_echantillon_gain][0]);
        for (int reste = retard_; reste > 0; reste -= LOT_MAX) {
            const int n = std::min(reste, LOT_MAX);
            echantillon_.lire(accord, declin, tampon, cote, n);
            for (int c = 0; c < e_cotes_; c++) {
                double* x = c == 0 ? tampon : cote;
                for (int i = 0; i < n; i++) x[i] *= niveau;
                e_montee_[c].passer(x, n, haut);
            }
        }
    }
    large_ = v[K_fut_bruit_stereo][0] > 0 || (remplace_ && e_reste_ > 0 && e_cotes_ == 2);

    ph1_ = v[K_fut_corps_phase][0] / 360;
    ph2_ = 0;
    exces_ = 1;
    x1_ = x2_ = 0;
    inc_ = -1;
    corps_fini_ = remplace_;

    const auto fut = static_cast<std::uint64_t>(f.fut);
    Hasard tirage(graine_de(f.graine, 1));
    const double ch = 0.01 * v[K_fut_claque_hasard][0];
    c_hauteur_ = std::exp2(2 * ch * tirage.signe() * DEMI_TON);
    c_niveau_ = std::exp2(0.5 * ch * tirage.signe());         // trois décibels au plus
    cph1_ = cph2_ = 0;
    cexces_ = 1;
    cx_ = ca_ = cage_ = clp_ = chp_ = 0;
    claque_finie_ = claque_partie_ = false;
    c_meme_.semer(graine_de(0x436C617175650000ull, fut));
    c_autre_.semer(graine_de(f.graine, 2));

    bage_ = bx_ = ba_ = 0;
    eclats_ = std::clamp(static_cast<int>(v[K_fut_bruit_eclats][0]), 1, 4);
    bruit_fini_ = false;
    for (double& p : mph_) p = 0;
    coupure_vue_ = reso_vue_ = -1;
    for (int c = 0; c < 2; c++) {
        b_meme_[c].semer(graine_de(0x4272756974000000ull, fut, static_cast<std::uint64_t>(c)));
        b_autre_[c].semer(graine_de(f.graine, 3, static_cast<std::uint64_t>(c)));
        filtre_[c] = {};
        for (double& r : rose_[c]) r = 0;
        b_montee_[c].vider();
    }
    // Les filtres qui montent se remplissent de bruit d'avance : il est là dès la première trame.
    for (int reste = retard_; reste > 0; reste -= LOT_MAX) {
        const int n = std::min(reste, LOT_MAX);
        souffler(tampon, n, c_meme_, c_autre_, v[K_fut_claque_hasard]);
        c_montee_.passer(tampon, n, haut);
        for (int c = 0; c < (large_ ? 2 : 1); c++) {
            souffle_du_bruit(tampon, n, c, v);
            b_montee_[c].passer(tampon, n, haut);
        }
    }
}

void Coup::eteindre(double ms, bool tout_de_suite) noexcept [[clang::nonblocking]] {
    if (!sonne_) return;
    if (!fige_) {
        fige_ = true;
        for (int k = 0; k < CLES; k++) std::fill_n(figes_[k], LOT_MAX, derniers_[k]);
    }
    const double pas = 1 / (std::max(ms, 0.1) * par_ms_);
    if (pas_fondu_ <= 0) attente_fondu_ = tout_de_suite ? 0 : retard_;
    pas_fondu_ = std::max(pas_fondu_, pas);
}

// L'enveloppe d'une couche : « x », son temps compté en déclins, avance d'une trame.
double Coup::decroitre(double& x, double declin_ms) noexcept [[clang::nonblocking]] {
    x += 1 / (std::max(declin_ms, 1.0) * par_ms_);
    return x < FIN_X ? std::exp(-SOIXANTE * x) : 0;
}

void Coup::corps(const Lot& lot, const double* const* v, double* h) noexcept [[clang::nonblocking]] {
    if (corps_fini_) return;
    const int onde = static_cast<int>(v[K_fut_corps_onde][0]);
    const bool la = allume(v[K_fut_corps_actif]);
    auto forme = [onde](double p, double pas) {
        if (onde == 0) return sinus_tours(p);
        p -= std::floor(p);
        if (onde == 2) return carre(p, std::min(pas, 0.25));
        return triangle(p, std::min(pas, 0.25));
    };
    const bool debut = inc_ < 0;
    double vitesse_vue = -1, k_exces = 0;
    for (int i = 0; i < lot.n; i++) {
        const double rapport = v[K_fut_corps_rapport][i], second = 0.01 * v[K_fut_corps_second][i];
        const double accord = v[K_fut_corps_accord][i], chute = std::exp2(v[K_fut_corps_chute][i] * DEMI_TON) - 1;
        const double niveau = la ? gain_de(v[K_fut_corps_niveau][i]) : 0;
        const double g1 = std::min(1.0, 2 - 2 * second), g2 = std::min(1.0, 2 * second);
        if (v[K_fut_corps_vitesse][i] != vitesse_vue) {
            vitesse_vue = v[K_fut_corps_vitesse][i];
            k_exces = std::exp(-1 / (std::max(vitesse_vue, 0.05) * par_ms_));
        }
        if (debut && i == 0) {
            inc_ = accord * (1 + chute) / fh_;
            a1_ = niveau * g1;
            a2_ = niveau * g2;
            fm_ = 0.01 * v[K_fut_corps_fm][i];
        }
        // Où en seront la hauteur, les volumes et la FM à la trame suivante : on y va en ligne droite.
        exces_ *= k_exces;
        const double inc = accord * (1 + chute * exces_) / fh_;
        double e1 = 0, e2 = 0;
        const double declin = v[K_fut_corps_declin][i], c = v[K_fut_corps_courbe][i];
        if (c == 0) {
            e1 = decroitre(x1_, declin);
            e2 = decroitre(x2_, declin * 0.01 * v[K_fut_corps_second_declin][i]);
        } else {
            // La courbe plie le temps : négative, le son tombe vite puis traîne ; positive, il tient puis tombe.
            const double p = std::exp2(0.015 * c);
            decroitre(x1_, declin);
            decroitre(x2_, declin * 0.01 * v[K_fut_corps_second_declin][i]);
            const double y1 = std::pow(x1_, p), y2 = std::pow(x2_, p);
            e1 = y1 < FIN_X ? std::exp(-SOIXANTE * y1) : 0;
            e2 = y2 < FIN_X ? std::exp(-SOIXANTE * y2) : 0;
        }
        const double a1 = niveau * g1 * e1, a2 = niveau * g2 * e2;
        // La FM : le second son plie la phase du premier, de moins en moins.
        const double fm = 0.01 * v[K_fut_corps_fm][i] * std::exp(-0.7 * SOIXANTE * x2_);
        const double di = (inc - inc_) * lot.ctx->inv_facteur, d1 = (a1 - a1_) * lot.ctx->inv_facteur, d2 = (a2 - a2_) * lot.ctx->inv_facteur,
                     df = (fm - fm_) * lot.ctx->inv_facteur;
        double* s = h + i * facteur_;
        if (a1 == 0 && a2 == 0 && a1_ == 0 && a2_ == 0) {
            ph1_ += inc * facteur_;
            ph2_ += rapport * inc * facteur_;
        } else {
            for (int j = 0; j < facteur_; j++) {
                double p = ph1_;
                if (fm_ + df * j > 0) p += (fm_ + df * j) * 0.8 * sinus_tours(ph2_);
                double y = (a1_ + d1 * j) * forme(p, inc_);
                if (a2_ + d2 * j > 0) y += (a2_ + d2 * j) * forme(ph2_, rapport * inc_);
                s[j] += y;
                ph1_ += inc_;
                ph2_ += rapport * inc_;
                inc_ += di;
            }
        }
        ph1_ -= std::floor(ph1_);
        ph2_ -= std::floor(ph2_);
        inc_ = inc;
        a1_ = a1;
        a2_ = a2;
        fm_ = fm;
        if (e1 == 0 && e2 == 0) {
            corps_fini_ = true;
            return;
        }
    }
}

// Le sample, à la fréquence de la carte puis à la fréquence haute : d'un seul côté, il va aux deux.
void Coup::sample(const Lot& lot, const double* const* v, double* g, double* d) noexcept [[clang::nonblocking]] {
    double cotes[2][LOT_MAX] = {}, haut[HAUT_MAX];
    if (echantillon_.finie()) e_reste_ -= lot.n;
    else {
        echantillon_.lire(v[K_fut_huit_accord], v[K_fut_huit_declin], cotes[0], cotes[1], lot.n);
        for (int c = 0; c < e_cotes_; c++)
            for (int i = 0; i < lot.n; i++) cotes[c][i] *= gain_du_sample(v[K_fut_echantillon_niveau][i], v[K_fut_echantillon_gain][i]);
    }
    for (int c = 0; c < e_cotes_; c++) {
        e_montee_[c].passer(cotes[c], lot.n, haut);
        double* vers = c == 0 ? g : d;
        for (int j = 0; j < lot.nh; j++) vers[j] += haut[j];
        if (large_ && e_cotes_ == 1)
            for (int j = 0; j < lot.nh; j++) d[j] += haut[j];
    }
}

void Coup::claque(const Lot& lot, const double* const* v, double* h) noexcept [[clang::nonblocking]] {
    if (claque_finie_) return;
    const int sorte = static_cast<int>(v[K_fut_claque_sorte][0]);
    const bool la = allume(v[K_fut_claque_actif]);
    double souffle[HAUT_MAX];
    if (sorte == SOUFFLE) {
        double t[LOT_MAX];
        souffler(t, lot.n, c_meme_, c_autre_, v[K_fut_claque_hasard]);
        c_montee_.passer(t, lot.n, souffle);
    }
    for (int i = 0; i < lot.n; i++) {
        if (!claque_partie_) {
            if (cage_ < v[K_fut_claque_retard][i] * par_ms_) {
                cage_ += 1;
                continue;
            }
            claque_partie_ = true;
            cage_ = 0;
        }
        const double durete = 0.01 * v[K_fut_claque_durete][i], duree = std::max(v[K_fut_claque_duree][i], 1.0);
        const double hauteur = v[K_fut_claque_hauteur][i] * c_hauteur_;
        // La vélocité : à 100 %, la claque la suit comme le reste ; à 0, elle claque toujours aussi fort.
        const double vv = 0.01 * v[K_fut_claque_velocite][i];
        const double niveau = (la ? gain_de(v[K_fut_claque_niveau][i]) : 0) * c_niveau_ * (1 + (velocite_ - 1) * vv) / velocite_;
        // Molle, elle monte en un tiers de sa durée ; dure, tout de suite.
        const double attaque = (1 - durete) * 0.3 * duree * par_ms_;
        if (cage_ == 0) ca_ = attaque > 0 ? 0 : niveau;
        const double env = decroitre(cx_, duree);
        cage_ += 1;
        const double a = niveau * env * (attaque > 0 ? std::min(1.0, cage_ / attaque) : 1);
        const double da = (a - ca_) * lot.ctx->inv_facteur;
        const double k_haut = std::exp(-2 * PI * v[K_fut_claque_coupe_bas][i] / fh_), k_bas = 1 - std::exp(-2 * PI * hauteur / fh_);
        double* s = h + i * facteur_;
        if (ca_ != 0 || a != 0) {
            const double inc = std::min(hauteur / fh_, 0.2);
            double pas1 = inc, pas2 = 0, k1 = 1, k2 = 0, force = 0;
            if (sorte == CLIC) {
                // Un sinus qui tombe, d'autant plus haut et d'autant plus carré que la claque est dure.
                cexces_ *= std::exp(-1 / (duree * par_ms_ / 12));
                pas1 = std::min(inc * (1 + 3 * durete * cexces_), 0.2);
                force = 3 * durete;
            } else if (sorte == BOIS) {
                // Deux modes d'une barre courte ; le second, plus bref, dit la dureté.
                pas2 = std::min(1.52 * inc, 0.2);
                k2 = 1.2 * durete * env;
                k1 = 1 - 0.4 * durete;
            } else if (sorte == CLAQUE_METAL) {
                pas2 = std::min(1.4142 * inc, 0.2);
                k2 = (0.15 + 0.85 * durete) * env;
            }
            for (int j = 0; j < facteur_; j++) {
                double y = 0;
                if (sorte == SOUFFLE) {
                    clp_ += k_bas * (souffle[i * facteur_ + j] - clp_);
                    y = PLEIN_SOUFFLE * clp_;
                } else {
                    y = sorte == CLAQUE_METAL ? sinus_tours(cph1_ + k2 * sinus_tours(cph2_)) : k1 * sinus_tours(cph1_);
                    if (sorte == BOIS) y += k2 * sinus_tours(cph2_);
                    if (force > 0) y *= (1 + force) / (1 + force * std::fabs(y));
                    cph1_ += pas1;
                    cph2_ += pas2;
                }
                y *= ca_ + da * j;
                // Le coupe-bas : ce que garde un passe-bas d'un pôle, retiré.
                chp_ = k_haut * chp_ + (1 - k_haut) * y;
                s[j] += y - chp_;
            }
            cph1_ -= std::floor(cph1_);
            cph2_ -= std::floor(cph2_);
        } else if (chp_ != 0) {
            for (int j = 0; j < facteur_; j++) {
                chp_ *= k_haut;
                s[j] -= chp_;
            }
            if (std::fabs(chp_) < 1e-6) chp_ = 0;
        }
        ca_ = a;
        if (env == 0 && chp_ == 0) {
            claque_finie_ = true;
            return;
        }
    }
}

void Coup::bruit(const Lot& lot, const double* const* v, double* g, double* d) noexcept [[clang::nonblocking]] {
    if (bruit_fini_) return;
    const int sorte = static_cast<int>(v[K_fut_bruit_sorte][0]), genre = static_cast<int>(v[K_fut_bruit_filtre][0]);
    const bool la = allume(v[K_fut_bruit_actif]);
    const int cotes = large_ ? 2 : 1;
    double hauts[2][HAUT_MAX];
    const bool muet = (!la || v[K_fut_bruit_niveau][0] == 0) && ba_ == 0 && (!la || v[K_fut_bruit_niveau][lot.n - 1] == 0);
    if (!muet)
        for (int c = 0; c < cotes; c++) {
            double t[LOT_MAX];
            souffle_du_bruit(t, lot.n, c, v);
            b_montee_[c].passer(t, lot.n, hauts[c]);
        }
    for (int i = 0; i < lot.n; i++) {
        const double ecart = v[K_fut_bruit_ecart][i] * par_ms_, debut_traine = (eclats_ - 1) * ecart;
        // Le volume à l'instant « age » : les éclats, puis la traîne qui part avec le dernier.
        auto volume = [&](double age) {
            double e = 0;
            if (eclats_ > 1) {
                const double k = std::min(std::floor(age / ecart), eclats_ - 1.0), x = (age - k * ecart) / (2.7631 * ecart);
                e = x < FIN_X ? std::exp(-SOIXANTE * x) : 0;
            }
            if (age >= debut_traine) e += (eclats_ > 1 ? 0.01 * v[K_fut_bruit_traine][i] : 1.0) * (bx_ < FIN_X ? std::exp(-SOIXANTE * bx_) : 0);
            const double attaque = v[K_fut_bruit_attaque][i] * par_ms_;
            return age < attaque ? e * age / attaque : e;
        };
        const double niveau = la ? PLEIN_BRUIT * gain_de(v[K_fut_bruit_niveau][i]) : 0;
        const double de = niveau * volume(bage_);
        bage_ += 1;
        if (bage_ > debut_traine) bx_ += 1 / (std::max(v[K_fut_bruit_declin][i], 1.0) * par_ms_);
        // D'une trame à l'autre en ligne droite, sauf au départ d'un éclat, qui est franc.
        const double a = niveau * volume(bage_);
        const double pente = a > de && v[K_fut_bruit_attaque][i] <= 0 ? 0 : (a - de) * lot.ctx->inv_facteur;
        const double depart = de;
        ba_ = a;
        if (de != 0 || a != 0) {
            const double coupure = v[K_fut_bruit_coupure][i], reso = v[K_fut_bruit_reso][i];
            if (coupure != coupure_vue_ || reso != reso_vue_) {
                coupure_vue_ = coupure;
                reso_vue_ = reso;
                const double q = q_de(reso), t = std::tan(PI * std::min(coupure / fh_, 0.45));
                fk_ = 1 / q;
                fa1_ = 1 / (1 + t * (t + fk_));
                fa2_ = t * fa1_;
                fa3_ = t * fa2_;
                fnorme_ = 1 / std::sqrt(std::max(1.0, q));
            }
            const double st = 0.01 * v[K_fut_bruit_stereo][i] * (PI / 4), cs = large_ ? std::cos(st) : 1, sn = large_ ? std::sin(st) : 0;
            const double mele = 0.01 * v[K_fut_bruit_mele][i];
            double incs[6] = {};
            if (sorte == SORTE_METAL) {
                const double k = std::exp2(v[K_fut_bruit_accord][i] * DEMI_TON) / fh_;
                for (int m = 0; m < 6; m++) incs[m] = METAL[m] * k;
            }
            double *milieu = &hauts[0][i * facteur_], *cote = &hauts[1][i * facteur_];
            if (sorte == SORTE_METAL) {
                double pairs[FACTEUR_MAX] = {}, impairs[FACTEUR_MAX] = {};
                for (int m = 0; m < 6; m++) {
                    double* vers = m % 2 == 0 ? pairs : impairs;
                    const double p = mph_[m], inc = incs[m], fin = p + facteur_ * inc;
                    if ((p > inc && fin < 0.5 - inc) || (p > 0.5 + inc && fin < 1 - inc)) {
                        // Aucun bord dans cette trame, presque toujours : le carré ne bouge pas.
                        const double y = p < 0.5 ? 1 : -1;
                        for (int j = 0; j < facteur_; j++) vers[j] += y;
                        mph_[m] = fin;
                    } else {
                        for (int j = 0; j < facteur_; j++) {
                            vers[j] += carre(mph_[m], inc);
                            mph_[m] += inc;
                            if (mph_[m] >= 1) mph_[m] -= 1;
                        }
                    }
                }
                const double fort = (1 - mele) * FORCE_METAL;
                for (int j = 0; j < facteur_; j++) {
                    milieu[j] = mele * milieu[j] + fort * (pairs[j] + impairs[j]);
                    if (large_) cote[j] = mele * cote[j] + fort * (pairs[j] - impairs[j]);
                }
            }
            // La sortie du filtre : une part de l'entrée, de sa bande et de son grave.
            double m0 = 0, m1 = 0, m2 = 0;
            switch (genre) {
                case 0: m2 = fnorme_; break;
                case 1: m1 = fk_; break;                                    // un gain de 1 au centre
                case 2: m0 = fnorme_, m1 = -fnorme_ * fk_, m2 = -fnorme_; break;
                default: m0 = 1, m1 = -fk_; break;
            }
            for (int c = 0; c < cotes; c++) {
                double* vers = (c == 0 ? g : d) + i * facteur_;
                const double sc = c == 0 ? sn : -sn;
                double ic1 = filtre_[c].ic1, ic2 = filtre_[c].ic2;
                for (int j = 0; j < facteur_; j++) {
                    const double x = large_ ? cs * milieu[j] + sc * cote[j] : milieu[j];
                    const double v3 = x - ic2, v1 = fa1_ * ic1 + fa2_ * v3, v2 = ic2 + fa2_ * ic1 + fa3_ * v3;
                    ic1 = 2 * v1 - ic1;
                    ic2 = 2 * v2 - ic2;
                    vers[j] += (depart + pente * j) * (m0 * x + m1 * v1 + m2 * v2);
                }
                filtre_[c] = {ic1, ic2};
            }
        }
        if (bx_ >= FIN_X && bage_ > debut_traine + 5 * ecart * (eclats_ > 1 ? 1 : 0)) {
            bruit_fini_ = true;
            ba_ = 0;
            return;
        }
    }
}

// La saturation, à la fréquence haute, et sans repliement : la moyenne de la courbe entre deux
// échantillons (sa primitive), au lieu de sa valeur en un point (ADAA du premier ordre).
void Coup::saturer(const Lot& lot, const double* const* v, double* g, double* d) noexcept [[clang::nonblocking]] {
    const double* s = v[K_fut_couleur_saturation];
    if (!allume(v[K_fut_couleur_actif]) || (s[0] <= 0 && s[lot.n - 1] <= 0)) {
        sature_ = false;
        return;
    }
    const int genre = static_cast<int>(v[K_fut_couleur_genre][0]);
    if (!sature_) {
        pousse_ = pousse_de(std::max(s[0], 0.1));
        for (int c = 0; c < 2; c++) u_[c] = pousse_ * (c == 0 ? g : d)[0];
        sature_ = true;
    }
    for (int i = 0; i < lot.n; i++) {
        const double vers = pousse_de(std::max(s[i], 0.1)), dp = (vers - pousse_) * lot.ctx->inv_facteur;
        // Ce qui entre à ±1 ressort à ±1 : la course de la courbe à ce gain, menée comme lui en ligne droite.
        const double course = 0.5 * (courbe(genre, pousse_) - courbe(genre, -pousse_));
        const double dc = (0.5 * (courbe(genre, vers) - courbe(genre, -vers)) - course) * lot.ctx->inv_facteur;
        for (int c = 0; c < (large_ ? 2 : 1); c++) {
            double* x = (c == 0 ? g : d) + i * facteur_;
            double u1 = u_[c], f1 = primitive(genre, u1);
            for (int j = 0; j < facteur_; j++) {
                const double u = (pousse_ + dp * j) * x[j], f = primitive(genre, u), du = u - u1;
                x[j] = (std::fabs(du) < 1e-5 ? courbe(genre, 0.5 * (u + u1)) : (f - f1) / du) / (course + dc * j);
                u1 = u;
                f1 = f;
            }
            u_[c] = u1;
        }
        pousse_ = vers;
    }
}

// À la fréquence de la carte : l'écrasement, les graves et les aigus.
void Coup::colorer(const Lot& lot, const double* const* v, double* g, double* d) noexcept [[clang::nonblocking]] {
    if (!allume(v[K_fut_couleur_actif])) return;
    const int cotes = large_ ? 2 : 1;
    double* canaux[2] = {g, d};
    double graves_vus = 0, aigus_vus = 0, gg = 0, ga = 0;
    for (int i = 0; i < lot.n; i++) {
        // Une courbe qui n'est pas symétrique déplace le centre : on le ramène.
        const double c5 = std::min(1.0, 0.2 * v[K_fut_couleur_saturation][i]);
        for (int c = 0; c < cotes; c++) {
            continu_[c] += k_continu_ * (c5 * canaux[c][i] - continu_[c]);
            canaux[c][i] -= continu_[c];
        }
        const double fort = std::max(std::fabs(g[i]), large_ ? std::fabs(d[i]) : 0);
        ecrase_ += (fort > ecrase_ ? k_monte_ : k_descend_) * (fort - ecrase_);
        double k = 1;
        // Plus le son faiblit, plus il est remonté : la frappe garde son niveau, sa queue gonfle.
        if (v[K_fut_couleur_ecrase][i] > 0) k = std::pow(std::max(ecrase_, 0.01), -0.0075 * v[K_fut_couleur_ecrase][i]);
        if (v[K_fut_couleur_graves][i] != graves_vus) {
            graves_vus = v[K_fut_couleur_graves][i];
            gg = std::pow(10.0, graves_vus / 20) - 1;
        }
        if (v[K_fut_couleur_aigus][i] != aigus_vus) {
            aigus_vus = v[K_fut_couleur_aigus][i];
            ga = std::pow(10.0, aigus_vus / 20) - 1;
        }
        for (int c = 0; c < cotes; c++) {
            const double x = k * canaux[c][i];
            grave_[c] += k_grave_ * (x - grave_[c]);
            aigu_[c] += k_aigu_ * (x - aigu_[c]);
            canaux[c][i] = x + gg * grave_[c] + ga * (x - aigu_[c]);
        }
    }
}

void Coup::rendre(const Lot& lot, const double* const* vivants, const SortieInstrument& sortie, double* seul) noexcept [[clang::nonblocking]] {
    if (!sonne_) return;
    const double* const* v = fige_ ? vue_figee_ : vivants;
    double hg[HAUT_MAX], hd[HAUT_MAX], g[LOT_MAX], d[LOT_MAX];
    std::fill_n(hg, lot.nh, 0.0);
    if (large_) std::fill_n(hd, lot.nh, 0.0);
    bool fini = false;
    if (tel_quel_) {
        double t[LOT_MAX];
        lire_ds(t, lot.n);
        c_montee_.passer(t, lot.n, hg);
        fini = lecture_.finie();
        // La montée rend encore ce qu'elle a : son retard s'ajoute à celui du retour.
        if (!fini) queue_ = 2 * retard_ + LOT_MAX;
    } else {
        // Le corps et la claque sont au centre : à part, puis des deux côtés.
        corps(lot, v, hg);
        claque(lot, v, hg);
        if (large_) std::copy_n(hg, lot.nh, hd);
        if (e_reste_ > 0) sample(lot, v, hg, hd);
        bruit(lot, v, hg, hd);
        if (avant_ != 1)
            for (int j = 0; j < lot.nh; j++) {
                hg[j] *= avant_;
                if (large_) hd[j] *= avant_;
            }
        // Une couche qu'on n'entend pas n'a pas à faire durer le coup.
        auto tue = [&](int actif, int niveau) { return !allume(v[actif]) || v[niveau][0] == 0; };
        fini = e_reste_ <= 0 && (corps_fini_ || tue(K_fut_corps_actif, K_fut_corps_niveau)) && (claque_finie_ || tue(K_fut_claque_actif, K_fut_claque_niveau)) &&
               (bruit_fini_ || tue(K_fut_bruit_actif, K_fut_bruit_niveau));
        if (!fini) queue_ = retard_ + LOT_MAX;
    }
    if (!pur_) saturer(lot, v, hg, hd);
    retour_[0].passer(hg, lot.n, g);
    if (large_) retour_[1].passer(hd, lot.n, d);
    if (!pur_) colorer(lot, v, g, d);

    for (int i = 0; i < lot.n; i++) {
        double a = pur_ ? apres_ : apres_ * gain_de(v[K_fut_couleur_volume][i]);
        if (pas_fondu_ > 0) {
            if (attente_fondu_ > 0) attente_fondu_--;
            else fondu_ = std::max(0.0, fondu_ - pas_fondu_);
            a *= 0.5 - 0.5 * std::cos(PI * fondu_);
        }
        const double p = 0.01 * v[K_fut_couleur_pano][i];
        const double x = a * g[i], y = large_ ? a * d[i] : x;
        const double sg = x * (p > 0 ? 1 - p : 1), sd = y * (p < 0 ? 1 + p : 1);
        seul[i] += 0.5 * (x + y);
        sortie.gauche[i] += sg;
        sortie.droite[i] += sd;
        const double echo = 0.01 * v[K_fut_couleur_echo][i], reverbe = 0.01 * v[K_fut_couleur_reverbe][i];
        if (sortie.echo[0] != nullptr) {
            sortie.echo[0][i] += echo * sg;
            sortie.echo[1][i] += echo * sd;
        }
        if (sortie.reverbe[0] != nullptr) {
            sortie.reverbe[0][i] += reverbe * sg;
            sortie.reverbe[1][i] += reverbe * sd;
        }
    }
    if (!fige_)
        for (int k = 0; k < CLES; k++) derniers_[k] = v[k][lot.n - 1];
    if (fini) queue_ -= lot.n;
    if (queue_ <= 0 || (pas_fondu_ > 0 && fondu_ <= 0)) couper();
}

}  // namespace atelier::batterie
