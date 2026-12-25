// TakoTakt Atelier : la vue du plugin d'essai. Une case, « Half » : cochée, le gain est à ×0,5 (0,25) ; sinon à ×1 (0,5).
// Cochée, elle demande aussi une fenêtre plus haute.
//
// La « folie » du plugin, sous 0,05 (il joue alors comme si elle était à 0), dit comment sa fenêtre se tient :
//   0,010  elle met trois dixièmes de seconde à s'ouvrir
//   0,015  la case se coche toute seule, un vingtième de seconde après
//   0,020  elle refuse de s'ouvrir
//   0,025  elle pose une question en s'ouvrant, et attend la réponse une seconde et demie dans une boucle à elle
//   0,030  la même question, un vingtième de seconde après s'être ouverte ; le gain passe d'abord à 0,4, et la case se coche ensuite
//   0,035  elle plante en s'ouvrant
//   0,040  la question du 0,030, mais personne n'y répondra jamais
#pragma once

#include <functional>

#include "pluginterfaces/gui/iplugview.h"

namespace essai {

// Ce que la vue fait à son contrôleur.
struct Regle {
    virtual ~Regle() = default;
    virtual double lire_reglage(int id) const = 0;
    virtual void tourner(int id, double v) = 0;     // comme sous la main : il commence, bouge, finit
    virtual void tenir(bool oui) = 0;
    virtual void suivre(std::function<void()> quand) = 0;   // un réglage a changé d'ailleurs ; vide : plus personne ne suit
};
Steinberg::IPlugView* faire_la_vue(Regle& r);

}  // namespace essai

// Pour les essais : les vues qui vivent encore.
extern "C" __attribute__((visibility("default"))) int essai_vues_vivantes();
