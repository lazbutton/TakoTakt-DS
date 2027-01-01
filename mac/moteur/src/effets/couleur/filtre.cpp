// TakoTakt Atelier : le Filtre. Celui d'une voix, posé sur toute une piste : sept types, une saturation, un LFO
// et un suiveur (le niveau du son) qui mènent sa coupure. Le mode d'emploi : LISEZMOI.md.
//
// Sans saturation il ne crée aucune harmonique : il tourne à deux fois la fréquence. Avec, à huit fois, une
// courbe sans repliement (forme.h) devant et un amortissement qui monte avec le niveau dans la boucle.
#include <algorithm>
#include <cmath>
#include <cstddef>
#include <cstring>
#include <iterator>
#include <memory>
#include <numbers>
#include <vector>

#include "effets/couleur/courbes.h"
#include "effets/couleur/filtres.h"
#include "effets/couleur/relais.h"
#include "effets/couleur/surech_partage.h"
#include "noyau/modules.h"
#include "noyau/ports.h"
#include "voix/modulation/courbe.h"

namespace atelier::effets::couleur {

namespace {

enum Type { BAS12, BAS24, HAUT, BANDE, COUPE, PEIGNE, FORMANT, TYPES };

constexpr double Q_MIN = std::numbers::sqrt2 / 2, Q_MAX = 25;
constexpr double PEIGNE_MIN_HZ = 20;
constexpr double SUIVEUR_DT = 48;           // à 100 %, un son à pleine échelle monte la coupure de quatre octaves
constexpr double REFERENCE = 0.25;          // la saturation garde le niveau d'un son de cette amplitude

// Les voyelles, de la plus sombre à la plus claire : OU, O, A, É, I. La coupure les parcourt de 200 à 4 000 Hz.
constexpr int VOYELLES = 5;
constexpr double FORMANTS[VOYELLES][3] = {{320, 750, 2300}, {450, 850, 2500}, {750, 1200, 2600}, {400, 2000, 2650}, {280, 2300, 3000}};
constexpr double FORTS[3] = {1, 0.7, 0.4};
constexpr double VOYELLE_BAS_HZ = 200, VOYELLE_OCTAVES = 4.321928094887363;     // log2(20)

// Un cycle de chaque division, en noires : les mêmes que celles des LFO d'une voix.
constexpr double CYCLES[] = {32, 16, 8, 4, 2, 1, 0.5, 0.25, 0.125, 4.0 / 3, 2.0 / 3, 1.0 / 3, 1.0 / 6, 1.5, 0.75, 0.375, 64, 1.25, 1.75};

class CheminFiltre {
public:
    struct Recette {
        int type = 0;
        bool sature = false;
        bool operator==(const Recette&) const = default;
    };
    // Les réglages à la fin du lot : le chemin y va en ligne droite.
    struct Entrees {
        const double* gauche = nullptr;
        const double* droite = nullptr;
        double coupure = 1000;
        double reso = 0, saturation = 0;        // de 0 à 1
    };

    void preparer(const Contexte& ctx) {
        tanh_ = &courbes::distorsion(0, 0);
        const bool basse = ctx.frequence < 60000;
        facteurs_[0] = basse ? 2 : 1;
        facteurs_[1] = basse ? 8 : 4;
        retard_ = 0;
        for (int s = 0; s < 2; s++) {
            surech_[s] = faire_surech(ctx.frequence, facteurs_[s]);
            retards_[s] = surech_[s]->retard() + (s == 1 ? 8 / facteurs_[1] : 0);
            retard_ = std::max(retard_, retards_[s]);
        }
        ligne_.preparer(retard_);
        frequence_ = ctx.frequence;
        // La ligne du peigne : une période de la note la plus grave, à la fréquence la plus haute.
        std::size_t taille = 1;
        while (static_cast<double>(taille) < ctx.frequence * facteurs_[1] / PEIGNE_MIN_HZ + 8) taille *= 2;
        peigne_.assign(taille, Paire{});
        masque_ = taille - 1;
        prendre({});
    }
    int retard() const noexcept { return retard_; }
    int chauffe() const noexcept [[clang::nonblocking]] { return 2 * retard_ + 8; }

    void prendre(const Recette& r) noexcept [[clang::nonblocking]] {
        recette_ = r;
        const int s = r.sature ? 1 : 0;
        facteur_ = facteurs_[s];
        surech_[s]->vider();
        ligne_.vider(retard_ - retards_[s]);
        for (DeuxPoles& p : poles_) p = {};
        for (Canal& c : canaux_) c = {};
        if (peigne_sale_) std::fill(peigne_.begin(), peigne_.end(), Paire{});
        peigne_sale_ = false;
        for (auto& c : boucle_) c[0] = c[1] = 0;
        for (Paire& p : fin_) p = {};
        ecrit_ = 0;
        neuf_ = true;
    }

    void rendre(const Entrees& e, int n, double* gauche, double* droite) noexcept [[clang::nonblocking]] {
        const int nh = n * facteur_;
        Surech& s = *surech_[recette_.sature ? 1 : 0];
        double hg[HAUT_COULEUR], hd[HAUT_COULEUR];
        s.monter(e.gauche, e.droite, n, hg, hd);
        const Etat vise = etat(e);
        if (neuf_) courant_ = vise;
        neuf_ = false;
        if (recette_.sature) {
            saturer(canaux_[0], hg, nh, vise);
            saturer(canaux_[1], hd, nh, vise);
        }
        Paire x[HAUT_COULEUR];
        for (int i = 0; i < nh; i++) x[i] = paire(hg[i], hd[i]);
        const Etat pas = courant_.vers(vise, 1.0 / nh);
        switch (recette_.type) {
            case PEIGNE: peigner(x, nh, pas); break;
            case FORMANT: parler(x, nh, pas); break;
            default: filtrer(x, nh, pas); break;
        }
        courant_ = vise;
        if (recette_.sature) rendre_les_aigus(x, nh);
        for (DeuxPoles& p : poles_) p.purger_etats();
        for (int i = 0; i < nh; i++) {
            hg[i] = x[i][0];
            hd[i] = x[i][1];
        }
        s.descendre(hg, hd, n, gauche, droite);
        ligne_.passer(gauche, droite, n);
    }

private:
    // Tout ce qui glisse d'un lot au suivant.
    struct Etat {
        double g[3] = {}, k[2] = {}, entree = 1, retour = 0, longueur = 100, sortie = 1;
        double pousse = 0.05, rend = 20, amorti = 0, ecrase = 0.05;
        Etat vers(const Etat& b, double part) const noexcept [[clang::nonblocking]] {
            Etat d;
            for (int i = 0; i < 3; i++) d.g[i] = (b.g[i] - g[i]) * part;
            for (int i = 0; i < 2; i++) d.k[i] = (b.k[i] - k[i]) * part;
            d.entree = (b.entree - entree) * part;
            d.retour = (b.retour - retour) * part;
            d.longueur = (b.longueur - longueur) * part;
            d.sortie = (b.sortie - sortie) * part;
            d.pousse = (b.pousse - pousse) * part;
            d.rend = (b.rend - rend) * part;
            d.amorti = (b.amorti - amorti) * part;
            d.ecrase = (b.ecrase - ecrase) * part;
            return d;
        }
    };
    struct Canal {
        double x[2] = {};
        double y[9] = {};
    };

    Etat etat(const Entrees& e) const noexcept [[clang::nonblocking]] {
        Etat s;
        const double haute = frequence_ * facteur_;
        const double q = Q_MIN * std::pow(Q_MAX / Q_MIN, e.reso);
        if (recette_.type == FORMANT) {
            const double p = std::clamp(std::log2(e.coupure / VOYELLE_BAS_HZ) / VOYELLE_OCTAVES, 0.0, 1.0) * (VOYELLES - 1);
            const int v = std::min(static_cast<int>(p), VOYELLES - 2);
            for (int f = 0; f < 3; f++) s.g[f] = std::tan(PI * FORMANTS[v][f] * std::pow(FORMANTS[v + 1][f] / FORMANTS[v][f], p - v) / haute);
            s.k[0] = 1 / (3 * std::pow(8.0, e.reso));
        } else if (recette_.type == PEIGNE) {
            s.longueur = haute / std::max(PEIGNE_MIN_HZ, e.coupure);
            s.retour = 0.98 * e.reso;
            s.sortie = 0.5 * std::pow(1 - s.retour, 0.6);
        } else {
            s.g[0] = std::tan(PI * e.coupure / haute);
            // Vingt-quatre dB : deux filtres, dont un seul résonne.
            s.k[0] = recette_.type == BAS24 ? 0.7653668647301796 * Q_MIN / q : 1 / q;
            s.k[1] = 1.8477590650225735;
            // Une forte résonance ne monte que d'une part de sa hauteur.
            if (recette_.type == BAS12 || recette_.type == BAS24 || recette_.type == HAUT) s.entree = std::sqrt(Q_MIN / q);
        }
        if (recette_.sature) {
            s.pousse = 0.05 * std::pow(320.0, e.saturation);
            s.rend = REFERENCE / std::tanh(REFERENCE * s.pousse);
            s.amorti = 2 * e.saturation;
            s.ecrase = 0.05 + 1.5 * e.saturation;
        }
        return s;
    }

    // La saturation, avant le filtre : une tangente hyperbolique, au niveau de l'entrée. Ce qu'elle laisse
    // au-dessus de ce qu'on entend (et qui s'y est replié) est retiré aussitôt, par (1 + z)⁸ : la boucle du
    // filtre, qui sature aussi, le ramènerait sinon dans l'audible.
    void saturer(Canal& c, double* haut, int nh, const Etat& vise) noexcept [[clang::nonblocking]] {
        double x[HAUT_COULEUR + 2], y[HAUT_COULEUR + 9];
        const double dp = (vise.pousse - courant_.pousse) / nh, dr = (vise.rend - courant_.rend) / nh;
        x[0] = c.x[0];
        x[1] = c.x[1];
        for (int i = 0; i < nh; i++) x[i + 2] = haut[i] * (courant_.pousse + dp * (i + 1));
        c.x[0] = x[nh];
        c.x[1] = x[nh + 1];
        double* neuves = y + 9;
        former(*tanh_, x, nh, neuves);
        for (int i = 0; i < nh; i++) neuves[i] *= courant_.rend + dr * (i + 1);
        std::memcpy(y, c.y, sizeof c.y);
        // Son centre est à quatre échantillons, plus un pour tomber, avec le reste, sur huit.
        for (int i = 0; i < nh; i++) {
            const double* m = y + i + 4;
            haut[i] = (70 * m[0] + 56 * (m[-1] + m[1]) + 28 * (m[-2] + m[2]) + 8 * (m[-3] + m[3]) + m[-4] + m[4]) * (1.0 / 256);
        }
        std::memcpy(c.y, y + nh, sizeof c.y);
    }

    // Les aigus que ces deux moyennes ont retirés, rendus à la sortie : le développement de RENDU (forme.h), pour
    // 7/6 ω² au lieu de 1/6. Deux échantillons de retard.
    void rendre_les_aigus(Paire* x, int nh) noexcept [[clang::nonblocking]] {
        constexpr double C = 7.0 / 3, R0 = 1 + C + 1.5 * C * C, R1 = -C / 2 - C * C, R2 = C * C / 4;
        Paire t[HAUT_COULEUR + 4];
        std::memcpy(t, fin_, sizeof fin_);
        std::memcpy(t + 4, x, static_cast<std::size_t>(nh) * sizeof(Paire));
        std::memcpy(fin_, t + nh, sizeof fin_);
        for (int i = 0; i < nh; i++) x[i] = R0 * t[i + 2] + R1 * (t[i + 1] + t[i + 3]) + R2 * (t[i] + t[i + 4]);
    }

    void filtrer(Paire* x, int nh, const Etat& pas) noexcept [[clang::nonblocking]] {
        double g = courant_.g[0], k = courant_.k[0], entree = courant_.entree, amorti = courant_.amorti;
        const double k2 = courant_.k[1];
        const int type = recette_.type;
        for (int i = 0; i < nh; i++) {
            g += pas.g[0];
            k += pas.k[0];
            entree += pas.entree;
            amorti += pas.amorti;
            Paire v = entree * x[i];
            if (type == BAS24) v = poles_[1].passer(v, g, k2).bas;
            DeuxPoles::Sorties s;
            double ici = k;
            if (amorti > 0) {
                // Plus la bande résonne fort, plus elle s'amortit : elle ne s'emballe pas, elle s'épaissit.
                const Paire carre = poles_[0].s1 * poles_[0].s1;
                ici += amorti * (carre[0] + carre[1]);
            }
            s = poles_[0].passer(v, g, ici);
            switch (type) {
                case HAUT: x[i] = s.haut; break;
                case BANDE: x[i] = k * s.bande; break;
                case COUPE: x[i] = v - ici * s.bande; break;
                default: x[i] = s.bas; break;
            }
        }
    }

    void parler(Paire* x, int nh, const Etat& pas) noexcept [[clang::nonblocking]] {
        double g[3] = {courant_.g[0], courant_.g[1], courant_.g[2]}, k = courant_.k[0];
        for (int i = 0; i < nh; i++) {
            k += pas.k[0];
            Paire y{};
            for (int f = 0; f < 3; f++) {
                g[f] += pas.g[f];
                y += (1.8 * FORTS[f] * k) * poles_[f].passer(x[i], g[f], k).bande;
            }
            x[i] = y;
        }
    }

    // Un peigne : le son, plus lui-même une période plus tôt, et ce qui en revient dans la ligne. La période
    // fait au moins dix-sept échantillons quand ça sature : la boucle se calcule par morceaux de huit, et sa
    // saturation passe par la même forme sans repliement que l'entrée. Son échantillon de retard est pris sur
    // la ligne.
    void peigner(Paire* x, int nh, const Etat& pas) noexcept [[clang::nonblocking]] {
        double longueur = courant_.longueur, retour = courant_.retour, sortie = courant_.sortie, ecrase = courant_.ecrase;
        peigne_sale_ = true;
        const bool sature = recette_.sature;
        for (int debut = 0; debut < nh;) {
            const int m = sature ? std::min(MORCEAU, nh - debut) : 1;
            Paire lu[MORCEAU];
            double fg[MORCEAU + 2], fd[MORCEAU + 2], rg[MORCEAU], rd[MORCEAU], rend[MORCEAU];
            double l = longueur;
            for (int i = 0; i < m; i++) {
                l += pas.longueur;
                ecrase += pas.ecrase;
                lu[i] = lire(ecrit_ + static_cast<std::size_t>(i), l);
                if (!sature) continue;
                const Paire tot = ecrase * lire(ecrit_ + static_cast<std::size_t>(i), l - 1);
                fg[i + 2] = tot[0];
                fd[i + 2] = tot[1];
                rend[i] = 1 / ecrase;
            }
            longueur = l;
            if (sature) {
                fg[0] = boucle_[0][0];
                fg[1] = boucle_[0][1];
                fd[0] = boucle_[1][0];
                fd[1] = boucle_[1][1];
                boucle_[0][0] = fg[m];
                boucle_[0][1] = fg[m + 1];
                boucle_[1][0] = fd[m];
                boucle_[1][1] = fd[m + 1];
                former(*tanh_, fg, m, rg);
                former(*tanh_, fd, m, rd);
            }
            for (int i = 0; i < m; i++) {
                retour += pas.retour;
                sortie += pas.sortie;
                const Paire r = sature ? paire(rg[i], rd[i]) * rend[i] : lu[i];
                Paire w = x[debut + i] + retour * r;
                purger(w);
                peigne_[ecrit_ & masque_] = w;
                ecrit_++;
                x[debut + i] = sortie * (w + lu[i]);
            }
            debut += m;
        }
    }

    // La ligne du peigne, « longueur » échantillons avant la place où elle va s'écrire : quatre points de Lagrange.
    Paire lire(std::size_t place, double longueur) const noexcept [[clang::nonblocking]] {
        const double ou = std::floor(longueur), u = longueur - ou;
        const std::size_t j = place - static_cast<std::size_t>(ou);
        const Paire a = peigne_[(j + 1) & masque_], b = peigne_[j & masque_], c = peigne_[(j - 1) & masque_], d = peigne_[(j - 2) & masque_];
        return b + u * ((-1.0 / 3) * a - 0.5 * b + c - (1.0 / 6) * d + u * (0.5 * a - b + 0.5 * c + u * ((1.0 / 6) * (d - a) + 0.5 * (b - c))));
    }

    const Forme* tanh_ = nullptr;
    Recette recette_;
    std::unique_ptr<Surech> surech_[2];
    int facteurs_[2] = {2, 8}, retards_[2] = {}, facteur_ = 2, retard_ = 0;
    double frequence_ = 48000;
    Ligne ligne_;
    Etat courant_;
    bool neuf_ = true, peigne_sale_ = false;
    DeuxPoles poles_[3];
    Canal canaux_[2];
    static constexpr int MORCEAU = 8;
    Paire fin_[4] = {};
    double boucle_[2][2] = {};              // les deux derniers échantillons avant la saturation de la boucle
    std::vector<Paire> peigne_;
    std::size_t masque_ = 0, ecrit_ = 0;
};

class Filtre : public Effet {
public:
    void preparer(const Contexte& ctx) override {
        relais_.preparer(ctx);
        inv_ = 1 / ctx.frequence;
        attaque_ = 1 - std::exp(-inv_ / 0.003);
        relache_ = 1 - std::exp(-inv_ / 0.080);
        rattrape_ = std::exp(-inv_ / 0.002);
        attend_ = static_cast<int>(0.25 * ctx.frequence);
        vider();
    }

    void vider() noexcept [[clang::nonblocking]] override {
        relais_.vider();
        phase_ = niveau_ = ecart_ = dernier_ = 0;
        neuf_ = true;
        calme_ = attend_;
    }

    void traiter(const Lot& lot, double* gauche, double* droite) noexcept [[clang::nonblocking]] override {
        const int n = lot.n, fin = n - 1;
        for (int i = 0; i < n; i++) {
            const double v = std::max(std::fabs(gauche[i]), std::fabs(droite[i]));
            niveau_ += (v - niveau_) * (v > niveau_ ? attaque_ : relache_);
        }
        niveau_ = purger(niveau_);
        const double lfo = osciller(lot);

        // La saturation change de calcul (deux fois, huit fois) : elle ne revient au léger qu'après un temps sans.
        const double saturation = lot.r[N_SATURATION][fin];
        calme_ = saturation > 0 || lot.r[N_SATURATION][0] > 0 ? 0 : std::min(attend_, calme_ + n);

        const double dt = lot.r[N_PROFONDEUR][fin] * lfo + 0.01 * SUIVEUR_DT * lot.r[N_SUIVEUR][fin] * std::min(1.0, std::sqrt(niveau_));
        CheminFiltre::Entrees e;
        e.gauche = gauche;
        e.droite = droite;
        e.coupure = std::clamp(lot.r[N_COUPURE][fin] * std::exp2(dt / 12), 20.0, 20000.0);
        e.reso = 0.01 * lot.r[N_RESO][fin];
        e.saturation = 0.01 * saturation;
        CheminFiltre::Recette recette;
        recette.type = std::clamp(static_cast<int>(lot.r[N_TYPE][0]), 0, TYPES - 1);
        recette.sature = calme_ < attend_;
        relais_.traiter(recette, e, n, gauche, droite);
    }

    int retard() const noexcept [[clang::nonblocking]] override { return relais_.chemin().retard(); }

private:
    // Le LFO, un sinus, à la fin du lot. Calé sur le tempo pendant la lecture, il lit sa place dans le morceau :
    // il ne dérive pas.
    double osciller(const Lot& lot) noexcept [[clang::nonblocking]] {
        const int n = lot.n;
        const Contexte& c = *lot.ctx;
        double attendue = phase_;
        if (lot.r[N_SYNCHRO][0] >= 0.5) {
            const double cycle = CYCLES[std::clamp(static_cast<int>(lot.r[N_DIVISION][0]), 0, static_cast<int>(std::size(CYCLES)) - 1)];
            const double pas = c.tempo * inv_ / (60 * cycle);
            attendue += n * pas;
            phase_ = c.lecture ? c.noires / cycle + (n - 1) * pas : attendue;
        } else {
            for (int i = 0; i < n; i++) attendue += lot.r[N_VITESSE][i] * inv_;
            phase_ = attendue;
        }
        phase_ -= std::floor(phase_);
        attendue -= std::floor(attendue);
        const double v = modulation::sinus_tour(phase_);
        // La lecture a sauté, la division a changé : il rejoint sa nouvelle place au lieu d'y sauter.
        double saut = std::fabs(phase_ - attendue);
        saut = std::min(saut, 1 - saut);
        if (neuf_) ecart_ = 0;
        else if (saut > 1e-3) ecart_ = dernier_ - v;
        ecart_ = purger(ecart_ * std::pow(rattrape_, n));
        neuf_ = false;
        dernier_ = v + ecart_;
        return dernier_;
    }

    static constexpr int N_TYPE = ports::effet(reg::id::fx_filtre_type), N_COUPURE = ports::effet(reg::id::fx_filtre_coupure),
                         N_RESO = ports::effet(reg::id::fx_filtre_reso), N_SATURATION = ports::effet(reg::id::fx_filtre_saturation),
                         N_VITESSE = ports::effet(reg::id::fx_filtre_vitesse), N_PROFONDEUR = ports::effet(reg::id::fx_filtre_profondeur),
                         N_SUIVEUR = ports::effet(reg::id::fx_filtre_suiveur), N_SYNCHRO = ports::effet(reg::id::fx_filtre_synchro),
                         N_DIVISION = ports::effet(reg::id::fx_filtre_division);

    Relais<CheminFiltre> relais_;
    double inv_ = 0, attaque_ = 0, relache_ = 0, rattrape_ = 0;
    int attend_ = 12000, calme_ = 12000;
    double niveau_ = 0, phase_ = 0, ecart_ = 0, dernier_ = 0;
    bool neuf_ = true;
};

const fabrique::Inscription inscription(reg::code_module::fx_filtre, +[]() -> std::unique_ptr<Effet> { return std::make_unique<Filtre>(); });

}  // namespace

}  // namespace atelier::effets::couleur
