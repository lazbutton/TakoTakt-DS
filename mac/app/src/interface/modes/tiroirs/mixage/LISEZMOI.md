# mixage : le tiroir, et les tranches de la bande

S107 de `mac/PLAN-COMPO.md`. Les mêmes tranches à deux endroits : le tiroir qui recouvre la bande en places (`Tiroir.svelte`, `modes.deplierLeMixage()`), et la bande elle-même quand `modes.taille.bande` vaut `'tranches'`, où le tiroir ne s'ouvre pas (`zones/pistes/Zone.svelte`). D'après `tiroir_mixage`, `tranche2`, `tranche_etroite2`, `bande_tranches` et `tranche_large` d'`outils/maquettes_compo.py` ; ses planches : `compo/CompoMixage`, `CompoMoyen`, `CompoGrand`, `CompoGrandMelodie`.

| Fichier          | Quoi                                                                                             |
| ---------------- | ------------------------------------------------------------------------------------------------ |
| `Tiroir.svelte`  | la tête de la bande, une tranche par piste, les places libres, les retours et le général         |
| `Piste.svelte`   | la tranche d'une piste, en une colonne (le tiroir) ou en deux (la bande d'une grande fenêtre)    |
| `Bus.svelte`     | un retour, ou le général : M et S, sa chaîne, son long fader et ses niveaux                      |
| `Sorties.svelte` | le filet, les deux retours, le général                                                           |
| `Effets.svelte`  | la chaîne d'une tranche : poser, couper, déplacer, retirer ; « +2 » quand elle ne tient pas      |
| `mesures.ts`     | ce que mesurent les tranches, sans écran : la course des faders, les lignes, la place du spectre |
| `vue.ts`         | sa vue (`Mixage`) ; celles de la bande en tranches sont dans `zones/pistes/vue.ts`               |

Ses textes : `textes/compo-mixage.ts`, et ceux de la chaîne et des molettes, qui sont à `textes/mixer.ts`. Son essai : `essais/app/compo-mixage.test.ts`.

## Ce qu'elles font

- **Une tranche de piste** : toute la piste comme à sa place (`zones/pistes/gestes.ts` pour couper et écouter seule, `bande.fader(place)` pour le long fader, qui suit « Les faders » : volumes, panos, envois, macros), plus sa chaîne, les envois à l'écho et à la réverbe, et le pano. Son haut est son bouton : un clic la choisit, en Live la coupe ; le motif, le spectre et les vides aussi. Dans la bande, un clic droit ouvre le menu de la piste partout sur la tranche. Un contrôleur qui tient un fader (`bande.tenus`, de 0 à 7, 8 pour le général) en cerne la poignée.
- **La chaîne** : les gestes sont ceux de `lieux/mixer/chaine.ts`. Un clic sur une pastille ouvre couper, monter, descendre, retirer, et « Ouvrir dans Sculpter » (le tiroir du son, à ses effets) ; au clavier, Suppr retire, Option ↑ ↓ déplace. Ce qui ne tient pas dans la hauteur se range derrière « +2 » : rien ne défile ni ne se coupe à moitié.
- **Les retours et le général** : les gestes de `lieux/mixer/gestes.ts`. Le général a son limiteur en pastille. Le « + » se montre au survol, dans le coin : les planches n'en montrent pas.
- **La bande** : le motif, le spectre et la courbe des égaliseurs, puis la chaîne et les molettes à gauche, le fader à droite. Sous 178 de large (une fenêtre étroite et haute, 1180 × 1100 par exemple), elle prend la forme du tiroir.
- **Le spectre** ne se montre que si 70 points de haut lui restent : 150 à 2560 × 1440 avec deux effets, 89 à 2560 × 1300, jamais à 1920 de large, où les molettes s'empilent. Le moteur ne le calcule que ce temps-là (`regarder`).

## Ce qu'elles coûtent

À 2560 × 1440, une note posée par image coûte 2,4 à 2,5 ms, la bande en tranches, pour 2,0 à 2,2 repliée (S113 ; 4,2 à 4,3 et 3,5 à 3,7 avant elle, à la même charge). Ce qu'il a fallu : une tranche est un bloc à part (`contain: layout`), que le navigateur garde dessiné ; ses mesures (`large`, `course`…), que la bande calcule d'après la chaîne la plus longue, donc d'après le projet, sont relues une seule fois par `pose` au lieu de réveiller chaque diode et chaque molette ; son motif a son propre `pose`. Restent les diodes des retours et du général (`Bus.svelte`), qui se réveillent encore à chaque note. Ce qui s'ajoute à une tranche passe par `pose`. Le détail et l'essai : `zones/grille/LISEZMOI.md`, « Le calcul par image ».

## Ce que les planches ne montrent pas

M et S sur les retours et le général ; « +2 » ; la forme en une colonne d'une bande étroite. Le tiroir n'a ni menu de piste ni glissé (la bande les a) : on replie pour les retrouver. Restent à Mixer seulement, jusqu'à la bascule : le temps et le retour de l'écho, le lieu et la durée de la réverbe, le plafond et le continu du général, la largeur d'une tranche, l'intensité et sa courbe, la crête, ce que retient le limiteur et l'export.

## Les écarts mesurés (24 décembre 2026)

| Vue (planche)                                    | Zone                    | Pixels différents |
| ------------------------------------------------ | ----------------------- | ----------------- |
| `Mixage` (`compo/CompoMixage`)                   | le tiroir, 1408 × 574   | 0,33 %            |
| `PistesMoyen` (`compo/CompoMoyen`)               | la bande, 1888 × 415    | 0,90 %            |
| `PistesGrand` (`compo/CompoGrand`)               | la bande, 2520 × 575    | 0,56 %            |
| `PistesGrandMelodie` (`compo/CompoGrandMelodie`) | la bande et ses repères | 0,74 %            |

Ce qui reste : M et S des retours, « 6/16 » au lieu de « Ruban » (le registre n'a pas d'écho « ruban »), les diodes des molettes (15 au lieu de 13, celles de `lieux/mixer/Rond.svelte`).
