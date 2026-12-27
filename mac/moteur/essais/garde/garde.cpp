// TakoTakt Atelier : le garde-fou (noyau/garde.h), tranche par tranche (S49).
//
// Un effet d'essai, « le poison », prend la place d'un vrai dans le premier emplacement d'une tranche : il laisse
// passer le son, et lâche une seule valeur quand on le lui dit. Tout ce qui le suit la reçoit : les effets d'après, le
// fader, le général et son limiteur. Le son ne doit manquer que le temps d'un bloc, et rien d'autre ne doit bouger.
#include <algorithm>
#include <array>
#include <atomic>
#include <cmath>
#include <cstddef>
#include <cstdint>
#include <cstdio>
#include <limits>
#include <memory>
#include <numbers>
#include <string>
#include <utility>
#include <vector>

#include "essai.h"
#include "mesures/banc.h"
#include "noyau/atelier.h"
#include "noyau/garde.h"
#include "noyau/grille.h"
#include "noyau/ports.h"
#include "noyau/tranche.h"
#include "voix/synthe.h"

using namespace atelier;
using atelier::essais::echec;

namespace {

constexpr double PAS_UN_NOMBRE = std::numeric_limits<double>::quiet_NaN(), INFINI = std::numeric_limits<double>::infinity();
constexpr int BLOC = 512;               // celui d'une carte : ce que le son a le droit de perdre

std::atomic<bool> lacher{false};
std::atomic<double> valeur_lachee{0};

class Poison final : public Effet {
public:
    void preparer(const Contexte&) override {}
    void vider() noexcept [[clang::nonblocking]] override {}
    void traiter(const Lot& lot, double* gauche, double*) noexcept [[clang::nonblocking]] override {
        if (lacher.exchange(false, std::memory_order_relaxed)) gauche[lot.n / 2] = valeur_lachee.load(std::memory_order_relaxed);
    }
};

// Un instrument qui ne garde rien et ne s'arrête jamais.
class Sinus final : public Instrument {
public:
    void preparer(const Contexte&) override {}
    void evenement(const Evenement&) noexcept [[clang::nonblocking]] override {}
    void rendre(const Lot& lot, const SortieInstrument& s) noexcept [[clang::nonblocking]] override {
        for (int i = 0; i < lot.n; i++) s.gauche[i] = s.droite[i] = 0.2 * std::sin(phase_ += 0.05);
    }
    int voix() const noexcept [[clang::nonblocking]] override { return 1; }
    bool au_repos() const noexcept [[clang::nonblocking]] override { return false; }

private:
    double phase_ = 0;
};

constexpr std::uint8_t SORTE_DU_POISON = reg::code_module::pli;
struct PoisonALaPlaceDuPli {
    fabrique::FaitEffet avant = fabrique::remplacer_effet(SORTE_DU_POISON, +[]() -> std::unique_ptr<Effet> { return std::make_unique<Poison>(); });
    ~PoisonALaPlaceDuPli() {
        fabrique::remplacer_effet(SORTE_DU_POISON, avant);
        lacher = false;
    }
};

// Huit pistes qui sonnent sans arrêt, chacune envoyée aux deux retours, et la console à côté.
struct Orchestre {
    Atelier a{OptionsAtelier{48000, 0, 1, true, false}};
    std::array<std::vector<double>, TRANCHES> parts;        // la crête de ce que chaque tranche donne, tour par tour
    std::vector<double> son;                                // ce qui sort
    double phase = 0;
    int tours = 0;

    void regler(int t, std::uint16_t id, double v, int rang = 0) { a.regler(static_cast<std::uint8_t>(t), static_cast<std::uint16_t>(rang), id, v); }
    void effet(int t, int e, std::uint8_t sorte) { VERIFIER(a.poser_effet(static_cast<std::uint8_t>(t), static_cast<std::uint8_t>(e), sorte) == Atelier::Suite::fait); }
    void jouer(int t, Sorte sorte, int note, double valeur) {
        Evenement e;
        e.sorte = sorte;
        e.tranche = static_cast<std::uint8_t>(t);
        e.note = static_cast<std::uint8_t>(note);
        e.valeur = valeur;
        a.jouer(e);
    }
    Orchestre() {
        for (const int t : LES_PISTES) {
            regler(t, reg::id::tranche_volume, -12);
            regler(t, reg::id::tranche_envoi_echo, 40);
            regler(t, reg::id::tranche_envoi_reverbe, 40);
        }
        // Un fût qui dure, pour que la batterie ne se taise jamais entre deux frappes.
        regler(atelier::PISTE_BATTERIE, reg::id::fut_couches, 1);
        regler(atelier::PISTE_BATTERIE, reg::id::fut_corps_declin, 900);
        regler(GENERAL, reg::id::general_continu, 1);
    }
    void tenir() {
        for (const int t : LES_PISTES)
            if (est_instrument(t)) jouer(t, Sorte::NoteJouee, 48 + 5 * (t % 8), 100);
    }
    void rendre(int combien) {
        for (int k = 0; k < combien; k++, tours++) {
            if (tours % 64 == 0) jouer(atelier::PISTE_BATTERIE, Sorte::Frappe, 0, 110);
            double bloc[2 * TOUR];
            for (int i = 0; i < TOUR; i++) {
                bloc[2 * i] = bloc[2 * i + 1] = 0.05 * std::sin(phase);
                phase += 2 * std::numbers::pi * 220 / 48000;
            }
            a.ajouter(bloc, TOUR);
            for (int t = 0; t < TRANCHES; t++) {
                double crete = 0;
                for (int i = 0; i < TOUR; i++) crete = std::max(crete, std::fabs(t == GENERAL ? bloc[2 * i] : a.contribution(t, 0)[i]));
                parts[static_cast<std::size_t>(t)].push_back(crete);
            }
            for (int i = 0; i < 2 * TOUR; i++) son.push_back(bloc[i]);
        }
    }
    bool que_des_nombres() const {
        return std::all_of(son.begin(), son.end(), [](double x) { return std::fabs(x) <= 1.0; });
    }
};

// Le plus long silence d'une tranche, en trames, depuis ce tour.
int silence(const std::vector<double>& parts, std::size_t de) {
    int pire = 0, ici = 0;
    for (std::size_t i = de; i < parts.size(); i++) {
        ici = parts[i] > 1e-5 ? 0 : ici + TOUR;
        pire = std::max(pire, ici);
    }
    return pire;
}
double moyenne(const std::vector<double>& v, std::size_t de, std::size_t a) {
    double s = 0;
    for (std::size_t i = de; i < a; i++) s += v[i];
    return s / static_cast<double>(a - de);
}
std::string dit(int tranche, double valeur) { return "tranche " + std::to_string(tranche) + ", valeur " + std::to_string(valeur); }

}  // namespace

ESSAI(garde_juge_un_lot) {
    double lot[LOT_MAX] = {};
    VERIFIER(garde::est_du_son(lot, LOT_MAX));
    for (double& x : lot) x = -1000;                    // 60 dB de trop : encore du son
    VERIFIER(garde::est_du_son(lot, LOT_MAX));
    for (const double v : {PAS_UN_NOMBRE, -PAS_UN_NOMBRE, INFINI, -INFINI, 1e30, -1e300, std::numeric_limits<double>::max()})
        for (int n = 1; n <= LOT_MAX; n++)
            for (int i = 0; i < n; i++) {
                double x[LOT_MAX] = {};
                x[i] = v;
                VERIFIER(!garde::est_du_son(x, n));
            }
    double deux[2] = {INFINI, -INFINI};
    VERIFIER(!garde::est_du_son(deux, 2));
}

// La promesse : dans chaque piste, chaque retour et le général, une valeur qui n'est pas un nombre, un infini, un nombre
// démesuré. La tranche se tait le temps d'un bloc au plus, les autres ne perdent rien, et l'app saura laquelle.
ESSAI(garde_chaque_tranche_se_releve_en_un_bloc) {
    const PoisonALaPlaceDuPli poison;
    for (int t = 0; t < TRANCHES; t++)
        for (const double v : {PAS_UN_NOMBRE, INFINI, 1e200}) {
            Orchestre o;
            o.effet(t, 0, SORTE_DU_POISON);
            o.effet(RETOUR_ECHO, 1, reg::code_module::echo);
            o.effet(RETOUR_REVERBE, 1, reg::code_module::reverbe);
            o.tenir();
            o.rendre(750);              // une seconde : l'écho et la réverbe répondent
            VERIFIER(o.a.ecartes() == 0);
            const std::size_t ici = o.son.size() / 2 / TOUR;
            valeur_lachee = v;
            lacher = true;
            o.rendre(750);
            VERIFIER(!lacher);
            if (!o.que_des_nombres()) echec(__FILE__, __LINE__, dit(t, v) + " : autre chose que du son est sorti");
            VERIFIER(o.a.ecartes() >= 1 && o.a.ecartes() <= 2);
            for (int k = 0; k < TRANCHES; k++) {
                const bool elle = k == t;
                VERIFIER((o.a.prendre_pannes(k) != 0) == elle);
                VERIFIER(o.a.prendre_pannes(k) == 0);           // dit une fois
                const std::vector<double>& p = o.parts[static_cast<std::size_t>(k)];
                if (const int s = silence(p, ici); s > (elle ? BLOC : 0)) echec(__FILE__, __LINE__, dit(t, v) + " : la tranche " + std::to_string(k) + " se tait " + std::to_string(s) + " trames");
                // Elle est revenue à son niveau.
                const double avant = moyenne(p, ici - 128, ici), apres = moyenne(p, p.size() - 128, p.size());
                VERIFIER_PROCHE(20 * std::log10(apres / avant), 0, 3);
            }
        }
}

// Ce qui suit le poison garde ce qu'il reçoit : chaque effet, vidé, doit redevenir ce qu'il était.
ESSAI(garde_chaque_effet_se_releve) {
    const PoisonALaPlaceDuPli poison;
    for (const std::uint8_t sorte : reg::EFFETS) {
        if (sorte == SORTE_DU_POISON) continue;
        double niveaux[2] = {};
        std::uint32_t ecartes = 0;
        for (const bool empoisonne : {false, true}) {
            Orchestre o;
            o.effet(1, 0, SORTE_DU_POISON);
            o.effet(1, 1, sorte);
            o.tenir();
            o.rendre(400);
            valeur_lachee = PAS_UN_NOMBRE;
            lacher = empoisonne;
            o.rendre(1600);
            VERIFIER(o.que_des_nombres());
            const std::vector<double>& p = o.parts[1];
            niveaux[empoisonne ? 1 : 0] = moyenne(p, p.size() - 750, p.size());
            if (empoisonne) ecartes = o.a.ecartes();
            else VERIFIER(o.a.ecartes() == 0);
        }
        const std::string qui = "l'effet " + std::to_string(sorte);
        if (ecartes < 1 || ecartes > 2) echec(__FILE__, __LINE__, qui + " : " + std::to_string(ecartes) + " lots écartés");
        if (!(std::fabs(20 * std::log10((niveaux[1] + 1e-9) / (niveaux[0] + 1e-9))) < 3))
            echec(__FILE__, __LINE__, qui + " ne revient pas : " + std::to_string(niveaux[0]) + " puis " + std::to_string(niveaux[1]));
    }
}

// Une piste seule, avec son vrai instrument, sans le moteur : ce que la porte d'Atelier arrête y entre.
struct PisteSeule {
    Contexte ctx;
    Ecoutes ecoutes;
    voix::Reserve reserve;
    std::unique_ptr<Tranche> t;
    FilPose fils[FILS];
    std::uint8_t sortes[EMPLACEMENTS] = {};
    std::vector<double> parts;              // la crête de chaque tour
    std::uint32_t ecartes = 0;

    explicit PisteSeule(int rang) {
        ctx.regler(48000);
        reserve.preparer(ctx);
        std::unique_ptr<Instrument> i;
        if (rang == PISTE_BATTERIE) i = fabrique::batterie();
        else i = std::make_unique<voix::Synthe>(reserve, rang);
        t = std::make_unique<Tranche>(rang, ctx, std::move(i));
    }
    void regler(std::uint16_t id, double v, int rang = 0) { t->table().poser(ports::de(*reg::trouver(id), static_cast<std::uint16_t>(rang)), v, true); }
    void fil(int place, std::uint8_t source, std::uint16_t cible, double quantite) {
        fils[place] = {source, 0, cible};
        t->fil(place).quantite = quantite;
        delete t->brancher(compiler_grille(fils, t->rang(), sortes));
    }
    void evenement(Sorte sorte, int note, double valeur, int rang = 0) {
        Evenement e;
        e.sorte = sorte;
        e.tranche = static_cast<std::uint8_t>(t->rang());
        e.note = static_cast<std::uint8_t>(note);
        e.rang = static_cast<std::uint16_t>(rang);
        e.valeur = valeur;
        t->recevoir(e);
    }
    void rendre(int tours) {
        for (int k = 0; k < tours; k++) {
            t->rendre(ctx, &ecoutes, true);
            reserve.ramasser();
            ctx.trame += TOUR;
            double crete = 0;
            for (int cote = 0; cote < 2; cote++)
                for (int i = 0; i < TOUR; i++) {
                    VERIFIER(std::isfinite(t->sortie(cote)[i]));
                    crete = std::max(crete, std::fabs(t->sortie(cote)[i]));
                }
            parts.push_back(crete);
            ecartes += t->prendre_ecartes();
        }
    }
};

// Une voix faite de tout : chaque type de filtre, chaque façon de lier les oscillateurs. Un fil porte la valeur dans le
// niveau d'un oscillateur, donc dans ses filtres : la note tenue se refait entendre.
ESSAI(garde_chaque_voix_repart) {
    const int filtres = reg::trouver(reg::id::filtre1_type)->nb_choix, modes = reg::trouver(reg::id::melange_mode)->nb_choix;
    for (int k = 0; k < std::max(filtres, modes); k++) {
        PisteSeule p(0);
        p.regler(reg::id::filtre1_type, k % filtres);
        p.regler(reg::id::filtre1_coupure, 500);
        p.regler(reg::id::filtre1_reso, 60);
        p.regler(reg::id::melange_mode, k % modes);
        p.regler(reg::id::osc2_actif, 1);
        p.fil(0, reg::source::molette, reg::id::melange_osc1, -20);
        p.evenement(Sorte::NoteJouee, 48, 100);
        p.rendre(200);
        VERIFIER(p.ecartes == 0);
        p.t->molette(reg::molette::modulation, PAS_UN_NOMBRE);
        p.rendre(200);
        const std::string qui = "la voix " + std::to_string(k);
        if (p.ecartes < 1 || p.ecartes > 8) echec(__FILE__, __LINE__, qui + " : " + std::to_string(p.ecartes) + " lots écartés");
        VERIFIER(p.t->prendre_pannes() == garde::INSTRUMENT);
        if (const int muet = silence(p.parts, 200); muet > BLOC) echec(__FILE__, __LINE__, qui + " se tait " + std::to_string(muet) + " trames");
        VERIFIER_PROCHE(20 * std::log10(moyenne(p.parts, 336, 400) / moyenne(p.parts, 136, 200)), 0, 4);
    }
}

// Une frappe : le fût en panne perd la sienne, les autres continuent, et il rejoue à la suivante.
ESSAI(garde_un_fut_repart) {
    PisteSeule p(PISTE_BATTERIE);
    for (int f = 0; f < 2; f++) {
        p.regler(reg::id::fut_couches, 1, f);
        p.regler(reg::id::fut_corps_declin, 900, f);
    }
    p.evenement(Sorte::Frappe, 0, 110, 0);
    p.rendre(40);
    p.evenement(Sorte::Frappe, 0, PAS_UN_NOMBRE, 1);
    p.rendre(40);
    VERIFIER(p.ecartes >= 1 && p.ecartes <= 2);
    VERIFIER(p.t->prendre_pannes() == garde::INSTRUMENT);
    VERIFIER(silence(p.parts, 0) <= TOUR);
    VERIFIER(p.t->instrument()->voix() == 1);
    p.evenement(Sorte::Frappe, 0, 110, 1);
    p.rendre(40);
    VERIFIER(p.t->instrument()->voix() == 2 && p.ecartes <= 2);
}

// Une molette. Celle du moteur s'arrête à la porte ; passée quand même dans la tranche, elle resterait dans son lisseur,
// dans le fil qu'elle mène et dans l'effet.
ESSAI(garde_une_molette_repart) {
    Contexte ctx;
    ctx.regler(48000);
    Ecoutes ecoutes;
    Tranche t(1, ctx, std::make_unique<Sinus>());
    auto effet = fabrique::effet(reg::code_module::reverbe);
    effet->preparer(ctx);
    t.table().sorte(0, reg::code_module::reverbe);
    t.chaine().emplacement(0).poser(effet.release(), reg::code_module::reverbe);
    t.reveiller();
    FilPose fils[FILS];
    fils[0] = {reg::source::molette, 0, reg::id::reverbe_melange};
    const std::uint8_t sortes[EMPLACEMENTS] = {reg::code_module::reverbe};
    t.fil(0).quantite = 50;
    t.brancher(compiler_grille(fils, 1, sortes));
    std::uint32_t ecartes = 0;
    for (int k = 0; k < 400; k++) {
        if (k == 100) {
            t.molette(reg::molette::hauteur, PAS_UN_NOMBRE);
            t.molette(reg::molette::modulation, PAS_UN_NOMBRE);
        }
        t.rendre(ctx, &ecoutes, true);
        for (int i = 0; i < TOUR; i++) VERIFIER(std::isfinite(t.sortie(0)[i]) && std::isfinite(t.sortie(1)[i]));
        ecartes += t.prendre_ecartes();
        if (k < 100) VERIFIER(ecartes == 0);
        if (k == 200) VERIFIER(ecartes >= 1 && ecartes < 8);
    }
    VERIFIER(ecartes < 8);
    // Et par la porte : rien n'entre.
    Orchestre o;
    o.tenir();
    for (std::uint8_t m = 0; m <= reg::molette::toucher; m++) VERIFIER(o.a.molette(0, m, PAS_UN_NOMBRE) == Atelier::Suite::fait);
    Evenement e;
    e.sorte = Sorte::NoteJouee;
    e.valeur = PAS_UN_NOMBRE;
    VERIFIER(o.a.jouer(e) == Atelier::Suite::hors_portee);
    o.rendre(100);
    VERIFIER(o.a.ecartes() == 0);
}

// Ce qui retombe en panne à chaque lot : rien n'en sort, le reste joue, et ce qui se vide ne le fait que dix fois par
// seconde (un effet à grands retards y passerait tout le temps du fil du son).
ESSAI(garde_une_panne_qui_dure_n_emporte_pas_le_reste) {
    const PoisonALaPlaceDuPli poison;
    Orchestre o;
    o.effet(2, 0, SORTE_DU_POISON);
    o.tenir();
    o.rendre(100);
    const std::size_t ici = o.son.size() / 2 / TOUR;
    valeur_lachee = PAS_UN_NOMBRE;
    for (int k = 0; k < 375; k++) {
        lacher = true;
        o.rendre(1);
    }
    VERIFIER(o.que_des_nombres());
    VERIFIER(o.a.ecartes() >= 375);
    for (int k = 0; k < TRANCHES; k++)
        if (k != 2 && k != RETOUR_ECHO && k != RETOUR_REVERBE) VERIFIER(silence(o.parts[static_cast<std::size_t>(k)], ici) == 0);
    // Elle finit : la piste revient.
    lacher = false;
    const std::size_t apres = o.son.size() / 2 / TOUR;
    o.rendre(100);
    VERIFIER(silence(o.parts[2], apres + 2) == 0);
}

// Une piste par fil : la même chose, au bit près.
ESSAI(garde_le_meme_son_avec_une_equipe) {
    const PoisonALaPlaceDuPli poison;
    std::vector<double> sons[2];
    for (const int fils : {0, 4}) {
        Atelier a(OptionsAtelier{48000, fils, 1, true, false});
        a.poser_effet(3, 0, SORTE_DU_POISON);
        a.poser_effet(3, 1, reg::code_module::echo);
        for (std::uint8_t t = 0; t < 4; t++) {
            Evenement e;
            e.sorte = Sorte::NoteJouee;
            e.tranche = t;
            e.note = static_cast<std::uint8_t>(50 + t);
            e.valeur = 100;
            a.jouer(e);
        }
        std::vector<double>& s = sons[fils == 0 ? 0 : 1];
        for (int k = 0; k < 200; k++) {
            if (k == 100) {
                valeur_lachee = PAS_UN_NOMBRE;
                lacher = true;
            }
            double g[TOUR], d[TOUR];
            a.rendre(g, d, TOUR);
            s.insert(s.end(), g, g + TOUR);
            s.insert(s.end(), d, d + TOUR);
        }
        VERIFIER(a.ecartes() >= 1);
    }
    VERIFIER(sons[0] == sons[1]);
}

BANC(garde_le_cout_d_un_lot) {
    double lot[LOT_MAX];
    for (int i = 0; i < LOT_MAX; i++) lot[i] = 0.1 * i;
    constexpr int FOIS = 20000000;
    int bons = 0;
    const double s = banc::calcul_s([&] {
        for (int k = 0; k < FOIS; k++) {
            lot[k & (LOT_MAX - 1)] = 0.001 * (k & 255);
            bons += garde::est_du_son(lot, LOT_MAX) ? 1 : 0;
        }
    });
    // Par lot : deux canaux jugés deux fois, et quatre envois ; cinq pistes ; deux retours ; le général, trois fois.
    const double par_lot = 5 * (4 + 4) + 2 * 4 + 6;
    std::printf("    un canal d'un lot : %.1f ns (%d) ; toutes les tranches : %.4f %% d'un cœur à 48 kHz\n", s / FOIS * 1e9, bons, 100 * s / FOIS * par_lot / (LOT_MAX / 48000.0));
}
