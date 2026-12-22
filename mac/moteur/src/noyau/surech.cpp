// TakoTakt Atelier : le suréchantillonnage (voir surech.h).
#include "noyau/surech.h"

#include <algorithm>
#include <cmath>
#include <cstring>
#include <numbers>
#include <utility>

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

// Une somme de produits, huit à la fois : le compilateur ne range pas de lui-même une somme en parallèle.
double produit(const double* h, const double* x, int n) noexcept [[clang::nonblocking]] {
    typedef double Huit __attribute__((vector_size(64), aligned(8), may_alias));
    Huit s = {};
    int k = 0;
    for (; k + 8 <= n; k += 8) s += *reinterpret_cast<const Huit*>(h + k) * *reinterpret_cast<const Huit*>(x + k);
    double y = ((s[0] + s[1]) + (s[2] + s[3])) + ((s[4] + s[5]) + (s[6] + s[7]));
    for (; k < n; k++) y += h[k] * x[k];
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

std::vector<DemiBande> concevoir_cascade(double frequence, int facteur, bool raide) {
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
}

void EtageBas::vider() noexcept [[clang::nonblocking]] { std::fill(t_.begin(), t_.end(), 0.0); }

void EtageBas::passer(const double* entrees, int n, double* sorties) noexcept [[clang::nonblocking]] {
    const int c = f_.c, passe = 2 * c;
    double* t = t_.data();
    std::memcpy(t + passe, entrees, static_cast<std::size_t>(n) * sizeof(double));
    const double* a = f_.a.data();
    const int na = static_cast<int>(f_.a.size()), taille = static_cast<int>(h_.size());
    if (taille > 0)
        for (int m = 0; m < n / 2; m++) sorties[m] = produit(h_.data(), t + 2 * m, taille);
    else for (int m = 0; m < n / 2; m++) {
        const double* milieu = t + 2 * m + c;
        double y = f_.centre * milieu[0];
        for (int j = 0; j < na; j++) y += a[j] * (milieu[-(2 * j + 1)] + milieu[2 * j + 1]);
        sorties[m] = y;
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
        for (int m = 0; m < n; m++) {
            const double* x = t + passe + m - (par_parite_ - 1);
            sorties[2 * m] = produit(h, x, par_parite_);
            sorties[2 * m + 1] = produit(h + par_parite_, x, par_parite_);
        }
        std::memmove(t, t + n, static_cast<std::size_t>(passe) * sizeof(double));
        return;
    }
    const int pc = c & 1;       // la parité du centre : cette sortie-là est l'entrée, retardée
    for (int m = 0; m < n; m++) {
        const double* x = t + passe + m;        // x[0] : l'entrée m ; x[-k] : k plus tôt
        sorties[2 * m + pc] = h[c] * x[-(c - pc) / 2];
        const int p = 1 - pc;
        double y = 0;
        for (int k = p; k < taille; k += 2) y += h[k] * x[-(k - p) / 2];
        sorties[2 * m + p] = y;
    }
    std::memmove(t, t + n, static_cast<std::size_t>(passe) * sizeof(double));
}

Descente::Descente(double frequence, int facteur, int trames_max) : facteur_(facteur) {
    const std::vector<DemiBande> cascade = concevoir_cascade(frequence, facteur, true);
    retard_ = retard_de(cascade, facteur);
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
