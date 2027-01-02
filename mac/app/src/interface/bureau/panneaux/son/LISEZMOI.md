# son : à droite de COMPO, le son du bras choisi (S602)

`panneau.ts` : le dessin du réglage qu'on tient, ‹ le son ›, ses huit molettes, toujours aux mêmes places. `huit.ts` : lesquelles. La pièce est `../reglage/`.

- **Un instrument** : CUTOFF, RESO, DRIVE, NOISE, VIBRATO, DECAY, WIDTH, SPACE, les huit macros du modèle (`modele/huit.ts`), de 0 à 100. Un son qui a ses propres noms les garde. Un morceau d'avant les macros les reçoit au premier geste.
- **Un kit** : TUNE, TONE, DRIVE, NOISE, SNAP, DECAY, WIDTH, SPACE du fût choisi (`futs.choisi`) : il se choisit par son nom, dans la grille (`../../compo/kit.ts`) ou dans la banque.
- **WIDTH d'un fût sans bruit** est éteinte : elle n'élargit que lui. L'iPhone la montre allumée tant que le fût est un son de la DS tel quel (`bras/sound/kit.ts`) ; ici non.
- **Un fût de la DS** passe en couches au premier geste. Un double clic remet la molette, pas les couches ; « défaire » rend tout.
- **Le nom du son** ouvre la banque (`../../banque/`).
- **Pas là**, et dans la maquette : ALL SETTINGS et les effets du bras, qui mènent à SOUND (S620).
- **Le grand dessin** montre ce qu'on touche : une molette, ou la note prise dans la grille et ses réglages (le dessin de `../../compo/dessin.ts`).
