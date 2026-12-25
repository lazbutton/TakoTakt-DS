# essais/plugins : les plugins

**Le plugin d'essai** (`vst3/essai.cpp`) est le seul que chargent les essais. CMake en fait de vrais paquets, dans `build/<le moteur>/plugins/` :

| Paquet | Ce qu'il fait |
|---|---|
| `essai/Essai.vst3` | « Éssai Gain » (un gain, un retard de 0 à 8 192 trames, une « folie » : pas un nombre, un infini, une exception, se figer, planter ; ou le tempo et la place au lieu du son) et « Essai Mono » (32 bits, mono, ×0,5) |
| `casses/Plante.vst3` | plante en se chargeant |
| `casses/Refuse.vst3` | se charge et ne donne rien |
| `muet/Muet.vst3` | ne répond jamais |

**Sa vue** (`vst3/vue.mm`, S222) : une case, « Half », qui met le gain à ×0,5 et demande une fenêtre plus haute. `vst3/vue.h` dit comment lui faire tenir sa fenêtre de travers : lente, refusée, une question posée, un plantage.

En jouant, « Éssai Gain » alloue, prend un verrou et dérègle le processeur, comme de vrais plugins : si la barrière fuyait, RealtimeSanitizer le dirait. Il plante si l'hôte ne suit pas l'ordre de VST3 (le régler allumé, le faire jouer éteint).

- `son.cpp` : dans l'établi. Le gain au bit près, les retards rattrapés, les gestes qui ne claquent pas, les fautes, l'état.
- `chercher.cpp` : la recherche, la liste gardée, les `moduleinfo.json`.
- `fenetre.mm` : la fenêtre (`atelier-essais plugins_fenetre`). Dans l'essai, où l'on clique la case ; puis dans le vrai moteur lancé, dont la boucle tourne. **Aucune ne se voit**, et chaque essai le vérifie.
- `un_moteur.h` : le moteur entier avec ce qu'il dit des plugins, et un petit morceau qui en porte un.
- `moteur.cpp` : par les messages. Ceux qui manquent, l'export dans l'autre processus, le moteur qui tombe et se relève.

`DesPlugins ici;` (`outils_plugins.h`) dit au moteur, le temps de l'essai, où chercher et où garder sa liste. Sans lui, il ne cherche nulle part.

**Mesuré** (48 kHz ; `atelier-essais plugins_arriver`, un sinus de 208 Hz tenu, au-dessus de 3,5 kHz) :

| Promesse | Visée | Mesure |
|---|---|---|
| Le gain attendu, au retard dit, à 44,1, 48 et 96 kHz | | au bit près |
| Une piste voisine, plugin de 0, 819 et 8 192 trames | alignée | au bit près, dès la première note |
| Sans plugin, ou coupé, ou à 0 % | l'entrée | au bit près |
| Il arrive, se coupe, revient | sous −90 dB | −112, −111, −112 dB |
| Un autre à sa place, son retard change, il s'en va | sous −90 dB | −100, −104, −105 dB |
| L'export, contre le même morceau sans lui | ×0,5 | sous −120 dB |
| L'état, aller et retour | | à l'octet près |
| Ce que coûte un emplacement, plugin d'essai compris (`--banc plugins_ce_que_coute_la_loge`) | | 0,12 % d'un cœur |

Ce qui ne s'essaie pas ici : un vrai plugin, sa licence, sa charge.
