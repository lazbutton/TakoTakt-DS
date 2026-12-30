# bras/boucle : LOOP, attraper ce qui vient de passer (S534)

Une boucle est un kit de huit samples, une tranche par fût (`modele/boucle.ts`, S511). À l'écran, c'est un type à elle : `typeDe` de `../gestes.ts` dit `'boucle'`.

| Fichier             | Quoi                                                                                                       |
| ------------------- | ---------------------------------------------------------------------------------------------------------- |
| `capture.svelte.ts` | CATCH : demander, attendre s'il est trop tôt, faire taire les autres, dire pourquoi on ne peut pas         |
| `loi.ts`            | sans écran : les huit cases, les échanger, tirer une tranche, mélanger ; ce qu'un bras garde de sa boucle  |
| `cases.ts`          | les réglages (SLICE, PITCH, WAY ; VOLUME, PAN, PITCH, WAY pour toutes), l'onde du moteur, le ruban du haut |
| `gestes.ts`         | ce qu'un doigt fait des cases                                                                              |
| `boucle.ts`         | STEPS d'une boucle ; `entiere.ts` : son SOUND ; `tranches.ts` : la bande, une tranche par doigt            |

- **CATCH prend les deux dernières mesures entières** et en fait un bras, d'un seul « défaire ». Depuis « nouvelle piste », un bras de plus ; depuis TYPE, le bras choisi ; depuis STEPS ou SOUND d'une boucle, elle remplace celle qui y est.
- **Les autres se taisent.** La boucle porte tout ce qu'on entendait : par-dessus, elle le doublerait. Ils sont coupés du même geste (et plus aucun n'est écouté seul) ; on les rend un à un d'un toucher sur leur nom.
- **Elle retombe où on l'a entendue.** Un motif de deux mesures joue sa première aux mesures paires ; attrapée sur une impaire, ses moitiés s'échangent. Le moteur dit d'où elle vient (`Boucle.mesure`).
- **Trop tôt**, LOOP écoute (« LISTENING ») et vient d'elle-même ; un second toucher y renonce. Les autres refus : PRESS PLAY, TOO SLOW (sous 40), NO TRACK LEFT, SONG IS FULL.
- **Les cases de STEPS** sont celles d'une boucle de deux mesures : quatre par lettre, A et B ensemble, C et D ensemble. Une case garde tout ce qui est frappé pendant son temps (REC, la grille du Mac) ; déplacée, elle l'emmène.
- **La hauteur et le sens sont à la tranche**, pas à la case : jouée deux fois, elle sonne pareil les deux fois. Monter raccourcit, comme une bande.
- **Changer de type ne perd rien.** Un bras n'a qu'une place pour un kit ou une boucle (`gardes.batterie`). Un vrai kit ne se change donc pas en boucle (LOOP y est éteint : elle va dans un autre bras), et un bras dont le kit est une boucle a DRUMS éteint ; LOOP la lui rend. Sorti d'une boucle, un bras retrouve ses mesures vides, vides (`sortirDeLaBoucle`) : le modèle lui prêterait le rythme des huit coupes.

- **Une boucle peut venir d'un fichier** (`../fichiers/`) : elle a alors un nom, que SOUND montre, et peut durer quatre mesures ; ses huit cases vont de A à D, une blanche chacune.

Essais : `essais/unitaires/bras-boucle.test.ts` (les lois), `essais/app/bras-boucle.test.ts` (devant le vrai moteur ; deux rendus comparés, relevés dans `mac/build/bras-boucle.txt` ; ses photos dans `mac/build/bras-photos/boucle-…`).
