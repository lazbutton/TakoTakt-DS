// TakoTakt Atelier : la console DS. Le son qu'elle rend est celui du cœur de la DS seul, échantillon
// pour échantillon ; ce que l'Atelier y ajoute (partir d'une mesure, écouter une piste seule, mesurer
// les niveaux) n'en change rien.
#include <algorithm>
#include <cstring>

#include "ds/niveaux.h"
#include "ds/outils_ds.h"
#include "ds/relire.h"

extern "C" {
#include "projet.h"
}

using namespace atelier;
using namespace atelier::essais;
using ds::ConsoleDS;

ESSAI(ds_la_demo_est_celle_du_coeur_seul) {
    // 24 mesures, puis l'arrêt et tout ce qui s'éteint : 60 secondes, chaque échantillon.
    const std::size_t n = blocs_de(29, 124), arret = blocs_de(24, 124);
    std::vector<std::int16_t> attendu = temoin(n, "", static_cast<long>(arret));
    VERIFIER(attendu.size() == n * 2 * ds::BLOC_DS);
    VERIFIER(!muet(attendu));
    ConsoleDS c;
    c.charger_demo();
    for (int passe = 0; passe < 2; passe++) {
        // La seconde passe : la même console, qui a déjà joué, remise à neuf par le chargement. Et des
        // niveaux mesurés à chaque bloc : le son ne doit pas en changer d'un échantillon.
        if (passe == 1) VERIFIER(c.charger(c.projet()));
        ds::NiveauxDS niveaux;
        ds::Mesures m;
        std::vector<std::int16_t> s(n * 2 * ds::BLOC_DS);
        c.lire(0);
        for (std::size_t i = 0; i < n; i++) {
            if (i == arret) c.arreter();
            std::int16_t* bloc = &s[i * 2 * ds::BLOC_DS];
            c.rendre(bloc);
            if (passe == 1) niveaux.mesurer(bloc, m);
        }
        long ecart = premier_ecart(s, attendu);
        VERIFIER(ecart == -1);
        if (ecart != -1) std::printf("    passe %d : la trame %ld diffère\n", passe, ecart);
        VERIFIER(c.au_repos());
    }
}

ESSAI(ds_partir_d_une_mesure) {
    // La démo tourne sur quatre mesures : partir de la cinquième, c'est partir de la première.
    ConsoleDS c;
    const std::size_t n = blocs_de(4, 124);
    c.charger_demo();
    c.lire(0);
    std::vector<std::int16_t> premiere = blocs(c, n);
    c.charger_demo();
    c.lire(4);
    ds::Place p = c.place();
    std::vector<std::int16_t> cinquieme = blocs(c, n);
    VERIFIER(p.lecture && p.accord == 0);
    VERIFIER(premier_ecart(premiere, cinquieme) == -1);
    // La troisième mesure : le deuxième accord, et un autre son.
    c.charger_demo();
    c.lire(2);
    std::vector<std::int16_t> troisieme = blocs(c, 40);
    p = c.place();
    VERIFIER(p.accord == 1);
    VERIFIER(p.pas >= 32 && p.pas < 33);
    VERIFIER(!muet(troisieme));
    VERIFIER(premier_ecart(troisieme, {premiere.begin(), premiere.begin() + static_cast<long>(troisieme.size())}) != -1);
    // Déjà en lecture, elle repart de là ; trop loin, du plus loin qu'elle sache.
    c.lire(3);
    blocs(c, 40);
    VERIFIER(c.place().pas >= 48 && c.place().pas < 49 && c.place().accord == 2);
    c.lire(60000);
    blocs(c, 40);
    VERIFIER(static_cast<int>(c.place().pas) / 16 == ds::MESURE_MAX);
    c.arreter();
    VERIFIER(!c.lit());
}

ESSAI(ds_la_position_avance_au_tempo) {
    ConsoleDS c;
    c.charger_demo();
    c.lire(0);
    // À la trame près d'un bloc : 124 BPM, quatre pas par temps, et le swing n'y change rien.
    double avant = -1;
    for (int i = 1; i <= 4000; i++) {
        std::int16_t bloc[2 * ds::BLOC_DS];
        c.rendre(bloc);
        double pas = c.place().pas;
        double attendu = i * ds::BLOC_DS / ds::FREQUENCE_DS * 124 / 60 * 4;
        VERIFIER(pas >= avant);
        // Une impulsion vaut un sixième de pas ; le bloc et la fraction, bien moins.
        if (std::fabs(pas - attendu) > 0.03) {
            VERIFIER_PROCHE(pas, attendu, 0.03);
            break;
        }
        avant = pas;
    }
    // Un tempo au dixième : la DS joue le plus proche entier, et le dit.
    c.tempo(99.6);
    VERIFIER(c.place().tempo == 100);
    c.tempo(1e9);
    VERIFIER(c.place().tempo == 240);
    c.tempo(std::nan(""));
    VERIFIER(c.place().tempo == 40);
}

ESSAI(ds_une_piste_coupee_ou_seule) {
    ConsoleDS c;
    const std::size_t n = blocs_de(4, 124);
    auto jouer = [&](auto&& regler) {
        c.charger_demo();
        regler();
        c.lire(0);
        return blocs(c, n);
    };
    std::vector<std::int16_t> tout = jouer([] {});
    VERIFIER(muet(jouer([&] { for (int t = 0; t < ds::PISTES_DS; t++) c.couper(t, true); })));
    VERIFIER(premier_ecart(tout, jouer([&] { c.couper(2, true); c.couper(2, true); c.couper(2, false); })) == -1);
    // La batterie seule, par l'écoute seule ou en coupant les quatre autres : le même son. (Ses frappes
    // au hasard tombent pareil : aucune autre piste de la démo ne tire de chance.)
    std::vector<std::int16_t> seule = jouer([&] { c.ecouter_seule(4, true); });
    VERIFIER(!muet(seule));
    VERIFIER(premier_ecart(seule, jouer([&] { for (int t = 0; t < 4; t++) c.couper(t, true); })) == -1);
    VERIFIER(premier_ecart(tout, seule) != -1);
    // Deux seules à la fois, puis plus aucune.
    std::vector<std::int16_t> deux = jouer([&] { c.ecouter_seule(4, true); c.ecouter_seule(1, true); });
    VERIFIER(premier_ecart(deux, jouer([&] { c.couper(0, true); c.couper(2, true); c.couper(3, true); })) == -1);
    VERIFIER(premier_ecart(tout, jouer([&] { c.ecouter_seule(1, true); c.ecouter_seule(1, false); })) == -1);
    // Coupée et seule : comme sur la DS, l'écoute seule l'emporte, elle s'entend. La coupure revient
    // avec la fin de l'écoute seule, dans un ordre ou dans l'autre.
    std::vector<std::int16_t> basse = jouer([&] { c.ecouter_seule(1, true); });
    VERIFIER(!muet(basse));
    VERIFIER(premier_ecart(basse, jouer([&] { c.couper(1, true); c.ecouter_seule(1, true); })) == -1);
    VERIFIER(premier_ecart(basse, jouer([&] { c.ecouter_seule(1, true); c.couper(1, true); })) == -1);
    std::vector<std::int16_t> sans_basse = jouer([&] { c.couper(1, true); });
    VERIFIER(premier_ecart(sans_basse, jouer([&] { c.couper(1, true); c.ecouter_seule(1, true); c.ecouter_seule(1, false); })) == -1);
    VERIFIER(premier_ecart(tout, jouer([&] { c.couper(1, true); c.ecouter_seule(1, true); c.couper(1, false); c.ecouter_seule(1, false); })) == -1);
    // Une piste passée au moteur Atelier se tait ici, et rien d'autre ne change : c'est elle, coupée.
    VERIFIER(premier_ecart(sans_basse, jouer([&] { c.cote_atelier(1, true); })) == -1);
    VERIFIER(premier_ecart(tout, jouer([&] { c.cote_atelier(1, true); c.cote_atelier(1, false); })) == -1);
    // Un fût coupé : la batterie change, et revient.
    std::vector<std::int16_t> sans_kick = jouer([&] { c.ecouter_seule(4, true); c.couper_fut(0, true); });
    VERIFIER(!muet(sans_kick) && premier_ecart(seule, sans_kick) != -1);
    VERIFIER(premier_ecart(seule, jouer([&] { c.ecouter_seule(4, true); c.couper_fut(0, true); c.couper_fut(0, false); c.couper_fut(7, true); })) == -1);
    // Hors des pistes : rien.
    VERIFIER(premier_ecart(tout, jouer([&] { c.couper(-1, true); c.couper(9, true); c.ecouter_seule(5, true); })) == -1);
}

ESSAI(ds_jouer_a_la_main) {
    ConsoleDS c;
    c.charger_demo();
    VERIFIER(muet(blocs(c, 100)));
    c.note(3, 72, 100);
    VERIFIER(c.voix().pistes[3] > 0 && c.voix().total == c.voix().pistes[3]);
    VERIFIER(!muet(blocs(c, 300)));
    c.note(3, 72, 0);
    blocs(c, 60 * 1024);
    VERIFIER(c.voix().total == 0);
    c.frapper(0, 100);
    c.note(4, 42, 100);
    VERIFIER(c.voix().pistes[4] == 2 && c.voix().total == 0);
    VERIFIER(!muet(blocs(c, 10)));
    // Relâcher tout ; et ce qui n'existe pas ne fait rien.
    c.note(0, 60, 100);
    c.note(0, 64, 100);
    c.tout_relacher();
    c.note(7, 60, 100);
    c.note(0, 200, 100);
    c.note(0, -1, 100);
    c.frapper(5, 100);
    c.frapper(-1, 100);
    blocs(c, 60 * 1024);
    VERIFIER(c.au_repos());
}

ESSAI(ds_les_scenes) {
    ConsoleDS c;
    c.charger_demo();
    c.lire(0);
    blocs(c, 100);
    // L'Intro (les accords et l'arpège) attend le premier temps de la mesure suivante.
    c.scene(0);
    VERIFIER(c.place().scene_suivante == 0);
    blocs(c, blocs_de(1, 124));
    ds::Place p = c.place();
    VERIFIER(p.scene == 0 && p.scene_suivante == -1 && p.mesure_scene == 0);
    blocs(c, blocs_de(3, 124));
    VERIFIER(c.place().mesure_scene == 3);
    VERIFIER(c.s_entend(0) && !c.s_entend(1) && c.s_entend(2) && !c.s_entend(3) && !c.s_entend(4));
    // Aux quatre mesures : la scène suivante attend plus longtemps.
    c.depart(1);
    c.scene(2);
    VERIFIER(c.place().scene_suivante == 2);
    blocs(c, blocs_de(1.5, 124));
    VERIFIER(c.place().scene == 2 && c.s_entend(1));
    c.scene(99);
    c.scene(-1);
    VERIFIER(c.place().scene_suivante == -1);
}

ESSAI(ds_un_tour) {
    ConsoleDS c;
    VERIFIER(c.tour() == 1);        // vide : un accord d'une mesure
    c.charger_demo();
    VERIFIER(c.tour() == 4);
    // La scène où l'on est joue quatre accords de quatre mesures, A n'en a qu'un d'une : la boucle a la longueur des siens.
    projet_t p;
    projet_vide(&p);
    p.nb_scenes = 2;
    scene_nouvelle(&p.scenes[1], 2, JOUENT_TOUT);
    p.scene = 1;
    p.scenes[1].progression = 1;
    for (accord_t& a : p.progressions[0]) a = {0, 0, 0, 0, 3, 16};
    p.nb_progressions[0] = 4;
    VERIFIER(c.charger(ds::octets_du_projet(p)));
    VERIFIER(c.tour() == 16);
}

ESSAI(ds_les_niveaux_de_chaque_piste) {
    ConsoleDS c;
    const std::size_t n = blocs_de(4, 124);
    auto mesurer = [&](int seule) {
        c.charger_demo();
        if (seule >= 0) c.ecouter_seule(seule, true);
        ds::NiveauxDS niveaux;
        ds::Mesures m;
        c.lire(0);
        for (std::size_t i = 0; i < n; i++) {
            std::int16_t bloc[2 * ds::BLOC_DS];
            c.rendre(bloc);
            niveaux.mesurer(bloc, m);
        }
        return m;
    };
    auto db = [](double energie, std::uint64_t trames) { return 10 * std::log10(energie / static_cast<double>(trames) + 1e-20); };
    ds::Mesures tout = mesurer(-1);
    VERIFIER(tout.trames == n * ds::BLOC_DS);
    for (std::size_t t = 0; t < ds::PISTES_DS; t++) {
        ds::Mesures seule = mesurer(static_cast<int>(t));
        for (std::size_t cote = 0; cote < 2; cote++) {
            const auto &a = tout.tranches[t][cote], &b = seule.tranches[t][cote];
            const auto& g = seule.tranches[ds::GENERAL_DS][cote];
            VERIFIER(b.crete > 0.01);
            // Prise dans le mélange, une piste a le niveau qu'elle a seule. Pas la même onde : la phase
            // de départ d'une note se tire voix par voix, et les voix ne sont pas les mêmes. La
            // batterie, qui n'en a pas, est la même exactement.
            VERIFIER_PROCHE(db(a.energie, tout.trames), db(b.energie, seule.trames), t == 4 ? 1e-9 : 0.3);
            VERIFIER_PROCHE(20 * std::log10(a.crete), 20 * std::log10(b.crete), t == 4 ? 1e-9 : 0.7);
            // Et c'est le niveau de ce que la console sort, quand elle ne joue que cette piste : au
            // centième de dB pour l'Arpège, sans écho ; les autres sortent avec le leur.
            VERIFIER_PROCHE(db(b.energie, seule.trames), db(g.energie, seule.trames), t == 2 ? 0.01 : 0.5);
        }
        for (std::size_t autre = 0; autre < ds::PISTES_DS; autre++)
            if (autre != t) VERIFIER(seule.tranches[autre][0].crete == 0);
    }
    for (double f : tout.futs) VERIFIER(f > 0.05);
    VERIFIER(tout.tranches[ds::RETOUR_ECHO_DS][0].crete > 0.001);
    VERIFIER(tout.tranches[6][0].crete == 0);
    VERIFIER(tout.tranches[ds::GENERAL_DS][0].crete > 0.1);
}
