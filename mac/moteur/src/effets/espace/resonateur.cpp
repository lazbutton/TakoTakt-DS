// TakoTakt Atelier : le Résonateur. Un corps accordé que le son d'entrée fait sonner : une corde, un tube,
// une barre, une membrane. Le mode d'emploi et les mesures : LISEZMOI.md.
//
//   - la corde et le tube sont des guides d'onde : une ligne à retard d'une période (d'une demi-période pour
//     le tube, renvoyée à l'envers : il n'a que les harmoniques impairs), lue finement pour être juste au
//     centième de demi-ton, et qui perd à chaque tour ce qu'il faut pour durer la durée dite ;
//   - la barre et la membrane sont des résonances une à une, là où la physique les met (elles ne sont pas
//     harmoniques) ;
//   - partout la même loi que la Réverbe : « durée » est le temps de perdre 60 dB dans les graves, et
//     l'amorti dit combien de fois moins durent les aigus ;
//   - il peut suivre la note de la piste (lot.hauteur) : « note » est alors celle qu'il donne quand on joue C3.
#include <algorithm>
#include <cmath>
#include <cstddef>
#include <memory>

#include "effets/couleur/filtres.h"
#include "effets/couleur/relais.h"
#include "effets/espace/doux.h"
#include "effets/espace/lecture.h"
#include "effets/espace/lieux.h"
#include "noyau/modules.h"
#include "noyau/ports.h"

namespace atelier::effets::espace {

namespace {

enum { CORDE, TUBE, BARRE, MEMBRANE };
constexpr double LN_MILLE = 6.907755278982137;
constexpr int MODES = 12;
// Les résonances d'une barre libre et d'une membrane ronde, en multiples de la plus grave.
constexpr double BARRE_RAPPORTS[MODES] = {1, 2.756, 5.404, 8.933, 13.345, 18.64, 24.81, 31.87, 0, 0, 0, 0};
constexpr double MEMBRANE_RAPPORTS[MODES] = {1, 1.594, 2.136, 2.296, 2.653, 2.918, 3.156, 3.501, 3.600, 3.652, 4.060, 4.154};
constexpr double HZ_MIN = 8;                    // la note 0
constexpr double RETARD_MIN = 10;               // trames : la ligne la plus courte qu'on sait lire finement
constexpr double NOTE_S = 0.008;                // une note qui saute : la hauteur y va en 8 ms, ou à la vitesse d'une bande
constexpr double BANDE_S = 0.003;               // (une octave plus haut ou plus bas, au plus, le temps d'arriver)
constexpr double BRILLANCE_HZ = 1500, BRILLANCE_DB = 0.36;      // à 0 et à 100 % : ∓ et ±9 dB de part et d'autre

// Le pivot de l'amorti suit la note : un corps grave s'amortit plus bas qu'un corps aigu.
inline double pivot_de(double f0) noexcept [[clang::nonblocking]] { return std::clamp(8 * f0, 1500.0, 12000.0); }

class Corps {
public:
    struct Recette {
        int sorte = CORDE;
        bool operator==(const Recette&) const = default;
    };
    struct Entrees {
        const double* gauche;
        const double* droite;
        const double* note;         // déjà celle à sonner (le suivi compris), une par trame
        const double* duree;
        const double* amorti;
        const double* ecart;
    };

    void preparer(const Contexte& ctx) {
        f_ = ctx.frequence;
        noyaux_ = &Noyaux::communs();
        for (auto& l : ligne_) l.preparer(static_cast<std::size_t>(f_ / HZ_MIN) + 16);
        continu_ = std::tan(couleur::PI * 20 / f_);
        part_note_ = -std::expm1(-1 / (NOTE_S * f_));
        part_glisse_ = 1 / (BANDE_S * f_);
        part_volume_ = -std::expm1(-1 / (0.005 * f_));
    }
    int chauffe() const noexcept [[clang::nonblocking]] { return 0; }
    void prendre(const Recette& r) noexcept [[clang::nonblocking]] {
        sorte_ = std::clamp(r.sorte, 0, 3);
        for (auto& l : ligne_) l.vider();
        for (Cote& c : cote_) c = {};
        sans_continu_ = {};
        note_ = -1;
        vu_duree_ = vu_amorti_ = vu_ecart_ = vu_note_ = -1e9;
    }

    void rendre(const Entrees& e, int n, double* gauche, double* droite) noexcept [[clang::nonblocking]] {
        const bool guide = sorte_ == CORDE || sorte_ == TUBE;
        for (int i = 0; i < n; i++) {
            // La note glisse vers celle demandée.
            if (note_ < 0 || guide) note_ = e.note[i];
            else if (note_ != e.note[i]) {
                note_ += (e.note[i] - note_) * part_note_;
                if (std::fabs(e.note[i] - note_) < 1e-5) note_ = e.note[i];
            }
            if (note_ != vu_note_ || e.duree[i] != vu_duree_ || e.amorti[i] != vu_amorti_ || e.ecart[i] != vu_ecart_) {
                vu_note_ = note_;
                vu_duree_ = e.duree[i];
                vu_amorti_ = e.amorti[i];
                vu_ecart_ = e.ecart[i];
                for (int c = 0; c < 2; c++) accorder(c);
            }
            // Le son d'entrée, sans sa composante continue : une corde en garderait la trace très longtemps.
            const Paire brut = paire(e.gauche[i], e.droite[i]);
            const Paire x = brut - sans_continu_.bas(brut, continu_);
            double sortie[2];
            for (int c = 0; c < 2; c++) sortie[c] = guide ? guider(cote_[c], ligne_[c], x[c]) : resonner(cote_[c], x[c]);
            gauche[i] = sortie[0];
            droite[i] = sortie[1];
        }
        couleur::purger(sans_continu_.s);
        for (Cote& c : cote_) {
            c.absorbe.purger();
            for (int k = 0; k < MODES; k++) {
                c.a[k] = couleur::purger(c.a[k]);
                c.b[k] = couleur::purger(c.b[k]);
            }
        }
    }

private:
    struct Cote {
        // Le guide d'onde.
        Glisseur retard;
        // Ce que la boucle garde à chaque tour et ce qu'elle prend du son d'entrée : d'une note à l'autre ils
        // changent, en 5 ms (un saut de volume, même petit, est un clic).
        double gain = 0, norme = 0, gain_cible = 0, norme_cible = 0;
        bool neuf = true;
        Absorbe absorbe;
        // Les résonances : une rotation qui s'amortit, par mode.
        double a[MODES] = {}, b[MODES] = {};
        double cos_[MODES] = {}, sin_[MODES] = {}, poids[MODES] = {};
    };

    // Les réglages d'un côté, refaits quand la note ou un réglage a bougé.
    void accorder(int c) noexcept [[clang::nonblocking]] {
        Cote& k = cote_[c];
        const bool tube = sorte_ == TUBE;
        // L'écart : la gauche un peu plus bas, la droite un peu plus haut.
        const double plus_haut = f_ / ((sorte_ == CORDE ? 1 : (tube ? 2 : 0.0001)) * (RETARD_MIN + 1));
        const double f0 = std::clamp(440 * std::exp2((note_ - 69) / 12 + (c == 0 ? -1 : 1) * vu_ecart_ / 2400), HZ_MIN, std::min(plus_haut, 0.45 * f_));
        const double t = std::max(0.005, 0.001 * vu_duree_), aigus = rapport_aigus(vu_amorti_);
        const double pivot_hz = pivot_de(f0), pivot = std::tan(couleur::PI * pivot_hz / f_);
        // Ce que perd un tour de la note : c'est lui qui fait la durée, pour la corde comme pour le reste.
        const double tour = 1 / f0;
        if (sorte_ == CORDE || tube) {
            const double boucle = tube ? 0.5 * tour : tour;
            k.gain_cible = std::exp(-LN_MILLE * boucle / t);
            // Le volume : entre « autant d'énergie quelle que soit la durée » et « une note tenue juste sur lui
            // ne monte pas avec la durée ».
            k.norme_cible = std::pow(1 - k.gain_cible * k.gain_cible, 0.75);
            const double gain_aigus = std::exp(-LN_MILLE * boucle * (aigus - 1) / t);
            k.absorbe.regler(pivot, gain_aigus);
            // Le filtre de la boucle retarde un peu la note : la ligne est raccourcie d'autant.
            const double etage = std::sqrt(gain_aigus), w = std::tan(couleur::PI * f0 / f_) / (pivot * std::sqrt(etage));
            const double phase = 2 * (std::atan(etage * w) - std::atan(w));
            k.retard.viser(std::max(RETARD_MIN, boucle * f_ + phase / (2 * couleur::PI * f0 / f_)));
        } else {
            const double* rapports = sorte_ == BARRE ? BARRE_RAPPORTS : MEMBRANE_RAPPORTS;
            double somme = 0;
            int modes = 0;
            for (int m = 0; m < MODES; m++) {
                const double hz = rapports[m] * f0;
                k.poids[m] = rapports[m] > 0 && hz < 0.45 * f_ ? 1 / std::sqrt(rapports[m]) : 0;
                somme += k.poids[m] * k.poids[m];
                if (k.poids[m] > 0) modes++;
                if (k.poids[m] <= 0) continue;
                const double dure = t / (1 + (aigus - 1) * part_aigus(hz, pivot_hz, f_));
                const double r = std::exp(-LN_MILLE / (dure * f_)), angle = 2 * couleur::PI * hz / f_;
                k.cos_[m] = r * std::cos(angle);
                k.sin_[m] = r * std::sin(angle);
            }
            // Le volume : celui d'une corde qui n'aurait que ces résonances, remonté en partie. Il en a bien moins
            // qu'elle, et chacune compte plus : remonté tout à fait (autant d'énergie qu'elle sous un bruit), une
            // note tenue juste sur lui sortirait trente décibels plus fort qu'elle n'entre.
            const double g = std::exp(-LN_MILLE * tour / t);
            // Les poids des résonances entre elles : la somme de leurs carrés vaut leur nombre.
            const double entre_elles = std::sqrt(std::max(1, modes) / std::max(1e-9, somme));
            for (int m = 0; m < MODES; m++) k.poids[m] *= entre_elles;
            const double niveau = std::pow(1 - g * g, 0.75) * (2 * f0 / f_) * std::pow(f_ / (2 * f0 * std::max(1, modes)), 0.25);
            k.norme_cible = niveau;
        }
        if (k.neuf) {
            k.gain = k.gain_cible;
            k.norme = k.norme_cible;
            k.neuf = false;
        }
    }

    double guider(Cote& k, Tampon<double>& ligne, double x) noexcept [[clang::nonblocking]] {
        // La ligne va vers sa nouvelle longueur comme une bande : la hauteur glisse, même d'un bout à l'autre du
        // clavier, et rien ne claque.
        k.retard.avancer(part_glisse_, 0.5, 1);
        k.gain += (k.gain_cible - k.gain) * part_volume_;
        k.norme += (k.norme_cible - k.norme) * part_volume_;
        const double boucle = k.gain * k.absorbe.passer(ligne.lire(k.retard.retard, k.retard.vitesse > 1 ? noyaux_->pour(k.retard.vitesse, k.retard.retard) : noyaux_->plein()));
        const double retour = sorte_ == TUBE ? -boucle : boucle;
        ligne.ecrire(couleur::purger(garder(k.norme * x + retour)));
        return retour;
    }
    double resonner(Cote& k, double x) noexcept [[clang::nonblocking]] {
        double somme = 0;
        k.norme += (k.norme_cible - k.norme) * part_volume_;
        x *= k.norme;
        for (int m = 0; m < MODES; m++) {
            const double a = k.cos_[m] * k.a[m] - k.sin_[m] * k.b[m] + k.poids[m] * x;
            const double b = k.sin_[m] * k.a[m] + k.cos_[m] * k.b[m];
            k.a[m] = a;
            k.b[m] = b;
            somme += b;
        }
        return garder(somme);
    }

    double f_ = 48000, continu_ = 0, part_note_ = 0, part_glisse_ = 0, part_volume_ = 0;
    const Noyaux* noyaux_ = nullptr;
    int sorte_ = CORDE;
    Tampon<double> ligne_[2];
    Cote cote_[2];
    couleur::UnPole sans_continu_;
    double note_ = -1;
    double vu_note_ = -1e9, vu_duree_ = -1e9, vu_amorti_ = -1e9, vu_ecart_ = -1e9;
};

class Resonateur : public Effet {
public:
    void preparer(const Contexte& ctx) override {
        relais_.preparer(ctx);
        brillance_.preparer(ctx.frequence, BRILLANCE_HZ);
        vider();
    }
    void vider() noexcept [[clang::nonblocking]] override {
        relais_.vider();
        brillance_.vider();
    }

    void traiter(const Lot& lot, double* gauche, double* droite) noexcept [[clang::nonblocking]] override {
        const int n = lot.n;
        const double* note = lot.r[N_NOTE];
        const bool suit = lot.r[N_SUIVI][0] >= 0.5 && lot.hauteur != nullptr;
        double sonne[LOT_MAX], penche[LOT_MAX];
        for (int i = 0; i < n; i++) {
            // Suivie, la note réglée est celle du C3 : jouer plus haut monte le corps d'autant.
            sonne[i] = note[i] + (suit ? lot.hauteur[i] - 60 : 0);
            penche[i] = lot.r[N_BRILLANCE][i] - 50;
        }
        const Corps::Entrees e{gauche, droite, sonne, lot.r[N_DUREE], lot.r[N_AMORTI], lot.r[N_ECART]};
        relais_.traiter(Corps::Recette{std::clamp(static_cast<int>(lot.r[N_SORTE][0]), 0, 3)}, e, n, gauche, droite);
        brillance_.traiter<true>(penche, BRILLANCE_DB, gauche, droite, n);
    }

private:
    static constexpr int N_SORTE = ports::effet(reg::id::resonateur_sorte);
    static constexpr int N_NOTE = ports::effet(reg::id::resonateur_note);
    static constexpr int N_SUIVI = ports::effet(reg::id::resonateur_suivi);
    static constexpr int N_DUREE = ports::effet(reg::id::resonateur_duree);
    static constexpr int N_AMORTI = ports::effet(reg::id::resonateur_amorti);
    static constexpr int N_BRILLANCE = ports::effet(reg::id::resonateur_brillance);
    static constexpr int N_ECART = ports::effet(reg::id::resonateur_ecart);

    couleur::Relais<Corps> relais_;
    couleur::Plateau brillance_;
};

const fabrique::Inscription inscription(reg::code_module::resonateur, +[]() -> std::unique_ptr<Effet> { return std::make_unique<Resonateur>(); });

}  // namespace

}  // namespace atelier::effets::espace
