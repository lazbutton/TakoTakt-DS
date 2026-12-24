# scenes : les scènes du Live

La zone de gauche du Live, à la place de la grille (S110 de `mac/PLAN-COMPO.md`) : huit scènes, huit places. Pas de planche neuve : la disposition est celle de `compo/CompoStructure`, les éléments ceux de `grille/Jouer`, importés de `lieux/jouer/`.

| Fichier       | Quoi                                                                           |
| ------------- | ------------------------------------------------------------------------------ |
| `Zone.svelte` | la matrice de Jouer avec les places pour colonnes, et « Garder ici » par scène |
| `gestes.ts`   | ce qu'on fait d'une scène et d'une case, **sans l'écran** : pour S113          |
| `place.ts`    | la largeur d'une colonne et des scènes, la hauteur d'une rangée (pur)          |

Ses textes : `textes/compo-live.ts` et `textes/jouer.ts`. Son essai, avec celui de la zone `live` : `essais/app/compo-live.test.ts`.

## Ce qu'elle fait

- **Les colonnes sont les places** (`atelier.places`), pas `COLONNES` de Jouer : huit au plus, les fûts n'en sont pas. Une place libre n'a ni tête ni case, mais garde sa largeur : les scènes ne bougent pas quand une piste vient ou s'en va.
- **Une case** dit si la piste joue dans la scène (`scene.…` de `reglageDeScene`). La scène qui joue le fait entendre tout de suite, une autre quand elle part.
- **Une scène** (le composant de Jouer) : la toucher la lance ; son menu la nomme, la double, la déplace, la retire ; sa durée se choisit.
- **« Garder ici »**, à droite de chaque scène, y écrit ce qui joue : les pistes par `atelier.quiJouent` (pas ce qu'on entend), la batterie et ses huit fûts (ceux d'un kit de plus, non : une scène ne sait que s'il joue). À l'arrêt, il est grisé.
- **La durée du morceau**, ses scènes à la suite, se lit sous « Les scènes » (`dureeDuMorceau`, comme à Jouer).
- **Venir ici fait lire le morceau** (`atelier.menerLeMorceau`). En partant (Tab), une scène lancée qui attendait part quand même à sa mesure, comme dans la fenêtre d'aujourd'hui : la bande de Compo la montre.

## Les gestes, sans l'écran (`gestes.ts`)

Une scène se dit par son rang (0 à 7), une piste par sa tranche. Ce qui n'existe pas ne fait rien.

| Geste                                  | Effet                                              | Annulation |
| -------------------------------------- | -------------------------------------------------- | ---------- |
| `lancer(scene)`                        | la lance, ou l'annule si elle attend               | (lecture)  |
| `renoncer()`                           | abandonne la scène qui attend                      | (lecture)  |
| `basculer(scene, tranche, geste?)`     | sa case : jouer, ou non                            | une        |
| `mettre(scene, tranche, joue, geste?)` | la même, à la valeur dite                          | une        |
| `garder(scene)`                        | écrit dans la scène ce qui joue                    | une        |
| `joueDans(scene, tranche)`             | ce que dit la case                                 |            |
| `peutGarder()`                         | quelque chose joue, et le moteur l'a dit           |            |
| `colonnesDesPlaces()`                  | les pistes par place, comme colonnes de la matrice |            |

Les scènes elles-mêmes (ajouter, doubler, déplacer, retirer, nommer) sont les gestes de `modes/zones/scenes/matrice/gestes.ts`, qui ne comptent pas en colonnes.

## Choix

- La colonne des scènes fait de 204 à 300 px ; le reste va aux cases, jusqu'à 80 px de haut (77 × 209 à 2560 × 1440).
- Sous 72 px de large, une tête met son voyant au-dessus du nom et ne dit plus le son.
- Un long nom de piste se coupe dans sa colonne par des points de suspension ; l'`aria-label` de la tête le dit en entier.
