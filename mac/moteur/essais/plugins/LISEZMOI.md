# essais/plugins : les plugins

**Le plugin d'essai** (`vst3/essai.cpp`) est le seul que chargent les essais. CMake en fait de vrais paquets, dans `build/<le moteur>/plugins/` :

| Paquet | Ce qu'il fait |
|---|---|
| `essai/Essai.vst3` | « Éssai Gain » (un gain, un retard de 0 à 8 192 trames, une « folie » : pas un nombre, un infini, une exception, se figer, planter ; ou le tempo et la place au lieu du son) et « Essai Mono » (32 bits, mono, ×0,5) |
| `casses/Plante.vst3` | plante en se chargeant |
| `casses/Refuse.vst3` | se charge et ne donne rien |
| `muet/Muet.vst3` | ne répond jamais |
| `boutons/Boutons.vst3` | « Essai Buttons » (`vst3/boutons.cpp`, S640) : trois mille boutons, dont un volume qui suit VST3 en ligne droite d'un point au suivant, un choix à cinq positions, un qui plante, un qui fait rendre au plugin la valeur qu'il a reçue au lieu du son. Il se tient de travers quand l'essai le lui dit : ses deux moitiés dans une même mémoire, comme JUCE ; bavard ; un bouton disparu |

**Le synthé d'essai** (`synthes/Synthe.vst3`, « Essai Synth », `vst3/synthe.cpp`, S641) : aucune entrée de son, une sortie en 32 bits. Une note y est un plateau, sa force fois Level, ou un sinus ; il sait être en retard, planter à la note suivante, rendre autre chose que du son. **Il tient un journal** de ce qu'on lui joue, à la trame, et plante si l'hôte lui parle de travers : une note hors du bloc, en désordre, une fin sans début, une hauteur jouée deux fois.

**Sa vue** (`vst3/vue.mm`, S222) : une case, « Half », qui met le gain à ×0,5 et demande une fenêtre plus haute. `vst3/vue.h` dit comment lui faire tenir sa fenêtre de travers : lente, refusée, une question posée, un plantage.

En jouant, « Éssai Gain » alloue, prend un verrou et dérègle le processeur, comme de vrais plugins : si la barrière fuyait, RealtimeSanitizer le dirait. Il plante si l'hôte ne suit pas l'ordre de VST3 (le régler allumé, le faire jouer éteint).

- `son.cpp` : dans l'établi. Le gain au bit près, les retards rattrapés, les gestes qui ne claquent pas, les fautes, l'état.
- `chercher.cpp` : la recherche, la liste gardée, les `moduleinfo.json`.
- `fenetre.mm` : la fenêtre (`atelier-essais plugins_fenetre`). Dans l'essai, où l'on clique la case ; puis dans le vrai moteur lancé, dont la boucle tourne. **Aucune ne se voit**, et chaque essai le vérifie.
- `boutons.cpp` : ce que tiennent les places (`atelier-essais plugins_boutons`). Ce qui les mène, ce qu'on tourne chez le plugin, l'état qu'on garde, l'export, un plantage, le spectre avant les effets.
- `synthe.cpp` : un synthé à la place des voix (`atelier-essais plugins_synthe`).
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

**Les boutons, mesurés** (S640 ; `atelier-essais plugins_boutons`, un sinus de 208 Hz tenu) :

| Promesse | Visée | Mesure |
|---|---|---|
| Un LFO, un LFO à 20 Hz, un pas, une macro, la molette, l'app mènent le volume du plugin | le son sans lui, fois la valeur de la place, trame par trame | −319 dB d'écart au pire |
| Aucune marche dans ce que reçoit le plugin | rien qui saute d'une trame à l'autre | 0,0021 de sa course au plus : un pas, 0,4 en 4 ms ; 0,0010 pour le LFO à 20 Hz |
| Ce qui en paraît au-dessus de 3,5 kHz | sous −85 dB | −91 dB (un pas), −101 (l'app, une macro), −109 et −148 (les LFO) |
| Un bouton à cinq positions, de la première à la dernière | aucune de celles d'entre les deux | aucune, par l'app comme par un pas |
| L'état lu vingt-quatre fois sous un LFO et un pas | la base, toujours les mêmes octets | à l'octet près ; le son, au bit près celui d'un moteur à qui l'on ne demande rien |
| L'export, contre la lecture (une enveloppe, un pas, une base tournée chez le plugin) | sous −90 dB | au bit près, et deux exports pareils |
| Ce que coûte une place menée (`--banc plugins_boutons`) | | 0,011 % d'un cœur |

Un LFO libre n'en est pas au même point d'une lecture à l'autre, avec ou sans plugin : c'est pourquoi l'export se compare avec une enveloppe.

**Un synthé, mesuré** (S641 ; `atelier-essais plugins_synthe`) :

| Promesse | Visée | Mesure |
|---|---|---|
| Une note, une fin, à la trame où le séquenceur l'a mise (97,3, 143,7 et 251,1 BPM, un swing de 62 %, puis un arpège) | à la trame | 271 sur 271 |
| Un pas qui verrouille un bouton | la note l'a dès sa première trame, la suivante a repris la base | à la valeur exacte |
| 4 096 trames de retard, contre aucune | le même son, plus tard, l'autre piste avec lui | au bit près |
| Arrêter, relâcher, changer de scène, de sorte, de morceau, l'ôter | aucune note tenue | aucune |
| Sans synthé, un synthé qui manque, un effet mis là | les voix | les mêmes octets |
| L'export, contre la lecture | sous −90 dB | au bit près, et deux exports pareils |
| Ce que coûte la piste, synthé d'essai compris, tout le moteur avec (`--banc plugins_synthe_cout`) | | 3,3 % d'un cœur ; ses voix à elle, 4,4 % |

**La fenêtre, mesurée** (S222) :

| Promesse | Visée | Mesure |
|---|---|---|
| Des blocs de 128 trames à la priorité du son, pendant 1 307 ouvertures en 12 s (`--banc plugins_fenetre`) | aucun en retard | aucun sur 4 450 ; le pire à 9 % de sa période, tout en calcul |
| Le son d'un morceau pendant que trois fenêtres mettent 0,3 s à s'ouvrir | celui d'un moteur sans fenêtre | au bit près, 400 blocs joués pendant ce temps |
| Ouvrir et fermer cent fois | rien ne reste | ni vue ni fenêtre. `leaks` ne trouve que trois connexions de macOS (AppIntents), ouvertes une fois pour toutes |
| Un réglage tourné dans la fenêtre arrive à l'app | moins d'une seconde | une ronde (0,1 s au plus), puis 0,25 s entre deux messages |

**À la priorité ordinaire**, celle de tous les fils avec `--sans-son`, un bloc arrive parfois en retard, avec ou sans fenêtre (2 et 1 sur 4 450, sous une charge de 4 à 5) : c'est l'ordonnanceur, et la mesure le montre à côté. Elle ne juge que la priorité du son, celle d'une vraie carte.

Ce qui ne s'essaie pas ici : un vrai plugin, sa licence, sa charge ; et d'une fenêtre, ce qui se voit : qu'elle passe devant l'app, qu'elle prenne le clavier, qu'elle vienne sur l'app en plein écran.
