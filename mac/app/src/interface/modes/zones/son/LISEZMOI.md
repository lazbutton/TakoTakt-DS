# La zone du son (S106)

À droite de la grille en Compo : le son de la piste choisie, ses huit macros, puis le motif ou le pas tenu. Les planches : la zone du son de `compo/Compo`, `CompoMelodie`, `CompoReperes`, `CompoMoyen` et `CompoGrand` (`panneau2()` d'`outils/maquettes_compo.py`).

| Fichier               | Ce qu'il est                                                                                        |
| --------------------- | --------------------------------------------------------------------------------------------------- |
| `Zone.svelte`         | Le panneau : « Le son » et Sculpter, puis les blocs ci-dessous                                      |
| `LeSon.svelte`        | La tuile, le nom, la famille ; précédent, suivant, Changer, Varier                                  |
| `LesMacros.svelte`    | Deux rangées de quatre molettes ; la valeur verrouillée par le pas tenu, en citron                  |
| `LeMotif.svelte`      | Un pas, Sens et Octaves (arpège), Égrener (accords), Swing, Humain                                  |
| `LePas.svelte`        | Force, Durée ou Répéter, Chance, puis les verrous                                                   |
| `ToutRegler.svelte`   | « Tout régler » : le volet de tout le pas et de tout le motif (`detail.svelte.ts` : ouvert, ou non) |
| `Ligne.svelte`        | Une rangée : le nom, ce qui le règle, la valeur                                                     |
| `disposition.ts`      | La mise en page, sans écran : à quel point se resserrer, et si le motif reste                       |
| `pas.ts`              | Le pas tenu, lu dans la piste : son nom et ses verrous                                              |
| `vue.ts`              | Les vues contre les planches : `node outils/galerie.ts --compo Son`                                 |
| `textes/compo-son.ts` | Les mots propres à la zone ; les autres viennent du dock, de Composer et de la barre                |

L'essai : `essais/app/compo-son.test.ts`.

## Ce qu'elle lit, ce qu'elle écrit

- La piste : `atelier.piste`. Le pas tenu : `lieux.pasTenu` (`{ pas, rangee }` ; à la batterie, la rangée est le fût), **seul** : ni la mesure regardée ni l'octave de la grille. Elle n'en tient ni n'en lâche aucun : c'est à la grille (S104).
- La place : `modes.taille` (`zones.son`, `panneauDuSon`, `grand`).
- Le projet ne change que par `atelier.regler` et `atelier.faire` (`verrouiller`).
- « Sculpter » : `modes.ouvrirTiroir('son')`. Changer et Varier : la grande feuille `sons-complet` (la seconde sur sa page `varier`) ; cette fenêtre n'a pas de mode simple.

## Tout régler (S114)

Le bouton à côté de « Le pas » et de « Le motif » ouvre un volet à gauche du panneau : ce que le panneau n'a pas la place de montrer, et qui ne se réglait que dans Composer complet. Pour le pas : la force au point près, répéter une note, l'élan, le décalage, la note ou le degré, la glisse, et **verrouiller n'importe quel réglage** du son, de la tranche ou d'un effet (sans volet, seule une molette du MiniLab pose un verrou). Pour le motif : sa longueur au pas près, l'octave, ce qu'il joue (arpège, accord, notes), s'il suit les accords, sa transposition.

- C'est `lieux/composer-complet/Panneau.svelte`, tel quel, avec son état (`rouleau.e`). Il règle les pas choisis dans la grille (`ecriture.choisis`), tous d'autant ; sans pas tenu, il en tient un, le premier qui joue. Changer de piste le garde ouvert.
- Un popover, qui ne prend rien au reste : on écrit dans la grille pendant qu'il est ouvert, là où il ne la couvre pas. Échap le ferme sans lâcher le pas ; un tiroir ou Live le ferment aussi.
- L'essai : `essais/app/compo-tout-regler.test.ts`.

## Choix

- Un pas tenu prend la place du motif ; dans une grande fenêtre (`grand`), il se montre au-dessus de lui, si les deux tiennent.
- Seul un pas qui joue se montre : retirer la note tenue rend le motif.
- Swing règle celui du morceau, sauf sur une piste qui a le sien (`motif.swing` au-dessus de 50) : la réglette et son étiquette le disent.
- Quand la hauteur manque, quatre degrés (`disposition.ts`) : la maquette, puis des marges et des rangées plus basses, puis des molettes et des tuiles plus petites, enfin le plus serré (un pas à trois verrous dans la plus petite fenêtre). La longueur du motif et la vitesse ne sont pas ici : la barre des mesures est à la grille.
- Au-delà de trois verrous dans la plus petite fenêtre, leur liste défile, seule.
- Le nom d'un verrou a 104 px (les autres rangées 60) : un nom de macro de douze lettres s'y lit. Sous les molettes aussi : il déborde de sa case, de 4 px de chaque côté au plus.

## Les repères du MiniLab (S111)

MiniLab branché et repères voulus (`lieux.manettes.minilab`, `.reperes`), le son et les macros ont leur cadre et leur étiquette : « la molette », « les 8 molettes ». Une molette qu'on tourne (`lieux.manettes.molettes`) se montre tenue, 800 ms après son dernier mouvement encore : l'appareil ne dit pas quand on la lâche.

Quand le panneau se resserre, l'étiquette du son passe à droite du titre « Le son » au lieu de le couvrir, et les macros gardent 10 px au-dessus d'elles (`disposer(…, repere)`) pour que l'étiquette ne touche pas leurs numéros.

## Les écarts mesurés (24 décembre 2026)

La zone du son seule, à la taille de sa planche, devant le faux moteur.

| Vue (planche)                                 | Taille      | Zone      | Pixels différents |
| --------------------------------------------- | ----------- | --------- | ----------------- |
| `Son` (`compo/Compo`)                         | 1440 × 900  | 316 × 636 | 0,69 %            |
| `SonMelodie` (`compo/CompoMelodie`)           | 1440 × 900  | 316 × 636 | 0,01 %            |
| `SonReperes` (`compo/CompoReperes`)           | 1440 × 900  | 316 × 636 | 0,25 %            |
| `SonMoyen` (`compo/CompoMoyen`)               | 1920 × 1080 | 348 × 571 | 0,77 %            |
| `SonGrand` (`compo/CompoGrand`)               | 2560 × 1440 | 392 × 761 | 0,58 %            |
| `SonGrandMelodie` (`compo/CompoGrandMelodie`) | 2560 × 1440 | 392 × 761 | 0,76 %            |

`SonReperes` compare aussi la grille, avec ses coins blancs : 0,00 %.

Ce qui reste : le bouton de « Tout régler », que les planches n'ont pas ; le dessin du son est la forme du son de la sonothèque, pas les barres tracées à la main des planches, et « Brillance » s'écrit en entier dans un verrou (elles écrivent « Brill. »).
