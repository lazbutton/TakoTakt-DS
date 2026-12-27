# La zone du son (S106)

**Un kit a son panneau à lui**, `../fut/` (S312), qui reprend d'ici `LesMacros`, `ToutRegler` et le volet des macros.

À droite de la grille en Compo : le son de la piste choisie, ses huit macros, puis le motif ou le pas tenu. Les planches : la zone du son de `compo/Compo`, `CompoMelodie`, `CompoReperes`, `CompoMoyen` et `CompoGrand` (`panneau2()` d'`outils/maquettes_compo.py`). Depuis S220 (`mac/PLAN-SIMPLE.md`) elle est allégée et ne suit plus les planches sur ce point : voir « Le son, allégé (S220) ».

| Fichier                 | Ce qu'il est                                                                                        |
| ----------------------- | --------------------------------------------------------------------------------------------------- |
| `Zone.svelte`           | Le panneau : « Le son » et Sculpter, puis les blocs ci-dessous                                      |
| `LeSon.svelte`          | ‹ la tuile, le nom, la famille et ses deux mots › ; « Vary » et « Keep » (Expert : Changer, le dé)  |
| `LesMacros.svelte`      | Deux rangées de quatre molettes ; la valeur verrouillée par le pas tenu, en citron                  |
| `VoletDesMacros.svelte` | Ce que mène une macro, et de quoi l'assigner (`macros.svelte.ts` : son état)                        |
| `LeMotif.svelte`        | Un pas, Sens et Octaves (arpège), Égrener (accords), Swing, Humain                                  |
| `LePas.svelte`          | Force, Durée, Chance, puis les verrous                                                              |
| `ToutRegler.svelte`     | « Tout régler » : le volet de tout le pas et de tout le motif (`detail.svelte.ts` : ouvert, ou non) |
| `Ligne.svelte`          | Une rangée : le nom, ce qui le règle, la valeur                                                     |
| `disposition.ts`        | La mise en page, sans écran : à quel point se resserrer, et si le motif reste                       |
| `pas.ts`                | Le pas tenu, lu dans la piste : son nom et ses verrous                                              |
| `vue.ts`                | Les vues contre les planches : `node outils/galerie.ts --compo Son`                                 |
| `textes/compo-son.ts`   | Les mots propres à la zone ; les autres viennent du dock, de Composer et de la barre                |
| `textes/simple-son.ts`  | « Vary », « Keep », leurs bulles et les lignes d'aide (`AIDE`)                                      |

Les essais : `essais/app/compo-son.test.ts` (les réglages, rien de coupé), `essais/app/simple-son.test.ts` (le son allégé, le vrai moteur, le MiniLab) ; de « Changer » au son choisi, par de vrais clics : `essais/app/compo-sons.test.ts`.

## Le son, allégé (S220)

De haut en bas : **‹ le nom ›** (le nom ouvre la feuille `sons`, ‹ et › passent au voisin de la famille, `sonotheque.voisin`), sa famille et ses deux mots ; **« Vary »** (`sonotheque.varier()` : une autre version, sur place, une annulation par appui) et **« Keep »** (`sonotheque.garder()` : dans « Mes sons ») ; les huit molettes, sous leurs noms (ceux de `modele/huit.ts` quand le son suit la règle, les siens sinon) ; le motif ou le pas.

- ‹ › sont grisées quand il n'y a nulle part où aller (`sonotheque.aCote(1) === null`).
- La molette du MiniLab écoute la même liste que ‹ › (`etat/manettes/sons.svelte.ts`, `sonotheque.aCote`) ; son appui garde.
- **Expert** rend « Changer » et le dé, qui mènent à la grande feuille (`sons-complet`, le dé sur sa page `varier`), le bouton au survol d'une molette, le clic droit et le volet des macros. Quitter Expert ferme le volet. La bulle d'une molette dit ce qu'elle mène dans les deux cas.
- Chaque élément neuf porte `data-aide="son-…"` ; sa ligne est dans `textes/simple-son.ts`.

## Ce qu'elle lit, ce qu'elle écrit

- La piste : `atelier.piste`. Le pas tenu : `lieux.pasTenu` (`{ pas, rangee }`), **seul** : ni la mesure regardée ni l'octave de la grille. Elle n'en tient ni n'en lâche aucun : c'est à la grille (S104).
- La place : `modes.taille` (`zones.son`, `panneauDuSon`, `grand`).
- Le projet ne change que par `atelier.regler` et `atelier.faire` (`verrouiller`).
- « Sculpter » : `modes.ouvrirTiroir('son')`. Le nom du son : la feuille `sons`. Changer et le dé (Expert) : la grande feuille `sons-complet`.

## Tout régler (S114)

Le bouton à côté de « Le pas » et de « Le motif » ouvre un volet à gauche du panneau : ce que le panneau n'a pas la place de montrer, et qui ne se réglait que dans Composer complet. Pour le pas : la force au point près, répéter une note, l'élan, le décalage, la note ou le degré, la glisse, et **verrouiller n'importe quel réglage** du son, de la tranche ou d'un effet (sans volet, seule une molette du MiniLab pose un verrou). Pour le motif : sa longueur au pas près, l'octave, ce qu'il joue (arpège, accord, notes), s'il suit les accords, sa transposition.

- C'est `modes/zones/son/tout-regler/Panneau.svelte`, tel quel, avec son état (`rouleau.e`). Il règle les pas choisis dans la grille (`ecriture.choisis`), tous d'autant ; sans pas tenu, il en tient un, le premier qui joue. Changer de piste le garde ouvert.
- Un popover, qui ne prend rien au reste : on écrit dans la grille pendant qu'il est ouvert, là où il ne la couvre pas. Échap le ferme sans lâcher le pas ; un tiroir ou Live le ferment aussi.
- L'essai : `essais/app/compo-tout-regler.test.ts`.

## Assigner une macro (S120)

Un son qui arrive sans macros reçoit les siennes : la règle est dans `src/modele/LISEZMOI.md`, « Les macros ». La bulle d'une molette dit ce qu'elle mène ; celle de Decay, d'un son dont l'enveloppe tourne en boucle, ajoute « This sound loops » (elle n'y fait presque rien). Assigner n'est qu'à Expert (S220) : le bouton qui paraît à son survol, ou un clic droit, ouvre le volet ; dans le son en grand, « Macros » dans la tête, ou un clic droit sur une macro de L'essentiel.

- **Assigner** remplace ce qu'elle mène ; **Ajouter** y ajoute. La macro se cerne de citron et attend : le prochain réglage touché se lie. C'est un de ceux que le volet propose, un verrou du pas tenu, une molette de la tranche de la piste (mixage), ou n'importe lequel du son en grand (« Tous les réglages »), où elle attend d'une page à l'autre et où le volet s'efface. Un réglage qui ne se mène pas (une attaque) le dit, et elle attend toujours.
- **Échap** renonce, puis ferme le volet. Changer de piste, une feuille, un autre tiroir ou Live le ferment.
- **Sa course** : la réglette de chaque réglage ; le même réglage de plusieurs fûts n'a qu'une réglette. **Son nom**, **Vider**, **D'office** : une annulation chacun.
- **Au MiniLab** : pendant qu'elle attend, une molette tournée dit de quelle macro on parle, et ne règle rien. Ensuite, et partout ailleurs, les molettes gardent leur rôle.
- **Un projet d'avant**, aux huit macros vides : en tourner une, à l'écran ou au MiniLab, les pose et la règle, d'une annulation.
- L'état, `macros`, vaut pour le panneau, le son en grand et `etat/manettes/de-compo.svelte.ts`. Le son en grand voit la macro comme une source qu'on tient (`sculpter.macro`).

L'essai : `essais/app/compo-macros.test.ts`.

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
