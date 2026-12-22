// TakoTakt Atelier : les oscillateurs dans la voix entière, par l'établi (un moteur hors ligne). Ici le
// son passe par les filtres et l'enveloppe de la voix : ceux des exemples aujourd'hui, ceux de S11 et de
// S12 après la fusion. Chaque essai règle donc lui-même ce dont sa mesure dépend chez eux : le filtre
// grand ouvert, sans résonance ni saturation, le second éteint ; l'enveloppe à plat ; le volume entier.
#include <cmath>
#include <cstdint>

#include "essai.h"
#include "voix/oscillateurs/outils_osc.h"

using namespace atelier;
using namespace atelier::banc;
using namespace atelier::essais_osc;

namespace {

void ouvrir(Etabli& e) {
    e.regler(0, "filtre1.actif", 1);
    e.regler(0, "filtre1.type", 0);
    e.regler(0, "filtre1.coupure", 20000);
    e.regler(0, "filtre1.reso", 0);
    e.regler(0, "filtre1.env", 0);
    e.regler(0, "filtre1.suivi", 0);
    e.regler(0, "filtre1.velocite", 0);
    e.regler(0, "filtre1.saturation", 0);
    e.regler(0, "filtre1.melange", 100);
    e.regler(0, "filtre2.actif", 0);
    e.regler(0, "filtres.routage", 0);
    e.regler(0, "env_ampli.delai", 0);
    e.regler(0, "env_ampli.attaque", 0);
    e.regler(0, "env_ampli.palier", 0);
    e.regler(0, "env_ampli.maintien", 100);
    e.regler(0, "ampli.volume", 100);
    e.regler(0, "ampli.velocite", 0);
    e.regler(0, "ampli.pano", 0);
    e.regler(0, "tranche.volume", 0);
    e.regler(0, "tranche.pano", 0);
}

}  // namespace

ESSAI(osc_dans_la_voix_une_scie_juste_et_sans_repliement) {
    Etabli e;
    ouvrir(e);
    e.regler(0, "melange.osc1", 50);
    e.note(0, 108, 127);
    const Signal g = e.rendre(2.5).depuis(0.5).g;
    VERIFIER(std::fabs(cents(hauteur_hz(g, 48000, hz_de(108)), hz_de(108))) < 0.1);
    VERIFIER(repliement(g, 48000, hz_de(108)).pire_db < -100);
}

ESSAI(osc_dans_la_voix_un_balayage_de_table_ne_clique_pas) {
    // Le geste le plus brusque que l'app puisse faire : la position posée d'un coup à l'autre bout. Le
    // moteur la fait glisser, la table passe d'un cadre au suivant en fondu.
    Etabli e;
    ouvrir(e);
    e.regler(0, "osc1.onde", TABLE);
    e.regler(0, "osc1.table", 0);
    e.regler(0, "melange.osc1", 50);
    e.note(0, 45, 127);
    e.rendre(0.5);
    const double repos = cassure_db(e.rendre(0.3).g);
    Son tout;
    for (int k = 0; k < 6; k++) {
        e.regler(0, "osc1.position", k % 2 == 0 ? 100 : 0);
        const Son s = e.rendre(0.1);
        tout.g.insert(tout.g.end(), s.g.begin(), s.g.end());
    }
    VERIFIER(cassure_db(tout.g) < repos + 3);
}

ESSAI(osc_dans_la_voix_les_modes_et_l_unisson_tiennent) {
    // Les trois oscillateurs, l'unisson, chaque mode, le sous-oscillateur et le bruit dans 16 voix à la
    // fois : le moteur entier, comme l'app le lance. Rien ne déborde, le même projet rend le même son.
    std::uint64_t empreintes[2] = {0, 0};
    for (int tour = 0; tour < 2; tour++) {
        Etabli e;
        Son tout;
        for (int mode = 0; mode < 4; mode++) {
            e.neuf();
            ouvrir(e);
            e.regler(0, "melange.mode", mode);
            e.regler(0, "melange.osc1", 20);
            e.regler(0, "melange.osc2", 20);
            e.regler(0, "melange.osc3", 10);
            e.regler(0, "osc3.onde", TABLE);
            e.regler(0, "osc3.table", 3);
            e.regler(0, "osc3.position", 60);
            e.regler(0, "osc1.unisson", 3);
            e.regler(0, "osc1.ecart", 12);
            e.regler(0, "osc1.stereo", 80);
            e.regler(0, "osc2.demi_tons", 7);
            e.regler(0, "melange.fm", 30);
            e.regler(0, "melange.sub", 10);
            e.regler(0, "melange.bruit", 5);
            e.regler(0, "melange.bruit_sorte", 1);
            for (int k = 0; k < 16; k++) e.note(0, 40 + 3 * k, 100);
            const Son s = e.rendre(0.3);
            tout.g.insert(tout.g.end(), s.g.begin(), s.g.end());
            tout.d.insert(tout.d.end(), s.d.begin(), s.d.end());
            for (int k = 0; k < 16; k++) e.relacher(0, 40 + 3 * k);
            e.rendre(0.2);
        }
        bool fini = true;
        for (double v : tout.g) fini = fini && std::isfinite(v);
        VERIFIER(fini && niveaux(tout.g).crete_db > -20 && niveaux(tout.g).crete_db < 30);
        VERIFIER(denormaux(tout.g) == 0);
        empreintes[tour] = empreinte(tout);
    }
    VERIFIER(empreintes[0] == empreintes[1]);
}
