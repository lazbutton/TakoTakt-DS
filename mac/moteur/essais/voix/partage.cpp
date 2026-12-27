// TakoTakt Atelier : le partage des 32 voix (S102). Tant que seules les quatre premières pistes d'instrument jouent, la
// règle est celle d'avant, voix pour voix. Dès qu'une des trois de plus est de la partie, chaque piste a droit à quatre
// voix que les autres ne lui prennent pas.
#include <algorithm>
#include <array>
#include <cmath>
#include <cstddef>
#include <cstdint>
#include <memory>

#include "essai.h"
#include "mesures/banc.h"
#include "noyau/outils.h"
#include "voix/synthe.h"

using namespace atelier;
using atelier::voix::Reserve;
using atelier::voix::Voix;

namespace {

std::unique_ptr<Reserve> une_reserve() {
    auto r = std::make_unique<Reserve>();
    Contexte ctx;
    ctx.regler(48000);
    r->preparer(ctx);
    return r;
}

// Ce que l'essai sait de chaque voix, sans rien demander à la réserve.
struct Tenue {
    int piste = -1;             // −1 : libre
    bool relachee = false;
    std::uint64_t age = 0;
};
using Tenues = std::array<Tenue, VOIX>;

int combien(const Tenues& t, int piste) {
    return static_cast<int>(std::count_if(t.begin(), t.end(), [piste](const Tenue& x) { return x.piste == piste; }));
}

// La plus ancienne de celles qui passent « garde » (−1 : aucune).
template <typename F>
int plus_ancienne(const Tenues& t, F garde) {
    int trouvee = -1;
    for (int i = 0; i < VOIX; i++)
        if (garde(t[static_cast<std::size_t>(i)]) && (trouvee < 0 || t[static_cast<std::size_t>(i)].age < t[static_cast<std::size_t>(trouvee)].age)) trouvee = i;
    return trouvee;
}

// Des notes au hasard, sur ces pistes : prises, relâchées, rendues. « juger » reçoit l'état d'avant, la piste qui
// demande et la voix qu'elle a eue.
template <typename Pistes, typename F>
void jouer_au_hasard(std::uint64_t graine, const Pistes& pistes, int coups, F juger) {
    const auto r = une_reserve();
    Tenues t{};
    Hasard h(graine);
    std::uint64_t age = 0;
    for (int k = 0; k < coups; k++) {
        const auto i = static_cast<std::size_t>(h.suivant() % VOIX);
        const auto quoi = h.suivant() % 10;
        if (quoi < 6) {
            const int piste = pistes[static_cast<std::size_t>(h.suivant() % pistes.size())];
            const Voix& v = r->prendre(piste, 60);
            const auto la = static_cast<std::size_t>(&v - &r->voix(0));
            juger(t, piste, static_cast<int>(la));
            t[la] = {piste, false, ++age};
            VERIFIER(v.piste() == piste && v.etat() == Voix::Etat::jouee);
        } else if (quoi < 9) {
            if (t[i].piste < 0) continue;
            r->voix(static_cast<int>(i)).relacher();
            t[i].relachee = true;
        } else {
            r->voix(static_cast<int>(i)).liberer();
            t[i] = {};
        }
    }
}

}  // namespace

ESSAI(partage_les_quatre_premieres_pistes_comme_avant) {
    // La règle d'avant : une libre, sinon la plus ancienne des relâchées, sinon la plus ancienne. Voix pour voix : c'est
    // ce qui rend un projet de cinq pistes au bit près.
    int cedees = 0;
    for (std::uint64_t graine = 1; graine <= 20; graine++)
        jouer_au_hasard(graine, std::array{0, 1, 2, 3}, 2000, [&](const Tenues& t, int, int la) {
            int attendue = -1;
            for (int i = VOIX - 1; i >= 0; i--)
                if (t[static_cast<std::size_t>(i)].piste < 0) attendue = i;
            if (attendue < 0) {
                cedees++;
                attendue = plus_ancienne(t, [](const Tenue& x) { return x.relachee; });
                if (attendue < 0) attendue = plus_ancienne(t, [](const Tenue&) { return true; });
            }
            VERIFIER(la == attendue);
        });
    VERIFIER(cedees > 1000);
}

ESSAI(partage_chaque_piste_garde_ses_quatre_voix) {
    static_assert(Reserve::PART == 4 && Reserve::PART * INSTRUMENTS <= VOIX);
    int relachees = 0, tenues = 0;
    for (std::uint64_t graine = 1; graine <= 20; graine++)
        jouer_au_hasard(graine, std::array{0, 1, 2, 3, 8, 9, 10}, 2000, [&](const Tenues& t, int piste, int la) {
            const Tenue& cede = t[static_cast<std::size_t>(la)];
            if (cede.piste < 0) return;
            VERIFIER(plus_ancienne(t, [](const Tenue& x) { return x.piste < 0; }) < 0);
            bool a_parts = piste >= PISTE_DE_PLUS;
            for (const Tenue& x : t) a_parts = a_parts || x.piste >= PISTE_DE_PLUS;
            if (!a_parts) return;
            // Personne ne descend sous sa part : ni celle d'à côté, ni celle qui demande.
            VERIFIER(combien(t, cede.piste) > Reserve::PART);
            const int relachee = plus_ancienne(t, [&t](const Tenue& x) { return x.relachee && combien(t, x.piste) > Reserve::PART; });
            if (relachee >= 0) {
                relachees++;
                VERIFIER(la == relachee);
                return;
            }
            tenues++;
            int le_plus = 0;
            for (const int p : {0, 1, 2, 3, 8, 9, 10}) le_plus = std::max(le_plus, combien(t, p));
            VERIFIER(la == plus_ancienne(t, [&](const Tenue& x) { return combien(t, x.piste) == le_plus; }));
        });
    VERIFIER(relachees > 1000 && tenues > 100);
}

ESSAI(partage_une_piste_gourmande_n_affame_pas_les_autres) {
    // Une basse et un accord de trois notes, tenus. À côté, une des trois pistes de plus joue soixante notes qui ne
    // finissent pas : elle tourne dans ce qui reste, et la basse, la plus ancienne de toutes, sonne toujours.
    banc::Etabli e({48000, 0, true, 1});
    for (const int t : {1, 9}) e.regler(t, "melange.osc1", 10);
    e.regler(10, "melange.osc1", 0);
    e.note(1, 45, 127);
    for (const int n : {60, 64, 67}) e.note(9, n, 127);
    e.rendre(0.2);
    for (int k = 0; k < 60; k++) {
        e.note(10, 30 + k, 100);
        e.rendre(0.01);
    }
    const banc::Son s = e.rendre(0.5);
    Releve r, dernier;
    while (e.moteur().relever(r)) dernier = r;
    VERIFIER(dernier.voix_total == VOIX && dernier.voix[1] == 1 && dernier.voix[9] == 3 && dernier.voix[10] == VOIX - 4);
    // Les quatre sinus sont là, à leur niveau.
    for (const int n : {45, 60, 64, 67}) VERIFIER_PROCHE(banc::raie_db(s.g, 48000, 440 * std::exp2((n - 69) / 12.0)), banc::raie_db(s.g, 48000, 110), 0.5);
}
