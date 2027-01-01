// TakoTakt Atelier : le haut-parleur de l'appareil reviendrait-il dans son micro ? Un bras qui joue l'entrée (voix/machine.h)
// ferait alors un larsen : il se tait tant que ni casque ni carte son n'est branché.
#pragma once

#include <string>

namespace atelier::materiel {

// L'entrée et la sortie ouvertes, par leur id. Sur un iPhone, c'est le chemin que le système a choisi qui répond (les id n'y
// disent rien) ; il se relit dès qu'il change. Sans attente : à demander à chaque ronde. Pas dans le fil du son.
bool ferait_un_larsen(const std::string& entree, const std::string& sortie);

}  // namespace atelier::materiel
