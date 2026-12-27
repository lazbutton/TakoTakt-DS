// TakoTakt Atelier : le sample d'un fût (voir echantillon.h).
#include "batterie/echantillon.h"

#include <algorithm>
#include <cmath>
#include <cstddef>
#include <numbers>

namespace atelier::batterie {

namespace {

constexpr double PI = std::numbers::pi;
// Le filtre : 32 zéros de chaque côté, 512 places entre deux trames, −110 dB hors de sa bande.
constexpr int ZEROS = 32, PLACES = 512;
constexpr double KAISER = 11.16;
// Un son coupé à vif entre en une milliseconde et sort en deux.
constexpr double ENTREE_S = 0.001, SORTIE_S = 0.002;
// Au-dessous de ce niveau (−60 dB), un bord n'a pas besoin de fondu.
constexpr double NET = 1e-3;
constexpr double SOIXANTE = 6.907755278982137;

static_assert(Echantillon::MARGE > 2 * ZEROS + 1);

double bessel(double x) {
    double s = 1, t = 1;
    for (int k = 1; k < 60; k++) {
        t *= x / (2 * k);
        s += t * t;
        if (t * t < 1e-18 * s) break;
    }
    return s;
}
// Le filtre à cette distance de son centre, en trames.
double noyau(double x) {
    const double u = x / ZEROS;
    if (std::fabs(u) >= 1) return 0;
    const double sinc = x == 0 ? 1 : std::sin(PI * x) / (PI * x);
    return sinc * bessel(KAISER * std::sqrt(1 - u * u)) / bessel(KAISER);
}

// Le même filtre à cinq largeurs, d'un quart d'octave en quart d'octave : la première à la hauteur du sample et en dessous,
// les autres pour le lire plus vite, leur bande arrêtée d'autant. Une rangée de coefficients contigus par place entre deux
// trames, et une de plus pour finir. À une place entière, la première n'en a qu'un : la trame elle-même, exactement.
constexpr int LARGEURS = 5, TRAMES_MAX = 4 * ZEROS;
}  // namespace

struct FiltreDeLecture {
    struct Largeur {
        double rapport = 1;             // jusqu'où il se lit
        int moitie = ZEROS;             // de chaque côté ; un multiple de 4
        std::vector<float> rangees;     // (PLACES + 1) × 2 moitiés
    };
    Largeur largeurs[LARGEURS];
    double demi[2 * ZEROS] = {};        // une octave plus bas : un coefficient sur deux, d'un seul côté
};

namespace {

const FiltreDeLecture& filtre() {
    static const FiltreDeLecture F = [] {
        FiltreDeLecture f;
        for (int k = 0; k < LARGEURS; k++) {
            FiltreDeLecture::Largeur& l = f.largeurs[k];
            l.rapport = std::exp2(0.25 * k);
            l.moitie = (static_cast<int>(std::ceil(ZEROS * l.rapport)) + 3) / 4 * 4;
            const int n = 2 * l.moitie;
            l.rangees.resize(static_cast<std::size_t>((PLACES + 1) * n));
            for (int p = 0; p <= PLACES; p++)
                for (int j = 0; j < n; j++) {
                    const double x = j - (l.moitie - 1) - static_cast<double>(p) / PLACES;
                    const double y = k == 0 && p % PLACES == 0 ? (x == 0 ? 1.0 : 0.0) : noyau(x / l.rapport) / l.rapport;
                    l.rangees[static_cast<std::size_t>(p * n + j)] = static_cast<float>(y);
                }
        }
        for (int j = 0; j < 2 * ZEROS; j++) f.demi[j] = 0.5 * noyau(0.5 * j);
        return f;
    }();
    return F;
}

// La somme des trames par leurs coefficients, seize à la fois : le compilateur en fait des vecteurs.
inline double somme(const float* x, const float* w, int n) noexcept [[clang::nonblocking]] {
    float s[16] = {};
    int j = 0;
    for (; j + 16 <= n; j += 16)
        for (int k = 0; k < 16; k++) s[k] += x[j + k] * w[j + k];
    for (; j < n; j++) s[j & 15] += x[j] * w[j];
    double t = 0;
    for (float v : s) t += static_cast<double>(v);
    return t;
}

}  // namespace

RangeesDeLecture rangees_de_lecture() {
    const FiltreDeLecture::Largeur& l = filtre().largeurs[0];
    return {l.rangees.data(), l.moitie, PLACES};
}

bool echantillon_lisible(std::size_t taille, double frequence, int canaux) {
    if ((canaux != 1 && canaux != 2) || !(frequence >= Echantillon::FREQUENCE_MIN && frequence <= Echantillon::FREQUENCE_MAX)) return false;
    const std::size_t par_trame = 2 * static_cast<std::size_t>(canaux);
    return taille > 0 && taille % par_trame == 0 && static_cast<double>(taille / par_trame) <= Echantillon::SECONDES_MAX * frequence + 0.5;
}

std::shared_ptr<const Echantillon> echantillon_de(const std::uint8_t* octets, std::size_t taille, double frequence, int canaux) {
    if (octets == nullptr || !echantillon_lisible(taille, frequence, canaux)) return nullptr;
    const std::size_t par_trame = 2 * static_cast<std::size_t>(canaux);
    auto e = std::make_shared<Echantillon>();
    e->frequence = frequence;
    e->canaux = canaux;
    e->n = static_cast<int>(taille / par_trame);
    constexpr std::size_t M = Echantillon::MARGE;
    std::size_t n = static_cast<std::size_t>(e->n);
    Echantillon::Octave premiere;
    for (int c = 0; c < canaux; c++) {
        std::vector<float>& x = premiere.cotes[c];
        x.assign(n + 2 * M, 0.0F);
        for (std::size_t i = 0; i < n; i++) {
            const std::uint8_t* o = octets + i * par_trame + 2 * static_cast<std::size_t>(c);
            x[M + i] = static_cast<float>(static_cast<std::int16_t>(static_cast<std::uint16_t>(o[0] | o[1] << 8))) / 32768.0F;
        }
        e->commence_net = e->commence_net || std::fabs(x[M]) > NET;
        e->finit_net = e->finit_net || std::fabs(x[M + n - 1]) > NET;
    }
    e->octaves.push_back(std::move(premiere));
    // Chaque octave : celle d'avant, filtrée à la moitié de sa bande, une trame sur deux.
    const double* demi = filtre().demi;
    for (int k = 1; k < Echantillon::OCTAVES; k++) {
        const std::size_t avant = n;
        n = (n + 1) / 2;
        Echantillon::Octave o;
        for (int c = 0; c < canaux; c++) {
            const std::vector<float>& de = e->octaves.back().cotes[c];
            std::vector<float>& x = o.cotes[c];
            x.assign(n + 2 * M, 0.0F);
            for (std::size_t i = 0; i < n; i++) {
                const auto milieu = static_cast<std::ptrdiff_t>(M + 2 * i);
                double y = demi[0] * static_cast<double>(de[static_cast<std::size_t>(milieu)]);
                for (std::ptrdiff_t j = 1; j < 2 * ZEROS; j++) {
                    const double w = demi[j];
                    const std::ptrdiff_t a = milieu - j, b = milieu + j;
                    if (a >= 0) y += w * static_cast<double>(de[static_cast<std::size_t>(a)]);
                    if (b < static_cast<std::ptrdiff_t>(avant + 2 * M)) y += w * static_cast<double>(de[static_cast<std::size_t>(b)]);
                }
                x[M + i] = static_cast<float>(y);
            }
        }
        e->octaves.push_back(std::move(o));
    }
    return e;
}

void LectureEchantillon::preparer(double frequence) {
    filtre_ = &filtre();
    carte_ = frequence;
    e_ = nullptr;
}

void LectureEchantillon::commencer(const Echantillon* e, double debut, double fin, bool a_l_envers) noexcept [[clang::nonblocking]] {
    e_ = e;
    if (e == nullptr) return;
    base_ = e->frequence / carte_;
    // Des trames entières : à sa hauteur, il est lu tel quel. Le début après la fin ne laisse rien.
    const double a = std::floor(0.01 * std::clamp(debut, 0.0, 100.0) * e->n + 0.5), b = std::floor(0.01 * std::clamp(fin, 0.0, 100.0) * e->n + 0.5);
    longueur_ = b - a;
    if (!(longueur_ >= 1)) {
        e_ = nullptr;
        return;
    }
    sens_ = a_l_envers ? -1 : 1;
    ici_ = a_l_envers ? b - 1 : a;
    bout_ = a_l_envers ? a : b - 1;
    // Un bord qui n'est pas celui du fichier tombe n'importe où dans l'onde. Au départ du fichier, l'attaque reste entière.
    const bool au_debut = a <= 0, a_la_fin = b >= e->n;
    monte_ = a_l_envers ? !a_la_fin || e->finit_net : !au_debut;
    descend_ = a_l_envers ? !au_debut || e->commence_net : !a_la_fin || e->finit_net;
    age_ = eteint_ = 0;
    accord_vu_ = 0;
    rapport_ = base_;
    declin_vu_ = 1;
    perte_ = 0;
}

void LectureEchantillon::lire(const double* accord, const double* declin, double* gauche, double* droite, int n) noexcept [[clang::nonblocking]] {
    std::fill_n(gauche, n, 0.0);
    const bool stereo_la = stereo();
    if (stereo_la) std::fill_n(droite, n, 0.0);
    if (e_ == nullptr) return;
    double* sorties[2] = {gauche, droite};
    const FiltreDeLecture& F = *filtre_;
    for (int i = 0; i < n; i++) {
        if (accord[i] != accord_vu_) {
            accord_vu_ = accord[i];
            rapport_ = base_ * std::exp2(std::clamp(accord_vu_, -48.0, 48.0) / 12);
            if (!std::isfinite(rapport_)) rapport_ = base_;
        }
        const double reste = (bout_ - ici_) * sens_;
        if (!(reste >= 0)) {
            e_ = nullptr;
            return;
        }
        // Decay : à 1, il va jusqu'à son bout ; plus court, il perd 60 dB d'autant plus tôt. Rien ne saute au passage.
        if (declin[i] != declin_vu_) {
            declin_vu_ = declin[i];
            perte_ = declin_vu_ < 1 ? std::pow(std::max(declin_vu_, 0.01), -1.4) - 1 : 0;
        }
        double gain = eteint_ > 0 ? std::exp(-SOIXANTE * eteint_) : 1;
        eteint_ += perte_ * rapport_ / longueur_;
        if (eteint_ > 5.0 / 3) {
            e_ = nullptr;
            return;
        }
        if (monte_) {
            const double t = age_ / (ENTREE_S * carte_);
            if (t < 1) gain *= t;
            else monte_ = false;
        }
        age_ += 1;
        if (descend_) gain *= std::min(1.0, reste / (rapport_ * SORTIE_S * carte_));

        // L'octave où il se lit à deux fois sa vitesse au plus.
        std::size_t o = 0;
        double r = rapport_, ou = ici_;
        while (r > 2 && o + 1 < e_->octaves.size()) {
            r *= 0.5;
            ou *= 0.5;
            o++;
        }
        int largeur = 0;
        while (largeur + 1 < LARGEURS && r > F.largeurs[largeur].rapport) largeur++;
        const FiltreDeLecture::Largeur& l = F.largeurs[largeur];
        const int n_poids = 2 * l.moitie;
        const double entier = std::floor(ou), p = (ou - entier) * PLACES, pe = std::floor(p);
        const float* a = l.rangees.data() + static_cast<std::ptrdiff_t>(pe) * n_poids;
        const auto part = static_cast<float>(p - pe);
        float poids[TRAMES_MAX];
        for (int j = 0; j < n_poids; j++) poids[j] = a[j] + part * (a[j + n_poids] - a[j]);
        const std::ptrdiff_t place = static_cast<std::ptrdiff_t>(entier) + Echantillon::MARGE - (l.moitie - 1);
        for (int c = 0; c < (stereo_la ? 2 : 1); c++) sorties[c][i] = gain * somme(e_->octaves[o].cotes[c].data() + place, poids, n_poids);
        ici_ += sens_ * rapport_;
    }
}

}  // namespace atelier::batterie
