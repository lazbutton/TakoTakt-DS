# Les essais de la nouvelle interface

`make -C pieuvre/essais` : 0 échec. Sur le Mac, sans la DS, une minute et demie.

- `trait` : le crayon. Les planches de la maquette redessinées en C, l'iris dans neuf états, un écran du bas entier, la réduction des textes, puis des gestes au hasard (rien ne sort de la découpe, tout ce qui change est envoyé). `./trait 40000 7` : plus de tours, une autre graine.
- `poulpe` : la pieuvre, ses humeurs, ses poses, la petite ; puis des poses au hasard. `./poulpe 200000 5` : plus de tours, une autre graine.
- `pas` : les cinq dessins de la page Pas dans vingt-quatre états, puis des motifs au hasard. `./pas 200000 5`.
- `moments` : chaque moment au début, au milieu, à la fin et dans l'état de `maquette/reference/`, puis n'importe quel temps et n'importe quels mots. `films_repos.c` (fabriqué par `outils/cuire.mjs`) : l'image de repos de chacun, pour l'essai seul.
- `commun` : l'interface entière sur la fausse DS, amenée dans l'état d'une planche de `maquette/reference/` ; ce qui est sur toutes les pages y est comparé à la même place. Puis les textes (la table triée, les messages traduits), la cadence, la musique relevée (chaque note du synthé, à l'image près), les moments après les gestes. Une page refaite y ajoute ses états : `toucher` et `touche` y mènent l'interface, puis `compare` (l'exemple : `pas`). Puis deux vrais morceaux, sur les cinq pistes, à l'arrêt et en lecture, à la cadence de la DS. `./commun un.sds autre.sds` : ces morceaux seulement, leurs écrans dans `captures/`.
- `interface`, `interface_32` : l'essai d'interface d'aujourd'hui (`../../essais/interface.c`), compilé en place avec la nouvelle interface : tous les gestes, le miroir, la carte, 2 500 gestes au hasard, chaque image contre un dessin complet. `pont.c` lui traduit les écrans, et compte en plus les cadres et les pixels dans la marge à chaque écran complet. Il lit les messages en français : le code les garde ainsi, l'écran seul est en anglais. Ses écrans : `captures/interface/captures/`.
- `duel` : l'interface d'aujourd'hui et la nouvelle, l'une contre l'autre, deux programmes reliés par le vrai protocole de l'ensemble, à temps simulé (dix secondes). Dans les deux sens, une DS ou une machine forte : le chef passe par toutes ses pages, puis fait des gestes au hasard ; le miroir doit montrer la même page, la même case, les mêmes valeurs. Puis les mêmes gestes des deux côtés : la même vue, à l'octet près. Puis un groupe, par la box et sans box. `./duel 500 7` : plus de gestes, une autre graine ; `./duel 500 7 ds-vers-nouvelle` : celui-là seul ; `ABIMEES=40000` : plus de vues abîmées. Ses écrans : `captures/duel/`.
- `references.mjs`, `references-poulpe.mjs`, `references-pas.mjs`, `references-moments.mjs` : la maquette dessine elle-même les planches de `reference/`. Une planche ajoutée a son double en C dans l'essai. Une fiche qui a ses dessins écrit son `references-….mjs` (`planche.mjs` a tout ce qu'il faut) et son essai (`essai.h`).
- `comparer.c` : la comparaison, pour toutes les fiches. `conforme(…)` dans un essai ; ou l'outil seul : `./comparer rom.png maquette.png planche.png [x y l h]`.
- `captures/` : pour chaque comparaison, la maquette, la ROM, et leur différence, trois fois agrandies. En gris, ce qui est pareil ; en rouge, ce qui manque ; en vert, ce qui est en trop.

- `EMPREINTES=<fichier> ./planche_… [tours] [graine]` : une empreinte par image dessinée. Pour une retouche du crayon qui ne doit rien changer à l'écran (aller plus vite), écrire ce fichier avant et après, `diff` : le même fichier, exactement les mêmes images ; `IMAGE=12` écrit la douzième, octet par octet. Tous les essais de dessins le font, sauf `trait`.

## Les seuils

Un pixel a 32 clartés. Deux chiffres, et les deux doivent passer.

**Les faux : 0,5 % des pixels allumés au plus.** Un pixel est faux quand sa clarté s'écarte de plus de 6 de tout ce que l'autre image montre à cet endroit et juste autour. Un trait oublié, en trop, d'un autre gris ou d'une autre teinte se voit ici, même minuscule : un seul grain mal placé dans l'iris donnait 0,26 %. Un trait décalé d'un pixel, non : c'est l'autre chiffre, et l'œil. Un dessin bien porté en a zéro ; le demi pour cent couvre un bout de tiret et les pointes des lettres.

**L'écart moyen : 2 clartés pour l'interface, 4,5 pour un dessin.** L'interface tombe au même endroit que dans la maquette : elle est à 0,5. Dans un dessin, un point fait 1,94 pixel ; la maquette pose ses lettres entre deux pixels, la ROM au pixel le plus proche, donc jusqu'à un demi-pixel à côté. Une planche de lettres seules donne 3,95 ; côte à côte, à la vraie taille, on ne voit pas laquelle est laquelle, et les lettres de la ROM sont toutes également nettes. Les traits, eux, restent à 1 : un dessin au-dessus de 3 qui a peu de lettres est mal placé.

**Les chiffres ne remplacent pas l'œil** : ouvrir la planche. Un pixel manquait au coin d'un cadre, tous les seuils passaient.
