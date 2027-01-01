// TakoTakt Atelier : l'Écho. Deux lignes à retard, une par côté, qui se nourrissent elles-mêmes (ou l'une
// l'autre : « croisé », l'écho de la DS). Le mode d'emploi et les mesures : LISEZMOI.md.
//
//   - le temps, en millisecondes ou en pas du morceau, tombe sur une trame : une répétition est la copie
//     exacte de ce qui est entré, à l'échantillon ;
//   - le côté droit peut avoir le sien : une part du gauche, et un petit écart (queues.h, echo_part) ;
//   - quand le temps change, il glisse comme une bande (lecture.h) : la hauteur des répétitions monte ou
//     descend, rien ne claque ;
//   - dans la boucle : un coupe-haut et un coupe-bas d'un pôle, et un garde-fou au-delà de +12 dB ;
//   - la dérive : le temps flotte, chaque côté à sa façon (le pleurage d'une bande) ;
//   - « s'efface » : ce qu'on entend de l'écho baisse tant que le son d'entrée est là. La boucle, elle,
//     continue : les répétitions reviennent quand le son s'arrête.
#include <algorithm>
#include <cmath>
#include <cstddef>
#include <cstdint>
#include <memory>

#include "effets/espace/doux.h"
#include "effets/espace/lecture.h"
#include "effets/espace/queues.h"
#include "noyau/modules.h"
#include "noyau/outils.h"
#include "noyau/ports.h"
#include "voix/modulation/courbe.h"

namespace atelier::effets::espace {

namespace {

constexpr double GLISSE_S = 0.08;           // le temps s'approche de sa cible en 80 ms…
constexpr double RALENTIT = 0.75;           // … sans lire moins vite que le quart de la vitesse,
constexpr double ACCELERE = 3;              // ni plus vite que quatre fois
constexpr double DERIVE_MS = 3;             // à 100 % : ±3 ms, lentement (jusqu'à 1,7 % de la hauteur)
constexpr double EFFACE_SEUIL = 0.02;       // −34 dB : le son d'entrée qui efface déjà la moitié de ce qu'il peut
constexpr double NIVEAU_MONTE_S = 0.002, NIVEAU_DESCEND_S = 0.03;      // le niveau du son d'entrée, d'une crête à l'autre
constexpr double EFFACE_MONTE_S = 0.003, EFFACE_DESCEND_S = 0.15;      // l'écho s'efface vite, et revient en douceur

// Le pleurage d'un côté : trois sinus lents, qui ne se retrouvent jamais ensemble. De −1 à 1.
class Pleurage {
public:
    void preparer(double frequence, double cote) noexcept {
        static constexpr double HZ[3] = {0.27, 0.71, 5.3};
        for (int k = 0; k < 3; k++) pas_[k] = HZ[k] * (1 + 0.083 * cote) / frequence;
    }
    void semer(Hasard& h) noexcept [[clang::nonblocking]] {
        for (double& p : phase_) p = h.unite();
    }
    double suivant() noexcept [[clang::nonblocking]] {
        double v = 0;
        for (int k = 0; k < 3; k++) {
            phase_[k] += pas_[k];
            if (phase_[k] >= 1) phase_[k] -= 1;
            v += PART[k] * modulation::sinus_tour(phase_[k]);
        }
        return v;
    }

private:
    static constexpr double PART[3] = {0.6, 0.3, 0.1};
    double phase_[3] = {}, pas_[3] = {};
};

class Echo : public Effet {
public:
    void preparer(const Contexte& ctx) override {
        f_ = ctx.frequence;
        graine_ = ctx.graine;
        noyaux_ = &Noyaux::communs();
        const auto au_plus = static_cast<std::size_t>(queues::ECHO_TEMPS_MAX_S * f_) + 8;
        for (auto& l : ligne_) l.preparer(au_plus);
        coupe_haut_.preparer(f_, CoupeDouce::Sens::haut, 20000);
        coupe_bas_.preparer(f_, CoupeDouce::Sens::bas, 20);
        for (int c = 0; c < 2; c++) pleurage_[c].preparer(f_, c);
        part_ = 1 / (GLISSE_S * f_);
        pas_croise_ = 1 / (couleur::FONDU_CHOIX_S * f_);
        niveau_monte_ = -std::expm1(-1 / (NIVEAU_MONTE_S * f_));
        niveau_descend_ = -std::expm1(-1 / (NIVEAU_DESCEND_S * f_));
        monte_ = -std::expm1(-1 / (EFFACE_MONTE_S * f_));
        descend_ = -std::expm1(-1 / (EFFACE_DESCEND_S * f_));
        vider();
    }

    void vider() noexcept [[clang::nonblocking]] override {
        for (auto& l : ligne_) l.vider();
        coupe_haut_.vider();
        coupe_bas_.vider();
        for (Glisseur& g : glisseur_) g.vider();
        niveau_ = efface_ = 0;
        neuf_ = true;
        vu_ms_ = vu_pas_ = vu_tempo_ = vu_droite_ = vu_ecart_ = -1;
        vu_synchro_ = false;
    }

    void traiter(const Lot& lot, double* gauche, double* droite) noexcept [[clang::nonblocking]] override {
        const double* temps = lot.r[N_TEMPS];
        const double* retour = lot.r[N_RETOUR];
        const double* croise = lot.r[N_CROISE];
        const double* derive = lot.r[N_DERIVE];
        const double* haut = lot.r[N_COUPE_HAUT];
        const double* bas = lot.r[N_COUPE_BAS];
        const double* efface = lot.r[N_EFFACE];
        const double* synchro = lot.r[N_SYNCHRO];
        const double* pas = lot.r[N_TEMPS_PAS];
        const double* cote_droit = lot.r[N_DROITE];
        const double* ecart = lot.r[N_ECART];
        const double tempo = lot.ctx->tempo;
        if (neuf_) {
            // Le hasard du pleurage : le même à chaque départ, un autre pour chaque tranche.
            Hasard h(graine_de(graine_, reg::code_module::echo, static_cast<std::uint64_t>(lot.tranche)));
            for (auto& p : pleurage_) p.semer(h);
            croise_ = croise[0] >= 0.5 ? 1 : 0;
            neuf_ = false;
        }
        for (int i = 0; i < lot.n; i++) {
            const bool cale = synchro[i] >= 0.5;
            if (cale != vu_synchro_ || (cale ? pas[i] != vu_pas_ || tempo != vu_tempo_ : temps[i] != vu_ms_) || cote_droit[i] != vu_droite_ || ecart[i] != vu_ecart_) {
                vu_synchro_ = cale;
                vu_pas_ = pas[i];
                vu_tempo_ = tempo;
                vu_ms_ = temps[i];
                vu_droite_ = cote_droit[i];
                vu_ecart_ = ecart[i];
                glisseur_[0].viser(queues::echo_trames(cale, temps[i], pas[i], tempo, f_));
                glisseur_[1].viser(queues::echo_trames(cale, temps[i], pas[i], tempo, f_, queues::echo_part(vu_droite_, vu_ecart_)));
            }
            for (Glisseur& g : glisseur_) g.avancer(part_, RALENTIT, ACCELERE);

            // Ce qui sort des lignes : ce qui y est entré il y a « retard » trames.
            double lu[2];
            if (derive[i] > 0) {
                for (int c = 0; c < 2; c++) {
                    const double fond = std::min(0.01 * derive[i] * DERIVE_MS * 0.001 * f_, 0.4 * (glisseur_[c].retard - 12));
                    lu[c] = lire_au(ligne_[c], glisseur_[c], fond * pleurage_[c].suivant(), *noyaux_);
                }
            } else {
                for (int c = 0; c < 2; c++) lu[c] = lire_au(ligne_[c], glisseur_[c], 0, *noyaux_);
            }

            // Ce qui y entre : le son, et ce qui en sort (de l'autre côté si l'écho est croisé).
            croise_ = couleur::glisser(croise_, croise[i] >= 0.5 ? 1 : 0, pas_croise_);
            const double g = gauche[i], d = droite[i];
            const double r = 0.01 * retour[i];
            Paire entre = paire(g + croise_ * (0.5 * (g + d) - g) + r * (lu[0] + croise_ * (lu[1] - lu[0])),
                                d * (1 - croise_) + r * (lu[1] + croise_ * (lu[0] - lu[1])));
            entre = coupe_haut_.passer(entre, haut[i]);
            entre = coupe_bas_.passer(entre, bas[i]);
            entre = garder(entre);
            ligne_[0].ecrire(couleur::purger(entre[0]));
            ligne_[1].ecrire(couleur::purger(entre[1]));

            // Ce qu'on en entend, moins ce que le son d'entrée efface.
            const double fort = std::max(std::fabs(g), std::fabs(d));
            niveau_ += (fort - niveau_) * (fort > niveau_ ? niveau_monte_ : niveau_descend_);
            const double present = niveau_ / (niveau_ + EFFACE_SEUIL);
            efface_ += (present - efface_) * (present > efface_ ? monte_ : descend_);
            const double reste = 1 - 0.01 * efface[i] * efface_;
            gauche[i] = lu[0] * reste;
            droite[i] = lu[1] * reste;
        }
        coupe_haut_.purger();
        coupe_bas_.purger();
        niveau_ = couleur::purger(niveau_);
        efface_ = couleur::purger(efface_);
    }

private:
    static constexpr int N_TEMPS = ports::effet(reg::id::echo_temps);
    static constexpr int N_RETOUR = ports::effet(reg::id::echo_retour);
    static constexpr int N_CROISE = ports::effet(reg::id::echo_croise);
    static constexpr int N_DERIVE = ports::effet(reg::id::echo_derive);
    static constexpr int N_COUPE_HAUT = ports::effet(reg::id::echo_coupe_haut);
    static constexpr int N_COUPE_BAS = ports::effet(reg::id::echo_coupe_bas);
    static constexpr int N_EFFACE = ports::effet(reg::id::echo_efface);
    static constexpr int N_SYNCHRO = ports::effet(reg::id::echo_synchro);
    static constexpr int N_TEMPS_PAS = ports::effet(reg::id::echo_temps_pas);
    static constexpr int N_DROITE = ports::effet(reg::id::echo_droite);
    static constexpr int N_ECART = ports::effet(reg::id::echo_ecart);

    double f_ = 48000;
    std::uint64_t graine_ = 0;
    const Noyaux* noyaux_ = nullptr;
    Tampon<double> ligne_[2];
    Glisseur glisseur_[2];              // le temps de chaque côté
    CoupeDouce coupe_haut_, coupe_bas_;
    Pleurage pleurage_[2];
    double part_ = 0, pas_croise_ = 0, croise_ = 1;
    double niveau_monte_ = 0, niveau_descend_ = 0, monte_ = 0, descend_ = 0, niveau_ = 0, efface_ = 0;
    double vu_ms_ = -1, vu_pas_ = -1, vu_tempo_ = -1, vu_droite_ = -1, vu_ecart_ = -1;
    bool vu_synchro_ = false, neuf_ = true;
};

const fabrique::Inscription inscription(reg::code_module::echo, +[]() -> std::unique_ptr<Effet> { return std::make_unique<Echo>(); });

}  // namespace

}  // namespace atelier::effets::espace
