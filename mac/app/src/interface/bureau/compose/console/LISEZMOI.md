# Les bras de COMPOSE : la console, et la pieuvre

Une ligne par bras, tout à sa place et toujours là, et à sa gauche la pieuvre qui les tient (S821). La place de chacune vient de `../place.ts` ; la maquette est `outils/maquette_compose/` (`bras`, `pieuvre`).

| Fichier                      | Quoi                                                                                              |
| ---------------------------- | ------------------------------------------------------------------------------------------------- |
| `piece.ts`                   | la console : ses trois zones, et ce que fait chaque cible                                         |
| `loi.ts`                     | où va chaque chose sur une ligne, sans écran                                                      |
| `vue.svelte.ts`              | ce qu'on montre de chaque bras (`vue.lignes`, `vue.faders`), relevé par son texte                 |
| `niveau.ts`                  | `niveauDe(X, qui, tranche)` : un niveau lissé, qui retombe à l'arrêt et laisse l'écran se reposer |
| `tire.svelte.ts`             | un son, un effet tiré d'une autre pièce (`compose.tire`) : le bras dessous, et le lâcher          |
| `mots.ts`                    | un nom coupé, un son écrit en entier, « ··· » ; la colonne d'avant s'en sert                      |
| `../poulpe/piece.ts`         | la pieuvre, ses bras, et ce que l'app annonce                                                     |
| `../poulpe/loi.ts`           | comment elle bat, dort, regarde                                                                   |
| `../poulpe/veille.svelte.ts` | ce qui la tient éveillée : la main                                                                |
| `../poulpe/tete.ts`          | sa tête et ses yeux, pris au Pupitre (`poulpe.js`) avec leurs types                               |

## Les cibles

`ligne 2`, `couper 2` et `ajouter un bras` ont les noms de la colonne ; `seul 2` et `volume 2`, ceux de MIX. De plus : `valeur 2` (les dB, qu'un clic fait taper), `··· 2`, et `elle`, la pieuvre.

- **`··· 2` n'a qu'un `menu`, pas de `faire`** : le clic gauche doit l'ouvrir aussi, c'est à `souris.ts` (S826). Le même menu est au clic droit de la ligne : `menuDuBras` de `../../gestes.ts`.
- **Le fader ne choisit pas le bras**, pour en régler huit d'affilée ; tirer la ligne de côté, si, comme dans la colonne.
- **Du côté DS**, le volume est éteint : la console ne l'écoute pas.

## À savoir

- **Trois zones** : les mots, les faders, les niveaux. En lecture, seuls les niveaux se refont, par-dessus. Un relevé passe par `vue` : lire `atelier.projet` en dessinant referait la ligne à chaque cran d'un fader.
- **La corde du bas** de chaque bras s'appelle `rang <tranche>`, et la carte la continue sous ce nom ; une onde les descend quand la lecture part. Celle du volume : `volume 1` à `volume 8`.
- **Lâcher** : au lever de la souris, la pièce qui est dessous met `compose.tire` à null, puis appelle `lacher`. S'il y est encore après, personne ne l'a pris : la pièce d'où il vient le range.
- **Elle n'a pas d'horloge.** La lecture la fait vivre ; à l'arrêt, `veille` lance un mouvement de 2,6 s à chaque geste, et un réveil d'une demi-minute l'endort. « Réduire les animations » ne lance rien.
- **Une annonce** (`annoncer`, `briques.passer`) passe une ou deux secondes au-dessus d'elle, sans prendre la souris. Couper et écouter seule ne s'annoncent pas ici : on voit le bras se ranger.
