// TakoTakt Atelier : les oscillateurs d'une voix. Tout ce qui fabrique son onde avant les filtres :
// trois oscillateurs et leur unisson, les quatre modes de la DS entre les deux premiers (Mix, Sync, FM,
// Anneau), le sous-oscillateur, le bruit, leur mélange. Le mode d'emploi et les mesures : LISEZMOI.md.
//
// melange.unisson « Voix » : comme sur la DS, chaque unité de l'unisson est une voix entière. Elle sort
// seule, en mono, avec son sous-oscillateur et son bruit, sans son gain ni son côté, que les filtres lui
// donnent après l'avoir saturée et filtrée à part (Filtre::rendre_voix).
//
// Une piste peut jouer un son du Lab à la place de l'oscillateur 1 (lot.son, sample.h) : il prend sa hauteur, son unisson,
// son niveau. L'oscillateur 2 s'y ajoute alors sans mode : un sample n'a pas de phase à synchroniser ni à moduler.
//
// Rien ne se replie dans ce qu'on entend : chaque onde est calculée telle quelle, puis chaque saut et
// chaque cassure sont corrigés (unite.h, corrections.h) ; les tables n'ont que les harmoniques qu'il
// faut (tables.h). La sortie a deux échantillons hauts de retard (5 µs).
#include <algorithm>
#include <cmath>
#include <cstddef>
#include <cstdint>
#include <cstring>
#include <iterator>
#include <limits>
#include <memory>
#include <numbers>

#include "noyau/modules.h"
#include "noyau/outils.h"
#include "noyau/ports.h"
#include "voix/oscillateurs/bruit.h"
#include "voix/oscillateurs/nuage.h"
#include "voix/oscillateurs/sample.h"
#include "voix/oscillateurs/unite.h"

namespace atelier::voix {

namespace {

using namespace osc;

constexpr int OSCILLATEURS = 3;
constexpr int UNITES = 7;
enum Mode : int { MIX, SYNC, FM, ANNEAU };

// Le gain de chaque unité d'un unisson de n : ceux de la DS jusqu'à 4 (128, 96, 80 et 70 sur 128), puis
// la même pente (n puissance −0,435).
constexpr double GAIN_UNISSON[UNITES + 1] = {1, 1, 0.75, 0.625, 0.546875, 0.4963, 0.4585, 0.4287};
// Le côté de chaque unité (−1 à gauche, 1 à droite) : ceux de la DS jusqu'à 4, alternés ensuite, la
// note juste au centre quand il y en a une.
constexpr int COTES[UNITES + 1][UNITES] = {
    {0}, {0}, {-1, 1}, {-1, 0, 1}, {-1, 1, -1, 1}, {-1, 1, 0, -1, 1}, {-1, 1, -1, 1, -1, 1}, {-1, 1, -1, 0, 1, -1, 1},
};
// La phase de départ de chaque unité quand la phase est « Recalée » : la première à zéro, les autres
// étalées (le nombre d'or), toujours les mêmes. Sinon elles s'additionneraient d'abord en une seule.
constexpr double DEPARTS[UNITES] = {0, 0.6180339887, 0.2360679775, 0.8541019662, 0.4721359550, 0.0901699437, 0.7082039325};

// La boucle d'un couple d'onde et de torsion, à ranger dans une table. Le pointeur est dans une structure :
// le clang d'Xcode 16 refuse à tort qu'on lise par un indice un tableau de pointeurs de fonction
// « nonblocking » (-Wfunction-effects croit l'attribut ajouté par la conversion du tableau en pointeur).
struct Joue {
    using Boucle = void (*)(Unite&, const Jeu&) noexcept [[clang::nonblocking]];
    constexpr Joue(Boucle b) : boucle(b) {}
    void operator()(Unite& u, const Jeu& jeu) const noexcept [[clang::nonblocking]] { boucle(u, jeu); }
    Boucle boucle;
};
#define ATELIER_LIGNE(O, PM) \
    { &jouer<O, NON, PM>, &jouer<O, COURBURE, PM>, &jouer<O, PLI, PM>, &jouer<O, SYNCHRO, PM>, &jouer<O, MIROIR, PM>, &jouer<O, LARGEUR, PM> }
// Par onde, puis par torsion. Le bruit n'a pas d'unité : sa ligne ne sert qu'à donner un maître à la synchro.
constexpr Joue JOUEURS[NB_ONDES][NB_TORSIONS] = {
    ATELIER_LIGNE(SCIE, false),  ATELIER_LIGNE(CARRE, false), ATELIER_LIGNE(TRIANGLE, false),
    ATELIER_LIGNE(SINUS, false), ATELIER_LIGNE(SINUS, false), ATELIER_LIGNE(TABLE, false),
};
// Les porteuses de la FM : un sinus, ou une table.
constexpr Joue PORTEUSES[2][NB_TORSIONS] = {ATELIER_LIGNE(SINUS, true), ATELIER_LIGNE(TABLE, true)};
#undef ATELIER_LIGNE

// Les ondes du sous-oscillateur, dans l'ordre de « melange.sub_onde ».
constexpr int ONDES_DU_SUB[3] = {SINUS, CARRE, TRIANGLE};

constexpr double ZEROS[LOT_MAX] = {};

// Ce que la torsion « Largeur » ajoute de continu à une onde : a + b·w (w : la part de la première moitié).
void continu_de(int onde, double demi_aire, double& a, double& b) noexcept [[clang::nonblocking]] {
    switch (onde) {
        case SCIE: a = 0.5, b = -1; break;
        case CARRE: a = -1, b = 2; break;
        case TRIANGLE: a = 0, b = 0; break;
        case TABLE: a = -2 * demi_aire, b = 4 * demi_aire; break;
        default: a = -2 / std::numbers::pi, b = 4 / std::numbers::pi; break;
    }
}

// Les tampons de travail d'une voix : alloués une fois, hors du fil du son.
struct Brouillon {
    double wg[HAUT_MAX + PORTEE], wd[HAUT_MAX + PORTEE];        // la somme de la voix, en avance de RETARD
    double ailleurs_g[HAUT_MAX + PORTEE], ailleurs_d[HAUT_MAX + PORTEE];   // pour ce qui ne doit pas s'entendre
    double tours[UNITES][HAUT_MAX];                             // la synchro : les tours de chaque maître
    double naifs[UNITES][HAUT_MAX + 1];                         // FM, anneau : la valeur naïve des unités du premier calculé
    Faits faits[UNITES];
    double naif[HAUT_MAX + 1];                                  // anneau : l'unité en cours de l'oscillateur 2
    Faits ses_faits;
    double gains_g[HAUT_MAX], gains_d[HAUT_MAX];
    double bruit[HAUT_MAX];
    double voix[UNITES][HAUT_MAX + PORTEE];                     // les voix entières, chacune en avance de RETARD
    double poubelle[HAUT_MAX + PORTEE];                         // leur autre côté : elles sont mono
};

class Oscillateurs : public Oscillateur {
public:
    Oscillateurs() {
        const std::uint16_t modules[OSCILLATEURS] = {reg::code_module::osc1, reg::code_module::osc2, reg::code_module::osc3};
        const std::uint16_t niveaux[OSCILLATEURS] = {reg::id::melange_osc1, reg::id::melange_osc2, reg::id::melange_osc3};
        for (int o = 0; o < OSCILLATEURS; o++) {
            // Les trois oscillateurs ont les mêmes réglages : ceux du premier donnent leurs « n ».
            auto port = [&](std::uint16_t du_premier) { return ports::piste(static_cast<std::uint16_t>(modules[o] * 256 + (du_premier & 255))); };
            Ports& p = ports_[o];
            p.actif = port(reg::id::osc1_actif);
            p.onde = port(reg::id::osc1_onde);
            p.demi_tons = port(reg::id::osc1_demi_tons);
            p.fin = port(reg::id::osc1_fin);
            p.phase = port(reg::id::osc1_phase);
            p.torsion = port(reg::id::osc1_torsion);
            p.quantite = port(reg::id::osc1_quantite);
            p.position = port(reg::id::osc1_position);
            p.table = port(reg::id::osc1_table);
            p.unisson = port(reg::id::osc1_unisson);
            p.ecart = port(reg::id::osc1_ecart);
            p.stereo = port(reg::id::osc1_stereo);
            p.niveau = ports::piste(niveaux[o]);
        }
        p_mode_ = ports::piste(reg::id::melange_mode);
        p_fm_ = ports::piste(reg::id::melange_fm);
        p_sub_ = ports::piste(reg::id::melange_sub);
        p_sub_octave_ = ports::piste(reg::id::melange_sub_octave);
        p_sub_onde_ = ports::piste(reg::id::melange_sub_onde);
        p_bruit_ = ports::piste(reg::id::melange_bruit);
        p_bruit_sorte_ = ports::piste(reg::id::melange_bruit_sorte);
        p_bruit_frequence_ = ports::piste(reg::id::melange_bruit_frequence);
        p_unisson_ = ports::piste(reg::id::melange_unisson);
        p_debut_ = ports::piste(reg::id::sample_debut);
        p_fin_ = ports::piste(reg::id::sample_fin);
        p_boucle_ = ports::piste(reg::id::sample_boucle);
        p_retour_ = ports::piste(reg::id::sample_retour);
        p_fondu_ = ports::piste(reg::id::sample_fondu);
        p_sens_ = ports::piste(reg::id::sample_sens);
        p_suivi_ = ports::piste(reg::id::sample_suivi);
        p_lecture_ = ports::piste(reg::id::nuage_lecture);
        p_nuage_ = {ports::piste(reg::id::nuage_taille), ports::piste(reg::id::nuage_densite), ports::piste(reg::id::nuage_place), ports::piste(reg::id::nuage_vitesse), ports::piste(reg::id::nuage_gel),
                    ports::piste(reg::id::nuage_ecart_place), ports::piste(reg::id::nuage_ecart_hauteur), ports::piste(reg::id::nuage_ecart_pan), ports::piste(reg::id::nuage_ecart_niveau),
                    ports::piste(reg::id::nuage_forme), ports::piste(reg::id::nuage_intervalle), ports::piste(reg::id::nuage_part), ports::piste(reg::id::nuage_envers), ports::piste(reg::id::nuage_tempo),
                    ports::piste(reg::id::nuage_couches), ports::piste(reg::id::nuage_suivi_tempo)};
    }

    void preparer(const Contexte& ctx) override {
        banque_ = &Banque::usine();
        if (!b_) b_ = std::make_unique<Brouillon>();
        std::memset(static_cast<void*>(b_.get()), 0, sizeof(Brouillon));
        // Un bruit préparé (son filtre rose se calcule), recopié pour les autres.
        bruits_[0].preparer(ctx.frequence_haute);
        for (int v = 1; v < UNITES; v++) bruits_[v] = bruits_[0];
        for (Etat& e : etats_) {
            e = Etat{};
            for (Bruit& b : e.bruits) b = bruits_[0];
        }
        for (Unite& sub : subs_) sub = Unite{};
        vider_les_reports();
        std::fill(std::begin(anneau_avant_), std::end(anneau_avant_), 0.0);
        entieres_ = false;
        voix_ = 1;
        graine_ = ctx.graine;
        neuve_ = true;
        son_ = nullptr;
        for (LectureSample& l : lectures_) {
            l.preparer();
            l.lacher();
        }
        nuage_.preparer(ctx.frequence_haute);
        lecture_ = D_UN_TRAIT;
    }

    void attaquer(const DebutNote& note) noexcept [[clang::nonblocking]] override {
        // Une note liée ou reprise continue son onde. Une note neuve repart : au prochain lot, quand
        // ses réglages (la phase, libre ou recalée) seront là.
        // Un sample, lui, se relit du début à chaque note qui n'est pas liée.
        if (!note.liee) rebours_ = note.rebours, sample_repart_ = true, graine_du_nuage_ = note.graine;
        if (note.liee || note.reprise) return;
        graine_ = note.graine;
        neuve_ = true;
    }

    void rendre(const Lot& lot, double* gauche, double* droite) noexcept [[clang::nonblocking]] override {
        const int nh = lot.nh;
        const bool sonnait = !neuve_;
        if (neuve_) demarrer(lot);
        if (lot.son != son_ || (sample_repart_ && lot.son != nullptr)) prendre_le_son(lot, sonnait);
        Brouillon& b = *b_;
        // Des voix entières : autant que l'unisson de l'oscillateur 1. Une seule : rien ne change.
        const int n1 = std::clamp(static_cast<int>(std::lround(lot.r[ports_[0].unisson][0])), 1, UNITES);
        // Un sample stéréo garde ses deux côtés, un nuage les siens : leurs voix s'ajoutent avant les filtres.
        const bool entieres = lot.r[p_unisson_][0] >= 0.5 && n1 > 1 && (son_ == nullptr || lecture_ == EN_TABLE || (son_->canaux == 1 && lecture_ != PAR_GRAINS));
        if (entieres != entieres_ || (entieres && n1 != voix_)) {
            // L'unisson change de façon en pleine note : ce que le lot d'avant avait posé d'avance ne vaut plus.
            vider_les_reports();
            gains_neufs_ = true;
        }
        entieres_ = entieres;
        voix_ = entieres ? n1 : 1;
        std::copy(report_g_, report_g_ + PORTEE, b.wg);
        std::copy(report_d_, report_d_ + PORTEE, b.wd);
        std::fill(b.wg + PORTEE, b.wg + nh + PORTEE, 0.0);
        std::fill(b.wd + PORTEE, b.wd + nh + PORTEE, 0.0);
        if (entieres_) {
            for (int v = 0; v < voix_; v++) {
                std::copy(report_v_[v], report_v_[v] + PORTEE, b.voix[v]);
                std::fill(b.voix[v] + PORTEE, b.voix[v] + nh + PORTEE, 0.0);
            }
            std::fill(b.poubelle, b.poubelle + nh + PORTEE, 0.0);
        }

        for (int o = 0; o < OSCILLATEURS; o++) planifier(o, lot);
        // Un mode lie les deux premiers oscillateurs : il faut les deux.
        const int mode = plans_[0].actif && plans_[1].actif && son_ == nullptr ? std::clamp(static_cast<int>(lot.r[p_mode_][0]), 0, 3) : static_cast<int>(MIX);
        switch (mode) {
            case SYNC: synchro(lot); break;
            case FM: fm(lot); break;
            case ANNEAU: anneau(lot); break;
            default:
                if (son_ != nullptr && lecture_ == PAR_GRAINS) jouer_nuage(lot);
                else if (son_ != nullptr && lecture_ == D_UN_TRAIT) jouer_sample(lot);
                else jouer_oscillateur(0, lot, Sorties{});
                jouer_oscillateur(1, lot, Sorties{});
                break;
        }
        jouer_oscillateur(2, lot, Sorties{});
        sous_oscillateur(lot);
        bruit(lot);

        std::copy(b.wg, b.wg + nh, gauche);
        std::copy(b.wd, b.wd + nh, droite);
        std::copy(b.wg + nh, b.wg + nh + PORTEE, report_g_);
        std::copy(b.wd + nh, b.wd + nh + PORTEE, report_d_);
        if (entieres_) {
            for (int v = 0; v < voix_; v++) std::copy(b.voix[v] + nh, b.voix[v] + nh + PORTEE, report_v_[v]);
            placer_les_voix(lot);
        }
        for (Etat& e : etats_) e.neuf = false;
        premier_ = false;
    }

    const VoixEntieres* voix_entieres() const noexcept [[clang::nonblocking]] override { return entieres_ ? &entieres_vues_ : nullptr; }

private:
    struct Ports {
        int actif, onde, demi_tons, fin, phase, torsion, quantite, position, table, unisson, ecart, stereo, niveau;
    };
    // Ce qu'un oscillateur garde d'un lot à l'autre.
    struct Etat {
        Unite unites[UNITES];
        Bruit bruits[UNITES];           // quand son onde est « Bruit » : un seul, ou un par voix entière
        int n = 1;
        int torsion = -1;               // celle du réglage au dernier lot
        bool neutre = true;             // sa quantité y était à zéro : la torsion ne faisait rien
        bool neuf = true;               // pas de lot d'avant : les rampes partent de leur cible
        double note = std::numeric_limits<double>::quiet_NaN(), pas_note = 0;   // la dernière hauteur convertie
        double quantite = std::numeric_limits<double>::quiet_NaN(), par_quantite = 0;
        double par = 0, continu = 0, position = 0;      // à la dernière trame du lot d'avant
        double niveau = 0;
    };
    // Un oscillateur pendant un lot : ses réglages, une valeur par trame.
    struct Plan {
        bool actif = false, sonne = false;
        int onde = SCIE, torsion = NON, n = 1, table = 0;
        const Banque* banque = nullptr;
        double pas[LOT_MAX], niveau[LOT_MAX], par[LOT_MAX], continu[LOT_MAX], position[LOT_MAX], ecart[LOT_MAX], stereo[LOT_MAX];
    };
    // Où va le son d'un oscillateur, et ce qu'on lui demande en plus.
    struct Sorties {
        bool muet = false;              // il ne s'entend pas (mais on veut ses gains : l'anneau)
        bool force = false;             // à calculer même s'il se tait (un maître, un modulant)
        bool tours = false;             // noter les tours de chaque unité (b.tours)
        bool naifs = false;             // garder la valeur naïve et les faits de chaque unité (b.naifs, b.faits)
        const double* synchro_de = nullptr;     // les tours des maîtres (b.tours[0])
        int maitres = 1;
    };

    // Une note neuve : les phases, le hasard, plus rien du passé.
    void demarrer(const Lot& lot) noexcept [[clang::nonblocking]] {
        Hasard h(graine_);
        for (int o = 0; o < OSCILLATEURS; o++) {
            Etat& e = etats_[o];
            const bool recalee = lot.r[ports_[o].phase][0] >= 0.5;
            for (int u = 0; u < UNITES; u++) {
                e.unites[u] = Unite{};
                e.unites[u].phase = recalee ? DEPARTS[u] : h.unite();
            }
            e.bruits[0].semer(h.suivant());
            e.neuf = true;
            e.torsion = -1;
            e.note = e.quantite = std::numeric_limits<double>::quiet_NaN();
        }
        for (Unite& sub : subs_) sub = Unite{};
        bruits_[0].semer(h.suivant());
        // Les bruits des voix entières, tirés après tout le reste : un son qui n'en a pas garde son tirage.
        for (int v = 1; v < UNITES; v++) {
            bruits_[v].semer(h.suivant());
            for (Etat& e : etats_) e.bruits[v].semer(h.suivant());
        }
        vider_les_reports();
        gains_neufs_ = true;
        std::fill(std::begin(anneau_avant_), std::end(anneau_avant_), 0.0);
        for (auto& n : b_->naifs) n[0] = 0;
        neuve_ = false;
        premier_ = true;
    }

    // Les réglages d'un oscillateur pour ce lot, dans les unités du calcul.
    void planifier(int o, const Lot& lot) noexcept [[clang::nonblocking]] {
        const Ports& p = ports_[o];
        Etat& e = etats_[o];
        Plan& plan = plans_[o];
        const double fh = lot.ctx->frequence_haute;
        plan.actif = lot.r[p.actif][0] >= 0.5;
        // Un sample à sa place : il a sa hauteur, son unisson et son niveau, ni onde ni torsion.
        // En table d'ondes, il redevient une onde : ses cycles, à la place que dit le nuage.
        const bool sample = o == 0 && son_ != nullptr && lecture_ != EN_TABLE;
        const bool sienne = o == 0 && son_ != nullptr && lecture_ == EN_TABLE;
        plan.banque = sienne ? son_->table.get() : banque_;
        plan.onde = sample ? static_cast<int>(SCIE) : sienne ? static_cast<int>(TABLE) : std::clamp(static_cast<int>(lot.r[p.onde][0]), 0, NB_ONDES - 1);
        plan.table = sienne ? 0 : std::clamp(static_cast<int>(lot.r[p.table][0]), 0, banque_->tables() - 1);
        // Un bruit n'a pas d'unisson ; en voix entières, chacune a le sien.
        plan.n = plan.onde == BRUIT ? voix_ : std::clamp(static_cast<int>(std::lround(lot.r[p.unisson][0])), 1, sample && lecture_ == PAR_GRAINS ? LectureNuage::UNITES : UNITES);
        const int torsion = plan.onde == BRUIT || sample ? static_cast<int>(NON) : std::clamp(static_cast<int>(lot.r[p.torsion][0]), 0, NB_TORSIONS - 1);
        // Des unités de plus ou de moins : celles qui arrivent n'ont pas d'échantillon d'avant.
        for (int u = e.n; u < plan.n; u++) e.unites[u].neuve = true;
        e.n = plan.n;
        // Une voix entière sort à son niveau plein : le gain de l'unisson vient après ses filtres.
        const double gain = entieres_ || plan.onde == BRUIT ? 1.0 : GAIN_UNISSON[plan.n];
        const double* hauteur = lot.hauteur;
        const double* demi_tons = lot.r[p.demi_tons];
        const double* fin = lot.r[p.fin];
        const double* niveau = lot.r[p.niveau];
        const double* quantite = lot.r[p.quantite];
        const double* position = lot.r[sienne ? p_nuage_.place : p.position];
        const double* ecart = lot.r[p.ecart];
        const double* stereo = lot.r[p.stereo];
        const int cadres = plan.banque->cadres();
        const double ecart_de_table = sienne ? son_->table_ecart + (lot.r[p_suivi_][0] < 0.5 ? 60 - lot.note : 0) : 0;
        bool neutre = true, sonne = e.niveau > 0, autre_torsion = false;
        for (int i = 0; i < lot.n; i++) {
            // La hauteur en demi-tons (69 = 440 Hz), puis l'avance de phase par échantillon haut.
            const double note = hauteur[i] + demi_tons[i] + 0.01 * fin[i] + ecart_de_table;
            if (note != e.note) {
                e.note = note;
                e.pas_note = std::min(440.0 * std::exp2((note - 69) * (1.0 / 12)) / fh, PAS_MAX);
            }
            plan.pas[i] = e.pas_note;
            plan.niveau[i] = plan.actif ? 0.01 * std::clamp(niveau[i], 0.0, 100.0) * gain : 0.0;
            sonne = sonne || plan.niveau[i] > 0;
            plan.ecart[i] = std::clamp(ecart[i], 0.0, 100.0);
            plan.stereo[i] = std::clamp(0.01 * stereo[i], 0.0, 1.0);
            plan.position[i] = std::clamp(0.01 * position[i], 0.0, 1.0) * (cadres - 1);
            // La quantité de torsion, de 0 à 1 ; la largeur accepte aussi l'autre sens (au-delà de la
            // moitié du cycle, comme le LFO de la DS l'y mène).
            const double q = std::clamp(0.01 * quantite[i], torsion == LARGEUR ? -1.0 : 0.0, 1.0);
            neutre = neutre && q == 0;
            if (q != e.quantite || torsion != e.torsion) {
                e.quantite = q;
                switch (torsion) {
                    case COURBURE: e.par_quantite = std::exp2(-3 * q); break;
                    case PLI: e.par_quantite = std::max(4 * std::numbers::pi * q, 1e-3); break;
                    case SYNCHRO: e.par_quantite = std::exp2(3 * q); break;
                    case MIROIR: e.par_quantite = 1 - 0.5 * q; break;
                    case LARGEUR: e.par_quantite = 0.5 - 0.45 * q; break;
                    default: e.par_quantite = 0; break;
                }
                if (torsion != e.torsion) {
                    // Une autre torsion : son réglage n'a pas de valeur d'avant d'où glisser.
                    e.torsion = torsion;
                    e.par = e.par_quantite;
                    e.neutre = q == 0;
                    autre_torsion = true;
                }
            }
            plan.par[i] = e.par_quantite;
            plan.continu[i] = 0;
            if (torsion == LARGEUR) {
                double a, b, demi_aire = 0;
                if (plan.onde == TABLE) {
                    const int c = std::clamp(static_cast<int>(plan.position[i]), 0, cadres - 2);
                    const double part = plan.position[i] - c;
                    demi_aire = plan.banque->demi_aire(plan.table, c) * (1 - part) + plan.banque->demi_aire(plan.table, c + 1) * part;
                }
                continu_de(plan.onde, demi_aire, a, b);
                plan.continu[i] = a + b * plan.par[i];
            }
            if (autre_torsion) {
                e.continu = plan.continu[i];
                autre_torsion = false;
            }
        }
        // À zéro d'un bout à l'autre du lot, et déjà au lot d'avant : la torsion ne fait rien, on s'en passe.
        plan.torsion = neutre && e.neutre ? static_cast<int>(NON) : torsion;
        plan.sonne = sonne;
        if (e.neuf) {
            e.par = plan.par[0];
            e.continu = plan.continu[0];
            e.position = plan.position[0];
            e.niveau = plan.niveau[0];
        }
        e.neutre = neutre;
    }

    // Ce qu'un lot laisse à l'oscillateur pour le suivant.
    void ranger(int o, const Lot& lot) noexcept [[clang::nonblocking]] {
        Etat& e = etats_[o];
        const Plan& plan = plans_[o];
        const int i = lot.n - 1;
        e.par = plan.par[i];
        e.continu = plan.continu[i];
        e.position = plan.position[i];
        e.niveau = plan.niveau[i];
    }

    Jeu jeu_de(int o, const Lot& lot) const noexcept [[clang::nonblocking]] {
        const Etat& e = etats_[o];
        const Plan& plan = plans_[o];
        Jeu jeu;
        jeu.trames = lot.n;
        jeu.facteur = lot.ctx->facteur;
        jeu.inv_facteur = lot.ctx->inv_facteur;
        jeu.frequence_haute = lot.ctx->frequence_haute;
        jeu.pas = plan.pas;
        jeu.niveau = plan.niveau;
        jeu.par = plan.par;
        jeu.continu = plan.continu;
        jeu.position = plan.position;
        jeu.ecart = plan.ecart;
        jeu.stereo = plan.stereo;
        jeu.indice = ZEROS;
        jeu.par_avant = e.par;
        jeu.continu_avant = e.continu;
        jeu.position_avant = e.position;
        jeu.banque = plan.banque;
        jeu.table = plan.table;
        jeu.wg = b_->wg;
        jeu.wd = b_->wd;
        return jeu;
    }

    // Où va l'unité « u » d'un oscillateur : dans la somme de la voix, à son côté ; ou seule dans sa voix entière.
    double* sortie_g(int u) noexcept [[clang::nonblocking]] { return entieres_ ? b_->voix[u % voix_] : b_->wg; }
    double* sortie_d() noexcept [[clang::nonblocking]] { return entieres_ ? b_->poubelle : b_->wd; }
    int cote_de(int n, int u) const noexcept [[clang::nonblocking]] { return entieres_ ? 0 : COTES[n][u]; }
    static double place_de(int n, int u) noexcept [[clang::nonblocking]] { return n > 1 ? (2.0 * u - (n - 1)) / (n - 1) : 0.0; }
    // Le bruit d'un oscillateur en onde « Bruit » : le blanc, ou celui de la DS si le bruit de la voix l'est.
    int sorte_de_bruit(const Lot& lot) const noexcept [[clang::nonblocking]] {
        return static_cast<int>(lot.r[p_bruit_sorte_][0]) == Bruit::ds ? Bruit::ds : Bruit::blanc;
    }

    void vider_les_reports() noexcept [[clang::nonblocking]] {
        std::fill(std::begin(report_g_), std::end(report_g_), 0.0);
        std::fill(std::begin(report_d_), std::end(report_d_), 0.0);
        for (auto& r : report_v_) std::fill(std::begin(r), std::end(r), 0.0);
    }

    // Du bruit à la place d'un oscillateur : son niveau en ligne droite, au centre. « v » : pour la voix
    // entière de ce rang (0 sinon).
    void bruit_d_oscillateur(int o, int v, const Lot& lot, const Sorties& s, double* naif) noexcept [[clang::nonblocking]] {
        Etat& e = etats_[o];
        const Plan& plan = plans_[o];
        Brouillon& b = *b_;
        const int facteur = lot.ctx->facteur;
        e.bruits[v].rendre(sorte_de_bruit(lot), nullptr, lot.n, facteur, b.bruit);
        double* const wg = sortie_g(v);
        double* const wd = sortie_d();
        double g = e.niveau;
        for (int i = 0, j = 0; i < lot.n; i++) {
            const double d = (plan.niveau[i] - g) * lot.ctx->inv_facteur;
            for (int k = 0; k < facteur; k++, j++) {
                g += d;
                const double x = b.bruit[j];
                if (!s.muet) {
                    wg[j + RETARD] += x * g;
                    wd[j + RETARD] += x * g;
                }
                if (naif != nullptr) naif[j] = x;
                b.gains_g[j] = b.gains_d[j] = g;
            }
            g = plan.niveau[i];
        }
    }

    // Les gains des voix entières après leurs filtres : celui de l'unisson, et le côté de chacune (une voix
    // de gauche garde la gauche entière et perd la droite), au début du lot puis à la fin de chaque trame.
    void placer_les_voix(const Lot& lot) noexcept [[clang::nonblocking]] {
        const Plan& plan = plans_[0];
        const double gain = GAIN_UNISSON[voix_];
        entieres_vues_.n = voix_;
        for (int v = 0; v < voix_; v++) {
            const int cote = COTES[voix_][v];
            double* g = gains_v_g_[v];
            double* d = gains_v_d_[v];
            for (int i = 0; i < lot.n; i++) {
                g[i + 1] = cote > 0 ? gain * (1 - plan.stereo[i]) : gain;
                d[i + 1] = cote < 0 ? gain * (1 - plan.stereo[i]) : gain;
            }
            g[0] = gains_neufs_ ? g[1] : gain_v_g_[v];
            d[0] = gains_neufs_ ? d[1] : gain_v_d_[v];
            gain_v_g_[v] = g[lot.n];
            gain_v_d_[v] = d[lot.n];
            entieres_vues_.son[v] = b_->voix[v];
            entieres_vues_.gain_g[v] = g;
            entieres_vues_.gain_d[v] = d;
        }
        gains_neufs_ = false;
    }

    // Le son du Lab de la piste arrive, s'en va, ou se relit pour une note. Sa zone est celle de la note demandée, avec les
    // demi-tons de l'oscillateur, sans ce que les fils ajoutent à sa hauteur.
    void prendre_le_son(const Lot& lot, bool sonnait) noexcept [[clang::nonblocking]] {
        son_ = lot.son;
        sample_repart_ = false;
        etats_[0].neuf = etats_[0].neuf || !sonnait;
        const int note = lot.note + static_cast<int>(std::lround(lot.r[ports_[0].demi_tons][0]));
        const Coupe coupe{lot.r[p_debut_][0], lot.r[p_fin_][0], lot.r[p_retour_][0], lot.r[p_fondu_][0], static_cast<int>(lot.r[p_boucle_][0]), lot.r[p_sens_][0] >= 0.5};
        // Comment il se lit, pour toute la note.
        const int voulue = son_ != nullptr ? static_cast<int>(lot.r[p_lecture_][0]) : static_cast<int>(D_UN_TRAIT);
        lecture_ = voulue == PAR_GRAINS || (voulue == EN_TABLE && son_->table) ? voulue : static_cast<int>(D_UN_TRAIT);
        if (lecture_ != PAR_GRAINS) nuage_.lacher();
        // D'une autre table, qui avait plus de cycles : la place d'avant n'y serait pas.
        if (lecture_ == EN_TABLE) etats_[0].position = std::min(etats_[0].position, static_cast<double>(son_->table->cadres() - 1));
        if (son_ == nullptr || lecture_ != D_UN_TRAIT) {
            for (LectureSample& l : lectures_) l.lacher();
        }
        if (lecture_ == PAR_GRAINS) {
            nuage_.commencer(*son_, note, graine_du_nuage_, sonnait);
        } else if (son_ != nullptr && lecture_ == D_UN_TRAIT) {
            lectures_[0].commencer(*son_, note, rebours_ && son_->envers == 2, sonnait, coupe);
            for (int u = 1; u < UNITES; u++) lectures_[u].commencer_comme(lectures_[0], sonnait);
        }
        lues_ = 0;
    }

    // Les voix de l'unisson, chacune à sa hauteur et de son côté, à la place de l'oscillateur 1.
    void jouer_sample(const Lot& lot) noexcept [[clang::nonblocking]] {
        const Etat& e = etats_[0];
        const Plan& plan = plans_[0];
        const int facteur = lot.ctx->facteur;
        // Tant de trames du son par cycle de la note : à la racine de sa zone, il se relit à sa fréquence.
        double par_cycle = son_->frequence / (440.0 * std::exp2((lectures_[0].racine() - 69) * (1.0 / 12)));
        // Il ne suit pas les touches : la note jouée ne compte plus, le reste (l'accord, un vibrato, la molette) si.
        if (lot.r[p_suivi_][0] < 0.5) par_cycle *= std::exp2((lectures_[0].racine() - lot.note) * (1.0 / 12));
        double sg[FACTEUR_MAX], sd[FACTEUR_MAX];
        for (int u = 0; u < plan.n; u++) {
            LectureSample& l = lectures_[u];
            const double place = place_de(plan.n, u);
            const int cote = cote_de(plan.n, u);
            auto vitesse = [&](int i) { return plan.pas[i] * rapport(place * plan.ecart[i]) * par_cycle; };
            auto gain_g = [&](double niveau, int i) { return cote > 0 ? niveau * (1 - plan.stereo[i]) : niveau; };
            auto gain_d = [&](double niveau, int i) { return cote < 0 ? niveau * (1 - plan.stereo[i]) : niveau; };
            if (u >= lues_) {
                // La première fois depuis que la note est partie, ou une voix de plus en pleine note : là où est la première.
                if (lues_ > 0) l = lectures_[0];
                vitesses_[u] = vitesse(0);
                gains_s_g_[u] = gain_g(e.niveau, 0);
                gains_s_d_[u] = gain_d(e.niveau, 0);
            }
            const bool deux = l.stereo();
            double* const wg = sortie_g(u) + RETARD;
            double* const wd = sortie_d() + RETARD;
            double v = vitesses_[u], g = gains_s_g_[u], d = gains_s_d_[u];
            for (int i = 0, j = 0; i < lot.n; i++) {
                const double cible = vitesse(i), dv = (cible - v) * lot.ctx->inv_facteur;
                const double vers_g = gain_g(plan.niveau[i], i), vers_d = gain_d(plan.niveau[i], i);
                if (plan.sonne) {
                    l.lire(v + dv, dv, facteur, sg, sd);
                    const double dg = (vers_g - g) * lot.ctx->inv_facteur, dd = (vers_d - d) * lot.ctx->inv_facteur;
                    for (int k = 0; k < facteur; k++, j++) {
                        g += dg;
                        d += dd;
                        wg[j] += sg[k] * g;
                        wd[j] += (deux ? sd[k] : sg[k]) * d;
                    }
                } else {
                    // Il se tait : il avance quand même, pour revenir où il en serait.
                    l.avancer(0.5 * (v + cible) * facteur);
                    j += facteur;
                }
                v = cible;
                g = vers_g;
                d = vers_d;
            }
            vitesses_[u] = v;
            gains_s_g_[u] = g;
            gains_s_d_[u] = d;
        }
        lues_ = plan.n;
        ranger(0, lot);
    }

    // Le même son en nuage (nuage.h), à la même hauteur, au même niveau : l'unisson s'y mêle, la voix entière en sort.
    void jouer_nuage(const Lot& lot) noexcept [[clang::nonblocking]] {
        const Etat& e = etats_[0];
        const Plan& plan = plans_[0];
        const int facteur = lot.ctx->facteur;
        double par_cycle = son_->frequence / (440.0 * std::exp2((nuage_.racine() - 69) * (1.0 / 12)));
        if (lot.r[p_suivi_][0] < 0.5) par_cycle *= std::exp2((nuage_.racine() - lot.note) * (1.0 / 12));
        double niveau = e.niveau;
        double sg[FACTEUR_MAX], sd[FACTEUR_MAX];
        for (int i = 0, j = 0; i < lot.n; i++) {
            nuage_.lire(facteur, sg, sd, [&]() noexcept [[clang::nonblocking]] { return instant_du_nuage(lot, i, par_cycle); });
            const double d = (plan.niveau[i] - niveau) * lot.ctx->inv_facteur;
            for (int k = 0; k < facteur; k++, j++) {
                niveau += d;
                b_->wg[RETARD + j] += sg[k] * niveau;
                b_->wd[RETARD + j] += sd[k] * niveau;
            }
            niveau = plan.niveau[i];
        }
        ranger(0, lot);
    }
    LectureNuage::Instant instant_du_nuage(const Lot& lot, int i, double par_cycle) const noexcept [[clang::nonblocking]] {
        const Plan& plan = plans_[0];
        auto r = [&](int port) { return lot.r[port][i]; };
        LectureNuage::Instant t;
        t.nuage = {.taille = r(p_nuage_.taille), .densite = r(p_nuage_.densite), .place = r(p_nuage_.place), .vitesse = r(p_nuage_.vitesse),
                   .ecart_place = r(p_nuage_.ecart_place), .ecart_hauteur = r(p_nuage_.ecart_hauteur), .ecart_pan = r(p_nuage_.ecart_pan), .ecart_niveau = r(p_nuage_.ecart_niveau),
                   .part = r(p_nuage_.part), .envers = r(p_nuage_.envers), .forme = static_cast<int>(r(p_nuage_.forme)), .intervalle = static_cast<int>(r(p_nuage_.intervalle)),
                   .tempo = static_cast<int>(r(p_nuage_.tempo)), .couches = static_cast<int>(r(p_nuage_.couches)), .gel = r(p_nuage_.gel) >= 0.5, .suivi_tempo = r(p_nuage_.suivi_tempo) >= 0.5,
                   .debut = r(p_debut_), .fin = r(p_fin_), .boucle = static_cast<int>(r(p_boucle_)) == Coupe::TELLE, .a_l_envers = r(p_sens_) >= 0.5};
        t.unites = plan.n;
        for (int u = 0; u < plan.n; u++) {
            const int cote = COTES[plan.n][u];
            t.vitesses[u] = plan.pas[i] * rapport(place_de(plan.n, u) * plan.ecart[i]) * par_cycle;
            t.gauche[u] = cote > 0 ? 1 - plan.stereo[i] : 1;
            t.droite[u] = cote < 0 ? 1 - plan.stereo[i] : 1;
        }
        t.tempo = lot.ctx->tempo;
        if (lot.ctx->lecture) t.pas = 4 * (lot.ctx->noires + i / lot.ctx->frequence * lot.ctx->tempo / 60);
        t.muet = !plan.sonne;
        return t;
    }

    // Joue les unités d'un oscillateur dans la somme de la voix.
    void jouer_oscillateur(int o, const Lot& lot, const Sorties& s) noexcept [[clang::nonblocking]] {
        Etat& e = etats_[o];
        const Plan& plan = plans_[o];
        Brouillon& b = *b_;
        if (plan.onde == BRUIT) {
            if (s.tours) {
                // Le maître d'une synchro reste une phase qui tourne, même quand il fait du bruit.
                std::fill(b.tours[0], b.tours[0] + lot.nh, -1.0);
                Jeu jeu = jeu_de(o, lot);
                jeu.niveau = ZEROS;
                jeu.par = jeu.continu = jeu.position = ZEROS;
                jeu.wg = b.ailleurs_g;
                jeu.wd = b.ailleurs_d;
                jeu.tours = b.tours[0];
                JOUEURS[SINUS][NON](e.unites[0], jeu);
            }
            for (int v = 0; v < plan.n; v++) {
                if (plan.sonne || s.force) bruit_d_oscillateur(o, v, lot, s, s.naifs ? b.naifs[v] + 1 : nullptr);
                if (s.naifs) b.faits[v].nombre = 0;
            }
            ranger(o, lot);
            return;
        }
        if (!plan.sonne && !s.force) {
            // Il se tait : ses phases tournent quand même, pour qu'il revienne où il en serait.
            double tours = 0;
            for (int i = 0; i < lot.n; i++) tours += plan.pas[i] * lot.ctx->facteur;
            for (int u = 0; u < plan.n; u++) {
                Unite& unite = e.unites[u];
                const double phase = unite.phase + tours * rapport(place_de(plan.n, u) * plan.ecart[lot.n - 1]);
                unite.phase = phase - std::floor(phase);
                unite.onde = -1;
                unite.neuve = true;
            }
            ranger(o, lot);
            return;
        }
        Jeu jeu = jeu_de(o, lot);
        if (s.muet) {
            std::fill(b.ailleurs_g, b.ailleurs_g + lot.nh + PORTEE, 0.0);
            std::fill(b.ailleurs_d, b.ailleurs_d + lot.nh + PORTEE, 0.0);
        }
        const Joue joue = JOUEURS[plan.onde][plan.torsion];
        for (int u = 0; u < plan.n; u++) {
            jeu.place = place_de(plan.n, u);
            jeu.cote = cote_de(plan.n, u);
            jeu.wg = s.muet ? b.ailleurs_g : sortie_g(u);
            jeu.wd = s.muet ? b.ailleurs_d : sortie_d();
            if (s.tours) {
                std::fill(b.tours[u], b.tours[u] + lot.nh, -1.0);
                jeu.tours = b.tours[u];
            }
            if (s.naifs) {
                b.faits[u].nombre = 0;
                jeu.naif = b.naifs[u] + 1;
                jeu.faits = &b.faits[u];
            }
            if (s.synchro_de != nullptr) jeu.synchro = s.synchro_de + static_cast<std::ptrdiff_t>(u % s.maitres) * HAUT_MAX;
            joue(e.unites[u], jeu);
        }
        ranger(o, lot);
    }

    // Sync : chaque unité de l'oscillateur 2 repart de zéro à chaque tour de son maître, une unité de
    // l'oscillateur 1. Le maître tourne même muet.
    void synchro(const Lot& lot) noexcept [[clang::nonblocking]] {
        Sorties maitre;
        maitre.force = true;
        maitre.tours = true;
        jouer_oscillateur(0, lot, maitre);
        Sorties esclave;
        esclave.synchro_de = b_->tours[0];
        esclave.maitres = plans_[0].onde == BRUIT ? 1 : plans_[0].n;      // un maître de bruit n'a qu'une phase
        jouer_oscillateur(1, lot, esclave);
    }

    // FM : l'oscillateur 2 module la phase de l'oscillateur 1, qui est un sinus (comme sur la DS) ou une
    // table. melange.osc2 fait entendre aussi le modulant. L'indice : melange.fm, 100 % valant 4π radians.
    void fm(const Lot& lot) noexcept [[clang::nonblocking]] {
        Brouillon& b = *b_;
        Sorties modulant;
        modulant.force = true;
        modulant.naifs = true;
        jouer_oscillateur(1, lot, modulant);
        const int modulants = plans_[1].n;
        const bool du_bruit = plans_[1].onde == BRUIT;

        Etat& e = etats_[0];
        const Plan& plan = plans_[0];
        double indice[LOT_MAX];
        const double* reglage = lot.r[p_fm_];
        for (int i = 0; i < lot.n; i++) indice[i] = 0.02 * std::clamp(reglage[i], 0.0, 100.0);
        if (premier_) indice_ = indice[0];
        if (plan.sonne) {
            Jeu jeu = jeu_de(0, lot);
            jeu.indice = indice;
            jeu.indice_avant = indice_;
            jeu.pm_pas = plans_[1].pas;
            const Joue joue = PORTEUSES[plan.onde == TABLE ? 1 : 0][plan.torsion];
            for (int u = 0; u < plan.n; u++) {
                jeu.place = place_de(plan.n, u);
                jeu.cote = cote_de(plan.n, u);
                jeu.wg = sortie_g(u);
                jeu.wd = sortie_d();
                jeu.pm = b.naifs[u % modulants] + 1;
                jeu.pm_faits = du_bruit ? nullptr : &b.faits[u % modulants];
                joue(e.unites[u], jeu);
            }
        }
        indice_ = indice[lot.n - 1];
        ranger(0, lot);
    }

    // Anneau : melange.osc1 fait entendre l'oscillateur 1 seul, melange.osc2 le produit des deux. Le
    // produit de deux ondes saute et casse là où l'une des deux le fait : mêmes corrections.
    void anneau(const Lot& lot) noexcept [[clang::nonblocking]] {
        Brouillon& b = *b_;
        Sorties un;
        un.force = true;
        un.naifs = true;
        jouer_oscillateur(0, lot, un);
        const int premiers = plans_[0].n;

        Etat& e = etats_[1];
        const Plan& plan = plans_[1];
        const int nh = lot.nh;
        if (plan.onde == BRUIT) {
            Sorties muet;
            muet.muet = true;
            for (int v = 0; v < plan.n; v++) {
                b.naif[0] = anneau_avant_[v];
                bruit_d_oscillateur(1, v, lot, muet, b.naif + 1);
                b.ses_faits.nombre = 0;
                produit(b.naifs[v % premiers] + 1, b.faits[v % premiers], nh, v);
                anneau_avant_[v] = b.naif[nh];
            }
            ranger(1, lot);
        } else if (plan.sonne) {
            Jeu jeu = jeu_de(1, lot);
            std::fill(b.ailleurs_g, b.ailleurs_g + nh + PORTEE, 0.0);
            std::fill(b.ailleurs_d, b.ailleurs_d + nh + PORTEE, 0.0);
            jeu.wg = b.ailleurs_g;
            jeu.wd = b.ailleurs_d;
            jeu.naif = b.naif + 1;
            jeu.faits = &b.ses_faits;
            jeu.gains_g = b.gains_g;
            jeu.gains_d = b.gains_d;
            const Joue joue = JOUEURS[plan.onde][plan.torsion];
            for (int u = 0; u < plan.n; u++) {
                jeu.place = place_de(plan.n, u);
                jeu.cote = cote_de(plan.n, u);
                b.ses_faits.nombre = 0;
                b.naif[0] = anneau_avant_[u];
                joue(e.unites[u], jeu);
                produit(b.naifs[u % premiers] + 1, b.faits[u % premiers], nh, u);
                anneau_avant_[u] = b.naif[nh];
            }
            ranger(1, lot);
        } else {
            jouer_oscillateur(1, lot, Sorties{});
        }
        for (int u = 0; u < premiers; u++) b.naifs[u][0] = b.naifs[u][nh];
    }

    // Ajoute à la voix le produit de « a » (une unité de l'oscillateur 1) par l'unité en cours de
    // l'oscillateur 2 (b.naif, de rang « u »), à ses gains. a[−1] et b.naif[0] : leur dernier échantillon
    // du lot d'avant.
    void produit(const double* a, const Faits& faits_a, int nh, int u) noexcept [[clang::nonblocking]] {
        Brouillon& b = *b_;
        const double* autre = b.naif + 1;
        double* const wg = sortie_g(u);
        double* const wd = sortie_d();
        for (int j = 0; j < nh; j++) {
            const double v = a[j] * autre[j];
            wg[j + RETARD] += v * b.gains_g[j];
            wd[j + RETARD] += v * b.gains_d[j];
        }
        corriger_produit(faits_a, autre, b.ses_faits, wg, wd);
        corriger_produit(b.ses_faits, a, faits_a, wg, wd);
    }

    // Les faits d'une des deux ondes, vus dans le produit : le saut est le sien fois la valeur de l'autre,
    // la cassure la sienne fois cette valeur, plus son saut fois la pente de l'autre.
    void corriger_produit(const Faits& siens, const double* autre, const Faits& ceux_de_l_autre, double* wg, double* wd) noexcept [[clang::nonblocking]] {
        Brouillon& b = *b_;
        int k = 0;
        for (int i = 0; i < siens.nombre; i++) {
            const Fait& f = siens.f[i];
            // La valeur et la pente de l'autre à cet instant : d'après ses deux échantillons voisins…
            double pente = autre[f.j] - autre[f.j - 1];
            double valeur = autre[f.j] - f.tau * pente;
            // … sauf si elle a elle-même un fait dans cet échantillon : d'après ce fait, du bon côté.
            while (k < ceux_de_l_autre.nombre && ceux_de_l_autre.f[k].j < f.j) k++;
            if (k < ceux_de_l_autre.nombre && ceux_de_l_autre.f[k].j == f.j) {
                const Fait& g = ceux_de_l_autre.f[k];
                if (f.tau > g.tau) {
                    pente = g.pente_avant;
                    valeur = g.avant - (f.tau - g.tau) * pente;
                } else {
                    pente = g.pente_apres;
                    valeur = g.apres + (g.tau - f.tau) * pente;
                }
            }
            const double saut = (f.apres - f.avant) * valeur;
            const double cassure = (f.pente_apres - f.pente_avant) * valeur + (f.apres - f.avant) * pente;
            const Residus r = residus(f.tau);
            const double gg = b.gains_g[f.j], gd = b.gains_d[f.j];
            for (int m = 0; m < PORTEE; m++) {
                const double c = saut * r.saut[m] + cassure * r.cassure[m];
                wg[f.j + m] += c * gg;
                wd[f.j + m] += c * gd;
            }
        }
    }

    // Le sous-oscillateur : une ou deux octaves sous l'oscillateur 1 (sans son unisson), au centre. En voix
    // entières, un par voix, désaccordé avec elle.
    void sous_oscillateur(const Lot& lot) noexcept [[clang::nonblocking]] {
        const double* niveau = lot.r[p_sub_];
        double niveaux[LOT_MAX], pas[LOT_MAX];
        bool sonne = sub_niveau_ > 0;
        const double octave = lot.r[p_sub_octave_][0] >= 0.5 ? 0.25 : 0.5;
        for (int i = 0; i < lot.n; i++) {
            niveaux[i] = 0.01 * std::clamp(niveau[i], 0.0, 100.0);
            pas[i] = plans_[0].pas[i] * octave;
            sonne = sonne || niveaux[i] > 0;
        }
        sub_niveau_ = niveaux[lot.n - 1];
        if (!sonne) {
            for (Unite& sub : subs_) sub.neuve = true;
            return;
        }
        Jeu jeu;
        jeu.trames = lot.n;
        jeu.facteur = lot.ctx->facteur;
        jeu.inv_facteur = lot.ctx->inv_facteur;
        jeu.frequence_haute = lot.ctx->frequence_haute;
        jeu.pas = pas;
        jeu.niveau = niveaux;
        jeu.par = jeu.continu = jeu.position = jeu.ecart = jeu.stereo = jeu.indice = ZEROS;
        if (entieres_) jeu.ecart = plans_[0].ecart;
        const Joue joue = JOUEURS[ONDES_DU_SUB[std::clamp(static_cast<int>(lot.r[p_sub_onde_][0]), 0, 2)]][NON];
        for (int v = 0; v < voix_; v++) {
            jeu.place = place_de(voix_, v);
            jeu.wg = sortie_g(v);
            jeu.wd = sortie_d();
            joue(subs_[v], jeu);
        }
    }

    // Le bruit de la voix : blanc, rose, en bande ou celui de la DS, au centre. En voix entières, un par voix.
    void bruit(const Lot& lot) noexcept [[clang::nonblocking]] {
        const double* niveau = lot.r[p_bruit_];
        bool sonne = bruit_niveau_ > 0;
        for (int i = 0; i < lot.n; i++) sonne = sonne || niveau[i] > 0;
        if (!sonne) return;
        Brouillon& b = *b_;
        const int facteur = lot.ctx->facteur;
        const int sorte = std::clamp(static_cast<int>(lot.r[p_bruit_sorte_][0]), 0, Bruit::SORTES - 1);
        if (premier_) bruit_niveau_ = 0.01 * std::clamp(niveau[0], 0.0, 100.0);
        double g = bruit_niveau_;
        for (int v = 0; v < voix_; v++) {
            bruits_[v].rendre(sorte, lot.r[p_bruit_frequence_], lot.n, facteur, b.bruit);
            double* const wg = sortie_g(v);
            double* const wd = sortie_d();
            g = bruit_niveau_;
            for (int i = 0, j = 0; i < lot.n; i++) {
                const double cible = 0.01 * std::clamp(niveau[i], 0.0, 100.0), d = (cible - g) * lot.ctx->inv_facteur;
                for (int k = 0; k < facteur; k++, j++) {
                    g += d;
                    const double x = b.bruit[j] * g;
                    wg[j + RETARD] += x;
                    wd[j + RETARD] += x;
                }
                g = cible;
            }
        }
        bruit_niveau_ = g;
    }

    Ports ports_[OSCILLATEURS];
    int p_mode_, p_fm_, p_sub_, p_sub_octave_, p_sub_onde_, p_bruit_, p_bruit_sorte_, p_bruit_frequence_, p_unisson_;
    int p_debut_ = 0, p_fin_ = 0, p_boucle_ = 0, p_retour_ = 0, p_fondu_ = 0, p_sens_ = 0, p_suivi_ = 0;     // ce qu'on garde d'un sample
    int p_lecture_ = 0;
    struct PortsNuage {
        int taille, densite, place, vitesse, gel, ecart_place, ecart_hauteur, ecart_pan, ecart_niveau, forme, intervalle, part, envers, tempo, couches, suivi_tempo;
    } p_nuage_{};
    const Banque* banque_ = nullptr;
    std::unique_ptr<Brouillon> b_;
    Etat etats_[OSCILLATEURS];
    Plan plans_[OSCILLATEURS];
    Unite subs_[UNITES];                                        // un seul, ou un par voix entière
    Bruit bruits_[UNITES];
    double report_g_[PORTEE] = {}, report_d_[PORTEE] = {};      // ce que le lot d'avant a déjà posé dans celui-ci
    // Les voix entières : ce lot en a-t-il, combien, ce que le lot d'avant a posé dans chacune, leurs gains.
    bool entieres_ = false, gains_neufs_ = true;
    int voix_ = 1;
    double report_v_[UNITES][PORTEE] = {};
    double gains_v_g_[UNITES][LOT_MAX + 1] = {}, gains_v_d_[UNITES][LOT_MAX + 1] = {};
    double gain_v_g_[UNITES] = {}, gain_v_d_[UNITES] = {};
    VoixEntieres entieres_vues_;
    double anneau_avant_[UNITES] = {};
    double indice_ = 0, sub_niveau_ = 0, bruit_niveau_ = 0;
    std::uint64_t graine_ = 0;
    bool neuve_ = true, premier_ = true;
    // Le son du Lab du lot en cours ; combien de ses voix ont joué depuis le départ de la note, leur dernière vitesse et
    // leurs derniers gains.
    const SonDePiste* son_ = nullptr;
    LectureSample lectures_[UNITES];
    int lues_ = 0;
    double vitesses_[UNITES] = {}, gains_s_g_[UNITES] = {}, gains_s_d_[UNITES] = {};
    bool rebours_ = false, sample_repart_ = false;
    // Comment la note en cours lit ce son : les rangs de « nuage.lecture ».
    enum Lecture : int { D_UN_TRAIT, PAR_GRAINS, EN_TABLE };
    int lecture_ = D_UN_TRAIT;
    LectureNuage nuage_;
    std::uint64_t graine_du_nuage_ = 0;
};

const fabrique::Inscription inscription(fabrique::VRAI, +[]() -> std::unique_ptr<Oscillateur> { return std::make_unique<Oscillateurs>(); });

}  // namespace

}  // namespace atelier::voix
