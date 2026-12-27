// TakoTakt Atelier : monter, former, redescendre (voir formeur.h).
#include "effets/couleur/formeur.h"

#include <algorithm>
#include <cmath>
#include <cstring>

namespace atelier::effets::couleur {

namespace {

// L'accent de la bande : +8 dB au-dessus de 3 à 7 kHz avant la forme, −8 après. Les aigus saturent les premiers.
constexpr double ACCENT_DB = 8, ACCENT_HZ = 4500;
// Ce que retardent, en échantillons hauts, la forme (un), le filtre qui rend les aigus (deux), le
// redressement (un). Par demi-pas : l'interpolation (trois), la forme et son retour (un, deux si le son est
// redressé), le filtre des aigus (deux).
constexpr int retard_haut(bool redresse, bool fin) noexcept { return fin ? (redresse ? 7 : 6) : (redresse ? 4 : 3); }
constexpr int trames(int hauts, int facteur) noexcept { return (hauts + facteur - 1) / facteur; }

}  // namespace

void CheminForme::preparer(const Contexte& ctx) {
    frequence_ = ctx.frequence;
    retard_ = 0;
    for (int q = 0; q < QUALITES; q++) {
        surech_[q] = faire_surech(ctx.frequence, 1 << q);
        retard_ = std::max(retard_, surech_[q]->retard() + trames(retard_haut(true, q == QUALITES - 1), 1 << q));
    }
    ligne_.preparer(retard_);
    const double racine = std::pow(10.0, ACCENT_DB / 40), g = std::tan(PI * ACCENT_HZ / ctx.frequence) * racine;
    // (G s + ω) / (s + ω), forme directe ; l'inverse échange le haut et le bas.
    ab0_ = (racine * racine + g) / (1 + g);
    ab1_ = (g - racine * racine) / (1 + g);
    aa1_ = (g - 1) / (1 + g);
    prendre({});
}

void CheminForme::prendre(const Recette& r) noexcept [[clang::nonblocking]] {
    recette_ = r;
    facteur_ = 1 << r.qualite;
    Surech& s = *surech_[r.qualite];
    s.vider();
    recette_.fin = r.fin && r.qualite == QUALITES - 1;
    pas_forme_ = recette_.fin ? 2 * facteur_ : facteur_;
    const int hauts = retard_haut(r.redresse, recette_.fin), pleines = trames(hauts, facteur_);
    comble_ = pleines * facteur_ - hauts;
    ligne_.vider(retard_ - s.retard() - pleines);
    moyenne_ = 1 - std::exp(-2 * PI * 15 / (frequence_ * pas_forme_));
    for (Canal& c : canaux_) c = {};
    neuf_ = true;
}

void CheminForme::mener(double& avant, const double* v, int n, double* haut) noexcept [[clang::nonblocking]] {
    const int f = pas_forme_;
    const double inv = 1.0 / f;
    for (int i = 0; i < n; i++) {
        const double ecart = (v[i] - avant) * inv;
        for (int k = 0; k < f; k++) haut[i * f + k] = avant + ecart * (k + 1);
        avant = v[i];
    }
}

void CheminForme::former_cote(Canal& c, double* v, int m) noexcept [[clang::nonblocking]] {
    double x[FIN_COULEUR + 2];
    if (recette_.redresse) {
        double r[FIN_COULEUR];
        x[0] = c.brut[0];
        x[1] = c.brut[1];
        std::memcpy(x + 2, v, static_cast<std::size_t>(m) * sizeof(double));
        redresser(x, m, r);
        for (int i = 0; i < m; i++) {
            // Une alternance : (x + |x|) / 2 ; les deux : |x|. Le x passe par la même moyenne que |x|.
            const double droit = (x[i] + 4 * x[i + 1] + x[i + 2]) * (1.0 / 6), w = redresses_[i];
            const double s = 0.5 * ((1 - w) * droit + (1 + w) * r[i]);
            c.continu += moyenne_ * (s - c.continu);
            v[i] = s - c.continu;
        }
        c.brut[0] = x[m];
        c.brut[1] = x[m + 1];
        c.continu = purger(c.continu);
    }
    if (neuf_) c.x[0] = c.x[1] = biaises_[0];       // au repos : le départ ne fait pas de saut
    x[0] = c.x[0];
    x[1] = c.x[1];
    for (int i = 0; i < m; i++) x[i + 2] = v[i] * gains_[i] + biaises_[i];
    c.x[0] = x[m];
    c.x[1] = x[m + 1];

    former(*recette_.formes[0], x, m, v);
    if (mele_[0] || mele_[1]) {
        double autre[2][FIN_COULEUR];
        for (int k = 0; k < FORMES - 1; k++)
            if (mele_[k]) former(*recette_.formes[k + 1], x, m, autre[k]);
            else std::fill_n(autre[k], m, 0.0);
        for (int i = 0; i < m; i++) v[i] = (1 - part_[0][i] - part_[1][i]) * v[i] + part_[0][i] * autre[0][i] + part_[1][i] * autre[1][i];
    }
    for (int i = 0; i < m; i++) v[i] -= repose_[i];
}

void CheminForme::un_cote(Canal& c, double* haut, int nh) noexcept [[clang::nonblocking]] {
    double y[HAUT_COULEUR + RESTE];
    double* neuves = y + RESTE;
    if (!recette_.fin) {
        former_cote(c, haut, nh);
        std::memcpy(neuves, haut, static_cast<std::size_t>(nh) * sizeof(double));
    } else {
        // Entre deux échantillons hauts, celui du milieu : six points de Lagrange (juste à −104 dB près à 20 kHz).
        double z[HAUT_COULEUR + 5], fin[FIN_COULEUR + 5];
        std::memcpy(z, c.large, sizeof c.large);
        std::memcpy(z + 5, haut, static_cast<std::size_t>(nh) * sizeof(double));
        std::memcpy(c.large, z + nh, sizeof c.large);
        double* demi = fin + 5;
        for (int i = 0; i < nh; i++) {
            const double* p = z + i;
            demi[2 * i] = p[2];
            demi[2 * i + 1] = (150 * (p[2] + p[3]) - 25 * (p[1] + p[4]) + 3 * (p[0] + p[5])) * (1.0 / 256);
        }
        former_cote(c, demi, 2 * nh);
        // Le retour : (1, 4, 6, 4, 1) / 16 s'annule quatre fois là où un demi-pas se replierait. Ce qu'il retire
        // à 20 kHz, avec la forme calculée deux fois plus fin, est ce que retire la forme seule : le même
        // filtre rend les aigus.
        std::memcpy(fin, c.serre, sizeof c.serre);
        std::memcpy(c.serre, fin + 2 * nh, sizeof c.serre);
        const double* m = demi - (recette_.redresse ? 2 : 1);
        for (int i = 0; i < nh; i++) neuves[i] = (6 * m[2 * i] + 4 * (m[2 * i - 1] + m[2 * i + 1]) + m[2 * i - 2] + m[2 * i + 2]) * (1.0 / 16);
    }
    std::memcpy(y, c.y, sizeof c.y);
    // Le filtre qui rend les aigus, et ce qui manque pour tomber sur une trame entière.
    const double* m = neuves - 2 - comble_;
    for (int i = 0; i < nh; i++) haut[i] = RENDU[0] * m[i] + RENDU[1] * (m[i - 1] + m[i + 1]) + RENDU[2] * (m[i - 2] + m[i + 2]);
    std::memcpy(c.y, y + nh, sizeof c.y);
}

void CheminForme::rendre(const Entrees& e, int n, double* gauche, double* droite) noexcept [[clang::nonblocking]] {
    double xg[LOT_MAX], xd[LOT_MAX], haut_g[HAUT_COULEUR], haut_d[HAUT_COULEUR];
    const int nh = n * facteur_;
    std::memcpy(xg, e.gauche, static_cast<std::size_t>(n) * sizeof(double));
    std::memcpy(xd, e.droite, static_cast<std::size_t>(n) * sizeof(double));
    double* cotes[2] = {xg, xd};
    if (recette_.accent)
        for (int c = 0; c < 2; c++) {
            double s = canaux_[c].accent;
            for (int i = 0; i < n; i++) {
                const double x = cotes[c][i], y = ab0_ * x + s;
                s = ab1_ * x - aa1_ * y;
                cotes[c][i] = y;
            }
            canaux_[c].accent = purger(s);
        }

    double zeros[LOT_MAX] = {}, repos[LOT_MAX];
    const double* biais = e.biais != nullptr ? e.biais : zeros;
    const double* poids[FORMES - 1];
    for (int k = 0; k < FORMES - 1; k++) poids[k] = e.poids[k] != nullptr && recette_.formes[k + 1] != nullptr ? e.poids[k] : zeros;
    // Ce que vaut la forme au repos : ce que le biais donne sans son.
    for (int i = 0; i < n; i++) {
        repos[i] = 0;
        if (biais[i] == 0) continue;
        double p = 1;
        for (int k = 0; k < FORMES - 1; k++)
            if (poids[k][i] != 0) {
                repos[i] += poids[k][i] * recette_.formes[k + 1]->valeur(biais[i]);
                p -= poids[k][i];
            }
        repos[i] += p * recette_.formes[0]->valeur(biais[i]);
    }
    if (neuf_) {
        gain_ = e.gain[0];
        biais_ = biais[0];
        repos_ = repos[0];
        redresse_ = e.redresse != nullptr ? e.redresse[0] : 0;
        for (int k = 0; k < FORMES - 1; k++) poids_[k] = poids[k][0];
    }
    mener(gain_, e.gain, n, gains_);
    mener(biais_, biais, n, biaises_);
    mener(repos_, repos, n, repose_);
    if (recette_.redresse && e.redresse != nullptr) mener(redresse_, e.redresse, n, redresses_);
    for (int k = 0; k < FORMES - 1; k++) {
        mele_[k] = poids_[k] != 0 || std::any_of(poids[k], poids[k] + n, [](double v) { return v != 0; });
        mener(poids_[k], poids[k], n, part_[k]);
    }

    Surech& s = *surech_[recette_.qualite];
    s.monter(xg, xd, n, haut_g, haut_d);
    un_cote(canaux_[0], haut_g, nh);
    un_cote(canaux_[1], haut_d, nh);
    s.descendre(haut_g, haut_d, n, gauche, droite);
    neuf_ = false;

    double* sorties[2] = {gauche, droite};
    if (recette_.accent)
        for (int c = 0; c < 2; c++) {
            // L'inverse exact du premier.
            double t = canaux_[c].desaccent;
            const double b0 = 1 / ab0_, b1 = aa1_ / ab0_, a1 = ab1_ / ab0_;
            for (int i = 0; i < n; i++) {
                const double x = sorties[c][i], y = b0 * x + t;
                t = b1 * x - a1 * y;
                sorties[c][i] = y;
            }
            canaux_[c].desaccent = purger(t);
        }
    ligne_.passer(gauche, droite, n);
}

}  // namespace atelier::effets::couleur
