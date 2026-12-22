// TakoTakt Atelier : le cœur du limiteur (voir limitation.h).
//
// Le chemin : le gain d'entrée, l'arrondi du caractère, la vraie crête (crete.h), ce qu'il faut baisser
// (en dB), la pente qui y mène, et le son, retardé, multiplié par elle.
//
// Pourquoi rien ne dépasse : la crête d'une trame compte celles des deux intervalles qui la touchent. Sa
// baisse est tenue pendant toute l'anticipation ; la pente en est une moyenne sur exactement cette durée :
// quand la trame sort, la moyenne ne contient plus que des baisses au moins égales à la sienne. La relâche,
// elle, ne fait que retarder la remontée. Deux moyennes de suite plutôt qu'une : la pente part et arrive à
// plat, et ce qu'elle ajoute au spectre tombe vite.
#include "effets/dynamique/limitation.h"

#include <algorithm>
#include <cmath>
#include <cstddef>
#include <cstdint>

namespace atelier::effets::dynamique {

namespace {

// La relâche commence par tenir la baisse, un dixième du temps réglé et 10 ms au plus. Avec l'anticipation,
// cela couvre une demi-période de grave : le volume ne remonte pas entre deux crêtes d'une basse, et ne la
// déforme pas.
constexpr double TENUE_PART = 0.1, TENUE_MAX_MS = 10;
constexpr double FONDU_ANTICIPATION_MS = 5;
// L'arrondi du caractère : droit sous ce niveau (une part du plafond), puis courbé vers le plafond.
constexpr double GENOU = 0.5;
constexpr int FACTEUR = 8;

std::size_t puissance_de_2(std::size_t n) {
    std::size_t p = 1;
    while (p < n) p *= 2;
    return p;
}

// Ce que l'arrondi ajoute à x, le plafond étant à 1. Lisse jusqu'à sa dérivée seconde.
inline double ecart_arrondi(double x) noexcept [[clang::nonblocking]] {
    const double v = std::max(0.0, std::fabs(x) - GENOU) / (1 - GENOU);
    return std::copysign((1 - GENOU) * (v / std::sqrt(1 + v * v) - v), x);
}

}  // namespace

void Moyenne::vider(int taille) noexcept [[clang::nonblocking]] {
    std::fill(t_.begin(), t_.end(), 0.0);
    taille_ = taille;
    ou_ = 0;
    somme_ = neuve_ = 0;
}

void PlusGrand::preparer(int taille_max) {
    const std::size_t n = puissance_de_2(static_cast<std::size_t>(taille_max) + 1);
    file_.assign(n, Case{0, 0});
    masque_ = n - 1;
    maintenant_ = 0;
    vider();
}

void Limitation::Jeu::vider(int trames, const double* baisses) noexcept [[clang::nonblocking]] {
    anticipation = trames;
    // Deux moyennes de a et b trames en font une de a + b − 1 : la fenêtre entière, « trames » + 1.
    const int a = (trames + 2) / 2, b = trames + 2 - a;
    for (int c = 0; c < 2; c++) {
        cote[c].plus_grand.vider();
        cote[c].premiere.vider(a);
        cote[c].seconde.vider(b);
        cote[c].baisse = baisses[c];
    }
}

void Limitation::preparer(double frequence, double anticipation_max_ms, bool caractere) {
    frequence_ = frequence;
    par_ms_ = 0.001 * frequence;
    anticipation_max_ = static_cast<int>(std::ceil(std::max(ANTICIPATION_MIN_MS, anticipation_max_ms) * par_ms_));
    surech_.reset();
    retard_caractere_ = 0;
    if (caractere) {
        surech_ = std::make_unique<Surech>(frequence, FACTEUR, LOT_MAX);
        retard_caractere_ = surech_->retard();
        for (auto* t : {&haut_g_, &haut_d_}) t->assign(static_cast<std::size_t>(LOT_MAX * FACTEUR), 0.0);
        for (auto* t : {&delta_g_, &delta_d_}) t->assign(static_cast<std::size_t>(LOT_MAX), 0.0);
    }
    const std::size_t place = puissance_de_2(static_cast<std::size_t>(retard() + 2 * LOT_MAX));
    masque_ = place - 1;
    for (int c = 0; c < 2; c++) {
        son_[c].assign(place, 0.0);
        attente_[c].assign(place, 0.0);
        entree_[c].assign(place, 0.0);
    }
    const int fenetre = anticipation_max_ + 2 + static_cast<int>(std::ceil(TENUE_MAX_MS * par_ms_));
    for (Jeu& j : jeux_)
        for (Pente& p : j.cote) {
            p.plus_grand.preparer(fenetre);
            p.premiere.preparer(anticipation_max_ + 2);
            p.seconde.preparer(anticipation_max_ + 2);
        }
    pas_fondu_ = 1 / (FONDU_ANTICIPATION_MS * par_ms_);
    plafond_db_ = 1e9;
    relache_ms_ = -1;
    vider();
}

void Limitation::vider() noexcept [[clang::nonblocking]] {
    if (surech_) surech_->vider();
    crete_.vider();
    for (int c = 0; c < 2; c++) {
        std::fill(son_[c].begin(), son_[c].end(), 0.0);
        std::fill(attente_[c].begin(), attente_[c].end(), 0.0);
        std::fill(entree_[c].begin(), entree_[c].end(), 0.0);
        avant_[c] = 0;
    }
    reveil_ = 0;
    ecrit_ = 0;
    prepare_ = 0;
    fondu_ = 0;
    joue_ = 0;
    relache_ms_ = -1;
    jeux_[0].anticipation = 0;      // il prendra celle du premier lot
    baisse_ = 0;
}

int Limitation::trames_d_anticipation(double ms) const noexcept [[clang::nonblocking]] {
    return std::clamp(static_cast<int>(std::lround(std::max(ANTICIPATION_MIN_MS, ms) * par_ms_)), 1, anticipation_max_);
}

void Limitation::regler_relache(double ms) noexcept [[clang::nonblocking]] {
    relache_ms_ = ms;
    const double tenue = std::min(TENUE_MAX_MS, TENUE_PART * ms);
    tenue_ = static_cast<int>(tenue * par_ms_);
    // La tenue et la moitié de la pente sont comprises dans le temps réglé : 63 % de la remontée y est faite.
    const double reste = std::max(0.5 * ms, ms - tenue - 0.5 * jeux_[joue_].anticipation / par_ms_);
    part_ = part_par_trame(reste, par_ms_);
    marge_ = MARGE_DB + MARGE_VITE_DB / std::max(1.0, ms);
    plafond_db_ = 1e9;      // à recalculer
}

// Le caractère : une part du dépassement est arrondie avant le limiteur, au lieu d'être baissée par lui.
// Seul ce que l'arrondi ajoute passe par le suréchantillonnage : le son lui-même n'y perd rien.
void Limitation::arrondir(const ReglagesLimitation& r, int n, double* gauche, double* droite) noexcept [[clang::nonblocking]] {
    double part[LOT_MAX] = {};
    bool actif = false;
    for (int i = 0; i < n; i++) {
        part[i] = 0.01 * r.caractere[i];
        actif = actif || part[i] > 0;
    }
    // Le son d'entrée, retardé d'autant que l'aller et retour. ecrit_ n'avance qu'à la fin de traiter().
    double tard[2][LOT_MAX];
    double* const cotes[2] = {gauche, droite};
    for (int c = 0; c < 2; c++)
        for (int i = 0; i < n; i++) {
            const std::size_t ici = ecrit_ + static_cast<std::size_t>(i);
            entree_[c][ici & masque_] = cotes[c][i];
            tard[c][i] = entree_[c][(ici - static_cast<std::size_t>(retard_caractere_)) & masque_];
        }
    if (actif && reveil_ <= 0) {
        // Il se réveille : ses filtres reprennent le son des dernières trames, comme s'ils n'avaient pas dormi.
        surech_->vider();
        for (int reste = retard_caractere_; reste > 0;) {
            const int m = std::min(reste, LOT_MAX);
            double g[LOT_MAX], d[LOT_MAX];
            for (int i = 0; i < m; i++) {
                const std::size_t ou = (ecrit_ - static_cast<std::size_t>(reste - i)) & masque_;
                g[i] = entree_[0][ou];
                d[i] = entree_[1][ou];
            }
            surech_->monter(g, d, m, haut_g_.data(), haut_d_.data());
            reste -= m;
        }
    }
    if (actif) reveil_ = 2 * retard_caractere_;
    if (reveil_ > 0) {
        surech_->monter(gauche, droite, n, haut_g_.data(), haut_d_.data());
        for (int i = 0; i < n; i++) {
            if (r.plafond[i] != plafond_db_) plafond_ = de_db((plafond_db_ = r.plafond[i]) - marge_);
            const double inv = 1 / plafond_, k = part[i] * plafond_;
            double* g = &haut_g_[static_cast<std::size_t>(i * FACTEUR)];
            double* d = &haut_d_[static_cast<std::size_t>(i * FACTEUR)];
            for (int j = 0; j < FACTEUR; j++) {
                g[j] = k * ecart_arrondi(inv * g[j]);
                d[j] = k * ecart_arrondi(inv * d[j]);
            }
        }
        surech_->descendre(haut_g_.data(), haut_d_.data(), n, delta_g_.data(), delta_d_.data());
        for (int i = 0; i < n; i++) {
            tard[0][i] += delta_g_[static_cast<std::size_t>(i)];
            tard[1][i] += delta_d_[static_cast<std::size_t>(i)];
        }
        if (!actif) reveil_ -= n;
    }
    for (int i = 0; i < n; i++) {
        gauche[i] = tard[0][i];
        droite[i] = tard[1][i];
    }
}

void Limitation::traiter(const ReglagesLimitation& r, int n, double* gauche, double* droite) noexcept [[clang::nonblocking]] {
    for (int i = 0; i < n; i++) {
        if (r.gain[i] != gain_db_) gain_ = de_db(gain_db_ = r.gain[i]);
        gauche[i] *= gain_;
        droite[i] *= gain_;
    }
    if (surech_) arrondir(r, n, gauche, droite);
    if (jeux_[joue_].anticipation == 0) {
        const double rien[2] = {0, 0};
        jeux_[joue_].vider(trames_d_anticipation(r.anticipation[0]), rien);
    }
    double* const cotes[2] = {gauche, droite};
    const auto retard_son = static_cast<std::size_t>(CreteEntre::DEMI + anticipation_max_);
    for (int i = 0; i < n; i++) {
        if (r.relache[i] != relache_ms_) regler_relache(r.relache[i]);
        if (r.plafond[i] != plafond_db_) plafond_ = de_db((plafond_db_ = r.plafond[i]) - marge_);

        // Ce qu'il faut baisser pour la trame qui est au milieu de la fenêtre de crete_ : la plus haute
        // crête des deux intervalles qui la touchent, ramenée au plafond.
        double crete[2];
        crete_.lire(gauche[i], droite[i], r.vraie_crete[i] >= 0.5, crete[0], crete[1]);
        double veut[2];
        for (int c = 0; c < 2; c++) {
            const double haute = std::max(crete[c], avant_[c]);
            avant_[c] = crete[c];
            veut[c] = haute > plafond_ ? vers_db(haute / plafond_) : 0;
        }
        const double lien = 0.01 * r.lien[i], plus = std::max(veut[0], veut[1]);
        for (int c = 0; c < 2; c++) attente_[c][ecrit_] = veut[c] + lien * (plus - veut[c]);

        // L'anticipation a bougé : un autre jeu de pentes se remplit à côté, puis prend la place en fondu.
        // Chacun des deux tient le plafond, leur mélange aussi.
        Jeu& jeu = jeux_[joue_];
        Jeu& autre = jeux_[1 - joue_];
        if (prepare_ == 0 && fondu_ <= 0) {
            const int veut_trames = trames_d_anticipation(r.anticipation[i]);
            if (veut_trames != jeu.anticipation) {
                const double la[2] = {jeu.cote[0].baisse, jeu.cote[1].baisse};
                autre.vider(veut_trames, la);
                prepare_ = 2 * veut_trames + 4;
            }
        }
        const bool deux = prepare_ > 0 || fondu_ > 0;
        double baisse_max = 0;
        for (int c = 0; c < 2; c++) {
            auto passer = [&](Jeu& j) noexcept [[clang::nonblocking]] {
                // La baisse attend d'autant plus que l'anticipation est courte : le retard du son, lui, ne change pas.
                const double x = attente_[c][(ecrit_ - static_cast<std::size_t>(anticipation_max_ - j.anticipation)) & masque_];
                return j.cote[c].passer(x, j.anticipation + 1 + tenue_, part_);
            };
            double baisse = passer(jeu);
            if (deux) baisse += fondu_ * (passer(autre) - baisse);
            baisse_max = std::max(baisse_max, baisse);
            // La trame qui sort.
            son_[c][ecrit_] = cotes[c][i];
            const double sort = son_[c][(ecrit_ - retard_son) & masque_];
            cotes[c][i] = baisse > 0 ? sort * de_db(-baisse) : sort;
        }
        baisse_ = baisse_max;
        ecrit_ = (ecrit_ + 1) & masque_;
        if (prepare_ > 0) {
            if (--prepare_ == 0) fondu_ = pas_fondu_;
        } else if (fondu_ > 0) {
            fondu_ += pas_fondu_;
            if (fondu_ >= 1) {
                fondu_ = 0;
                joue_ = 1 - joue_;
                relache_ms_ = -1;       // la relâche compte la moitié de l'anticipation
            }
        }
    }
}

}  // namespace atelier::effets::dynamique
