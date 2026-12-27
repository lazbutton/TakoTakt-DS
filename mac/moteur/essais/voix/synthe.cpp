// TakoTakt Atelier : le synthé à voix, là où une note en remplace une autre, et ce qu'il garde d'une note finie.
#include <algorithm>
#include <cmath>
#include <cstddef>
#include <cstdio>

#include "noyau/bloc.h"
#include "voix/modulation/outils_modulation.h"

using namespace atelier;
using namespace atelier::banc;

ESSAI(synthe_une_voix_mono_reprise_a_une_autre_velocite_ne_claque_pas) {
    // Un A1 tenu, repris fort, doux, fort… à des instants qui ne tombent pas sur l'onde. Le volume suit
    // la vélocité (ampli.velocite à 100 %, sa valeur par défaut) sans faire de marche.
    for (int jeu : {1, 2}) {
        Etabli e;
        voix_nue(e, 0);
        e.regler(0, "melange.jeu", jeu);
        e.regler(0, "ampli.velocite", 100);
        e.note(0, 45, 127);
        e.rendre(0.2);
        const double tenu = cassure_db(e.rendre(0.2).g);
        double pire = SILENCE_DB;
        for (int k = 0; k < 8; k++) {
            const int velocite = k % 2 == 0 ? 20 : 127;
            e.rendre(0.0107);
            e.note(0, 45, velocite);
            pire = std::max(pire, cassure_db(e.rendre(0.05).g));
            // Et il arrive juste, vite.
            VERIFIER_PROCHE(niveaux(e.rendre(0.05).g).crete_db, en_db(velocite / 127.0), 0.02);
        }
        std::printf("    %s : la plus forte cassure, tenu %.1f dB, repris %.1f dB\n", jeu == 1 ? "Mono  " : "Legato", tenu, pire);
        VERIFIER(pire < -65);
    }
    // Une note neuve part tout de suite à sa vélocité : rien à rattraper de la note d'avant.
    Etabli e;
    voix_nue(e, 0);
    e.note(0, 45, 127);
    e.rendre(0.1);
    e.relacher(0, 45);
    e.rendre(0.5);
    e.note(0, 45, 20);
    VERIFIER(niveaux(e.rendre(0.1).g).crete_db < en_db(20 / 127.0) + 0.02);
}

// Le synthé ne s'endort qu'une fois que son filtre de retour a tout rendu. Endormi au retard du filtre, la moitié de sa
// queue, il en gardait la fin, qui sortait avec la note suivante : jusqu'à −150 dB selon l'endroit du tour de 64 trames
// où la note finit, là où une note au volume 0 doit rendre le silence exact (c'est ce que l'essai de l'app « une note
// et un verrou posés… » trouvait, sur une machine chargée, à −176,5 dB).
ESSAI(synthe_au_repos_il_ne_garde_rien_de_la_note_finie) {
    const auto trames = [](int n) { return n / 48000.0; };
    // Chaque durée de relâche fait finir la note à un autre endroit du tour. La première piste à chaque endroit ; les
    // trois instruments de plus (les tranches 8, 9 et 10), qui ont chacun leur filtre de retour, à dix d'entre eux.
    for (const int piste : {0, 8, 9, 10}) {
        double pire = 0;
        for (int relache = 12; relache < 12 + TOUR; relache += piste == 0 ? 1 : 7) {
            Etabli e;
            voix_nue(e, piste);
            e.regler(piste, "env_ampli.relache", relache / 48.0);
            e.note(piste, 60, 127);
            e.rendre(trames(40 * TOUR));
            e.relacher(piste, 60);
            e.rendre(trames(80 * TOUR));
            // Plus rien ne sonne. La même note, muette : rien du tout.
            e.regler(piste, "ampli.volume", 0);
            e.rendre(trames(40 * TOUR));
            e.note(piste, 60, 127);
            const Son muette = e.rendre(trames(40 * TOUR));
            for (std::size_t i = 0; i < muette.g.size(); i++) pire = std::max({pire, std::fabs(muette.g[i]), std::fabs(muette.d[i])});
        }
        VERIFIER(pire == 0);
    }
    // Et une note jouée après ce repos est la même, au bit près, que jouée la première.
    for (const int piste : {0, 10})
        for (int relache : {63, 127, 255}) {
            const auto jouer = [&](bool apres_une_autre) {
                Etabli e;
                voix_nue(e, piste);
                e.regler(piste, "env_ampli.relache", relache / 48.0);
                if (apres_une_autre) {
                    e.note(piste, 72, 127);
                    e.rendre(trames(40 * TOUR));
                    e.relacher(piste, 72);
                    e.rendre(trames(80 * TOUR));
                }
                e.note(piste, 60, 100);
                return e.rendre(trames(40 * TOUR));
            };
            VERIFIER(empreinte(jouer(true)) == empreinte(jouer(false)));
        }
}
