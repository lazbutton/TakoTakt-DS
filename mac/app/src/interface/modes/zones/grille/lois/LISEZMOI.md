# composer : la grille d'une piste (S65)

Ce que montre Composer en mode simple quand une piste est choisie : seize pads par mesure sous la boucle, l'accord qui joue au-dessus, le panneau du pas et du motif à droite. D'après `editeur` de `outils/maquettes_grille.py` ; planches `grille/Main`, `ComposerMelodie`, `ComposerBasse`, `ComposerArpege`, `ComposerAccords`, `ComposerDuo`.

| Fichier              | Quoi                                                                                                |
| -------------------- | --------------------------------------------------------------------------------------------------- |
| `Lieu.svelte`        | la carte : le nom de la piste, la mesure, Idées, Doubler, effacer                                   |
| `Grille.svelte`      | les pads, les noms des rangées, l'accord, les numéros ; la case sous la main                        |
| `Panneau.svelte`     | Force, Durée ou Répéter, Chance ; Longueur, Swing, Égrener, Sens, Octaves, Vitesse                  |
| `composer.svelte.ts` | `composer` : ce qu'on regarde, ce qu'on tient, tous les gestes. Sans écran                          |
| `grille.ts`          | `GrilleDePiste` : les rangées, où tombe chaque note, une mesure case par case ; `grilleDe` pour S71 |
| `gestes.ts`          | ce que deviennent les pas : poser, retirer, allonger, mener, effacer, recopier. Des fonctions pures |
| `idees.ts`           | `idee(grille, rang)` : un motif semé pour la piste                                                  |
| `vue.ts`             | six vues contre leurs planches                                                                      |

Commun (`ecrans/`), tel quel : `ecrans/pas/partition.ts` (ce que joue une piste, vérifié contre le code de la DS) et `avec`, `versCela` d'`ecrans/pas/motifs.ts`. Rien n'est recopié.

## Les rangées

C'est le motif qui dit le genre (`motif.sens`, `motif.suit`), pas le numéro de la piste.

| Genre    | Rangées, de haut en bas                                       | Un clic                                                |
| -------- | ------------------------------------------------------------- | ------------------------------------------------------ |
| Batterie | les huit fûts                                                 | la frappe de ce fût                                    |
| Mélodie  | huit notes de la gamme ; ⌄ ⌃ montrent une autre octave        | la note du pas (il n'en a qu'une)                      |
| Basse    | 8, 7, 5, 5 grave, 3, R de l'accord                            | le degré du pas                                        |
| Accords  | les notes de l'accord plaqué, telles qu'elles sonnent         | toute la colonne : le pas joue, ou se tait             |
| Arpège   | les notes de l'accord sur ses octaves (jusqu'à vingt marches) | toute la colonne ; un contour dit où la note tomberait |

- **Une colonne est un pas du motif** : seize par mesure à la double croche, huit à la croche, douze en triolets, trente-deux à la triple. Un temps occupe toujours la même place.
- **Un motif plus court que la boucle s'y répète**, et s'écrit de n'importe quelle mesure ; un mot dit laquelle on redit.
- **Rien n'est caché.** Une note hors des huit rangées de la Mélodie est au bord, dans sa colonne, avec son nom et une flèche ; un clic montre son octave, la mener la pose sous la main. Une note hors de la gamme est sur la rangée du dessous, avec son nom ; elle n'y entre que si on la monte ou la descend.
- **Un arpège au hasard** allume faiblement toutes les notes qu'il peut tirer.
- La fenêtre de la Mélodie se choisit seule tant qu'on n'a rien touché, puis reste (`composer.bas.<piste>`, gardé avec le projet) : la prochaine note ne déplace pas les rangées sous la main.

## Les gestes

| Geste                                 | Ce qu'il fait                                                                                                                                   |
| ------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| clic                                  | pose, ou retire. Sur un autre rang d'un pas qui joue (Mélodie, Basse) : sa note y va, avec sa force. Sur la suite d'une note : elle s'arrête là |
| glisser depuis une case vide          | peint                                                                                                                                           |
| glisser depuis une note               | Mélodie, Basse : la mène ailleurs. Les autres : gomme                                                                                           |
| tirer le bord droit d'une note        | sa durée                                                                                                                                        |
| Option et glisser, Option-clic        | la force, au point près ; la force d'après (fort, moyen, doux). Sur une case vide : une note douce                                              |
| clic droit, Maj-clic, ou tenir 350 ms | choisit le pas, sans rien changer                                                                                                               |
| flèches                               | un autre pas ; ↑ ↓ sur une note de la Mélodie ou de la Basse la montent et la descendent                                                        |
| Maj et ← →, Option et ← →             | la durée ; déplacer                                                                                                                             |
| Entrée ; Suppr ; Échap                | pose ou retire ; retire ; lâche le pas                                                                                                          |

Un geste, une annulation ; il se calcule depuis les pas d'avant lui, donc une note qu'on traîne par-dessus d'autres ne les remplace que là où on la lâche. Retirer une note retire aussi ses verrous. À l'arrêt, ce qu'on pose s'entend tant qu'on appuie ; en lecture, non : la boucle le joue à son tour. Une note ainsi entendue n'est jamais une prise à garder, même si la lecture part aussitôt (`atelier.prises.ecarter`).

- **Doubler** : le motif recopié à sa suite, verrous compris. À 64 pas il n'y a plus la place : la mesure regardée est recopiée dans la suivante. Le bouton dit lequel dans sa bulle ; on regarde ensuite la copie.
- **Idées** remplace le motif de la piste, en une annulation. Semé par le rang de l'idée (`composer.idee.<piste>`, gardé avec le projet) et la piste : le même rang rend les mêmes pas, le clic d'après une autre. Une mélodie prend la longueur de la progression ; l'arpège choisit aussi son sens et ses octaves. Les rythmes sont écrits dans `idees.ts`, le hasard choisit et varie : en ajouter un, c'est ajouter une ligne.
- **Swing** est celui du morceau ; une piste qui a le sien (mode complet) le garde.

## Pour les contrôleurs (S71)

```ts
import { composer } from '../modes/zones/grille/lois/composer.svelte';

composer.grilleDe(atelier.projet, piste); // { rangees, notes: [{ pas, rangee, duree, force }] }, comptées du bas
composer.changerOctave(1, piste); // l'action « octave » ; rend faux si elle n'a rien fait
composer.moitie = 1; // les pads montrent les pas 9 à 16 : le repère les entoure
composer.tenir(pas, rangee); // rangée comptée du haut, comme lieux.tenir ; garde la mesure regardée
```

- `grilleDe` de `grille.ts` est la même, pure : (projet, piste, l'échelon du bas) ; `composer.grilleDe` lui donne l'octave que montre l'écran. `pas` est le rang dans le motif, `rangees` ne dépasse pas huit (un arpège plus haut s'y tasse), une note au bord est au bord. À garder tant que le projet est le même.
- Les gestes prennent des cases de la mesure regardée : `composer.basculer({ r, c })` pose ou retire. Pour un pad, préférer les fonctions de `gestes.ts`, qui prennent un pas.
- Les repères et le mode d'emploi du duo se montrent d'après `lieux.manettes`.

## Ce que les planches disaient autrement

- **L'arpège** : la planche compte une marche par pas. Le moteur, comme la DS, n'avance que sur les pas qui jouent : la grille montre ce qu'on entend. `miniatureDe` de `ecrans/morceau/boucle.ts` compte comme elle depuis S85.
- **« 5b »** est la quinte sous la fondamentale (`BASSE_QUINTE_GRAVE` de la DS), pas une quinte bémol : la rangée se nomme « 5 · quinte grave ». Sa place reste celle de la planche.
- Les octaves de l'arpège sont celles qui sonnent (B3, pas B4) ; les modèles des fûts, ceux du kit.

## L'écart mesuré (23 décembre 2026, à 1440 × 900)

L'éditeur entier : batterie 0,12 %, mélodie 0,04 %, basse 0,08 %, accords 0,11 %, le duo branché 0,03 %. L'arpège : 0,02 % jusqu'au pas 8, 0,13 % pour son panneau, **14,38 % du pas 9 au 16** (voir ci-dessus).

## Ce que les essais vérifient

`essais/unitaires/composer.test.ts` : les notes de `donnees.json` rangée par rangée ; aucune note cachée, sur la démo de la DS et 120 motifs tirés au hasard ; chaque geste, une annulation, à l'octet près ; les idées dans la gamme et sur les accords. `essais/app/grille-composer.test.ts` : les gestes avec de vrais événements, trois tailles de fenêtre, 640 notes (en planchers, ce que coûte une image où ne change qu'un carré de 4 px : la lecture 2,4 à 2,8 fois, peindre 6,4 à 7,1 fois ; les visées, 3 et 8 ; en millisecondes, le chiffre suit la vitesse des cœurs), et avec le vrai moteur ce qu'on pose s'entend. Pas vérifié : l'oreille.
