// TakoTakt Atelier : les trois pistes de plus au séquenceur (S102). Elles jouent ce que jouent les quatre premières
// quand on leur dit la même chose, se coupent, s'écoutent seules et suivent les scènes comme elles ; et ce que jouaient
// les cinq premières ne bouge pas.
#include <cstddef>
#include <cstdint>
#include <cstdio>
#include <utility>
#include <string>
#include <vector>

#include "essai.h"
#include "sequence/outils_sequence.h"

using namespace atelier;
using namespace atelier::essais;
namespace id = reg::id;

namespace {

constexpr int MORCEAU = 255;

double au_hasard(const reg::Reglage& r, Suite& s) { return r.min + (r.max - r.min) * s.entre(0, 100) / 100.0; }

// Un morceau au hasard sur les cinq premières pistes, dont trois ont leur double parmi les trois de plus (0 et 8, 1 et 9,
// 2 et 10) : mêmes motifs, mêmes pas, mêmes verrous, mêmes scènes. « hasard » : avec ce que chaque voie tire pour elle
// (chances, humain, arpège au hasard) ; alors les doubles ne sont plus pareils.
void doubler(seq::Morceau& m, std::uint32_t graine, bool hasard, bool doubles = true) {
    Suite s(graine);
    const auto dire = [&](int t, int rang, std::uint16_t i, double v) {
        regler(m, t, rang, i, v);
        if (doubles && t < 3) regler(m, t + PISTE_DE_PLUS, rang, i, v);
    };
    regler(m, MORCEAU, 0, id::morceau_tempo, s.entre(600, 1800) / 10.0);
    regler(m, MORCEAU, 0, id::morceau_swing, s.entre(50, 70));
    regler(m, MORCEAU, 0, id::morceau_nb_accords, s.entre(1, 5));
    regler(m, MORCEAU, 0, id::morceau_nb_scenes, 4);
    for (int a = 0; a < 5; a++) {
        regler(m, MORCEAU, a, id::accord_fondamentale, s.entre(0, 11));
        regler(m, MORCEAU, a, id::accord_qualite, s.entre(0, 8));
        regler(m, MORCEAU, a, id::accord_duree, s.entre(1, 6));
    }
    for (int x = 0; x < 4; x++) {
        regler(m, MORCEAU, x, id::scene_cycle, s.entre(1, 3));
        for (std::uint16_t c = 0; c < CIBLE_DE_PLUS; c++) {
            const double joue = s.une_sur(4) ? 0 : 1;
            regler(m, MORCEAU, x, static_cast<std::uint16_t>(id::scene_accords + c), joue);
            if (doubles && c < 3) regler(m, MORCEAU, x, static_cast<std::uint16_t>(id::scene_piste6 + c), joue);
        }
    }
    for (int t = 0; t < 4; t++) {
        int sens = s.entre(0, 5);
        if (!hasard && sens == static_cast<int>(seq::Sens::hasard)) sens = 0;
        dire(t, 0, id::motif_sens, sens);
        dire(t, 0, id::motif_octaves, s.entre(1, 3));
        dire(t, 0, id::motif_longueur, s.entre(3, 40));
        dire(t, 0, id::motif_division, s.entre(0, 4));
        dire(t, 0, id::motif_suit, s.entre(0, 1));
        dire(t, 0, id::motif_transposition, s.entre(-5, 5));
        dire(t, 0, id::motif_egrenage, s.une_sur(3) ? s.entre(1, 80) : 0);
        if (hasard) dire(t, 0, id::motif_humain, s.entre(0, 100));
        for (int k = 0; k < 40; k++) {
            if (s.une_sur(2)) continue;
            dire(t, k, id::pas_actif, 1);
            dire(t, k, id::pas_note, s.entre(40, 80));
            dire(t, k, id::pas_degre, s.entre(0, 5));
            dire(t, k, id::pas_velocite, s.entre(1, 127));
            dire(t, k, id::pas_duree, s.entre(1, 6));
            dire(t, k, id::pas_roulement, s.une_sur(4) ? s.entre(2, 4) : 1);
            dire(t, k, id::pas_elan, s.entre(-60, 60));
            dire(t, k, id::pas_decalage, s.une_sur(4) ? s.entre(-40, 40) : 0);
            dire(t, k, id::pas_glisse, s.une_sur(4) ? 1 : 0);
            if (hasard) dire(t, k, id::pas_chance, s.entre(0, 100));
            if (!s.une_sur(4)) continue;
            const double v = au_hasard(*reg::trouver(id::filtre1_coupure), s);
            m.verrouiller(static_cast<std::uint8_t>(t), static_cast<std::uint16_t>(k), 0, id::filtre1_coupure, v);
            if (doubles && t < 3) m.verrouiller(static_cast<std::uint8_t>(t + PISTE_DE_PLUS), static_cast<std::uint16_t>(k), 0, id::filtre1_coupure, v);
        }
    }
    for (int k = 0; k < 512; k++)
        if (s.une_sur(3)) regler(m, seq::BATTERIE, k, id::frappe_actif, 1);
}

std::string dit(const Evt& x, int tranche) {
    const Evenement& e = x.e;
    char c[160];
    std::snprintf(c, sizeof c, "%lld : %d, tranche %d, note %d, rang %d, id %d, valeur %.9g, glisse %d, fraction %.9g", static_cast<long long>(x.t),
                  static_cast<int>(e.sorte), tranche, e.note, e.rang, e.id, e.valeur, e.glisse, e.fraction);
    return c;
}

// Ce que ces événements disent d'une tranche, sous le numéro « nom ».
std::vector<std::string> de_la_tranche(const std::vector<Evt>& evts, int tranche, int nom) {
    std::vector<std::string> v;
    for (const Evt& x : evts)
        if (x.e.sorte != Fait::Scene && x.e.sorte != Fait::Arret && x.e.tranche == tranche) v.push_back(dit(x, nom));
    return v;
}

}  // namespace

ESSAI(pistes_une_de_plus_joue_ce_que_joue_une_des_quatre) {
    std::size_t notes = 0;
    for (std::uint32_t graine = 1; graine <= 40; graine++) {
        Suite s(graine * 77);
        Atelier a;
        doubler(*a.morceau, graine, false);
        a.charger();
        if (graine % 2 == 0) a.s->lire(s.entre(0, 5));
        else a.s->lire_deroule(0, 0);
        // En jouant : des scènes, une division, des pas, des coupures, l'écoute seule. À l'une comme à l'autre.
        for (int tour = 0; tour < 60; tour++) {
            const int t = s.entre(0, 2);
            const auto aux_deux = [&](std::uint16_t i, int rang, double v) {
                regler(a, t, rang, i, v);
                regler(a, t + PISTE_DE_PLUS, rang, i, v);
            };
            switch (s.entre(0, 9)) {
                case 0: aux_deux(id::motif_division, 0, s.entre(0, 4)); break;
                case 1: aux_deux(id::pas_actif, s.entre(0, 30), s.entre(0, 1)); break;
                case 2: aux_deux(id::tranche_muet, 0, s.entre(0, 1)); break;
                case 3: aux_deux(id::tranche_solo, 0, s.une_sur(3) ? 1 : 0); break;
                case 4: a.s->lancer_scene(s.entre(0, 3)); break;
                case 5: {
                    a.s->basculer_a_la_mesure(cible_de_piste(t));
                    a.s->basculer_a_la_mesure(cible_de_piste(t + PISTE_DE_PLUS));
                    break;
                }
                case 6: regler(a, MORCEAU, 0, id::morceau_tempo, s.entre(600, 1800) / 10.0); break;
                default: break;
            }
            a.jusqua(a.t + 9000, static_cast<std::uint32_t>(s.entre(1, 700)));
        }
        a.s->arreter();
        a.rendre(64);
        VERIFIER(a.en_ordre && a.s->oublies() == 0);
        for (int t = 0; t < 3; t++) {
            const auto elle = de_la_tranche(a.evts, t, t), double_ = de_la_tranche(a.evts, t + PISTE_DE_PLUS, t);
            notes += elle.size();
            VERIFIER(elle.size() == double_.size());
            for (std::size_t i = 0; i < elle.size() && i < double_.size(); i++)
                if (elle[i] != double_[i]) {
                    echec(__FILE__, __LINE__, "morceau " + std::to_string(graine) + " : « " + elle[i] + " », et son double « " + double_[i] + " »");
                    break;
                }
        }
    }
    VERIFIER(notes > 5000);
}

ESSAI(pistes_de_plus_ne_changent_rien_aux_cinq_premieres) {
    // Le même morceau avec et sans elles, hasard compris : ce que jouent les cinq premières est le même, un par un.
    std::size_t notes = 0;
    for (std::uint32_t graine = 1; graine <= 20; graine++) {
        std::vector<std::string> joues[2];
        for (int k = 0; k < 2; k++) {
            Atelier a;
            doubler(*a.morceau, graine, true, k == 1);
            a.charger();
            a.s->lire_deroule(0, 0);
            a.jusqua(48000 * 12, 512);
            a.s->arreter();
            a.rendre(64);
            for (int t = 0; t <= seq::BATTERIE; t++)
                for (std::string& e : de_la_tranche(a.evts, t, t)) joues[k].push_back(std::move(e));
            if (k == 1) VERIFIER(!de_la_tranche(a.evts, 8, 8).empty() || graine > 3);
        }
        VERIFIER(joues[0] == joues[1]);
        notes += joues[0].size();
    }
    VERIFIER(notes > 5000);
}

ESSAI(pistes_de_plus_les_masques) {
    // Un bit par cible, dans l'ordre de scene.* : une coupure, une écoute seule, une scène touchent la piste qu'il faut.
    for (const int t : LES_PISTES) {
        Atelier a;
        for (const int p : LES_PISTES) regler(*a.morceau, p, 0, p == seq::BATTERIE ? id::frappe_actif : id::pas_actif, 1);
        regler(*a.morceau, MORCEAU, 0, id::morceau_nb_scenes, 2);
        regler(*a.morceau, MORCEAU, 1, static_cast<std::uint16_t>(id::scene_accords + cible_de_piste(t)), 0);
        a.charger();
        const auto jouees = [&a](bool deroule, int scene) {
            a.evts.clear();
            if (deroule) a.s->lire_deroule(scene, 0);
            else a.s->lire(0);
            a.rendre(64);
            a.s->arreter();
            a.rendre(64);
            std::uint32_t quelles = 0;
            for (const Evt& x : a.evts)
                if (x.e.sorte == Fait::NoteJouee || x.e.sorte == Fait::Frappe) quelles |= 1u << cible_de_piste(x.e.tranche);
            return quelles;
        };
        std::uint32_t toutes = 0;
        for (const int p : LES_PISTES) toutes |= 1u << cible_de_piste(p);
        const std::uint32_t elle = 1u << cible_de_piste(t);
        VERIFIER(jouees(false, 0) == toutes);
        regler(a, t, 0, id::tranche_muet, 1);
        VERIFIER(jouees(false, 0) == (toutes & ~elle) && a.s->jouent() == static_cast<std::uint16_t>(seq::TOUTES & ~elle));
        regler(a, t, 0, id::tranche_solo, 1);
        VERIFIER(jouees(false, 0) == elle);
        regler(a, t, 0, id::tranche_solo, 0);
        regler(a, t, 0, id::tranche_muet, 0);
        VERIFIER(jouees(true, 1) == (toutes & ~elle));
        VERIFIER(jouees(true, 0) == toutes);
        a.s->lancer_scene(1);
        VERIFIER(a.s->jouent() == static_cast<std::uint16_t>(seq::TOUTES & ~elle));
    }
}
