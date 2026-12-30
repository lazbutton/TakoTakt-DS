// TakoTakt Atelier : les conditions d'un pas (S721). Un morceau dont des pas n'ont pas lieu à chaque tour joue ce que joue le
// même, ses tours écrits à la main l'un derrière l'autre : événement par événement, chances, décalages et verrous compris.
#include <algorithm>
#include <tuple>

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
            regler(*x->morceau, MORCEAU, 0, id::morceau_nb_scenes, 2);
            for (int c = 0; c < 2; c++) regler(*x->morceau, MORCEAU, c, id::scene_cycle, 4);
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
                const int longueur = kit && s.une_sur(2) ? 8 << s.entre(0, 3) : commune, base = f * seq::PAS;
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
        // Au même échantillon, l'ordre ne compte pas ici : trois événements du dernier morceau y sortent autrement rangés.
        for (Atelier* x : {&a, &main})
            std::sort(x->evts.begin(), x->evts.end(), [](const Evt& p, const Evt& q) {
                return std::tuple(p.t, p.e.sorte, p.e.tranche, p.e.rang, p.e.note, p.e.valeur) < std::tuple(q.t, q.e.sorte, q.e.tranche, q.e.rang, q.e.note, q.e.valeur);
            });
        for (std::size_t i = 0; i < std::min(a.evts.size(), main.evts.size()); i++) {
            const Evt &x = a.evts[i], &y = main.evts[i];
            VERIFIER(x.t == y.t && x.e.sorte == y.e.sorte && x.e.tranche == y.e.tranche && x.e.note == y.e.note && x.e.rang == y.e.rang && x.e.valeur == y.e.valeur);
        }
        evenements += a.evts.size();
    }
    VERIFIER(evenements > 5000 && tus > 1000);
}
