// TakoTakt Atelier : le projet de charge de l'ossature. 32 voix d'exemple tenues sur les quatre pistes
// d'instrument (huit chacune), chacune avec deux fils de modulation et deux effets d'exemple ; la
// batterie d'exemple frappée quatre fois par seconde ; des envois vers les deux retours.
//
// Il sert à l'essai de l'empreinte (un fil ou un par piste : le même son) et à « make -C mac banc ».
#pragma once

#include "effets/exemple/gain.h"
#include "mesures/banc.h"

namespace atelier::banc {

// Tant qu'il vit, le gain d'exemple tient la place de la Saturation.
struct GainALaPlaceDeLaSaturation {
    fabrique::FaitEffet avant;
    GainALaPlaceDeLaSaturation() : avant(fabrique::remplacer_effet(reg::code_module::saturation, effets::gain_pour_saturation)) {}
    ~GainALaPlaceDeLaSaturation() { fabrique::remplacer_effet(reg::code_module::saturation, avant); }
};

inline OptionsEtabli options_de_charge(double frequence, int fils) { return {frequence, fils, true, 1}; }

// Pose le projet et tient ses 32 notes. À appeler sous un GainALaPlaceDeLaSaturation.
inline void poser_la_charge(Etabli& e) {
    for (int t = 0; t < 4; t++) {
        e.regler(t, "melange.osc1", 6);
        e.regler(t, "filtre1.coupure", 1500 + 500 * t);
        e.regler(t, "filtre1.reso", 30);
        e.regler(t, "env_mod.declin", 400);
        e.regler(t, "tranche.pano", -60 + 40 * t);
        e.regler(t, "tranche.envoi_echo", 20);
        e.regler(t, "tranche.envoi_reverbe", 10);
        e.regler(t, "macro.valeur", 40, 0);
        e.fil(t, 0, reg::source::macro1, "filtre1.coupure", 30);
        e.fil(t, 1, reg::source::env_mod, "osc1.fin", 5);
        for (int emplacement = 0; emplacement < 2; emplacement++) {
            e.effet(t, emplacement, "saturation");
            e.regler(t, "saturation.sortie", emplacement == 0 ? -3 : 3, emplacement);
        }
    }
    e.regler(PISTE_BATTERIE, "tranche.volume", -12);
    e.regler(PISTE_BATTERIE, "tranche.envoi_reverbe", 15);
    for (int f = 0; f < FUTS; f++) e.regler(PISTE_BATTERIE, "fut_corps.accord", 50 + 40 * f, f);
    for (int t = 0; t < 4; t++)
        for (int k = 0; k < 8; k++) e.note(t, 36 + 12 * t + 3 * k + (k % 2), 100);
}

// Rend « secondes » de la charge, la batterie frappée quatre fois par seconde.
inline Son rendre_la_charge(Etabli& e, double secondes) {
    Son tout;
    tout.frequence = e.frequence();
    const int quarts = static_cast<int>(secondes * 4);
    for (int q = 0; q < quarts; q++) {
        e.frapper(q % FUTS, 90 + q % 30);
        const Son s = e.rendre(0.25);
        tout.g.insert(tout.g.end(), s.g.begin(), s.g.end());
        tout.d.insert(tout.d.end(), s.d.begin(), s.d.end());
    }
    return tout;
}

}  // namespace atelier::banc
