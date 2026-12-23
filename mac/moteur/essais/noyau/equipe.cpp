// TakoTakt Atelier : l'équipe des fils de piste (S41). Elle ne réveille un fil que pour une piste qui a du
// travail, et elle dit quand un fil n'a pas pu entrer dans le groupe de travail audio de la carte.
#include <atomic>
#include <cstdint>

#include <os/workgroup.h>

#include "essai.h"
#include "mesures/banc.h"
#include "noyau/equipe.h"

using namespace atelier;

ESSAI(equipe_ne_reveille_que_pour_les_pistes_qui_travaillent) {
    // Les réveils d'une seconde (750 tours), et le son : le même qu'en un seul fil.
    std::uint64_t empreintes[2] = {};
    for (int fils : {4, 0}) {
        banc::Etabli e({48000, fils, false, 1});
        auto reveils = [&e] { return e.moteur().equipe().reveils(); };
        banc::Son tout = e.rendre(1);
        if (fils > 0) VERIFIER(reveils() == 0);                 // à l'arrêt : personne
        e.note(1, 60, 100);
        std::uint64_t avant = reveils();
        auto suite = [&tout](const banc::Son& s) {
            tout.g.insert(tout.g.end(), s.g.begin(), s.g.end());
            tout.d.insert(tout.d.end(), s.d.begin(), s.d.end());
        };
        suite(e.rendre(1));
        if (fils > 0) VERIFIER(reveils() == avant);             // une piste : le fil du son suffit
        e.note(0, 48, 100);
        e.note(3, 72, 100);
        avant = reveils();
        suite(e.rendre(1));
        // Trois pistes : deux fils à chaque tour, pas quatre.
        if (fils > 0) VERIFIER(reveils() - avant == 2 * 750);
        e.frapper(0, 100);
        avant = reveils();
        suite(e.rendre(0.1));
        if (fils > 0) VERIFIER(reveils() - avant == 3 * 75);
        empreintes[fils > 0 ? 0 : 1] = banc::empreinte(tout);
    }
    VERIFIER(empreintes[0] == empreintes[1]);
}

ESSAI(equipe_dit_les_fils_hors_du_groupe_de_travail) {
    // Un vrai groupe de travail, sans carte : les quatre fils y entrent. Annulé, il les refuse tous, et l'équipe
    // le dit ; ils travaillent quand même.
    Equipe equipe(4);
    VERIFIER(equipe.hors_du_groupe() == 0);
    os_workgroup_t groupe = os_workgroup_parallel_create("atelier.essai", nullptr);
    VERIFIER(groupe != nullptr);
    if (groupe == nullptr) return;
    equipe.rejoindre(groupe, 128 / 48000.0);
    VERIFIER(equipe.hors_du_groupe() == 0);
    equipe.rejoindre(nullptr, 0);
    os_workgroup_cancel(groupe);
    equipe.rejoindre(groupe, 128 / 48000.0);
    VERIFIER(equipe.hors_du_groupe() == 4);
    static std::atomic<int> faites{0};
    faites = 0;
    equipe.faire([](void*, int) noexcept [[clang::nonblocking]] { faites.fetch_add(1); }, nullptr, 5);
    VERIFIER(faites.load() == 5);
    equipe.rejoindre(nullptr, 0);
    VERIFIER(equipe.hors_du_groupe() == 0);
    os_release(groupe);
}
