# bras/general : ce qui sort (S541, après « Remplace-la »)

La feuille `../feuilles/general/feuille.ts`, que MASTER ouvre sous les tranches de MIX. Trois sorties, une à la fois : MASTER (tranche 7), ECHO (5), REVERB (6). Pour chacune ses niveaux, les huit places de sa chaîne, les quatre molettes de l'effet choisi.

| Fichier          | Quoi                                                                                                   |
| ---------------- | ------------------------------------------------------------------------------------------------------ |
| `etat.svelte.ts` | `general` : la sortie, la place choisie de sa chaîne, ce que montre le dessin, la liste ouverte ou non |
| `cases.ts`       | VOLUME, CEILING, ce que rendent les retours ; le ballon sous son plafond les porte tous les quatre     |

- **Les lois sont celles de l'établi** (`etabli/sections/mix/retours.ts`, `etabli/pieces/chaine/`) ; la chaîne à l'écran est celle de SOUND (`../sound/fx.ts`, `../sound/liste.ts`), et le doigt sur le dessin aussi (`doigtPar`, `../sound/haut.ts`).
- **Rien ne part trop fort** : un volume parti d'en dessous de 0 dB s'y arrête. Pour monter au-dessus, on relève le doigt et on recommence.
- **MUTE et SOLO d'un retour** sont ceux du Mac : écouté seul, il fait taire le son direct des pistes, qui l'alimentent toujours.
- **Un retour sans son effet** le propose à la place du choix d'un effet (`poserLeRetour`).
- **Ce qui n'y est pas** : le limiteur et le coupe-continu, qu'il ne faut pas éteindre sur un téléphone ; la largeur du général, le pano et la largeur d'un retour, que MIX de l'établi ne montre pas non plus. Ils restent dans le morceau, et se règlent sur le Mac.

Essai : `essais/app/bras-general.test.ts` ; ses photos dans `mac/build/bras-photos/general-…`.
