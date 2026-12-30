// TakoTakt Atelier : un kit sur n'importe quelle piste (S116), au séquenceur. Il joue ce que joue la batterie quand on lui
// dit la même chose, se coupe, s'écoute seul et suit sa piste dans les scènes ; ses fûts ne suivent que leur réglage ; ce
// que jouent les autres ne bouge pas ; et une piste qui change de sorte en jouant ne laisse rien derrière elle.
#include <algorithm>
#include <array>
#include <cstddef>
#include <cstdint>
#include <cstdio>
#include <set>
#include <string>
#include <utility>
#include <vector>

#include "essai.h"
#include "outils/rendre.h"
#include "sequence/outils_sequence.h"

using namespace atelier;
using namespace atelier::essais;
namespace id = reg::id;
namespace geste = reg::geste;

namespace {

constexpr int MORCEAU = 255;
constexpr std::array<int, 7> AUTRES = {0, 1, 2, 3, 8, 9, 10};
std::uint16_t scene_de(int tranche) { return static_cast<std::uint16_t>(id::scene_accords + cible_de_piste(tranche)); }

// Un motif de frappes au hasard, dit pareil à chacune de ces pistes ; « hasard » : avec ce que chaque voie tire pour elle.
void frapper_au_hasard(seq::Morceau& m, const std::vector<int>& pistes, std::uint32_t graine, bool hasard = false) {
    Suite s(graine);
    const auto dire = [&](int rang, std::uint16_t i, double v) {
        for (const int t : pistes) VERIFIER(m.regler(static_cast<std::uint8_t>(t), static_cast<std::uint16_t>(rang), i, v));
    };
    dire(0, id::motif_longueur, s.entre(3, 40));
    dire(0, id::motif_division, s.entre(0, 4));
    dire(0, id::motif_swing, s.une_sur(2) ? s.entre(50, 75) : 50);
    if (hasard) dire(0, id::motif_humain, s.entre(1, 100));
    for (int f = 0; f < FUTS; f++) {
        dire(f, id::fut_jeu_muet, s.une_sur(6) ? 1 : 0);
        for (int k = 0; k < 40; k++) {
            if (!s.une_sur(3)) continue;
            const int r = seq::rang_de_la_frappe(f, k);
            dire(r, id::frappe_actif, 1);
            dire(r, id::frappe_velocite, s.entre(1, 127));
            dire(r, id::frappe_roulement, s.une_sur(4) ? s.entre(2, 4) : 1);
            dire(r, id::frappe_elan, s.entre(-60, 60));
            dire(r, id::frappe_decalage, s.une_sur(4) ? s.entre(-40, 40) : 0);
            if (hasard) dire(r, id::frappe_chance, s.entre(0, 100));
            if (!s.une_sur(4)) continue;
            // Un réglage de son propre son, celui d'un autre fût, un effet que tous partagent.
            const double v = s.entre(40, 400);
            for (const int t : pistes) {
                const auto n = seq::numero_de_la_frappe(t, r);
                VERIFIER(m.verrouiller(static_cast<std::uint8_t>(t), n, static_cast<std::uint16_t>(f), id::fut_corps_accord, v));
                if (k % 2 == 0) VERIFIER(m.verrouiller(static_cast<std::uint8_t>(t), n, static_cast<std::uint16_t>((f + 3) % FUTS), id::fut_corps_fm, v / 8));
                if (k % 3 == 0) VERIFIER(m.verrouiller(static_cast<std::uint8_t>(t), n, 1, id::saturation_gain, v / 20));
            }
        }
    }
}

std::string dit(const Evt& x) {
    const Evenement& e = x.e;
    char c[140];
    std::snprintf(c, sizeof c, "%lld : %d, rang %d, id %d, valeur %.9g, fraction %.9g", static_cast<long long>(x.t), static_cast<int>(e.sorte), e.rang, e.id, e.valeur, e.fraction);
    return c;
}
std::vector<std::string> de_la_tranche(const std::vector<Evt>& evts, int tranche) {
    std::vector<std::string> v;
    for (const Evt& x : evts)
        if (x.e.sorte != Fait::Scene && x.e.sorte != Fait::Arret && x.e.tranche == tranche) v.push_back(dit(x));
    return v;
}
std::size_t compter(const std::vector<Evt>& evts, Fait sorte, int tranche, int rang = -1, std::int64_t depuis = 0) {
    return static_cast<std::size_t>(std::count_if(evts.begin(), evts.end(), [&](const Evt& x) {
        return x.t >= depuis && x.e.sorte == sorte && x.e.tranche == tranche && (rang < 0 || x.e.rang == rang);
    }));
}

}  // namespace

ESSAI(kits_les_voies_se_retrouvent) {
    // Celles d'avant à leur numéro, celles des kits après ; chacune a une tranche, un rang, et on y revient.
    std::set<std::pair<int, int>> vues;
    for (int v = 0; v < seq::VOIES; v++) {
        const int t = seq::piste_de(v);
        VERIFIER(est_piste(t));
        if (seq::est_un_fut(v)) VERIFIER(seq::voie_du_fut(t, seq::fut_de(v)) == v);
        else VERIFIER(seq::voie_de(t) == v && est_instrument(t));
        VERIFIER(vues.insert({t, seq::est_un_fut(v) ? seq::fut_de(v) : -1}).second);
    }
    VERIFIER(vues.size() == 7 + 8 * 8 && seq::voie_du_fut(4, 0) == 4 && seq::voie_du_fut(0, 0) == 15);
}

ESSAI(kits_un_de_plus_joue_ce_que_joue_la_batterie) {
    std::size_t frappes = 0;
    for (std::uint32_t graine = 1; graine <= 40; graine++) {
        Suite s(graine * 91);
        const int kit = AUTRES[graine % AUTRES.size()];
        Atelier a;
        regler(*a.morceau, MORCEAU, 0, id::morceau_tempo, s.entre(600, 1800) / 10.0);
        regler(*a.morceau, MORCEAU, 0, id::morceau_swing, s.entre(50, 70));
        regler(*a.morceau, MORCEAU, 0, id::morceau_nb_scenes, 3);
        for (int x = 0; x < 3; x++) {
            regler(*a.morceau, MORCEAU, x, id::scene_cycle, s.entre(1, 3));
            const double joue = s.une_sur(4) ? 0 : 1;
            regler(*a.morceau, MORCEAU, x, id::scene_batterie, joue);
            regler(*a.morceau, MORCEAU, x, scene_de(kit), joue);
        }
        regler(*a.morceau, kit, 0, id::piste_sorte, 1);
        frapper_au_hasard(*a.morceau, {4, kit}, graine);
        a.charger();
        if (graine % 2 == 0) a.s->lire(s.entre(0, 5));
        else a.s->lire_deroule(0, 0);
        for (int tour = 0; tour < 50; tour++) {
            const auto aux_deux = [&](std::uint16_t i, int rang, double v) {
                for (const int t : {4, kit}) regler(a, t, rang, i, v);
            };
            switch (s.entre(0, 8)) {
                case 0: aux_deux(id::motif_division, 0, s.entre(0, 4)); break;
                case 1: aux_deux(id::frappe_actif, s.entre(0, 511), s.entre(0, 1)); break;
                case 2: aux_deux(id::tranche_muet, 0, s.entre(0, 1)); break;
                case 3: aux_deux(id::tranche_solo, 0, s.une_sur(3) ? 1 : 0); break;
                // Un fût écouté seul, dans les deux kits : dans la boucle comme dans le déroulé.
                case 4: aux_deux(id::fut_jeu_solo, s.entre(0, 7), s.une_sur(3) ? 1 : 0); break;
                case 5:
                    a.s->basculer_a_la_mesure(cible_de_piste(4));
                    a.s->basculer_a_la_mesure(cible_de_piste(kit));
                    break;
                case 6: regler(a, MORCEAU, 0, id::morceau_tempo, s.entre(600, 1800) / 10.0); break;
                default: break;
            }
            a.jusqua(a.t + 9000, static_cast<std::uint32_t>(s.entre(1, 700)));
        }
        a.s->arreter();
        a.rendre(64);
        VERIFIER(a.en_ordre && a.s->oublies() == 0);
        const auto batterie = de_la_tranche(a.evts, 4), lui = de_la_tranche(a.evts, kit);
        frappes += batterie.size();
        VERIFIER(batterie.size() == lui.size());
        for (std::size_t i = 0; i < batterie.size() && i < lui.size(); i++)
            if (batterie[i] != lui[i]) {
                echec(__FILE__, __LINE__, "morceau " + std::to_string(graine) + ", piste " + std::to_string(kit) + " : « " + batterie[i] + " », et « " + lui[i] + " »");
                break;
            }
    }
    VERIFIER(frappes > 5000);
}

ESSAI(kits_un_de_plus_ne_change_rien_aux_autres) {
    // Le même morceau, avec ses hasards, sans kit de plus puis avec trois : les autres pistes jouent les mêmes événements.
    // Et deux kits qui tirent au hasard ne tirent pas la même chose.
    for (std::uint32_t graine = 1; graine <= 12; graine++) {
        std::vector<std::string> sans[2][2];
        for (const int kits : {0, 1}) {
            Atelier a;
            frapper_au_hasard(*a.morceau, {4}, graine, true);
            for (const int t : {2, 9}) {
                regler(*a.morceau, t, 0, id::motif_sens, 3);
                regler(*a.morceau, t, 0, id::motif_humain, 60);
                for (int k = 0; k < 16; k++) {
                    regler(*a.morceau, t, k, id::pas_actif, 1);
                    regler(*a.morceau, t, k, id::pas_chance, 60);
                }
            }
            if (kits != 0)
                for (const int t : {0, 3, 10}) {
                    regler(*a.morceau, t, 0, id::piste_sorte, 1);
                    frapper_au_hasard(*a.morceau, {t}, graine, true);
                }
            a.charger();
            a.s->lire(0);
            a.jusqua(48000 * 6, 300);
            sans[kits][0] = de_la_tranche(a.evts, 4);
            sans[kits][1] = de_la_tranche(a.evts, 9);
            if (kits != 0) VERIFIER(de_la_tranche(a.evts, 0) != de_la_tranche(a.evts, 10) && de_la_tranche(a.evts, 10) != sans[1][0]);
        }
        VERIFIER(!sans[0][0].empty() && !sans[0][1].empty() && sans[0][0] == sans[1][0] && sans[0][1] == sans[1][1]);
    }
}

// Une scène dit si le kit joue, rien de ses fûts : coupés, ils le restent d'une scène à l'autre, et ceux de la batterie ne
// les regardent pas.
ESSAI(kits_les_scenes_et_les_futs) {
    for (const int kit : {1, 8}) {
        Atelier a;
        regler(*a.morceau, kit, 0, id::piste_sorte, 1);
        for (const int t : {4, kit})
            for (int f = 0; f < 3; f++)
                for (int k = 0; k < 16; k += 4) regler(*a.morceau, t, f * 64 + k, id::frappe_actif, 1);
        regler(*a.morceau, MORCEAU, 0, id::morceau_nb_scenes, 3);
        for (int x = 0; x < 3; x++) regler(*a.morceau, MORCEAU, x, id::scene_cycle, 1);
        regler(*a.morceau, MORCEAU, 1, id::scene_fut1, 0);          // la batterie sans son kick
        regler(*a.morceau, MORCEAU, 2, scene_de(kit), 0);           // la troisième, sans le kit
        regler(*a.morceau, kit, 1, id::fut_jeu_muet, 1);            // sa caisse coupée
        a.charger();
        a.s->lire_deroule(0, 0);
        const std::int64_t mesure = 96000;
        a.jusqua(3 * mesure + 100, 256);
        for (int x = 0; x < 3; x++) {
            const auto dans = [&](int t, int f) {
                return std::count_if(a.evts.begin(), a.evts.end(), [&](const Evt& e) { return e.e.sorte == Fait::Frappe && e.e.tranche == t && e.e.rang == f && e.t / mesure == x; });
            };
            VERIFIER(dans(4, 0) == (x == 1 ? 0 : 4) && dans(4, 1) == 4 && dans(4, 2) == 4);
            VERIFIER(dans(kit, 0) == (x == 2 ? 0 : 4) && dans(kit, 1) == 0 && dans(kit, 2) == (x == 2 ? 0 : 4));
        }
        // Un fût du kit écouté seul fait taire tout le reste, la batterie comprise ; une piste isolée, le kit.
        a.evts.clear();
        a.t = 0;
        a.s->lire(0);
        regler(a, kit, 1, id::fut_jeu_solo, 1);
        a.jusqua(mesure, 256);
        VERIFIER(compter(a.evts, Fait::Frappe, kit, 1) == 4 && compter(a.evts, Fait::Frappe, kit) == 4 && compter(a.evts, Fait::Frappe, 4) == 0);
        regler(a, kit, 1, id::fut_jeu_solo, 0);
        regler(a, 4, 0, id::tranche_solo, 1);
        a.evts.clear();
        a.jusqua(2 * mesure, 256);
        VERIFIER(compter(a.evts, Fait::Frappe, kit) == 0 && compter(a.evts, Fait::Frappe, 4) == 12);
        // Ces fûts isolés ne comptent que si la piste est un kit.
        regler(a, 4, 0, id::tranche_solo, 0);
        regler(a, kit, 1, id::fut_jeu_solo, 1);
        regler(a, kit, 0, id::piste_sorte, 0);
        a.evts.clear();
        a.jusqua(3 * mesure, 256);
        VERIFIER(compter(a.evts, Fait::Frappe, 4) == 12);
    }
}

// Break tait le kick de tous les kits ; Roulement fait rouler la caisse de la batterie, et d'elle seule.
ESSAI(kits_le_break_et_le_roulement) {
    Atelier a;
    regler(*a.morceau, 9, 0, id::piste_sorte, 1);
    regler(*a.morceau, 1, 0, id::piste_sorte, 1);       // même sur la piste de la basse
    for (const int t : {4, 9, 1})
        for (int f = 0; f < 2; f++)
            for (int k = 0; k < 16; k += 4) regler(*a.morceau, t, f * 64 + k, id::frappe_actif, 1);
    a.charger();
    a.s->lire(0);
    a.jusqua(100, 100);
    a.s->doser(geste::break_, 0.5);
    a.evts.clear();
    a.jusqua(96000, 256);
    for (const int t : {4, 9, 1}) VERIFIER(compter(a.evts, Fait::Frappe, t, 0) == 0 && compter(a.evts, Fait::Frappe, t, 1) == 3);
    a.s->doser(geste::break_, 0);
    a.s->doser(geste::roulement, 0.5);
    a.evts.clear();
    a.jusqua(192000, 256);
    VERIFIER(compter(a.evts, Fait::Frappe, 4, 1) == 16);
    for (const int t : {9, 1}) VERIFIER(compter(a.evts, Fait::Frappe, t, 0) == 4 && compter(a.evts, Fait::Frappe, t, 1) == 4);
}

ESSAI(kits_changer_de_sorte_en_lisant) {
    // Une note tenue seize pas, sous un verrou, et les frappes qu'aurait la même piste si elle était un kit.
    for (const int t : {0, 10}) {
        Atelier a;
        regler(*a.morceau, t, 0, id::motif_sens, 5);
        regler(*a.morceau, t, 0, id::motif_suit, 0);
        for (int k = 0; k < 16; k += 4) {
            regler(*a.morceau, t, k, id::pas_actif, 1);
            regler(*a.morceau, t, k, id::pas_note, 50 + k);
            regler(*a.morceau, t, k, id::pas_duree, 16);
            VERIFIER(a.morceau->verrouiller(static_cast<std::uint8_t>(t), static_cast<std::uint16_t>(k), 0, id::filtre1_coupure, 500 + k));
            regler(*a.morceau, t, 64 + k, id::frappe_actif, 1);
            VERIFIER(a.morceau->verrouiller(static_cast<std::uint8_t>(t), seq::numero_de_la_frappe(t, 64 + k), 1, id::fut_corps_accord, 200 + k));
        }
        // Une tranche porte les deux rangées : ce qu'on dit de l'une ne se voit pas dans l'autre, et un seul joue.
        VERIFIER(a.morceau->pas[static_cast<std::size_t>(seq::voie_de(t))][1].actif == false && a.morceau->pas[static_cast<std::size_t>(seq::voie_du_fut(t, 0))][0].actif == false);
        a.charger();
        a.s->lire(0);
        a.jusqua(50000, 333);
        VERIFIER(compter(a.evts, Fait::NoteJouee, t) == 3 && compter(a.evts, Fait::NoteRelachee, t) == 0 && compter(a.evts, Fait::Frappe, t) == 0);
        const std::int64_t ici = a.t;
        regler(a, t, 0, id::piste_sorte, 1);
        a.jusqua(ici + 1, 1);
        // À l'échantillon même : les trois notes finissent, le verrou est rendu.
        VERIFIER(compter(a.evts, Fait::NoteRelachee, t, -1, ici) == 3 && compter(a.evts, Fait::ReglageRendu, t, -1, ici) == 1);
        a.jusqua(96000 + ici, 333);
        VERIFIER(compter(a.evts, Fait::NoteJouee, t, -1, ici) == 0 && compter(a.evts, Fait::Frappe, t, 1, ici) == 4 && compter(a.evts, Fait::Reglage, t, 1, ici) == 4);
        const std::int64_t la = a.t;
        regler(a, t, 0, id::piste_sorte, 0);
        regler(a, t, 0, id::piste_sorte, 0);        // redit : rien de plus
        a.jusqua(96000 + la, 333);
        VERIFIER(compter(a.evts, Fait::Frappe, t, -1, la) == 0 && compter(a.evts, Fait::NoteJouee, t, -1, la) == 4);
        a.s->arreter();
        a.rendre(64);
        // Tout ce qui est parti a fini.
        VERIFIER(compter(a.evts, Fait::NoteJouee, t) == compter(a.evts, Fait::NoteRelachee, t));
        VERIFIER(compter(a.evts, Fait::ReglageRendu, t) > 0 && a.s->oublies() == 0);
    }
}

// Ce que dure un tour du morceau compte les frappes d'un kit de plus, celles qu'on entend.
ESSAI(kits_le_tour_du_morceau) {
    seq::Morceau* m = new seq::Morceau();
    regler(*m, MORCEAU, 0, id::morceau_nb_accords, 1);
    const auto tour = [&] { return outils::tour_du_morceau(*m, seq::TOUTES & ~static_cast<std::uint32_t>(m->muets)); };
    VERIFIER(tour() == 1);
    regler(*m, 9, 0, id::motif_longueur, 48);
    regler(*m, 9, 2 * 64 + 40, id::frappe_actif, 1);
    VERIFIER(tour() == 1);                          // elle n'est pas un kit : ces frappes ne jouent pas
    regler(*m, 9, 0, id::piste_sorte, 1);
    VERIFIER(tour() == 3);
    regler(*m, 9, 2, id::fut_jeu_muet, 1);
    VERIFIER(tour() == 1);
    regler(*m, 9, 2, id::fut_jeu_solo, 1);
    VERIFIER(tour() == 3);
    delete m;
}
