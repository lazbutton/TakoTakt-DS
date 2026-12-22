// TakoTakt Atelier : le synthé à voix, là où une note en remplace une autre.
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
