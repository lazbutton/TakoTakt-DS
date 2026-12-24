// TakoTakt Atelier : le suréchantillonnage (voir surech.h).
#include "noyau/surech.h"

#include <algorithm>
#include <cmath>
#include <cstring>
#include <mutex>
#include <numbers>
#include <utility>

#if defined(__aarch64__)
#include <arm_neon.h>
#endif

namespace atelier {

namespace {

constexpr double PI = std::numbers::pi;
// Ce que vise la conception, avec de la marge sur les −120 dB promis.
constexpr double ATTENUATION_DB = 128;

// La fonction de Bessel modifiée d'ordre 0, par sa série.
double bessel_i0(double x) {
    double somme = 1, terme = 1;
    for (int k = 1; k < 200; k++) {
        terme *= (x / (2 * k)) * (x / (2 * k));
        somme += terme;
        if (terme < 1e-20 * somme) break;
    }
    return somme;
}

// Un demi-bande de centre c : le sinus cardinal de la moitié de la fréquence, sous une fenêtre de
// Kaiser, ramené à un gain de 1 dans le grave.
DemiBande demi_bande(int c) {
    const double beta = 0.1102 * (ATTENUATION_DB - 8.7);
    DemiBande f;
    f.c = c;
    f.centre = 0.5;
    double somme = 0.5;
    for (int d = 1; d <= c; d += 2) {
        const double x = static_cast<double>(d) / (c + 1);
        const double fenetre = bessel_i0(beta * std::sqrt(1 - x * x)) / bessel_i0(beta);
        const double h = (d % 4 == 1 ? 1.0 : -1.0) / (PI * d) * fenetre;
        f.a.push_back(h);
        somme += 2 * h;
    }
    f.centre /= somme;
    for (double& h : f.a) h /= somme;
    return f;
}

// Le plus court qui garde plat jusqu'à « bord » et coupe au-delà de 0,5 − bord (en parts de sa
// fréquence de travail).
DemiBande le_plus_court(double bord) {
    const double plafond = std::pow(10.0, -(ATTENUATION_DB - 4) / 20);
    for (int c = 3;; c++) {
        DemiBande f = demi_bande(c);
        bool bon = true;
        const int points = 64 * (c + 1);
        for (int i = 0; i <= points && bon; i++) {
            const double x = bord * i / points;
            bon = std::fabs(f.gain(x) - 1) <= plafond && std::fabs(f.gain(0.5 - x)) <= plafond;
        }
        if (bon || c > 4000) return f;
    }
}

// Le dernier étage : plat jusqu'à « bord », rien au-delà de 0,25 (la moitié de la fréquence de la carte, en part
// de sa fréquence de travail), et la coupure entre les deux.
DemiBande filtre_raide(int c, double bord) {
    const double beta = 0.1102 * (ATTENUATION_DB - 8.7), coupe = bord + 0.25;       // deux fois le milieu
    DemiBande f;
    f.c = c;
    f.centre = coupe;
    double somme = f.centre;
    for (int d = 1; d <= c; d++) {
        const double x = static_cast<double>(d) / (c + 1);
        const double h = std::sin(PI * coupe * d) / (PI * d) * bessel_i0(beta * std::sqrt(1 - x * x)) / bessel_i0(beta);
        (d % 2 == 1 ? f.a : f.pairs).push_back(h);
        somme += 2 * h;
    }
    f.centre /= somme;
    for (double& h : f.a) h /= somme;
    for (double& h : f.pairs) h /= somme;
    return f;
}

// Le plus court qui tient les deux bouts. La longueur que donne la formule de Kaiser, puis ce qui manque.
DemiBande le_plus_court_raide(double bord) {
    const double plafond = std::pow(10.0, -(ATTENUATION_DB - 4) / 20);
    for (int c = static_cast<int>(0.45 * (ATTENUATION_DB - 8) / (2.285 * 2 * PI * (0.25 - bord)));; c++) {
        DemiBande f = filtre_raide(c, bord);
        bool bon = true;
        const int points = 4 * (c + 1);
        for (int i = 0; i <= points && bon; i++) {
            const double x = static_cast<double>(i) / points;
            bon = std::fabs(f.gain(bord * x) - 1) <= plafond && std::fabs(f.gain(0.25 + 0.25 * x)) <= plafond;
        }
        if (bon || c > 4000) return f;
    }
}

// Une somme de produits, sur huit rangs à la fois : le compilateur ne range pas de lui-même une somme en
// parallèle. Chaque rang ajoute ses produits sans arrondi entre le produit et l'addition (fma), puis les huit
// rangs s'ajoutent deux à deux ; ce qui reste (moins de huit) s'ajoute à la suite, de même. Écrit opération par
// opération : le nombre rendu ne dépend ni du compilateur ni de ses réglages, et il est celui d'avant S41, où
// ces lignes laissaient le compilateur choisir (il choisissait cela).
#if defined(__aarch64__)
#define ATELIER_QUATRE_SOMMES 1
struct Lus {
    float64x2_t a, b, c, d;     // huit nombres à la suite
};
inline Lus lire8(const double* p) noexcept [[clang::nonblocking]] { return {vld1q_f64(p), vld1q_f64(p + 2), vld1q_f64(p + 4), vld1q_f64(p + 6)}; }
struct Huit {
    float64x2_t a = vdupq_n_f64(0), b = vdupq_n_f64(0), c = vdupq_n_f64(0), d = vdupq_n_f64(0);
    void ajouter(const Lus& h, const Lus& x) noexcept [[clang::nonblocking]] {
        a = vfmaq_f64(a, h.a, x.a);
        b = vfmaq_f64(b, h.b, x.b);
        c = vfmaq_f64(c, h.c, x.c);
        d = vfmaq_f64(d, h.d, x.d);
    }
    double somme() const noexcept [[clang::nonblocking]] {
        return ((vgetq_lane_f64(a, 0) + vgetq_lane_f64(a, 1)) + (vgetq_lane_f64(b, 0) + vgetq_lane_f64(b, 1))) +
               ((vgetq_lane_f64(c, 0) + vgetq_lane_f64(c, 1)) + (vgetq_lane_f64(d, 0) + vgetq_lane_f64(d, 1)));
    }
};

double produit(const double* h, const double* x, int n) noexcept [[clang::nonblocking]] {
    Huit s;
    int k = 0;
    for (; k + 8 <= n; k += 8) s.ajouter(lire8(h + k), lire8(x + k));
    double y = s.somme();
    for (; k < n; k++) y = std::fma(h[k], x[k], y);
    return y;
}

// Quatre de ces sommes ensemble (S41). Chacune se calcule exactement comme seule : les mêmes opérations, dans
// le même ordre, donc le même nombre au bit près (surech_les_etages_au_bit_pres). Ce qui presse, mesuré, ce
// sont les lectures en mémoire : une somme seule lit deux nombres par produit. Quatre sommes voisines lisent
// presque les mêmes : leurs coefficients une fois pour toutes, leurs échantillons une fois pour plusieurs.

// Quatre sorties d'un étage qui descend : produit(h, x), produit(h, x + 2), produit(h, x + 4), produit(h, x + 6).
void descendre4(const double* h, const double* x, int n, double* y) noexcept [[clang::nonblocking]] {
    Huit s0, s1, s2, s3;
    int k = 0;
    for (; k + 8 <= n; k += 8) {
        const Lus hh = lire8(h + k);
        const double* e = x + k;
        const float64x2_t v0 = vld1q_f64(e), v1 = vld1q_f64(e + 2), v2 = vld1q_f64(e + 4), v3 = vld1q_f64(e + 6), v4 = vld1q_f64(e + 8),
                          v5 = vld1q_f64(e + 10), v6 = vld1q_f64(e + 12);
        s0.ajouter(hh, {v0, v1, v2, v3});
        s1.ajouter(hh, {v1, v2, v3, v4});
        s2.ajouter(hh, {v2, v3, v4, v5});
        s3.ajouter(hh, {v3, v4, v5, v6});
    }
    double a = s0.somme(), b = s1.somme(), c = s2.somme(), d = s3.somme();
    for (; k < n; k++) {
        a = std::fma(h[k], x[k], a);
        b = std::fma(h[k], x[k + 2], b);
        c = std::fma(h[k], x[k + 4], c);
        d = std::fma(h[k], x[k + 6], d);
    }
    y[0] = a;
    y[1] = b;
    y[2] = c;
    y[3] = d;
}

// Deux entrées d'un étage qui monte, à deux échantillons l'une de l'autre, et pour chacune sa sortie paire et
// son impaire : y[0] = produit(h, x), y[1] = produit(hi, x), y[4] = produit(h, x + 2), y[5] = produit(hi, x + 2).
void monter4(const double* h, const double* hi, const double* x, int n, double* y) noexcept [[clang::nonblocking]] {
    Huit s0, s1, s2, s3;
    int k = 0;
    for (; k + 8 <= n; k += 8) {
        const Lus hp = lire8(h + k), him = lire8(hi + k);
        const double* e = x + k;
        const float64x2_t v0 = vld1q_f64(e), v1 = vld1q_f64(e + 2), v2 = vld1q_f64(e + 4), v3 = vld1q_f64(e + 6), v4 = vld1q_f64(e + 8);
        const Lus x0{v0, v1, v2, v3}, x2{v1, v2, v3, v4};
        s0.ajouter(hp, x0);
        s1.ajouter(him, x0);
        s2.ajouter(hp, x2);
        s3.ajouter(him, x2);
    }
    double a = s0.somme(), b = s1.somme(), c = s2.somme(), d = s3.somme();
    for (; k < n; k++) {
        a = std::fma(h[k], x[k], a);
        b = std::fma(hi[k], x[k], b);
        c = std::fma(h[k], x[k + 2], c);
        d = std::fma(hi[k], x[k + 2], d);
    }
    y[0] = a;
    y[1] = b;
    y[4] = c;
    y[5] = d;
}

// Les étages demi-bande, eux, gardaient une boucle toute simple, que le compilateur rangeait à sa façon : en
// descendant, les produits de ses huit premiers coefficients (et de chaque huitaine entière) arrondis avant
// l'addition, les derniers non ; en montant, aucun. C'est écrit ici tel quel, pour que le son reste celui d'avant
// au bit près, quel que soit le compilateur ; et plusieurs sorties se calculent de front, chacune dans son ordre.

// Huit ou quatre sorties d'un demi-bande qui descend (V vecteurs de deux). « centres », « avant » et « apres » :
// les échantillons du centre et des deux côtés, rangés à la suite, une sortie après l'autre.
template <int V>
void demi_bas_v(double centre, const double* a, int na, const double* centres, const double* avant, const double* apres,
                double* y) noexcept [[clang::nonblocking]] {
#pragma STDC FP_CONTRACT OFF
    const float64x2_t ce = vdupq_n_f64(centre);
    float64x2_t s[V];
    for (int v = 0; v < V; v++) s[v] = vmulq_f64(ce, vld1q_f64(centres + 2 * v));
    const int rangees = na & ~7;
    int j = 0;
    for (; j < rangees; j++) {
        const float64x2_t aj = vld1q_dup_f64(a + j);
        for (int v = 0; v < V; v++) {
            const float64x2_t produit_arrondi = vmulq_f64(aj, vaddq_f64(vld1q_f64(avant - j + 2 * v), vld1q_f64(apres + j + 2 * v)));
            s[v] = vaddq_f64(s[v], produit_arrondi);
        }
    }
    for (; j < na; j++) {
        const float64x2_t aj = vld1q_dup_f64(a + j);
        for (int v = 0; v < V; v++) s[v] = vfmaq_f64(s[v], aj, vaddq_f64(vld1q_f64(avant - j + 2 * v), vld1q_f64(apres + j + 2 * v)));
    }
    for (int v = 0; v < V; v++) vst1q_f64(y + 2 * v, s[v]);
}

// Huit entrées d'un demi-bande qui monte : pour chacune, sa sortie de parité p (l'autre est l'entrée, retardée).
// « x » : l'entrée de la première ; « y » : sa sortie, les suivantes de deux en deux.
void demi_haut8(const double* h, int taille, int p, const double* x, double* y) noexcept [[clang::nonblocking]] {
    float64x2_t s[4] = {vdupq_n_f64(0), vdupq_n_f64(0), vdupq_n_f64(0), vdupq_n_f64(0)};
    for (int k = p; k < taille; k += 2) {
        const float64x2_t hk = vld1q_dup_f64(h + k);
        const double* e = x - (k - p) / 2;
        for (int v = 0; v < 4; v++) s[v] = vfmaq_f64(s[v], hk, vld1q_f64(e + 2 * v));
    }
    for (int v = 0; v < 4; v++) {
        y[4 * v] = vgetq_lane_f64(s[v], 0);
        y[4 * v + 2] = vgetq_lane_f64(s[v], 1);
    }
}
#else
double produit(const double* h, const double* x, int n) noexcept [[clang::nonblocking]] {
    double s[8] = {};
    int k = 0;
    for (; k + 8 <= n; k += 8)
        for (int i = 0; i < 8; i++) s[i] = std::fma(h[k + i], x[k + i], s[i]);
    double y = ((s[0] + s[1]) + (s[2] + s[3])) + ((s[4] + s[5]) + (s[6] + s[7]));
    for (; k < n; k++) y = std::fma(h[k], x[k], y);
    return y;
}
#endif

// Une sortie d'un demi-bande qui descend, puis d'un demi-bande qui monte : le calcul de référence, que les
// versions de front refont à l'identique.
double demi_bas(double centre, const double* a, int na, const double* milieu) noexcept [[clang::nonblocking]] {
#pragma STDC FP_CONTRACT OFF
    double y = centre * milieu[0];
    const int rangees = na & ~7;
    int j = 0;
    for (; j < rangees; j++) {
        const double produit_arrondi = a[j] * (milieu[-(2 * j + 1)] + milieu[2 * j + 1]);
        y = y + produit_arrondi;
    }
    for (; j < na; j++) y = std::fma(a[j], milieu[-(2 * j + 1)] + milieu[2 * j + 1], y);
    return y;
}

double demi_haut(const double* h, int taille, int p, const double* x) noexcept [[clang::nonblocking]] {
    double y = 0;
    for (int k = p; k < taille; k += 2) y = std::fma(h[k], x[-(k - p) / 2], y);
    return y;
}

}  // namespace

double DemiBande::gain(double f) const {
    double g = centre;
    for (std::size_t j = 0; j < a.size(); j++) g += 2 * a[j] * std::cos(2 * PI * f * static_cast<double>(2 * j + 1));
    for (std::size_t j = 0; j < pairs.size(); j++) g += 2 * pairs[j] * std::cos(2 * PI * f * static_cast<double>(2 * j + 2));
    return g;
}

double bande_plate(double frequence) { return std::min(20000.0, 0.4535 * frequence); }

namespace {

std::vector<DemiBande> concevoir(double frequence, int facteur, bool raide) {
    std::vector<DemiBande> cascade;
    const double plate = bande_plate(frequence);
    // Le dernier étage (de 2 fois à 1 fois) coupe ce qui se replierait : sous « plate », ou, raide, partout. Ceux
    // d'avant gardent tout ce qu'il laisse passer, et rejettent ce qui s'y replierait.
    const double passe = raide ? 0.5 * frequence : frequence - plate;
    for (int f = facteur; f > 2; f /= 2) cascade.push_back(le_plus_court(passe / (f * frequence)));
    if (facteur >= 2) cascade.push_back(raide ? le_plus_court_raide(plate / (2 * frequence)) : le_plus_court(plate / (2 * frequence)));
    // Le retard entier : la somme des centres, chacun compté à sa fréquence, doit tomber sur une trame.
    // Le premier étage, le moins cher, s'allonge pour cela.
    if (!cascade.empty()) {
        int somme = 0, poids = 1;
        for (const DemiBande& e : cascade) {
            somme += poids * e.c;
            poids *= 2;
        }
        const int manque = (facteur - somme % facteur) % facteur;
        if (manque > 0) cascade[0] = facteur > 2 || !raide ? demi_bande(cascade[0].c + manque) : filtre_raide(cascade[0].c + manque, plate / (2 * frequence));
    }
    return cascade;
}

}  // namespace

// Concevoir une cascade prend de 5 à 10 ms (chercher le filtre le plus court qui tient les visées), et un
// projet plein d'effets en demande des dizaines, toutes les mêmes : chacune n'est conçue qu'une fois (S41).
// Jamais depuis le fil du son : un module conçoit ses filtres dans son constructeur ou dans preparer().
std::vector<DemiBande> concevoir_cascade(double frequence, int facteur, bool raide) {
    struct Faite {
        double frequence;
        int facteur;
        bool raide;
        std::vector<DemiBande> cascade;
    };
    static std::mutex verrou;
    static std::vector<Faite> faites;
    const std::lock_guard<std::mutex> garde(verrou);
    for (const Faite& f : faites)
        if (f.frequence == frequence && f.facteur == facteur && f.raide == raide) return f.cascade;
    faites.push_back({frequence, facteur, raide, concevoir(frequence, facteur, raide)});
    return faites.back().cascade;
}

namespace {

// Le retard d'une cascade en descente, en trames de la carte.
int retard_de(const std::vector<DemiBande>& cascade, int facteur) {
    int somme = 0, poids = 1;
    for (const DemiBande& e : cascade) {
        somme += poids * e.c;
        poids *= 2;
    }
    return facteur > 1 ? somme / facteur : 0;
}

// Sa queue, en trames de la carte : après autant de trames de silence, plus aucun échantillon reçu n'est sous
// un de ses filtres (2c + 1 coefficients chacun), et tout ce qu'ils gardent vaut zéro.
int queue_de(const std::vector<DemiBande>& cascade, int facteur) {
    int somme = 0, poids = 1;
    for (const DemiBande& e : cascade) {
        somme += poids * (2 * e.c + 1);
        poids *= 2;
    }
    return facteur > 1 ? (somme + facteur - 1) / facteur : 0;
}

}  // namespace

namespace {

// Du plus ancien au plus récent, chacun multiplié par « gain ».
std::vector<double> tous_les_coefficients(const DemiBande& f, double gain) {
    std::vector<double> h(static_cast<std::size_t>(2 * f.c + 1), 0.0);
    h[static_cast<std::size_t>(f.c)] = gain * f.centre;
    for (int d = 1; d <= f.c; d++) {
        const auto j = static_cast<std::size_t>((d - 1) / 2);
        const std::vector<double>& v = d % 2 == 1 ? f.a : f.pairs;
        if (j < v.size()) h[static_cast<std::size_t>(f.c - d)] = h[static_cast<std::size_t>(f.c + d)] = gain * v[j];
    }
    return h;
}

}  // namespace

void EtageBas::preparer(const DemiBande& f, int entrees_max) {
    f_ = f;
    h_.clear();
    if (!f.pairs.empty()) h_ = tous_les_coefficients(f, 1);
    t_.assign(static_cast<std::size_t>(2 * f.c + entrees_max), 0.0);
    u_.assign(t_.size() + 2, 0.0);
}

void EtageBas::vider() noexcept [[clang::nonblocking]] { std::fill(t_.begin(), t_.end(), 0.0); }

void EtageBas::passer(const double* entrees, int n, double* sorties) noexcept [[clang::nonblocking]] {
    const int c = f_.c, passe = 2 * c;
    double* t = t_.data();
    std::memcpy(t + passe, entrees, static_cast<std::size_t>(n) * sizeof(double));
    const double* a = f_.a.data();
    const int na = static_cast<int>(f_.a.size()), taille = static_cast<int>(h_.size());
    if (taille > 0) {
        const double* h = h_.data();
        int m = 0;
#ifdef ATELIER_QUATRE_SOMMES
        for (; m + 4 <= n / 2; m += 4) descendre4(h, t + 2 * m, taille, sorties + m);
#endif
        for (; m < n / 2; m++) sorties[m] = produit(h, t + 2 * m, taille);
    } else {
        const int moitie = n / 2;
        int m = 0;
#ifdef ATELIER_QUATRE_SOMMES
        if (moitie >= 4) {
            // Les échantillons de chaque parité à la suite : le centre d'une sortie est de l'une, ses voisins de
            // l'autre, et ceux de la sortie suivante sont juste après.
            const int paires = (passe + n) / 2;
            double* pairs = u_.data();
            double* impairs = pairs + paires;
            for (int i = 0; i < paires; i++) {
                pairs[i] = t[2 * i];
                impairs[i] = t[2 * i + 1];
            }
            const bool impair = (c & 1) != 0;
            const double* centres = impair ? impairs + (c - 1) / 2 : pairs + c / 2;         // centres[m] : t[2m + c]
            const double* avant = impair ? pairs + (c - 1) / 2 : impairs + c / 2 - 1;       // avant[m − j] : t[2m + c − (2j + 1)]
            const double* apres = impair ? pairs + (c + 1) / 2 : impairs + c / 2;           // apres[m + j] : t[2m + c + (2j + 1)]
            for (; m + 8 <= moitie; m += 8) demi_bas_v<4>(f_.centre, a, na, centres + m, avant + m, apres + m, sorties + m);
            for (; m + 4 <= moitie; m += 4) demi_bas_v<2>(f_.centre, a, na, centres + m, avant + m, apres + m, sorties + m);
        }
#endif
        for (; m < moitie; m++) sorties[m] = demi_bas(f_.centre, a, na, t + 2 * m + c);
    }
    std::memmove(t, t + n, static_cast<std::size_t>(passe) * sizeof(double));
}

void EtageHaut::preparer(const DemiBande& f, int entrees_max) {
    f_ = f;
    h_ = tous_les_coefficients(f, 2);
    par_parite_ = 0;
    if (!f.pairs.empty()) {
        // La sortie 2m + p ne reçoit que les coefficients de la parité p : chacune les siens, rangés du plus ancien
        // échantillon au plus récent. L'une en a un de moins : un zéro le complète.
        par_parite_ = f.c + 1;
        std::vector<double> rangs(static_cast<std::size_t>(2 * par_parite_), 0.0);
        for (int p = 0; p < 2; p++)
            for (int k = p; k <= 2 * f.c; k += 2) rangs[static_cast<std::size_t>(p * par_parite_ + par_parite_ - 1 - k / 2)] = h_[static_cast<std::size_t>(k)];
        h_ = std::move(rangs);
    }
    t_.assign(static_cast<std::size_t>(f.c + 1 + entrees_max), 0.0);
}

void EtageHaut::vider() noexcept [[clang::nonblocking]] { std::fill(t_.begin(), t_.end(), 0.0); }

void EtageHaut::passer(const double* entrees, int n, double* sorties) noexcept [[clang::nonblocking]] {
    // Entre deux échantillons, un zéro : la sortie 2m + p ne reçoit que les coefficients de la parité p.
    const int c = f_.c, passe = c + 1, taille = 2 * c + 1;
    double* t = t_.data();
    std::memcpy(t + passe, entrees, static_cast<std::size_t>(n) * sizeof(double));
    const double* h = h_.data();
    if (par_parite_ > 0) {
        const double* hi = h + par_parite_;
        int m = 0;
#ifdef ATELIER_QUATRE_SOMMES
        // Quatre entrées : la première avec la troisième, la deuxième avec la quatrième.
        for (; m + 4 <= n; m += 4) {
            const double* x = t + passe + m - (par_parite_ - 1);
            monter4(h, hi, x, par_parite_, sorties + 2 * m);
            monter4(h, hi, x + 1, par_parite_, sorties + 2 * m + 2);
        }
#endif
        for (; m < n; m++) {
            const double* x = t + passe + m - (par_parite_ - 1);
            sorties[2 * m] = produit(h, x, par_parite_);
            sorties[2 * m + 1] = produit(hi, x, par_parite_);
        }
        std::memmove(t, t + n, static_cast<std::size_t>(passe) * sizeof(double));
        return;
    }
    const int pc = c & 1;       // la parité du centre : cette sortie-là est l'entrée, retardée
    const int p = 1 - pc;
    int m = 0;
#ifdef ATELIER_QUATRE_SOMMES
    for (; m + 8 <= n; m += 8) {
        const double* x = t + passe + m;
        for (int i = 0; i < 8; i++) sorties[2 * (m + i) + pc] = h[c] * x[i - (c - pc) / 2];
        demi_haut8(h, taille, p, x, sorties + 2 * m + p);
    }
#endif
    for (; m < n; m++) {
        const double* x = t + passe + m;        // x[0] : l'entrée m ; x[-k] : k plus tôt
        sorties[2 * m + pc] = h[c] * x[-(c - pc) / 2];
        sorties[2 * m + p] = demi_haut(h, taille, p, x);
    }
    std::memmove(t, t + n, static_cast<std::size_t>(passe) * sizeof(double));
}

Descente::Descente(double frequence, int facteur, int trames_max) : facteur_(facteur) {
    const std::vector<DemiBande> cascade = concevoir_cascade(frequence, facteur, true);
    retard_ = retard_de(cascade, facteur);
    queue_ = queue_de(cascade, facteur);
    int entrees = trames_max * facteur;
    for (const DemiBande& f : cascade) {
        g_.emplace_back().preparer(f, entrees);
        d_.emplace_back().preparer(f, entrees);
        entrees /= 2;
    }
}

void Descente::vider() noexcept [[clang::nonblocking]] {
    for (EtageBas& e : g_) e.vider();
    for (EtageBas& e : d_) e.vider();
}

void Descente::passer(double* gauche, double* droite, int n, double* sortie_g, double* sortie_d) noexcept [[clang::nonblocking]] {
    if (g_.empty()) {
        std::memmove(sortie_g, gauche, static_cast<std::size_t>(n) * sizeof(double));
        std::memmove(sortie_d, droite, static_cast<std::size_t>(n) * sizeof(double));
        return;
    }
    int k = n * facteur_;
    const std::size_t dernier = g_.size() - 1;
    for (std::size_t e = 0; e <= dernier; e++) {
        g_[e].passer(gauche, k, e == dernier ? sortie_g : gauche);
        d_[e].passer(droite, k, e == dernier ? sortie_d : droite);
        k /= 2;
    }
}

Surech::Surech(double frequence, int facteur, int trames_max) : facteur_(facteur) {
    const std::vector<DemiBande> cascade = concevoir_cascade(frequence, facteur, true);
    // L'aller a le même retard que le retour : les mêmes filtres, dans l'autre sens.
    retard_ = 2 * retard_de(cascade, facteur);
    int entrees = trames_max * facteur;
    for (const DemiBande& f : cascade) {
        dg_.emplace_back().preparer(f, entrees);
        dd_.emplace_back().preparer(f, entrees);
        entrees /= 2;
    }
    for (std::size_t e = cascade.size(); e-- > 0;) {
        mg_.emplace_back().preparer(cascade[e], entrees);
        md_.emplace_back().preparer(cascade[e], entrees);
        entrees *= 2;
    }
    brouillon_g_.assign(static_cast<std::size_t>(trames_max * facteur), 0.0);
    brouillon_d_.assign(brouillon_g_.size(), 0.0);
}

void Surech::vider() noexcept [[clang::nonblocking]] {
    for (EtageHaut& e : mg_) e.vider();
    for (EtageHaut& e : md_) e.vider();
    for (EtageBas& e : dg_) e.vider();
    for (EtageBas& e : dd_) e.vider();
}

void Surech::monter(const double* gauche, const double* droite, int n, double* haut_g, double* haut_d) noexcept [[clang::nonblocking]] {
    if (mg_.empty()) {
        std::memmove(haut_g, gauche, static_cast<std::size_t>(n) * sizeof(double));
        std::memmove(haut_d, droite, static_cast<std::size_t>(n) * sizeof(double));
        return;
    }
    // Un étage n'écrit pas là où il lit : d'un brouillon à la sortie, tour à tour, pour finir dans la sortie.
    const std::size_t etages = mg_.size();
    const double *lg = gauche, *ld = droite;
    int k = n;
    for (std::size_t e = 0; e < etages; e++) {
        const bool vers_sortie = (etages - 1 - e) % 2 == 0;
        double* eg = vers_sortie ? haut_g : brouillon_g_.data();
        double* ed = vers_sortie ? haut_d : brouillon_d_.data();
        mg_[e].passer(lg, k, eg);
        md_[e].passer(ld, k, ed);
        lg = eg;
        ld = ed;
        k *= 2;
    }
}

void Surech::descendre(double* haut_g, double* haut_d, int n, double* gauche, double* droite) noexcept [[clang::nonblocking]] {
    if (dg_.empty()) {
        std::memmove(gauche, haut_g, static_cast<std::size_t>(n) * sizeof(double));
        std::memmove(droite, haut_d, static_cast<std::size_t>(n) * sizeof(double));
        return;
    }
    int k = n * facteur_;
    const std::size_t dernier = dg_.size() - 1;
    for (std::size_t e = 0; e <= dernier; e++) {
        dg_[e].passer(haut_g, k, e == dernier ? gauche : haut_g);
        dd_[e].passer(haut_d, k, e == dernier ? droite : haut_d);
        k /= 2;
    }
}

}  // namespace atelier
