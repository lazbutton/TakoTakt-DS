// TakoTakt Atelier : le Rotatif. Une cabine à haut-parleurs tournants : un tambour pour les graves, un pavillon pour
// les aigus, qui tournent en sens contraires devant deux micros. Le mode d'emploi : LISEZMOI.md.
//
// Le son entre en mono, comme dans la vraie. Un rotor qui vient vers un micro s'en rapproche (la hauteur monte), sonne
// plus fort, et le pavillon plus clair ; il repart, tout s'inverse. Tout se calcule à quatre fois la fréquence de la
// carte : la saturation, puis la coupure entre les deux rotors, puis les retards.
#include <algorithm>
#include <cmath>
#include <cstring>
#include <iterator>
#include <memory>
#include <numbers>

#include "effets/couleur/courbes.h"
#include "effets/couleur/filtres.h"
#include "effets/couleur/forme.h"
#include "effets/couleur/surech_partage.h"
#include "effets/mouvement/horloge.h"
#include "effets/mouvement/ligne.h"
#include "noyau/modules.h"
#include "noyau/ports.h"
#include "voix/modulation/courbe.h"

namespace atelier::effets::mouvement {

namespace {

enum Allure { LENT, RAPIDE, ARRET };

constexpr double COUPURE_HZ = 800;              // entre le tambour et le pavillon
constexpr double SOMBRE_HZ = 2500;              // le pavillon de dos perd ses aigus au-dessus
constexpr double TRAJET_MS = 0.55;              // 19 cm de rayon, à la vitesse du son
constexpr double TAMBOUR_VITESSE = 0.85;        // le tambour tourne un peu moins vite…
constexpr double TAMBOUR_LOURD = 2.5;           // … et met plus de temps à changer d'allure
constexpr double REFERENCE = 0.25;              // la saturation garde le niveau d'un son de cette amplitude
constexpr double ENTREE_SATUREE = 0.02;         // sous 2 %, la saturation se mêle au son pur
constexpr int RETARD_FORME = 4;                 // échantillons, à la fréquence haute : la forme, le filtre qui la suit, un de plus

// Ce que devient le son d'un rotor de dos, et ce qui rend à chacun la puissance du son d'entrée.
struct Rotor {
    double fond, clair, rendu;
};
constexpr Rotor PAVILLON{0.35, 0.3, 1.46}, TAMBOUR{0.5, 1, 1.30};

class Rotatif : public Effet {
public:
    void preparer(const Contexte& ctx) override {
        table_ = &table_poids();
        forme_ = &couleur::courbes::distorsion(0, 0);
        facteur_ = ctx.frequence < 60000 ? 4 : 2;
        surech_ = couleur::faire_surech(ctx.frequence, facteur_);
        inv_ = 1 / ctx.frequence;
        const double haute = ctx.frequence * facteur_;
        trajet_ = 0.001 * TRAJET_MS * haute;
        base_ = static_cast<int>(std::ceil((trajet_ + RETARD_MIN + 1) / facteur_));
        coupure_ = std::tan(std::numbers::pi * COUPURE_HZ / haute);
        sombre_ = std::tan(std::numbers::pi * SOMBRE_HZ / haute);
        for (LigneMobile& l : lignes_) l.preparer(base_ * facteur_ + trajet_);
        pas_ = pas_de(ctx.frequence);
        elan_ = saturation_ = -1;
        vider();
    }

    void vider() noexcept [[clang::nonblocking]] override {
        surech_->vider();
        for (LigneMobile& l : lignes_) l.vider();
        croise_ = {};
        clarte_ = {};
        std::fill(std::begin(brut_), std::end(brut_), 0.0);
        std::fill(std::begin(pousse_), std::end(pousse_), 0.0);
        std::fill(std::begin(suite_), std::end(suite_), 0.0);
        for (Tourne& t : tourne_) t = {};
        ecart_.vider();
        equilibre_.vider();
        sature_.vider();
        neuf_ = true;
    }

    int retard() const noexcept [[clang::nonblocking]] override { return surech_->retard() + RETARD_FORME / facteur_ + base_; }

    void traiter(const Lot& lot, double* gauche, double* droite) noexcept [[clang::nonblocking]] override {
        const int n = lot.n;
        const double* const* r = lot.r;
        double hg[HAUT], hd[HAUT];
        for (int i = 0; i < n; i++) gauche[i] = 0.5 * (gauche[i] + droite[i]);
        surech_->monter(gauche, gauche, n, hg, hd);
        saturer(r[N_SATURATION], n, hg);

        const int allure = static_cast<int>(r[N_ALLURE][0]);
        const double inv = 1.0 / facteur_;
        for (int i = 0; i < n; i++) {
            if (r[N_ELAN][i] != elan_) {
                elan_ = r[N_ELAN][i];
                // 95 % du chemin en « élan ».
                const double x = 2.995732273553991 * 1000 * inv_ / std::max(1.0, elan_);
                suit_[0] = -std::expm1(-x);
                suit_[1] = -std::expm1(-x / TAMBOUR_LOURD);
            }
            const double hz = allure == ARRET ? 0 : r[allure == RAPIDE ? N_RAPIDE : N_LENT][i];
            const double micro = 0.25 * ecart_.vers(0.01 * r[N_ECART][i], 0.1 * pas_), equilibre = equilibre_.vers(0.01 * r[N_EQUILIBRE][i], pas_);
            const double parts[2] = {std::min(1.0, 2 * equilibre), std::min(1.0, 2 - 2 * equilibre)};
            Etat vise[2];
            for (int k = 0; k < 2; k++) {
                Tourne& t = tourne_[k];
                const double voulu = k == 0 ? hz : TAMBOUR_VITESSE * hz;
                t.hz = neuf_ ? voulu : t.hz + (voulu - t.hz) * suit_[k];
                t.place = fraction(t.place + (k == 0 ? 1 : -1) * t.hz * inv_);
                const Rotor& c = k == 0 ? PAVILLON : TAMBOUR;
                for (int m = 0; m < 2; m++) {
                    // De face : 1 ; de dos : −1.
                    const double face = modulation::sinus_tour(fraction(t.place + 0.25 + (m == 0 ? micro : -micro)));
                    const double part = 0.5 + 0.5 * face;
                    vise[k].retard[m] = base_ * facteur_ - trajet_ * face;
                    vise[k].gain[m] = parts[k] * c.rendu * (c.fond + (1 - c.fond) * part);
                    vise[k].clair[m] = c.clair + (1 - c.clair) * part;
                }
                if (neuf_) etats_[k] = vise[k];
            }
            neuf_ = false;

            for (int j = 0; j < facteur_; j++) {
                const int h = i * facteur_ + j;
                const double t = (j + 1) * inv;
                // La coupure : deux pôles amortis pour le pavillon, le reste au tambour. À eux deux, tout le son, sans
                // phase tournée : mêlé au son d'entrée, rien ne s'annule.
                const double haut = croise_.passer(paire(hg[h], hg[h]), coupure_, 2).haut[0];
                double lu[2][2];
                for (int k = 0; k < 2; k++) {
                    for (int m = 0; m < 2; m++) {
                        Poids w;
                        w.viser(*table_, etats_[k].retard[m] + t * (vise[k].retard[m] - etats_[k].retard[m]));
                        lu[k][m] = (etats_[k].gain[m] + t * (vise[k].gain[m] - etats_[k].gain[m])) * lignes_[k].lire(w);
                    }
                    lignes_[k].ecrire(k == 0 ? haut : hg[h] - haut);
                }
                const Paire vif = paire(lu[0][0], lu[0][1]), sourd = clarte_.bas(vif, sombre_);
                const Paire clair = paire(etats_[0].clair[0] + t * (vise[0].clair[0] - etats_[0].clair[0]), etats_[0].clair[1] + t * (vise[0].clair[1] - etats_[0].clair[1]));
                const Paire y = sourd + clair * (vif - sourd) + paire(lu[1][0], lu[1][1]);
                hg[h] = y[0];
                hd[h] = y[1];
            }
            for (int k = 0; k < 2; k++) etats_[k] = vise[k];
        }
        croise_.purger_etats();
        couleur::purger(clarte_.s);
        surech_->descendre(hg, hd, n, gauche, droite);
    }

private:
    static constexpr int N_ALLURE = ports::effet(reg::id::rotatif_allure), N_LENT = ports::effet(reg::id::rotatif_lent),
                         N_RAPIDE = ports::effet(reg::id::rotatif_rapide), N_ELAN = ports::effet(reg::id::rotatif_elan),
                         N_EQUILIBRE = ports::effet(reg::id::rotatif_equilibre), N_ECART = ports::effet(reg::id::rotatif_ecart),
                         N_SATURATION = ports::effet(reg::id::rotatif_saturation);
    static constexpr int HAUT = LOT_MAX * FACTEUR_LIGNE_MAX;

    // Le pavillon, puis le tambour ; pour chacun, les deux micros.
    struct Etat {
        double retard[2] = {}, gain[2] = {}, clair[2] = {};
    };
    struct Tourne {
        double hz = 0, place = 0;
    };

    // L'ampli : une tangente hyperbolique sans repliement (couleur/forme.h). Sans saturation, le son passe à côté,
    // avec le même retard.
    void saturer(const double* saturation, int n, double* x) noexcept [[clang::nonblocking]] {
        const int nh = n * facteur_;
        double brut[HAUT + RETARD_FORME], pousse[HAUT + 2], force[HAUT], y[HAUT + 5];
        std::memcpy(brut, brut_, sizeof brut_);
        std::memcpy(brut + RETARD_FORME, x, static_cast<std::size_t>(nh) * sizeof(double));
        std::memcpy(brut_, brut + nh, sizeof brut_);
        const bool pur = saturation[0] <= 0 && saturation[n - 1] <= 0 && part_ <= 0;
        if (pur) {
            sature_.vider();
            sature_.vers(0, pas_);
            std::memcpy(x, brut, static_cast<std::size_t>(nh) * sizeof(double));
            actif_ = false;
            return;
        }
        double part[HAUT];
        const double inv = 1.0 / facteur_;
        for (int i = 0; i < n; i++) {
            const double p0 = gain_, f0 = rend_, m0 = part_;
            const double ici = sature_.vers(0.01 * saturation[i], pas_);
            if (ici != saturation_) {
                saturation_ = ici;
                gain_vu_ = 0.05 * std::pow(320.0, saturation_);
                rend_vu_ = REFERENCE / std::tanh(REFERENCE * gain_vu_);
            }
            gain_ = gain_vu_;
            rend_ = rend_vu_;
            part_ = std::min(1.0, ici / ENTREE_SATUREE);
            for (int j = 0; j < facteur_; j++) {
                const double t = (j + 1) * inv;
                const int h = i * facteur_ + j;
                pousse[h + 2] = x[h] * (p0 + t * (gain_ - p0));
                force[h] = f0 + t * (rend_ - f0);
                part[h] = m0 + t * (part_ - m0);
            }
        }
        if (!actif_) {
            // Elle s'éveille : son passé est celui du son, qu'elle prend à son gain du moment.
            pousse_[0] = brut[RETARD_FORME - 2] * gain_;
            pousse_[1] = brut[RETARD_FORME - 1] * gain_;
            for (int k = 0; k < 5; k++) suite_[k] = brut[std::max(0, k - 2)];
            actif_ = true;
        }
        pousse[0] = pousse_[0];
        pousse[1] = pousse_[1];
        pousse_[0] = pousse[nh];
        pousse_[1] = pousse[nh + 1];
        std::memcpy(y, suite_, sizeof suite_);
        couleur::former(*forme_, pousse, nh, y + 5);
        for (int h = 0; h < nh; h++) y[h + 5] *= force[h];
        std::memcpy(suite_, y + nh, sizeof suite_);
        for (int h = 0; h < nh; h++) {
            const double* m = y + h + 2;
            const double v = couleur::RENDU[0] * m[0] + couleur::RENDU[1] * (m[-1] + m[1]) + couleur::RENDU[2] * (m[-2] + m[2]);
            x[h] = brut[h] + part[h] * (v - brut[h]);
        }
    }

    const TablePoids* table_ = nullptr;
    const couleur::Forme* forme_ = nullptr;
    std::unique_ptr<Surech> surech_;
    int facteur_ = 4, base_ = 30;
    double inv_ = 1.0 / 48000, trajet_ = 0, coupure_ = 0, sombre_ = 0;
    double elan_ = -1, suit_[2] = {}, pas_ = 0;
    Pente ecart_, equilibre_, sature_;
    bool neuf_ = true, actif_ = false;
    LigneMobile lignes_[2];
    couleur::DeuxPoles croise_;
    couleur::UnPole clarte_;
    Tourne tourne_[2];
    Etat etats_[2];
    double brut_[RETARD_FORME] = {}, pousse_[2] = {}, suite_[5] = {};
    double saturation_ = -1, gain_vu_ = 0.05, rend_vu_ = 20, gain_ = 0.05, rend_ = 20, part_ = 0;
};

const fabrique::Inscription inscription(reg::code_module::rotatif, +[]() -> std::unique_ptr<Effet> { return std::make_unique<Rotatif>(); });

}  // namespace

}  // namespace atelier::effets::mouvement
