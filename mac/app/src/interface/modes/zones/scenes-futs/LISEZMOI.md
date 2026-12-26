# scenes-futs : les scènes, fût par fût (S323)

Le centre du Live quand on y ouvre la batterie (`futs.scenes`), planche `batterie/DrumsLive`. On y entre par la tête de la batterie, dans la matrice des pistes (`../scenes/matrice/Matrice.svelte`, `parFut`) ; « ‹ Tracks » en sort.

| Fichier       | Quoi                                                                                                                          |
| ------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| `Zone.svelte` | huit scènes par huit fûts, l'énergie de chaque scène, la scène                                                                |
| `place.ts`    | les largeurs et les hauteurs, d'après `modes.taille.zones['scenes-futs']` ; dans une petite fenêtre, les cases cèdent d'abord |

- **Rien de neuf dans les gestes** : une case, une coupure, une scène passent par `../scenes/matrice/gestes.ts` et `Scene.svelte`, avec les huit dernières colonnes de `colonnes.ts`. `scene.fut1` à `scene.fut8`, `fut_jeu.muet`.
- **L'énergie d'une scène** est `scene.energie`, par `../futs/Energie.svelte`, la réglette de la tête d'un kit. Elle s'ajoute à celle du motif et à la main.
- **Une scène ne dit rien d'un kit de plus** : seule la batterie de la tranche 4 a cette zone.
