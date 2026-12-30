// TakoTakt Atelier : les conditions d'un pas (S721). Un morceau dont des pas n'ont pas lieu à chaque tour joue ce que joue le
// même, ses tours écrits à la main l'un derrière l'autre : événement par événement, chances, décalages et verrous compris.
#include <algorithm>
#include <memory>
#include <vector>

#include "essai.h"
#include "sequence/outils_sequence.h"

using namespace atelier;
using namespace atelier::essais;
namespace id = reg::id;

namespace {

constexpr int MORCEAU = 255, BASSE = 1, KIT = 4;

// Ce que dit la condition, comptée ici sans rien de moteur/src : le tour, sur combien de tours de la scène.
bool a_lieu(int condition, int tour, int tours) {
    if (condition == 0) return true;
    if (condition <= 3) return condition == 1 ? tour == 0 : (condition == 2 ? tour > 0 : tour == tours - 1);
    if (condition <= 5) return condition == 5;     // aucun fill ne joue
    int reste = condition - 6;
    for (const int sur : {2, 3, 4, 8}) {
        if (reste < sur) return tour % sur == reste;
        reste -= sur;
    }
    return false;
}

}  // namespace

ESSAI(sequence_conditions_quarante_morceaux_comme_ecrits_a_la_main) {
    std::size_t evenements = 0, tus = 0;
    for (std::uint32_t graine = 1; graine <= 40; graine++) {
        Suite s(graine);
        Atelier a, main;
        for (Atelier* x : {&a, &main}) {
            // La troisième scène commence à peine. Sans elle, un pas en avance d'après la fin, que rien ne joue, ne serait pas au
            // même tour des deux côtés, et l'instant où se décident les derniers pas en dépend.
            regler(*x->morceau, MORCEAU, 0, id::morceau_nb_scenes, 3);
            for (int c = 0; c < 3; c++) regler(*x->morceau, MORCEAU, c, id::scene_cycle, 4);
        }
        const double tempo = s.entre(60, 240), swing = s.entre(50, 75);
        for (Atelier* x : {&a, &main}) {
            regler(*x->morceau, MORCEAU, 0, id::morceau_tempo, tempo);
            regler(*x->morceau, MORCEAU, 0, id::morceau_swing, swing);
        }
        for (const int t : {BASSE, KIT}) {
            const bool kit = t == KIT;
            const int commune = 8 << s.entre(0, 2), sens = s.entre(0, 5);
            for (Atelier* x : {&a, &main}) regler(*x->morceau, t, 0, id::motif_sens, sens);
            regler(*a.morceau, t, 0, id::motif_longueur, commune);
            regler(*main.morceau, t, 0, id::motif_longueur, 64);
            for (int f = 0; f < (kit ? FUTS : 1); f++) {
                const int longueur = kit && s.une_sur(2) ? 8 << s.entre(0, 3) : commune, base = f * 64;
                if (kit) regler(*a.morceau, t, f, id::fut_jeu_longueur, longueur);
                for (int i = 0; i < longueur; i++) {
                    if (s.une_sur(3)) continue;
                    const int condition = s.entre(0, 22) == 4 ? 0 : s.entre(0, 22), v = s.entre(1, 127), chance = s.une_sur(3) ? s.entre(20, 100) : 100;
                    const int fois = s.une_sur(3) ? s.entre(2, 8) : 1, ms = s.une_sur(3) ? s.entre(-125, 125) : 0, coupure = s.une_sur(3) ? s.entre(1, 20) : 0;
                    const auto poser = [&](seq::Morceau& m, int rang, int cond) {
                        regler(m, t, rang, kit ? id::frappe_actif : id::pas_actif, 1);
                        regler(m, t, rang, kit ? id::frappe_velocite : id::pas_velocite, v);
                        regler(m, t, rang, kit ? id::frappe_chance : id::pas_chance, chance);
                        regler(m, t, rang, kit ? id::frappe_roulement : id::pas_roulement, fois);
                        regler(m, t, rang, kit ? id::frappe_decalage : id::pas_decalage, ms);
                        regler(m, t, rang, kit ? id::frappe_condition : id::pas_condition, cond);
                        if (!kit) regler(m, t, rang, id::pas_glisse, ms > 60);
                        const auto n = kit ? seq::numero_de_la_frappe(t, rang) : static_cast<std::uint16_t>(rang);
                        if (coupure > 0) VERIFIER(m.verrouiller(static_cast<std::uint8_t>(t), n, 1, id::saturation_gain, coupure));
                    };
                    poser(*a.morceau, base + i, condition);
                    for (int k = i; k < 64; k += longueur) {
                        if (a_lieu(condition, k / longueur, 64 / longueur)) poser(*main.morceau, base + k, 0);
                        else tus++;
                    }
                }
            }
        }
        for (Atelier* x : {&a, &main}) {
            x->charger();
            x->s->lire_deroule(0, 0);
            x->jusqua(static_cast<std::int64_t>(8 * 4 * 60 / tempo * 48000) + 4800, 256);
        }
        VERIFIER(a.evts.size() == main.evts.size());
        for (std::size_t i = 0; i < std::min(a.evts.size(), main.evts.size()); i++) {
            const Evt &x = a.evts[i], &y = main.evts[i];
            VERIFIER(x.t == y.t && x.e.sorte == y.e.sorte && x.e.tranche == y.e.tranche && x.e.note == y.e.note && x.e.rang == y.e.rang && x.e.valeur == y.e.valeur);
        }
        evenements += a.evts.size();
    }
    VERIFIER(evenements > 5000 && tus > 1000);
}

// ---- Les fills, et une scène lancée à la main.

namespace {

// Les pas de la frappe « rang » du kit, comptés en doubles croches depuis le départ, à 120 (6 000 échantillons).
std::vector<int> pas_de_la_frappe(const Atelier& a, int rang) {
    std::vector<int> v;
    for (const Evt& x : a.evts)
        if (x.e.sorte == Fait::Frappe && x.e.tranche == KIT && x.e.rang == rang) v.push_back(static_cast<int>((x.t + 1500) / 6000));
    return v;
}
void frappe(seq::Morceau& m, int fut, int pas, int condition, double ms = 0) {
    regler(m, KIT, seq::rang_de_la_frappe(fut, pas), id::frappe_actif, 1);
    regler(m, KIT, seq::rang_de_la_frappe(fut, pas), id::frappe_condition, condition);
    regler(m, KIT, seq::rang_de_la_frappe(fut, pas), id::frappe_decalage, ms);
}
constexpr int DERNIER = 3, FILL = 4, HORS_FILL = 5;

}  // namespace

ESSAI(sequence_conditions_fill_et_no_fill) {
    const auto partie = [](bool seul, bool ecrit) {
        auto a = std::make_unique<Atelier>();
        if (seul) regler(*a->morceau, KIT, 0, id::motif_relance, 1);       // toutes les quatre mesures
        if (ecrit) frappe(*a->morceau, 0, 12, FILL);
        frappe(*a->morceau, 1, 12, HORS_FILL);
        // La basse suit le fill de la batterie.
        regler(*a->morceau, BASSE, 12, id::pas_actif, 1);
        regler(*a->morceau, BASSE, 12, id::pas_condition, FILL);
        a->charger();
        a->s->lire(0);
        return a;
    };
    const auto basses = [](const Atelier& a) { return std::count_if(a.evts.begin(), a.evts.end(), [](const Evt& x) { return x.e.sorte == Fait::NoteJouee && x.e.tranche == BASSE; }); };
    // Celui qui vient seul, à la quatrième mesure : ce qui est écrit, et rien des fills tout faits.
    auto a = partie(true, true);
    a->jusqua(8 * 96000, 64);
    VERIFIER((pas_de_la_frappe(*a, 0) == std::vector<int>{60, 124} && pas_de_la_frappe(*a, 1) == std::vector<int>{12, 28, 44, 76, 92, 108}));
    VERIFIER(basses(*a) == 2);
    // Sans pas « Fill », le tout fait joue : bien plus de frappes.
    a = partie(true, false);
    a->jusqua(4 * 96000, 64);
    VERIFIER(pas_de_la_frappe(*a, 0).size() + pas_de_la_frappe(*a, 1).size() > 8);
    // Celui qu'on tient, dans la deuxième mesure seulement.
    a = partie(false, true);
    a->jusqua(96000, 64);
    a->s->doser(reg::geste::relance, 0.25);
    a->jusqua(2 * 96000 - 640, 64);
    VERIFIER(a->s->place().fills != 0);
    a->s->doser(reg::geste::relance, 0);
    a->jusqua(4 * 96000, 64);
    VERIFIER((pas_de_la_frappe(*a, 0) == std::vector<int>{28} && pas_de_la_frappe(*a, 1) == std::vector<int>{12, 44, 60}) && basses(*a) == 1);
    VERIFIER(a->s->place().fills == 0);
}

ESSAI(sequence_conditions_last_et_un_pas_retenu) {
    // Dans la boucle, « Last » se tait tant qu'aucune scène n'attend ; lancée à la main, c'est le tour d'avant son départ.
    Atelier a;
    regler(*a.morceau, MORCEAU, 0, id::morceau_nb_scenes, 2);
    frappe(*a.morceau, 0, 4, DERNIER);
    frappe(*a.morceau, 1, 0, 1, 100);       // First, retenu de 100 ms après le premier temps
    a.charger();
    a.s->lire(0);
    a.jusqua(2 * 96000 + 3000, 64);
    VERIFIER(pas_de_la_frappe(a, 0).empty() && a.s->place().jusqua == seq::Place::FIN_INCONNUE);
    a.s->lancer_scene(1);
    a.rendre(64);
    VERIFIER(a.s->place().depuis == 0 && a.s->place().jusqua == 3);
    a.jusqua(5 * 96000, 64);
    VERIFIER((pas_de_la_frappe(a, 0) == std::vector<int>{36}));
    // La nouvelle scène recompte : son premier pas, retenu, joue une fois au départ et une fois à son arrivée.
    std::vector<std::int64_t> t;
    for (const Evt& x : a.evts)
        if (x.e.sorte == Fait::Frappe && x.e.rang == 1) t.push_back(x.t);
    VERIFIER((t == std::vector<std::int64_t>{4800, 3 * 96000 + 4800}) && a.s->place().depuis == 3);
    // Le dernier pas de la scène d'avant, retenu jusqu'après le changement, est encore à elle : son dernier tour.
    Atelier b;
    regler(*b.morceau, MORCEAU, 0, id::morceau_nb_scenes, 2);
    for (int c = 0; c < 2; c++) regler(*b.morceau, MORCEAU, c, id::scene_cycle, 2);
    frappe(*b.morceau, 0, 15, DERNIER, 125);        // 6 000 échantillons : pile sur la barre d'après
    frappe(*b.morceau, 1, 15, 1, 125);
    b.charger();
    b.s->lire_deroule(0, 0);
    b.jusqua(4 * 96000 - 64, 64);
    VERIFIER((pas_de_la_frappe(b, 0) == std::vector<int>{32} && pas_de_la_frappe(b, 1) == std::vector<int>{16, 48}));
}
