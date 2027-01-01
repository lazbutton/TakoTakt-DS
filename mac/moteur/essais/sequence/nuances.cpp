// TakoTakt Atelier : ce qui fait qu'un pas n'est pas carré. Une note plus courte que son pas (pas.part), un fût en retard sur les
// autres (fut_jeu.decalage). Tout se mesure à l'échantillon, sur ce que dit le séquenceur ; un morceau qui n'en dit rien joue les
// mêmes événements qu'avant.
#include <algorithm>
#include <cmath>
#include <cstdlib>
#include <memory>
#include <vector>

#include "essai.h"
#include "sequence/outils_sequence.h"

using namespace atelier;
using namespace atelier::essais;
namespace id = reg::id;

namespace {

constexpr int MORCEAU = 255, MELODIE = 3;
constexpr double PAS = 6000;            // une double croche à 120, en échantillons

struct Note {
    std::int64_t debut = 0, fin = -1;
    int note = 0;
    std::int64_t dure() const { return fin - debut; }
};
std::vector<Note> notes_de(const Atelier& a, int tranche) {
    std::vector<Note> v;
    for (const Evt& x : a.evts) {
        if (x.e.tranche != tranche) continue;
        if (x.e.sorte == Fait::NoteJouee) v.push_back({x.t, -1, x.e.note});
        if (x.e.sorte != Fait::NoteRelachee) continue;
        for (Note& n : v)
            if (n.fin < 0 && n.note == x.e.note) {
                n.fin = x.t;
                break;
            }
    }
    return v;
}
void pas(seq::Morceau& m, int tranche, int k, int note, int duree, double part) {
    regler(m, tranche, k, id::pas_actif, 1);
    regler(m, tranche, k, id::pas_note, note);
    regler(m, tranche, k, id::pas_duree, duree);
    regler(m, tranche, k, id::pas_part, part);
}
// Une mélodie qui joue ses pas tels quels, sans accords.
std::unique_ptr<Atelier> melodie() {
    auto a = std::make_unique<Atelier>();
    regler(*a->morceau, MORCEAU, 0, id::morceau_tempo, 120);
    regler(*a->morceau, MELODIE, 0, id::motif_suit, 0);
    regler(*a->morceau, MELODIE, 0, id::motif_sens, 5);
    return a;
}
void jouer(Atelier& a, int mesures = 1) {
    a.charger();
    a.s->lire(0);
    a.jusqua(mesures * 96000, 64);
}
bool memes(const std::vector<Evt>& a, const std::vector<Evt>& b) {
    return a.size() == b.size() && std::equal(a.begin(), a.end(), b.begin(), [](const Evt& x, const Evt& y) {
        return x.t == y.t && x.e.fraction == y.e.fraction && x.e.sorte == y.e.sorte && x.e.tranche == y.e.tranche && x.e.note == y.e.note && x.e.rang == y.e.rang &&
               x.e.id == y.e.id && x.e.valeur == y.e.valeur && x.e.coup == y.e.coup;
    });
}

}  // namespace

ESSAI(sequence_part_dit_ou_finit_la_note) {
    // Seule : à un échantillon près, d'un vingtième de pas à trois pas moins un quart.
    struct Cas {
        int duree;
        double part, pas;
    };
    for (const Cas c : {Cas{1, 40, 0.4}, {1, 5, 0.05}, {1, 99, 0.99}, {1, 100, 1}, {3, 75, 2.75}, {2, 5, 1.05}, {8, 50, 7.5}, {8, 100, 8}}) {
        auto a = melodie();
        pas(*a->morceau, MELODIE, 2, 60, c.duree, c.part);
        jouer(*a);
        const auto n = notes_de(*a, MELODIE);
        VERIFIER(n.size() == 1 && n[0].debut == 2 * 6000 && std::llabs(n[0].dure() - std::llround(c.pas * PAS)) <= 1);
    }
    // Le pas que le swing pousse entre deux impulsions, et celui qu'on décale : la durée reste la sienne.
    for (const double ms : {0.0, 31.7, -40.0}) {
        auto a = melodie();
        regler(*a->morceau, MORCEAU, 0, id::morceau_swing, 57.3);
        pas(*a->morceau, MELODIE, 3, 60, 1, 8);
        regler(*a->morceau, MELODIE, 3, id::pas_decalage, ms);
        jouer(*a);
        const auto n = notes_de(*a, MELODIE);
        VERIFIER(n.size() == 1 && std::llabs(n[0].dure() - std::llround(0.08 * PAS)) <= 1);
        VERIFIER(std::llabs(n[0].debut - std::llround(2 * PAS + 2 * PAS * 0.573 + ms * 48)) <= 1);
    }
}

ESSAI(sequence_part_un_roulement_un_accord_egrene) {
    // Quatre coups dans un pas : les trois premiers tiennent jusqu'au suivant, le dernier la moitié de ce qui lui reste.
    auto a = melodie();
    pas(*a->morceau, MELODIE, 0, 60, 1, 50);
    regler(*a->morceau, MELODIE, 0, id::pas_roulement, 4);
    // Trois pas, deux coups dans le premier : le second tient jusqu'à deux pas et demi.
    pas(*a->morceau, MELODIE, 4, 62, 3, 50);
    regler(*a->morceau, MELODIE, 4, id::pas_roulement, 2);
    jouer(*a);
    const auto n = notes_de(*a, MELODIE);
    VERIFIER(n.size() == 6);
    const std::int64_t dits[] = {1500, 1500, 1500, 750, 3000, 12000};
    for (std::size_t i = 0; i < 6; i++) VERIFIER(std::llabs(n[i].dure() - dits[i]) <= 1);

    // Un accord égrené, chaque note à son heure : toutes lâchent ensemble, et celle qui part après en a encore un peu.
    for (const double ms : {20.0, 62.5}) {
        Atelier b;
        regler(*b.morceau, MORCEAU, 0, id::morceau_tempo, 120);
        regler(*b.morceau, 0, 0, id::motif_sens, 4);
        regler(*b.morceau, 0, 0, id::motif_egrenage, ms);
        pas(*b.morceau, 0, 0, 60, 1, 30);
        jouer(b);
        const auto v = notes_de(b, 0);
        VERIFIER(v.size() >= 3);
        for (const Note& x : v) VERIFIER(x.fin > x.debut && std::llabs(x.fin - std::max<std::int64_t>(1800, x.debut + 1000)) <= 1);
    }
}

ESSAI(sequence_part_une_note_qui_glisse_tient_jusqu_a_la_suivante) {
    for (const double swing : {50.0, 70.0})
        for (const int duree : {1, 2, 3}) {
            const auto partie = [&](double part, bool glisse) {
                auto a = melodie();
                regler(*a->morceau, MORCEAU, 0, id::morceau_swing, swing);
                pas(*a->morceau, MELODIE, 0, 60, duree, part);
                pas(*a->morceau, MELODIE, duree, 67, 1, 100);
                regler(*a->morceau, MELODIE, duree, id::pas_glisse, glisse);
                jouer(*a);
                return a;
            };
            // Qu'elle glisse ou non, à pleine part, c'est comme avant ; qui glisse joue la même chose à toute part.
            const auto pleine = partie(100, true), courte = partie(5, true), seche = partie(5, false);
            VERIFIER(memes(pleine->evts, courte->evts));
            const auto n = notes_de(*seche, MELODIE);
            VERIFIER(n.size() == 2 && std::llabs(n[0].dure() - std::llround((duree - 0.95) * PAS)) <= 1);
            const auto lie = notes_de(*courte, MELODIE);
            VERIFIER(lie.size() == 2 && lie[0].fin >= lie[1].debut);
        }
}
