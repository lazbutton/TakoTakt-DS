// TakoTakt Atelier : ce que coûte ce que l'iPhone debout a demandé au moteur (S510 à S513) : le filet qui garde les dernières
// mesures, une boucle, les gestes qui visent des pistes. « atelier-essais --banc debout_charge » et « --banc debout_memoire ».
// Le temps est celui du processeur, le plus court de plusieurs passages, bloc par bloc ; les instructions, elles, ne
// dépendent pas de ce que fait la machine à côté.
#include <algorithm>
#include <cstddef>
#include <cstdint>
#include <cstdio>
#include <functional>
#include <initializer_list>
#include <memory>
#include <string>
#include <vector>

#include <libproc.h>
#include <malloc/malloc.h>
#include <sys/resource.h>
#include <unistd.h>

#include "embarque/morceaux.h"
#include "essai.h"
#include "lien/boucle.h"
#include "live/filet.h"
#include "mesures/banc.h"
#include "mesures/morceau.h"

using namespace atelier;
using namespace atelier::banc;

namespace {

constexpr double SECONDES = 4, F = 48000;
constexpr int PAR_BLOC = 128, PASSAGES = 4;

double instructions() {
    rusage_info_v4 r{};
    proc_pid_rusage(getpid(), RUSAGE_INFO_V4, reinterpret_cast<rusage_info_t*>(&r));
    return static_cast<double>(r.ri_instructions);
}
double en_memoire() {
    malloc_statistics_t s{};
    malloc_zone_statistics(nullptr, &s);
    return static_cast<double>(s.size_in_use);
}

struct Cout {
    double coeur = 0, centieme = 0, pire = 0, milliards = 0;
};
// « avant » : ce qu'on dit au moteur une fois le morceau posé.
Cout mesurer(const lien::ProjetDit& projet, bool live, const std::function<void(MorceauJoue&)>& avant = {}) {
    Cout c;
    c.milliards = 1e9;
    const CoutDesBlocs b = au_plus_court(PASSAGES, PAR_BLOC, F, [&] {
        MorceauJoue m(projet, F, 0, 1, live);
        if (avant) avant(m);
        m.lire();
        m.rendre(1, PAR_BLOC);
        TempsDesBlocs t;
        const double debut = instructions();
        m.rendre(SECONDES, PAR_BLOC, nullptr, nullptr, &t);
        c.milliards = std::min(c.milliards, (instructions() - debut) / SECONDES * 1e-9);
        return t;
    });
    c.coeur = 100 * b.part();
    c.centieme = 100 * b.centieme;
    c.pire = 100 * b.pire;
    return c;
}
void tenir(MorceauJoue& m, bool visent) {
    for (const msg::Message& x : morceaux::les_gestes(visent)) {
        if (const auto* v = std::get_if<msg::LiveViser>(&x)) m.moteur().viser(v->geste, v->pistes);
        else if (const auto* d = std::get_if<msg::LiveDose>(&x)) m.moteur().doser(d->geste, static_cast<double>(d->dose));
    }
}
struct Ligne {
    const char* quoi;
    Cout c;
    int contre = -1;        // la ligne à laquelle elle se compare
};
// Le temps dépend de ce que la machine fait à côté, d'une ligne à l'autre ; les instructions, non. Leur part d'un cœur est
// donc comptée au prix de la ligne la plus calme.
void dire(const std::vector<Ligne>& lignes) {
    double prix = 1e9;
    for (const Ligne& l : lignes) prix = std::min(prix, l.c.coeur / l.c.milliards);
    for (const Ligne& l : lignes) {
        std::printf("    %-52s %7.3f milliards d'instructions ; %5.1f %% d'un cœur", l.quoi, l.c.milliards, prix * l.c.milliards);
        if (l.contre >= 0) std::printf(" ; %+5.2f", prix * (l.c.milliards - lignes[static_cast<std::size_t>(l.contre)].c.milliards));
        std::printf("   (mesuré : %.1f, 99 blocs sur 100 sous %.0f %%)\n", l.c.coeur, l.c.centieme);
    }
}

}  // namespace

BANC(debout_charge) {
    std::printf("    Huit pistes pleines : huit effets chacune, les deux retours, le général et son limiteur ; 48 kHz, 128 trames, un fil.\n");
    const lien::ProjetDit plein = la_demo_poussee_a_huit();
    lien::ProjetDit avec_boucle = plein;
    // À la place de l'arpège de cloches, la moins chère des pistes à voix.
    morceaux::poser_une_boucle(avec_boucle, 10, true);
    std::vector<Ligne> l;
    const auto noter = [&](const char* quoi, const Cout& c, int contre = -1) { l.push_back({quoi, c, contre}); };
    noter("le morceau plein, sans live ni filet", mesurer(plein, false));
    noter("le même, le live au repos et le filet", mesurer(plein, true), 0);
    noter("l'étage des pistes construit, rien de tenu", mesurer(plein, true, [](MorceauJoue& m) { m.moteur().viser(reg::geste::gel, 7); }), 1);
    noter("une boucle à la place de la huitième piste", mesurer(avec_boucle, true), 1);
    noter("dix gestes à fond sur tout le son (S63)", mesurer(plein, true, [](MorceauJoue& m) { tenir(m, false); }), 1);
    noter("dix gestes à fond, chacun sur trois pistes", mesurer(plein, true, [](MorceauJoue& m) { tenir(m, true); }), 4);
    noter("les mêmes, et la boucle", mesurer(avec_boucle, true, [](MorceauJoue& m) { tenir(m, true); }), 5);
    dire(l);
}

// Le filet seul, et ce que prend chaque chose en mémoire.
BANC(debout_memoire) {
    live::Filet filet;
    filet.preparer(F);
    const std::vector<double> x(TOUR, 0.25);
    const auto tours = static_cast<int>(20 * F / TOUR);
    double noires = 0, mieux = 1e9;
    for (int p = 0; p < 5; p++)
        mieux = std::min(mieux, calcul_s([&] {
            for (int i = 0; i < tours; i++) {
                filet.a_l_entree(x.data(), x.data(), 0);
                filet.apres_les_gestes(0, x.data(), x.data(), TOUR);
                filet.ecrire(true, noires, 124, 1, false);
                noires += TOUR * 124 / (60 * F);
            }
        }));
    dire_cout("le filet, seul", mieux, 20);
    live::Attrapee a = filet.attraper(2);
    const double prendre = calcul_s([&] { a = filet.attraper(2); });
    lien::Boucle b(std::move(a), 1);
    msg::AttrapeeSon m;
    double pire = 0;
    for (bool encore = true; encore;) pire = std::max(pire, calcul_s([&] { encore = b.suivant(m); }));
    std::printf("    attraper deux mesures à 124, dans le fil des messages : %.1f ms, puis %.1f ms au pire par morceau de 64 Ko\n", 1e3 * prendre, 1e3 * pire);

    const auto peser = [](const char* quoi, const std::function<std::shared_ptr<void>()>& faire) {
        const double avant = en_memoire();
        const std::shared_ptr<void> garde = faire();
        std::printf("    %-58s %6.1f Mo\n", quoi, (en_memoire() - avant) / 1e6);
    };
    const lien::ProjetDit plein = la_demo_poussee_a_huit();
    lien::ProjetDit avec_boucle = plein;
    morceaux::poser_une_boucle(avec_boucle, 10, true);
    const auto moteur = [](const lien::ProjetDit& p, bool live) { return std::static_pointer_cast<void>(std::make_shared<MorceauJoue>(p, F, 0, 1, live)); };
    peser("le moteur et le morceau plein, sans live ni filet", [&] { return moteur(plein, false); });
    peser("avec le live et le filet", [&] { return moteur(plein, true); });
    peser("dont le filet", [] {
        auto f = std::make_shared<live::Filet>();
        f->preparer(F);
        return std::static_pointer_cast<void>(f);
    });
    peser("avec une boucle à la place de la huitième piste", [&] { return moteur(avec_boucle, true); });
    peser("l'étage des pistes visées, la première fois qu'on vise", [] {
        Contexte ctx;
        ctx.regler(F);
        auto l = std::make_shared<live::Live>(true);
        l->preparer(ctx);
        return std::static_pointer_cast<void>(l);
    });
}
