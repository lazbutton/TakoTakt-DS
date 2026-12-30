// TakoTakt Atelier : les filtres d'une voix. Deux filtres, en série ou en parallèle (filtres.routage),
// chacun d'un type au choix : Bas 12, Bas 24, Haut, Bande, Coupe, Peigne, Formant, AOU, et les trois sorties
// du filtre de la DS. Le mode d'emploi, les lois et les mesures : LISEZMOI.md.
//
// Le calcul se fait en deux temps. Une fois par trame, et seulement si un réglage a bougé : les
// coefficients du filtre (accord.h, lois.h). À chaque échantillon de la fréquence haute : le noyau
// (noyaux.h), ses coefficients menés en ligne droite d'une trame à la suivante.
//
// Un unisson de voix entières (melange.unisson « Voix ») : si le filtre 1 est d'un type DS, en série,
// chaque voix a sa saturation et son filtre, comme sur la console ; leur gain et leur côté viennent après.
// Sinon les voix s'ajoutent d'abord, et tout se passe comme d'ordinaire.
#include <algorithm>
#include <cmath>
#include <cstddef>
#include <cstdlib>
#include <cstring>
#include <iterator>
#include <memory>
#include <numbers>

#include "noyau/modules.h"
#include "noyau/ports.h"
#include "voix/filtres/accord.h"
#include "voix/filtres/lois.h"
#include "voix/filtres/noyaux.h"

namespace atelier::voix::filtres {

namespace {

constexpr int NC = 13;                  // les coefficients d'un filtre, au plus
constexpr double PRESENCE_S = 0.005;    // un filtre allumé ou éteint en jouant entre ou sort en 5 ms
constexpr double AMORCE = 0.05;         // ce qui lance un filtre qui s'entretient, à l'attaque d'une note
constexpr double AMORCE_PEIGNE = 0.25;
constexpr double PLANCHER = 1e-3;       // sous ce niveau, un filtre qui s'entretient est relancé
// Devant la saturation, un passe-bas à quatre pôles (Butterworth), au-dessus de ce qu'on entend : la
// saturation ne se replie pas tant que ce qui lui arrive ne monte pas trop haut (voir LISEZMOI.md), et
// rien ne dit ce que donneront les oscillateurs. Il n'est là que si la saturation sert, et entre en
// fondu sur ses cinq premiers pour cent.
constexpr double GARDE_HZ = 36000;
constexpr double GARDE_K[2] = {1.8477590650225735, 0.7653668647301796};
constexpr double GARDE_FONDU = 0.05;

// Mène K coefficients en ligne droite d'une trame à la suivante, et appelle « f » à chaque échantillon.
template <int K, class F>
inline void balayer(const double (*cibles)[NC], int n, int facteur, double inv_facteur, F&& f) noexcept [[clang::nonblocking]] {
    for (int i = 0; i < n; i++) {
        double c[K], pas[K];
        for (int j = 0; j < K; j++) {
            c[j] = cibles[i][j];
            pas[j] = (cibles[i + 1][j] - c[j]) * inv_facteur;
        }
        for (int e = i * facteur; e < (i + 1) * facteur; e++) {
            for (int j = 0; j < K; j++) c[j] += pas[j];
            f(e, c);
        }
    }
}

// Un des deux filtres.
class Un {
public:
    explicit Un(int rang) {
        const bool un = rang == 0;
        p_actif_ = ports::piste(un ? reg::id::filtre1_actif : reg::id::filtre2_actif);
        p_type_ = ports::piste(un ? reg::id::filtre1_type : reg::id::filtre2_type);
        p_coupure_ = ports::piste(un ? reg::id::filtre1_coupure : reg::id::filtre2_coupure);
        p_reso_ = ports::piste(un ? reg::id::filtre1_reso : reg::id::filtre2_reso);
        p_env_ = ports::piste(un ? reg::id::filtre1_env : reg::id::filtre2_env);
        p_suivi_ = ports::piste(un ? reg::id::filtre1_suivi : reg::id::filtre2_suivi);
        p_velocite_ = ports::piste(un ? reg::id::filtre1_velocite : reg::id::filtre2_velocite);
        p_saturation_ = ports::piste(un ? reg::id::filtre1_saturation : reg::id::filtre2_saturation);
        p_voyelle_ = ports::piste(un ? reg::id::filtre1_voyelle : reg::id::filtre2_voyelle);
        p_bouche_ = ports::piste(un ? reg::id::filtre1_bouche : reg::id::filtre2_bouche);
        p_melange_ = ports::piste(un ? reg::id::filtre1_melange : reg::id::filtre2_melange);
        const reg::Reglage* coupure = reg::trouver(un ? reg::id::filtre1_coupure : reg::id::filtre2_coupure);
        course_min_ = coupure->min;
        course_max_ = coupure->max;
        par_voix_ = un;
    }
    ~Un() {
        std::free(peigne_[0].ligne);
        std::free(peigne_[1].ligne);
    }
    Un(const Un&) = delete;
    Un& operator=(const Un&) = delete;

    void preparer(const Contexte& ctx) {
        haute_ = ctx.frequence_haute;
        peigne_amorti_ = peigne_amorti(haute_);
        garde_g_ = std::tan(std::numbers::pi * std::min(GARDE_HZ, 0.2 * haute_) / haute_);
        pas_presence_ = 1 / (PRESENCE_S * ctx.frequence);
        // Une trame de la DS, en échantillons de la fréquence haute.
        const double trame = std::clamp(haute_ / DS_FREQUENCE, 2.0, DS_LIGNE - 4.0);
        ds_i0_ = static_cast<int>(trame) - 1;
        lagrange(trame - ds_i0_, ds_h_);
        // Les lignes du peigne : de la mémoire que le système ne donne vraiment qu'à la voix qui s'en sert.
        for (EtatPeigne& p : peigne_) {
            std::free(p.ligne);
            p.ligne = static_cast<double*>(std::calloc(PEIGNE_TAILLE, sizeof(double)));
        }
        peigne_sali_ = false;
        // La mémoire des voix entières : le filtre 1 seulement, le seul à les filtrer une à une.
        if (par_voix_ && !voix_) voix_ = std::make_unique<EtatsVoix>();
        voix_salies_ = true;
        vider();
        type_ = -1;
        dort_ = true;
        presence_ = 0;
        part_ = 0;
    }

    // Une note neuve : la mémoire se vide.
    void attaquer() noexcept [[clang::nonblocking]] {
        vider();
        attaque_ = true;
        saute_ = true;
    }

    // Prépare un lot : la présence du filtre et ses coefficients, trame par trame. Faux : il est éteint,
    // il n'y a rien à calculer.
    bool viser(const Lot& lot) noexcept [[clang::nonblocking]] {
        const int n = lot.n;
        const double* actif = lot.r[p_actif_];
        const double* melange = lot.r[p_melange_];
        if (saute_) {
            // Une note commence : le filtre est là ou n'y est pas, sans fondu.
            presence_ = actif[0] >= 0.5 ? 1 : 0;
            part_ = presence_ * 0.01 * melange[0];
        }
        presences_[0] = presence_;
        parts_[0] = part_;
        bool utile = presence_ > 0;
        for (int i = 0; i < n; i++) {
            const double cible = actif[i] >= 0.5 ? 1 : 0;
            presence_ += std::clamp(cible - presence_, -pas_presence_, pas_presence_);
            presences_[i + 1] = presence_;
            parts_[i + 1] = part_ = presence_ * 0.01 * melange[i];
            utile = utile || presence_ > 0;
        }
        saute_ = false;
        if (!utile) {
            dort_ = true;
            attaque_ = false;
            return false;
        }
        const int type = std::clamp(static_cast<int>(std::lround(lot.r[p_type_][0])), 0, NB_TYPES - 1);
        if (dort_ || type != type_) {
            // Il se rallume, ou change de type : sa mémoire ne vaut plus rien.
            vider();
            type_ = type;
            dort_ = false;
        }
        // Une mémoire vide : les coefficients partent de leur valeur, sans venir de ceux d'avant.
        bool neuf = neuf_;
        neuf_ = false;
        if (neuf) garde_ = std::min(1.0, 0.01 * lot.r[p_saturation_][0] / GARDE_FONDU);
        const double* coupure = lot.r[p_coupure_];
        const double* reso = lot.r[p_reso_];
        const double* env = lot.r[p_env_];
        const double* suivi = lot.r[p_suivi_];
        const double* velocite = lot.r[p_velocite_];
        const double* saturation = lot.r[p_saturation_];
        const double* voyelle = lot.r[type_ == AOU ? p_bouche_ : p_voyelle_];
        const double* enveloppe = lot.bus[reg::source::env_filtre];
        const bool ds = est_ds(type_);
        const double fmax = ds ? DS_COUPURE_MAX : coupure_max(haute_);
        const double fmin = ds ? DS_COUPURE_MIN : (type_ == PEIGNE ? haute_ / (PEIGNE_TAILLE - 8) : COUPURE_MIN);
        std::memcpy(cibles_[0], cible_, sizeof(cible_));
        gardes_[0] = garde_;
        for (int i = 0; i < n; i++) {
            gardes_[i + 1] = garde_ = std::min(1.0, 0.01 * saturation[i] / GARDE_FONDU);
            // Le filtre de la DS suit la note jouée ; les autres, la hauteur telle qu'elle glisse.
            const double clavier = ds ? lot.note : lot.hauteur[i];
            const double dt = decalage_dt(env[i], enveloppe[i], suivi[i], clavier, velocite[i], lot.velocite);
            if (dt != dt_) {
                dt_ = dt;
                decale_ = std::exp2(dt * (1.0 / 12));
            }
            Cle cle;
            cle.r = 0.01 * reso[i];
            cle.s = 0.01 * saturation[i];
            if (a_formants(type_)) {
                cle.f = decale_;
                cle.v = voyelle[i];
            } else if (ds) {
                // La console borne la somme de tout ce qui mène sa coupure : la grille la laisse sortir de
                // sa course, et c'est ici qu'elle est bornée, après l'enveloppe, le clavier et la vélocité.
                cle.f = std::clamp(coupure[i] * decale_, fmin, fmax);
            } else {
                // Les autres types : la coupure menée reste dans sa course (20 Hz à 20 kHz), le reste s'y ajoute.
                cle.f = std::clamp(std::clamp(coupure[i], course_min_, course_max_) * decale_, fmin, fmax);
            }
            if (neuf || cle.f != cle_.f || cle.r != cle_.r || cle.s != cle_.s || cle.v != cle_.v) {
                calculer(cle);
                cle_ = cle;
                if (neuf) std::memcpy(cibles_[0], cible_, sizeof(cible_));
                neuf = false;
            }
            std::memcpy(cibles_[i + 1], cible_, sizeof(cible_));
        }
        return true;
    }

    // Filtre le lot : « eg », « ed » en « sg », « sd » (les mêmes tableaux, si on veut).
    void passer(const Lot& lot, const double* eg, const double* ed, double* sg, double* sd) noexcept [[clang::nonblocking]] {
        const std::size_t octets = static_cast<std::size_t>(lot.nh) * sizeof(double);
        // Tant que les deux côtés reçoivent le même son, un seul se calcule.
        if (jumeaux_ && std::memcmp(eg, ed, octets) != 0) {
            copier_cote();
            jumeaux_ = false;
        }
        amorcer(0);
        canal(0, lot, eg, sg);
        if (jumeaux_) {
            if (sd != sg) std::memcpy(sd, sg, octets);
        } else {
            amorcer(1);
            canal(1, lot, ed, sd);
        }
        attaque_ = false;
    }

    // Après viser() : ce filtre sait filtrer des voix entières une à une (un type DS).
    bool par_voix() const noexcept [[clang::nonblocking]] { return voix_ != nullptr && est_ds(type_); }
    // Filtre la voix entière « v », mono : « entree » en « sortie ».
    void passer_voix(int v, const Lot& lot, const double* entree, double* sortie) noexcept [[clang::nonblocking]] {
        voix_salies_ = true;
        canal_ds(voix_->ds[v], lot, garder(voix_->garde[v], lot, entree), sortie);
    }
    // Toutes les voix du lot sont passées.
    void voix_passees() noexcept [[clang::nonblocking]] { attaque_ = false; }

    const double* presences() const noexcept [[clang::nonblocking]] { return presences_; }
    const double* parts() const noexcept [[clang::nonblocking]] { return parts_; }

private:
    // Ce dont dépendent les coefficients : la coupure une fois déplacée (ou, pour le formant, de combien
    // il est déplacé), la résonance, la saturation, la voyelle.
    struct Cle {
        double f = -1, r = -1, s = -1, v = 0;
    };
    // La mémoire du filtre DS et de sa garde pour chaque voix entière d'un unisson.
    struct EtatsVoix {
        EtatDs ds[VoixEntieres::MAX];
        EtatVariable garde[VoixEntieres::MAX][2];
    };

    void vider() noexcept [[clang::nonblocking]] {
        for (int c = 0; c < 2; c++) {
            a_[c] = b_[c] = {};
            garde_etat_[c][0] = garde_etat_[c][1] = {};
            for (EtatVariable& e : formants_[c]) e = {};
            ds_[c] = {};
            peigne_[c].place = 0;
            peigne_[c].v1 = peigne_[c].v2 = peigne_[c].queue_v = 0;
            peigne_[c].lu1 = peigne_[c].lu2 = peigne_[c].queue_lu = peigne_[c].continu = peigne_[c].retard = 0;
            queue_[c] = 0;
            v_[c] = 0;
        }
        if (voix_ && voix_salies_) {
            *voix_ = EtatsVoix{};
            voix_salies_ = false;
        }
        if (peigne_sali_) {
            for (EtatPeigne& p : peigne_)
                if (p.ligne != nullptr) std::memset(p.ligne, 0, PEIGNE_TAILLE * sizeof(double));
            peigne_sali_ = false;
        }
        jumeaux_ = true;
        neuf_ = true;
        cle_ = {};
        dt_ = 0;
        decale_ = 1;
    }

    // Les deux côtés se séparent : le droit reprend la mémoire du gauche.
    void copier_cote() noexcept [[clang::nonblocking]] {
        a_[1] = a_[0];
        b_[1] = b_[0];
        garde_etat_[1][0] = garde_etat_[0][0];
        garde_etat_[1][1] = garde_etat_[0][1];
        for (int i = 0; i < FORMANTS; i++) formants_[1][i] = formants_[0][i];
        ds_[1] = ds_[0];
        v_[1] = v_[0];
        double* const ligne = peigne_[1].ligne;
        peigne_[1] = peigne_[0];
        peigne_[1].ligne = ligne;
        queue_[1] = queue_[0];
        if (peigne_sali_ && peigne_[0].ligne != nullptr && peigne_[1].ligne != nullptr)
            std::memcpy(peigne_[1].ligne, peigne_[0].ligne, PEIGNE_TAILLE * sizeof(double));
    }

    // Les coefficients pour ces réglages, dans cible_. L'ordre est celui que lit canal().
    void calculer(const Cle& cle) noexcept [[clang::nonblocking]] {
        double* c = cible_;
        std::fill_n(c, NC, 0.0);
        if (cle.s != sature_) {
            sature_ = cle.s;
            pousse_ = sature_pousse(cle.s);
            rendu_ = sature_rendu(cle.s);
        }
        const double xc = std::numbers::pi * cle.f / haute_;
        switch (type_) {
            case BAS12:
            case HAUT:
            case BANDE:
            case COUPE: {
                const Sortie sortie = type_ == BAS12 ? Sortie::bas : (type_ == HAUT ? Sortie::haut : (type_ == BANDE ? Sortie::bande : Sortie::coupe));
                const double k = type_ == COUPE ? amortissement_coupe(cle.r) : amortissement(cle.r);
                const Section s = accorder(sortie, xc * calage_entretien(k, xc), k);
                c[0] = s.g;
                c[1] = s.k;
                c[2] = pousse_;
                c[3] = s.m0 * rendu_;
                c[4] = s.m1 * rendu_;
                c[5] = s.m2 * rendu_;
                break;
            }
            case BAS24: {
                const Echelle e = echelle(cle.r);
                const Section sa = accorder(Sortie::bas, xc * e.fa * calage_entretien(e.ka, xc * e.fa), e.ka);
                const Section sb = accorder(Sortie::bas, xc * e.fb, e.kb);
                c[0] = sa.g;
                c[1] = sa.k;
                c[2] = pousse_;
                c[3] = sa.m0 * rendu_;
                c[4] = sa.m1 * rendu_;
                c[5] = sa.m2 * rendu_;
                c[6] = sb.g;
                c[7] = sb.k;
                c[8] = sb.m0;
                c[9] = sb.m1;
                c[10] = sb.m2;
                break;
            }
            case PEIGNE: {
                const double retour = peigne_retour(cle.r);
                c[0] = haute_ / cle.f;
                c[1] = retour;
                c[2] = pousse_;
                c[3] = peigne_gain(retour) * rendu_;
                c[4] = peigne_continu(c[0]);
                break;
            }
            case FORMANT:
            case AOU: {
                const double finesse = formant_finesse(cle.r);
                const double gain = formant_gain(finesse) * rendu_ / finesse;
                for (int i = 0; i < FORMANTS; i++) {
                    const Formant f = type_ == AOU ? formant_de_la_bouche(cle.v, i) : formant(cle.v, i);
                    const double hz = std::clamp(f.hz * cle.f, 2 * COUPURE_MIN, coupure_max(haute_));
                    const Section s = accorder(Sortie::bande, std::numbers::pi * hz / haute_, 1 / finesse);
                    c[4 * i] = s.g;
                    c[4 * i + 1] = s.k;
                    c[4 * i + 2] = s.m0 * f.niveau * gain;
                    c[4 * i + 3] = s.m1 * f.niveau * gain;
                }
                c[12] = pousse_;
                break;
            }
            default: {
                // Les types DS : les coefficients de la console (rendre_voix), en flottants.
                const double g = std::tan(std::numbers::pi * cle.f / DS_FREQUENCE_TABLE);
                const double k = ds_amortissement(cle.r);
                c[0] = 1 / (1 + g * (g + k));
                c[1] = g * c[0];
                c[2] = g * c[1];
                c[3] = k;
                c[4] = ds_pousse(cle.s);
                c[5] = std::min(1.0, cle.s / DS_SATURE_PREMIER_CRAN);
                break;
            }
        }
    }

    // Un filtre qui s'entretient ne part pas de rien : il lui faut une première poussée. À l'attaque d'une
    // note elle est franche ; ensuite un plancher le relance s'il s'est éteint.
    void amorcer(int cote) noexcept [[clang::nonblocking]] {
        if (type_ == BAS12 || type_ == BAS24 || type_ == HAUT || type_ == BANDE) {
            if (cibles_[1][1] >= 0) return;
            const double p = attaque_ ? AMORCE : PLANCHER;
            EtatVariable& e = a_[cote];
            if (e.bande * e.bande + e.bas * e.bas < p * p) e.bande = p;
        } else if (type_ == PEIGNE && attaque_ && cibles_[1][1] > 1) {
            // Une période de sinus dans la ligne : le peigne part d'une note, pas d'un clic.
            EtatPeigne& e = peigne_[cote];
            const double retard = cibles_[1][0];
            const double w = 2 * std::numbers::pi / retard, tourne = 2 * std::cos(w);
            double y1 = 0, y2 = -AMORCE_PEIGNE * std::sin(w);
            for (int i = 1; i <= static_cast<int>(retard); i++) {
                const double y = tourne * y1 - y2;
                e.ligne[(e.place - i) & (PEIGNE_TAILLE - 1)] = y;
                y2 = y1;
                y1 = y;
            }
            peigne_sali_ = true;
        }
    }

    // Le passe-bas d'avant la saturation, s'il sert pendant ce lot : « in » en « garde ».
    const double* garder(EtatVariable* etat, const Lot& lot, const double* in) noexcept [[clang::nonblocking]] {
        bool sert = false;
        for (int i = 0; i <= lot.n; i++) sert = sert || gardes_[i] > 0;
        if (!sert) {
            etat[0] = etat[1] = {};
            return in;
        }
        const int facteur = lot.ctx->facteur;
        EtatVariable e0 = etat[0], e1 = etat[1];
        const double g = garde_g_;
        double* sortie = garde_son_;
        for (int i = 0; i < lot.n; i++) {
            double a = gardes_[i];
            const double pas = (gardes_[i + 1] - a) * lot.ctx->inv_facteur;
            for (int j = i * facteur; j < (i + 1) * facteur; j++) {
                a += pas;
                etat_lineaire(e0, in[j], g, GARDE_K[0]);
                etat_lineaire(e1, e0.bas, g, GARDE_K[1]);
                sortie[j] = in[j] + a * (e1.bas - in[j]);
            }
        }
        etat[0] = e0;
        etat[1] = e1;
        return sortie;
    }

    // Les types DS : la saturation de la console, puis son filtre.
    void canal_ds(EtatDs& e, const Lot& lot, const double* in, double* out) noexcept [[clang::nonblocking]] {
        const double bas = type_ == DS_BAS ? 1 : 0, bande = type_ == DS_BANDE ? 1 : 0, haut = type_ == DS_HAUT ? 1 : 0;
        balayer<6>(cibles_, lot.n, lot.ctx->facteur, lot.ctx->inv_facteur, [&](int j, const double* c) noexcept [[clang::nonblocking]] {
            // Un échantillon de retard, comme tous les types : celui du lissage de la saturation.
            double x = e.x;
            e.x = in[j];
            const double y = c[4] * in[j];
            if (c[5] > 0) {
                // La saturation de la DS, avant son filtre.
                x += c[5] * (1.5 * e.y - exces_lisse<CourbeDs>(e.queue, e.y, y) - x);
            } else {
                e.queue = 0;
            }
            e.y = y;
            double v1, v2;
            ds_pas(e, ds_h_, ds_i0_, x, c[0], c[1], c[2], v1, v2);
            out[j] = bas * v2 + bande * v1 + haut * (x - c[3] * v1 - v2);
        });
    }

    void canal(int cote, const Lot& lot, const double* entree, double* out) noexcept [[clang::nonblocking]] {
        const int n = lot.n, facteur = lot.ctx->facteur;
        const double inv = lot.ctx->inv_facteur;
        const double* in = garder(garde_etat_[cote], lot, entree);
        switch (type_) {
            case BAS12:
            case HAUT:
            case BANDE:
            case COUPE: {
                EtatVariable e = a_[cote];
                balayer<6>(cibles_, n, facteur, inv, [&](int j, const double* c) noexcept [[clang::nonblocking]] {
                    double haut, bande, bas;
                    etat_sature(e, c[2] * in[j], c[0], c[1], haut, bande, bas);
                    out[j] = c[3] * haut + c[4] * bande + c[5] * bas;
                });
                a_[cote] = e;
                break;
            }
            case BAS24: {
                EtatVariable e = a_[cote], f = b_[cote];
                balayer<11>(cibles_, n, facteur, inv, [&](int j, const double* c) noexcept [[clang::nonblocking]] {
                    double haut, bande, bas;
                    etat_sature(e, c[2] * in[j], c[0], c[1], haut, bande, bas);
                    const double milieu = c[3] * haut + c[4] * bande + c[5] * bas;
                    const double haut2 = etat_lineaire(f, milieu, c[6], c[7]);
                    out[j] = c[8] * haut2 + c[9] * f.bande + c[10] * f.bas;
                });
                a_[cote] = e;
                b_[cote] = f;
                break;
            }
            case PEIGNE: {
                EtatPeigne& e = peigne_[cote];
                peigne_sali_ = true;
                balayer<5>(cibles_, n, facteur, inv, [&](int j, const double* c) noexcept [[clang::nonblocking]] {
                    out[j] = c[3] * peigne(e, c[2] * in[j], c[0], c[1], peigne_amorti_, c[4]);
                });
                break;
            }
            case FORMANT:
            case AOU: {
                EtatVariable* e = formants_[cote];
                double avant = v_[cote], queue = queue_[cote];
                balayer<13>(cibles_, n, facteur, inv, [&](int j, const double* c) noexcept [[clang::nonblocking]] {
                    // La saturation avant les formants : un échantillon de retard, celui de son lissage.
                    const double v = c[12] * in[j];
                    const double x = avant - exces_lisse<Courbe>(queue, avant, v);
                    avant = v;
                    double somme = 0;
                    for (int i = 0; i < FORMANTS; i++) {
                        const double haut = etat_lineaire(e[i], x, c[4 * i], c[4 * i + 1]);
                        somme += c[4 * i + 2] * haut + c[4 * i + 3] * e[i].bande;
                    }
                    out[j] = somme;
                });
                v_[cote] = avant;
                queue_[cote] = queue;
                break;
            }
            default: canal_ds(ds_[cote], lot, in, out); break;
        }
    }

    int p_actif_, p_type_, p_coupure_, p_reso_, p_env_, p_suivi_, p_velocite_, p_saturation_, p_voyelle_, p_bouche_, p_melange_;
    double course_min_ = 20, course_max_ = 20000;      // la course de sa coupure dans le registre
    bool par_voix_ = false;                             // le filtre 1 : il garde de quoi filtrer des voix entières
    std::unique_ptr<EtatsVoix> voix_;
    bool voix_salies_ = false;
    double haute_ = 384000;
    double peigne_amorti_ = 0;
    double pas_presence_ = 0;
    int type_ = -1;
    bool dort_ = true;          // éteint : sa mémoire sera vidée quand il se rallumera
    bool saute_ = true;         // une note commence : la présence ne fond pas
    bool attaque_ = false;      // le premier lot d'une note neuve
    bool jumeaux_ = true;       // les deux côtés ont reçu le même son depuis que la mémoire est vide
    bool neuf_ = true;          // la mémoire vient d'être vidée
    bool peigne_sali_ = false;
    double presence_ = 0, part_ = 0;
    double presences_[LOT_MAX + 1] = {};    // de 0 à 1 : au début du lot, puis à la fin de chaque trame
    double parts_[LOT_MAX + 1] = {};        // la présence × le mélange
    Cle cle_;
    double dt_ = 0, decale_ = 1;
    double sature_ = -1, pousse_ = 0.5, rendu_ = 2;
    double cible_[NC] = {};
    double cibles_[LOT_MAX + 1][NC] = {};
    // La mémoire, par côté.
    EtatVariable a_[2], b_[2];
    EtatVariable formants_[2][FORMANTS];
    EtatPeigne peigne_[2];
    EtatDs ds_[2];
    double v_[2] = {}, queue_[2] = {};      // la saturation d'avant les formants
    // Le passe-bas d'avant la saturation : sa part (de 0 à 1) trame par trame, sa mémoire, son brouillon.
    double garde_ = 0, garde_g_ = 0;
    double gardes_[LOT_MAX + 1] = {};
    EtatVariable garde_etat_[2][2];
    double garde_son_[HAUT_MAX] = {};
    double ds_h_[4] = {};
    int ds_i0_ = 10;
};

class Filtres : public Filtre {
public:
    Filtres() : un_(0), deux_(1), p_routage_(ports::piste(reg::id::filtres_routage)) {}

    void preparer(const Contexte& ctx) override {
        un_.preparer(ctx);
        deux_.preparer(ctx);
    }

    void attaquer(const DebutNote& note) noexcept [[clang::nonblocking]] override {
        if (note.liee || note.reprise) return;
        un_.attaquer();
        deux_.attaquer();
        sec_[0][0] = sec_[0][1] = sec_[1][0] = sec_[1][1] = 0;
        std::fill(std::begin(sec_voix_), std::end(sec_voix_), 0.0);
    }

    // Chaque filtre a un échantillon de retard, allumé ou non : l'allumer ou l'éteindre en jouant ne
    // décale donc rien. Les deux en série en font deux, en parallèle un seul.
    void rendre(const Lot& lot, double* gauche, double* droite) noexcept [[clang::nonblocking]] override {
        const bool a = un_.viser(lot), b = deux_.viser(lot);
        router(lot, a, b, gauche, droite);
    }

    // Un unisson de voix entières. Le filtre 1 d'un type DS, en série : chaque voix y passe seule, avec sa
    // saturation, puis prend son gain et son côté ; le filtre 2 reçoit leur somme. Sinon : leur somme d'abord.
    void rendre_voix(const Lot& lot, const VoixEntieres& voix, double* gauche, double* droite) noexcept [[clang::nonblocking]] override {
        const bool a = un_.viser(lot), b = deux_.viser(lot);
        if (!a || !un_.par_voix() || lot.r[p_routage_][0] >= 0.5) {
            sommer_voix(lot, voix, gauche, droite);
            router(lot, a, b, gauche, droite);
            return;
        }
        const int facteur = lot.ctx->facteur;
        const double inv = lot.ctx->inv_facteur;
        const double* part = un_.parts();
        for (int v = 0; v < voix.n; v++) {
            const double* son = voix.son[v];
            un_.passer_voix(v, lot, son, sg_);
            // La part du son filtré contre le son reçu, qui prend le même échantillon de retard ; puis le
            // gain et le côté de la voix.
            double sec = sec_voix_[v];
            for (int i = 0; i < lot.n; i++) {
                double p = part[i], g = voix.gain_g[v][i], d = voix.gain_d[v][i];
                const double pp = (part[i + 1] - p) * inv, pg = (voix.gain_g[v][i + 1] - g) * inv, pd = (voix.gain_d[v][i + 1] - d) * inv;
                for (int j = i * facteur; j < (i + 1) * facteur; j++) {
                    p += pp;
                    g += pg;
                    d += pd;
                    const double x = sec + p * (sg_[j] - sec);
                    sec = son[j];
                    gauche[j] += x * g;
                    droite[j] += x * d;
                }
            }
            sec_voix_[v] = sec;
        }
        un_.voix_passees();
        if (b) en_serie(deux_, sec_[1], lot, gauche, droite);
        else retarder(sec_[1], lot.nh, gauche, droite);
    }

private:
    // Les deux filtres sur le son de la voix, selon le routage. « a », « b » : ils sont là (viser).
    void router(const Lot& lot, bool a, bool b, double* gauche, double* droite) noexcept [[clang::nonblocking]] {
        const int facteur = lot.ctx->facteur;
        const double inv = lot.ctx->inv_facteur;
        const std::size_t octets = static_cast<std::size_t>(lot.nh) * sizeof(double);
        if (lot.r[p_routage_][0] < 0.5) {
            // En série : chaque filtre remplace sa part du son qu'il reçoit.
            if (a) en_serie(un_, sec_[0], lot, gauche, droite);
            else retarder(sec_[0], lot.nh, gauche, droite);
            if (b) en_serie(deux_, sec_[1], lot, gauche, droite);
            else retarder(sec_[1], lot.nh, gauche, droite);
            return;
        }
        // En parallèle : les deux reçoivent le même son, et leurs sorties s'ajoutent, chacune à son niveau.
        std::memcpy(eg_, gauche, octets);
        std::memcpy(ed_, droite, octets);
        retarder(sec_[0], lot.nh, gauche, droite);
        if (!a && !b) return;
        // Ce qui reste du son reçu : rien, sauf pendant qu'un filtre s'allume ou s'éteint.
        const double* pa = un_.presences();
        const double* pb = deux_.presences();
        for (int i = 0; i < lot.n; i++) {
            double p = (1 - pa[i]) * (1 - pb[i]);
            const double pas = ((1 - pa[i + 1]) * (1 - pb[i + 1]) - p) * inv;
            for (int j = i * facteur; j < (i + 1) * facteur; j++) {
                p += pas;
                gauche[j] *= p;
                droite[j] *= p;
            }
        }
        if (a) en_parallele(un_, lot, gauche, droite);
        if (b) en_parallele(deux_, lot, gauche, droite);
    }

    // « sec » : le dernier échantillon du son reçu, de chaque côté. Un filtre a un échantillon de retard :
    // le son direct qu'on lui mélange prend le même.
    void en_serie(Un& f, double* sec, const Lot& lot, double* gauche, double* droite) noexcept [[clang::nonblocking]] {
        const double* part = f.parts();
        bool entier = true;
        for (int i = 0; i <= lot.n; i++) entier = entier && part[i] == 1;
        if (entier) {
            sec[0] = gauche[lot.nh - 1];
            sec[1] = droite[lot.nh - 1];
            f.passer(lot, gauche, droite, gauche, droite);
            return;
        }
        f.passer(lot, gauche, droite, sg_, sd_);
        const int facteur = lot.ctx->facteur;
        double ag = sec[0], ad = sec[1];
        for (int i = 0; i < lot.n; i++) {
            double p = part[i];
            const double pas = (part[i + 1] - p) * lot.ctx->inv_facteur;
            for (int j = i * facteur; j < (i + 1) * facteur; j++) {
                p += pas;
                const double dg = ag, dd = ad;
                ag = gauche[j];
                ad = droite[j];
                gauche[j] = dg + p * (sg_[j] - dg);
                droite[j] = dd + p * (sd_[j] - dd);
            }
        }
        sec[0] = ag;
        sec[1] = ad;
    }

    // Un échantillon de retard, sur place.
    static void retarder(double* sec, int nh, double* gauche, double* droite) noexcept [[clang::nonblocking]] {
        double ag = sec[0], ad = sec[1];
        for (int j = 0; j < nh; j++) {
            const double g = gauche[j], d = droite[j];
            gauche[j] = ag;
            droite[j] = ad;
            ag = g;
            ad = d;
        }
        sec[0] = ag;
        sec[1] = ad;
    }

    void en_parallele(Un& f, const Lot& lot, double* gauche, double* droite) noexcept [[clang::nonblocking]] {
        f.passer(lot, eg_, ed_, sg_, sd_);
        const double* part = f.parts();
        const int facteur = lot.ctx->facteur;
        for (int i = 0; i < lot.n; i++) {
            double p = part[i];
            const double pas = (part[i + 1] - p) * lot.ctx->inv_facteur;
            for (int j = i * facteur; j < (i + 1) * facteur; j++) {
                p += pas;
                gauche[j] += p * sg_[j];
                droite[j] += p * sd_[j];
            }
        }
    }

    Un un_, deux_;
    int p_routage_;
    double eg_[HAUT_MAX] = {}, ed_[HAUT_MAX] = {};      // le son d'entrée, pour le parallèle
    double sg_[HAUT_MAX] = {}, sd_[HAUT_MAX] = {};      // la sortie d'un filtre, avant son mélange
    double sec_[2][2] = {};                             // par filtre et par côté : le dernier son reçu
    double sec_voix_[VoixEntieres::MAX] = {};           // par voix entière, devant le filtre 1
};

const fabrique::Inscription inscription(fabrique::VRAI, +[]() -> std::unique_ptr<Filtre> { return std::make_unique<Filtres>(); });

}  // namespace

}  // namespace atelier::voix::filtres
