# bras/grille : peindre les notes au doigt (S521)

La page STEPS d'une mélodie et d'un kit : seize pas en travers, dix notes ou huit fûts en hauteur. La page elle-même, sa ligne A B C D et son panneau sont à `../pages/steps/` et `../pas/`.

| Fichier             | Quoi                                                                                                                |
| ------------------- | ------------------------------------------------------------------------------------------------------------------- |
| `loi.ts`            | sans écran : ce qu'on voit (`voir`, `posees`), où l'on est (`cadrer`), ce qu'écrit un doigt (`commencer`, `suivre`) |
| `peindre.ts`        | un trait : un seul à la fois, un seul numéro, un seul « défaire » ; ce qu'il pose s'entend à l'arrêt                |
| `fenetre.svelte.ts` | les dix notes qu'on voit, piste par piste ; rien ne s'en garde avec le morceau                                      |
| `grille.ts`         | le dessin et ses cibles (`grille`, `noms de la grille`)                                                             |

## À savoir

- **Le premier point du trait décide** : parti du vide, il pose ; parti d'une note, il efface. Tout le trait fait pareil. Entre deux points, chaque colonne traversée est faite, si vite qu'aille le doigt.
- **Un trait pose des notes d'un pas**, séparées ; LENGTH, au panneau, les allonge. Effacer vide les colonnes traversées.
- **Rien hors de la variation qu'on voit** : `suivre` ne rend jamais un rang d'ailleurs.
- **Un son découpé** (S725) : une ligne par tranche, la première en haut, dix à la fois. Une note posée tient jusqu'à la suivante ; sur la queue d'une autre, elle se rejoue au lieu de s'effacer.
- **Une note hors de la gamme** garde sa ligne tant qu'elle est là. Une note au-dessus ou au-dessous de ce qu'on voit a sa flèche au bord, dans sa colonne.
- **En pointillé** : ce que l'app propose, et une note dont CHANCE est sous 100.
- **AGAIN** (`uneAutreIdee`, `../idee-loi.ts`) saute les graines qui redisent ce qu'on entend, ou ce qui est écrit.
- **Les motifs prêts** : sur un kit ou un bras qui joue ses notes, ‹ › tournent entre l'idée tirée au sort et les motifs (`autourDe`, `../idee-loi.ts` ; `modele/motifs.ts`). Une basse se pose à l'octave des notes de la piste.
- **Une idée se retouche** (`../idee.ts`) : peindre dessus change la proposition, pas le morceau.
- **Le retard** se mesure du doigt posé à la réponse du moteur, `sorties_lire` partant derrière le pas dans la même file (`pong` est pris par le pont, il n'arrive pas à la page).

Essais : `essais/unitaires/bras-grille.test.ts`, `essais/app/bras-grille.test.ts` (devant le vrai moteur ; ses photos, son retard et ce que coûte une image dans `mac/build/bras-photos/`).
