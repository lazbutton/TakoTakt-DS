# son : à droite de COMPO, le son du bras choisi (S602)

`panneau.ts` : le dessin du réglage qu'on tient, ‹ le son ›, ses huit molettes, toujours aux mêmes places. `huit.ts` : lesquelles. La pièce est `../reglage/`.

- **Un instrument** : CUTOFF, RESO, DRIVE, NOISE, VIBRATO, DECAY, WIDTH, SPACE, les huit macros du modèle (`modele/huit.ts`), de 0 à 100. Un son qui a ses propres noms les garde. Un morceau d'avant les macros les reçoit au premier geste.
- **Un kit** : TUNE, TONE, DRIVE, NOISE, SNAP, DECAY, WIDTH, SPACE du fût choisi (`futs.choisi`), et les huit fûts sous elles pour en changer. Cette rangée n'est pas dans la maquette, qui en change par la grille et par les pads du bas : S611 dira si elle reste.
- **WIDTH d'un fût sans bruit** est éteinte : elle n'élargit que lui. L'iPhone la montre allumée tant que le fût est un son de la DS tel quel (`bras/sound/kit.ts`) ; ici non.
- **Un fût de la DS** passe en couches au premier geste. Un double clic remet la molette, pas les couches ; « défaire » rend tout.
- **Le nom du son** ouvre `bureau.ouvrir('banque')` dès que `feuilles/banque/feuille.ts` existe (S613) ; d'ici là, pas de chevron, et il ne se touche pas.
- **Pas là**, et dans la maquette : ALL SETTINGS et les effets du bras, qui mènent à SOUND (S620).
