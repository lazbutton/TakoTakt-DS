# zones/scenes-futs : les scènes, fût par fût (S323)

À la place de `zones/scenes` en Live, quand `futs.scenes` est vrai. La tête de la batterie, dans la matrice des pistes, l'ouvre ; « ‹ Tracks » en revient. Planche `batterie/DrumsLive`.

- Une case est `scene.fut1` à `scene.fut8`, l'énergie d'une scène `scene.energie` : cela ne vaut que pour la batterie de la tranche 4.
- Les colonnes sont celles de la matrice (`COLONNES`, les huit fûts), ses gestes les siens (`scenes/matrice/gestes.ts`) ; une scène est `matrice/Scene.svelte`, tel quel.
- La tête d'une colonne coupe le fût partout (`fut_jeu.muet`). Une scène où la batterie ne joue pas est pâle : ses fûts ne s'y entendent pas.
- `place.ts` : où va chaque chose, d'après la taille de la zone.
