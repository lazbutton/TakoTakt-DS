// TakoTakt Atelier : le son du Lab que joue une voix (voir sample.h).
#include "voix/oscillateurs/sample.h"

#include <algorithm>
#include <cmath>
#include <cstddef>
#include <utility>

namespace atelier::voix::osc {

namespace {

constexpr int TAPS_MAX = 2 * SonDePiste::MARGE;

// Une zone, à l'endroit ou à rebours. À rebours avec une boucle, la tête ne s'entend pas : on part de la fin de la boucle, et
// on y tourne (synthe_envers, source/coeur/synthe.h).
SonDePiste::Zone zone_faite(const SonDePiste::Brute& b, int canaux, bool rebours) {
    SonDePiste::Zone z;
    z.racine = b.racine;
    z.derniere = b.derniere;
    const std::size_t c = static_cast<std::size_t>(canaux);
    const std::size_t en_tout = std::min<std::size_t>(static_cast<std::size_t>(b.tete) + b.boucle, b.trames.size() / c);
    const std::size_t boucle = std::min<std::size_t>(b.boucle, en_tout), tete = en_tout - boucle;
    const std::size_t de = rebours && boucle > 0 ? tete : 0, n = en_tout - de;
    z.tete = static_cast<int>(rebours && boucle > 0 ? 0 : tete);
    z.boucle = static_cast<int>(boucle);
    constexpr std::size_t M = SonDePiste::MARGE;
    for (std::size_t k = 0; k < c; k++) {
        std::vector<float>& x = z.cotes[k];
        x.assign(M + n + 2 * M, 0.0F);
        for (std::size_t i = 0; i < n; i++) {
            const std::size_t la = rebours ? en_tout - 1 - i : de + i;
            x[M + i] = static_cast<float>(b.trames[la * c + k]) / 32768.0F;
        }
        // La boucle se suit elle-même : le filtre lit son début après sa fin, sans jamais sentir la couture.
        if (boucle > 0)
            for (std::size_t i = 0; i < 2 * M; i++) x[M + n + i] = x[M + n - boucle + i % boucle];
    }
    return z;
}

// Le son à cette place de sa zone, entre deux trames : le filtre, un côté puis l'autre.
inline void sonder(const SonDePiste::Zone& z, const batterie::RangeesDeLecture& f, double ou, int cotes, double* t) noexcept [[clang::nonblocking]] {
    static_assert(SonDePiste::MARGE <= 64);
    const int moitie = f.moitie, taps = 2 * moitie;
    const double entier = std::floor(ou), p = (ou - entier) * f.places, pe = std::floor(p);
    const float* a = f.coefficients + static_cast<std::ptrdiff_t>(pe) * taps;
    const auto part = static_cast<float>(p - pe);
    float poids[TAPS_MAX];
    for (int j = 0; j < taps; j++) poids[j] = a[j] + part * (a[j + taps] - a[j]);
    const std::ptrdiff_t place = static_cast<std::ptrdiff_t>(entier) + SonDePiste::MARGE - (moitie - 1);
    for (int c = 0; c < cotes; c++) {
        const float* x = z.cotes[c].data() + place;
        float s[8] = {};
        for (int j = 0; j < taps; j += 8)
            for (int k = 0; k < 8; k++) s[k] += x[j + k] * poids[j + k];
        t[c] = 0;
        for (float v : s) t[c] += static_cast<double>(v);
    }
}

// Un bord coupé tombe n'importe où dans l'onde : il monte, il descend, comme celui d'un fût (batterie/echantillon.cpp).
constexpr double ENTREE_S = 0.001, SORTIE_S = 0.002;
// Sous ce croisement, deux bouts de boucle ne se fondent plus : c'est le raccord qui éteint le saut.
constexpr double CROISE_S = 0.001;
// Où chercher un meilleur retour, de part et d'autre, et sur combien de trames comparer.
constexpr double CHERCHE_S = 0.008, COMPARE_S = 0.02;
// Une boucle plus courte ne se laisserait plus lire.
constexpr double BOUCLE_MIN = 16;

}  // namespace

std::shared_ptr<SonDePiste> SonDePiste::faire(std::span<const Brute> brutes, int canaux, double frequence, bool depuis_la_boucle, int envers, std::shared_ptr<const void> tenu) {
    if (brutes.empty() || (canaux != 1 && canaux != 2) || !(frequence > 0)) return nullptr;
    auto s = std::make_shared<SonDePiste>();
    s->frequence = frequence;
    s->canaux = canaux;
    s->depuis_la_boucle = depuis_la_boucle;
    s->envers = std::clamp(envers, 0, 2);
    for (const Brute& b : brutes) {
        if (b.trames.size() < static_cast<std::size_t>(canaux)) return nullptr;
        if (s->envers != 1) s->zones.push_back(zone_faite(b, canaux, false));
        if (s->envers != 0) s->a_l_envers.push_back(zone_faite(b, canaux, true));
    }
    if (s->zones.empty()) s->zones = s->a_l_envers;
    std::shared_ptr<std::vector<std::vector<std::int16_t>>> copies;
    if (!tenu) tenu = copies = std::make_shared<std::vector<std::vector<std::int16_t>>>();
    for (const Brute& b : brutes) {
        if (copies) copies->emplace_back(b.trames.begin(), b.trames.end());
        const auto n = static_cast<int>(std::min<std::size_t>(static_cast<std::size_t>(b.tete) + b.boucle, b.trames.size() / static_cast<std::size_t>(canaux)));
        const int boucle = std::min(static_cast<int>(b.boucle), n);
        s->trames.push_back({copies ? copies->back().data() : b.trames.data(), n - boucle, boucle, b.racine, b.derniere});
    }
    s->tenu = std::move(tenu);
    return s;
}

void LectureSample::commencer(const SonDePiste& son, int note, bool rebours, bool sonnait, const Coupe& coupe) noexcept [[clang::nonblocking]] {
    const bool suit = sonnait && zone_ != nullptr;
    zone_ = &son.zone_de(note, rebours);
    ici_ = son.depuis_la_boucle && !rebours && zone_->boucle > 0 ? zone_->tete : 0;
    raccord_ = suit ? -1 : 0;
    raccord_sur_ = RACCORD;
    if (!suit) dernier_[0] = dernier_[1] = 0;
    const bool une_fois = coupe.boucle == Coupe::TELLE || (coupe.boucle == Coupe::UNE_FOIS && zone_->boucle == 0);
    coupee_ = coupe.debut > 0 || coupe.fin < 100 || coupe.envers || !une_fois;
    if (coupee_) couper(son, coupe, rebours);
}

void LectureSample::commencer_comme(const LectureSample& premiere, bool sonnait) noexcept [[clang::nonblocking]] {
    const bool suit = sonnait && zone_ != nullptr;
    const double dernier[2] = {dernier_[0], dernier_[1]};
    *this = premiere;
    raccord_ = suit ? -1 : 0;
    for (int c = 0; c < 2; c++) dernier_[c] = suit ? dernier[c] : 0;
}

// À l'endroit, ce qui précède le retour doit ressembler à ce qui précède la fin ; à l'envers, ce qui les suit.
void LectureSample::accorder(double frequence) noexcept [[clang::nonblocking]] {
    pareils_ = 0;
    const float* x = zone_->cotes[0].data() + SonDePiste::MARGE;
    const int n = zone_->tete + zone_->boucle, fin = static_cast<int>(a_), la = static_cast<int>(retour_), sens = sens_ > 0 ? -1 : 1;
    const int longueur = fin - la, compare = std::min(static_cast<int>(COMPARE_S * frequence), static_cast<int>(croise_));
    const int cherche = std::min(static_cast<int>(CHERCHE_S * frequence), longueur / 8);
    const int saut = std::max(compare / 96, 1);
    // Le croisement garde sa place : il lui faut toujours autant de son avant le retour, ou après la fin.
    const int bas = std::max(sens < 0 ? static_cast<int>(std::ceil(croise_)) : 0, la - cherche), haut = std::min(la + cherche, n - 1);
    if (compare < 8 || bas > haut) return;
    auto ressemble = [&](int ou) {
        double xy = 0, xx = 1e-12, yy = 1e-12;
        for (int j = 1; j <= compare; j += saut) {
            const int a = std::clamp(fin + sens * j, 0, n - 1), b = std::clamp(ou + sens * j, 0, n - 1);
            const auto u = static_cast<double>(x[a]), v = static_cast<double>(x[b]);
            xy += u * v, xx += u * u, yy += v * v;
        }
        return xy / std::sqrt(xx * yy);
    };
    int mieux = std::clamp(la, bas, haut);
    double r = ressemble(mieux);
    auto essayer = [&](int ou) {
        // Le plus près l'emporte à ressemblance égale.
        if (const double v = ressemble(ou); v > r + 1e-3) r = v, mieux = ou;
    };
    const int pas = std::max(static_cast<int>(frequence / 8000), 1);
    for (int d = pas; d <= cherche; d += pas) {
        if (la - d >= bas) essayer(la - d);
        if (la + d <= haut) essayer(la + d);
    }
    for (int d = -pas + 1, autour = mieux; d < pas; d++)
        if (d != 0 && autour + d >= bas && autour + d <= haut) essayer(autour + d);
    retour_ = mieux;
    pareils_ = std::clamp(r, 0.0, 1.0);
}

// D'où il part, où il s'arrête ou revient. Des trames entières : à sa hauteur, un son coupé reste lu tel quel.
void LectureSample::couper(const SonDePiste& son, const Coupe& c, bool rebours) noexcept [[clang::nonblocking]] {
    const SonDePiste::Zone& z = *zone_;
    const double n = z.tete + z.boucle;
    auto trame = [n](double centiemes) { return std::floor(0.01 * std::clamp(centiemes, 0.0, 100.0) * n + 0.5); };
    de_ = trame(c.debut);
    a_ = trame(c.fin);
    sens_ = c.envers ? -1 : 1;
    finie_ = !(a_ - de_ >= 1);              // le début après la fin ne laisse rien
    const bool telle = c.boucle == Coupe::TELLE && z.boucle > 0;
    rebondit_ = c.boucle == Coupe::REBONDIT;
    tourne_ = telle ? a_ > z.tete : c.boucle == Coupe::TOURNE || rebondit_;
    // Dans les deux sens, la boucle va de « retour » à la fin ; à l'envers, on part donc de la fin et on n'en sort pas.
    retour_ = telle ? z.tete : std::max(trame(c.retour), de_);
    retour_ = std::max(std::min(retour_, a_ - BOUCLE_MIN), 0.0);
    const double longueur = a_ - retour_;
    if (longueur < 2) tourne_ = false;
    apres_ = telle && tourne_ && !c.envers && a_ >= n ? SonDePiste::MARGE : 0;
    // Avant son retour, ou après sa fin quand on recule : c'est là que se prend de quoi croiser.
    const double dispo = c.envers ? n - a_ : retour_;
    croise_ = tourne_ && !rebondit_ && apres_ <= 0 ? std::min({0.005 * std::clamp(c.fondu, 0.0, 100.0) * longueur, 0.5 * longueur, dispo}) : 0;
    if (croise_ < CROISE_S * son.frequence) croise_ = 0;
    if (croise_ > 0) accorder(son.frequence);
    ici_ = c.envers ? a_ - 1 : son.depuis_la_boucle && !rebours && z.boucle > 0 && c.debut <= 0 ? z.tete : de_;
    parti_ = ici_;
    entree_ = std::max(ENTREE_S * son.frequence, 1.0);
    sortie_ = std::max(SORTIE_S * son.frequence, 1.0);
    // Au départ du fichier, l'attaque reste entière ; à son bout, il finit de lui-même.
    monte_ = c.envers || de_ > 0;
    descend_ = !tourne_ && (c.envers || a_ < n || z.boucle > 0);
}

bool LectureSample::aller(double trames) noexcept [[clang::nonblocking]] {
    ici_ += sens_ * trames;
    if (!tourne_) return false;
    const double longueur = a_ - retour_;
    if (rebondit_) {
        // Il se retourne sur place : la valeur se suit, rien à raccorder.
        const double haut = a_ - 1, bas = std::min(retour_, haut - 1), tour = 2 * (haut - bas);
        if ((sens_ > 0 && ici_ > haut) || (sens_ < 0 && ici_ < bas)) {
            // Le chemin déplié : de « bas » à « haut », puis retour.
            double u = sens_ > 0 ? ici_ - bas : tour - (ici_ - bas);
            u -= tour * std::floor(u / tour);
            sens_ = u <= haut - bas ? 1 : -1;
            ici_ = bas + (sens_ > 0 ? u : tour - u);
        }
        return false;
    }
    const double bout = a_ + apres_;
    if (sens_ > 0 ? ici_ < bout : ici_ >= retour_) return false;
    ici_ -= sens_ * longueur * (std::floor((sens_ > 0 ? ici_ - bout : retour_ - ici_) / longueur) + 1);
    ici_ = std::clamp(ici_, retour_, bout);
    return true;
}

void LectureSample::lire_coupe(double vitesse, double par, int n, double* gauche, double* droite) noexcept [[clang::nonblocking]] {
    const SonDePiste::Zone& z = *zone_;
    const int cotes = stereo() ? 2 : 1;
    double* sorties[2] = {gauche, droite};
    // À l'endroit, un son qui va jusqu'à son bout laisse sortir la fin du filtre.
    const double bout = descend_ ? a_ - 1 : a_ + filtre_.moitie;
    for (int i = 0; i < n; i++) {
        double t[2] = {};
        if (!finie_ && !tourne_) finie_ = sens_ > 0 ? ici_ > bout : ici_ < de_;
        if (!finie_) {
            sonder(z, filtre_, ici_, cotes, t);
            // Le bout de la boucle se fond dans ce qui précède son retour : au saut, on y est déjà.
            const double entre = croise_ > 0 ? (sens_ > 0 ? ici_ - (a_ - croise_) : retour_ + croise_ - ici_) / croise_ : 0;
            if (entre > 0) {
                double b[2];
                sonder(z, filtre_, ici_ - sens_ * (a_ - retour_), cotes, b);
                // Deux sons étrangers s'ajoutent en force, deux semblables en hauteur : le niveau se tient dans les deux cas.
                const double x = std::min(entre, 1.0), s = x * x * (3 - 2 * x), r = 1 - s;
                const double juste = 1 / std::sqrt(r * r + s * s + 2 * pareils_ * r * s), g = r * juste, h = s * juste;
                for (int c = 0; c < cotes; c++) t[c] = g * t[c] + h * b[c];
            }
            double gain = 1;
            if (monte_) {
                const double fait = std::fabs(ici_ - parti_) / entree_;
                if (fait < 1) gain = fait;
                else monte_ = false;
            }
            if (descend_) gain *= std::clamp((sens_ > 0 ? a_ - 1 - ici_ : ici_ - de_) / sortie_, 0.0, 1.0);
            for (int c = 0; c < cotes; c++) t[c] *= gain;
        }
        if (raccord_ != 0) {
            if (raccord_ < 0) {
                raccord_ = raccord_sur_;
                for (int c = 0; c < 2; c++) saut_[c] = dernier_[c] - t[cotes == 2 ? c : 0];
            }
            const double u = static_cast<double>(raccord_--) / raccord_sur_, part = u * u * (3 - 2 * u);
            for (int c = 0; c < cotes; c++) t[c] += saut_[c] * part;
        }
        for (int c = 0; c < cotes; c++) sorties[c][i] = t[c];
        for (int c = 0; c < 2; c++) dernier_[c] = t[cotes == 2 ? c : 0];
        if (!finie_ && aller(vitesse)) {
            monte_ = false;
            if (croise_ <= 0 && apres_ <= 0) {
                // Fini avant le saut d'après : sinon l'écart d'un tour s'ajouterait à celui du suivant.
                raccord_ = -1;
                raccord_sur_ = static_cast<int>(std::clamp(0.5 * (a_ - retour_) / std::max(vitesse, 1e-6), 1.0, static_cast<double>(RACCORD)));
            }
        }
        vitesse += par;
    }
}

// Le bord droit du filtre peut lire deux marges après la boucle : on y revient quand son bord gauche l'a quittée.
void LectureSample::retourner_dans_la_boucle() noexcept [[clang::nonblocking]] {
    const SonDePiste::Zone& z = *zone_;
    if (z.boucle <= 0) return;
    const double bout = z.tete + z.boucle + SonDePiste::MARGE;
    if (ici_ >= bout) ici_ -= z.boucle * (std::floor((ici_ - bout) / z.boucle) + 1);
}

void LectureSample::lire(double vitesse, double par, int n, double* gauche, double* droite) noexcept [[clang::nonblocking]] {
    const bool deux = stereo();
    std::fill_n(gauche, n, 0.0);
    if (deux) std::fill_n(droite, n, 0.0);
    if (zone_ == nullptr) return;
    if (coupee_) {
        lire_coupe(vitesse, par, n, gauche, droite);
        return;
    }
    const SonDePiste::Zone& z = *zone_;
    double* sorties[2] = {gauche, droite};
    const double fin = z.boucle > 0 ? 1e300 : z.tete + filtre_.moitie;
    for (int i = 0; i < n; i++) {
        if (ici_ < fin) {
            double t[2];
            sonder(z, filtre_, ici_, deux ? 2 : 1, t);
            for (int c = 0; c < (deux ? 2 : 1); c++) sorties[c][i] = t[c];
        }
        if (raccord_ != 0) {
            // La note repart en pleine voix : l'écart d'avec ce qui s'entendait s'éteint, au lieu d'un saut.
            if (raccord_ < 0) {
                raccord_ = RACCORD;
                for (int c = 0; c < 2; c++) saut_[c] = dernier_[c] - sorties[deux ? c : 0][i];
            }
            const double u = static_cast<double>(raccord_--) / RACCORD, part = u * u * (3 - 2 * u);
            for (int c = 0; c < (deux ? 2 : 1); c++) sorties[c][i] += saut_[c] * part;
        }
        ici_ += vitesse;
        vitesse += par;
        retourner_dans_la_boucle();
    }
    if (n > 0)
        for (int c = 0; c < 2; c++) dernier_[c] = sorties[deux ? c : 0][n - 1];
}

void LectureSample::avancer(double trames) noexcept [[clang::nonblocking]] {
    if (zone_ == nullptr) return;
    if (coupee_) aller(trames), monte_ = false;
    else {
        ici_ += trames;
        retourner_dans_la_boucle();
    }
    dernier_[0] = dernier_[1] = 0;
    raccord_ = 0;
}

}  // namespace atelier::voix::osc
