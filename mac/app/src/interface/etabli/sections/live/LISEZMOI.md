# live : ce qu'on joue en scène (S441)

La section LIVE, d'après les planches `etabli/Live…`. Quatre places, dont trois se partagent : EFFECTS (le mobile) et TRACKS (un bras par piste), SCENES (la grande roue) et FILL, HOLD et HOLD 2 (les rubans), VIEW.

| Fichier            | Quoi                                                                                               |
| ------------------ | -------------------------------------------------------------------------------------------------- |
| `Section.svelte`   | les places, ce que montre et règle chaque écran, le carton d'une scène qui part, ses pages au plan |
| `gestes.svelte.ts` | les effets dosés, la dose d'un effet tenu, SOLO, ARMS, NEXT                                        |
| `Vue.svelte`       | VIEW : un toucher, la vue d'après ; le rang est gardé avec le morceau                              |
| `vues.ts`          | les vingt-quatre vues, dans l'ordre                                                                |

- **Tenir** (`../../pieces/Tenu.svelte`) est une zone posée sur le dessin, une par effet, chacune avec son doigt : on en tient plusieurs à la fois. Prise, elle vaut 0,5, comme un pad du Mac ; glisser vers le haut ou la droite l'augmente, jamais jusqu'à zéro dans l'autre sens. Elle se lâche quoi qu'il arrive : le doigt levé, repris par le système, la page qui perd la main ou passe derrière, l'écran qui s'en va.
- **Rien n'en va au morceau** : ni les douze doses, ni FILL, ni la scène qu'on lance (`live`, `atelier.lancerScene`). Ce qui y va, et s'annule, comme dans le Live du Mac : couper, SOLO, LEVEL et ARMS de TRACKS, et WHEN, BARS et ENERGY de SCENES, qui sont des réglages du morceau.
- **Les quatre effets du mobile restent où on les laisse** ; deux touchers les rendent au repos.
- **NEXT**, tournée en lecture, demande la scène au moteur ; à l'arrêt, elle la choisit seulement. Touchée, elle la lance, ou annule celle qui attendait.
- **ARMS** : combien de pistes jouent, dans leur ordre. Seules celles qu'on franchit changent.
- **Venir ici fait lire le morceau**, scène après scène (`atelier.menerLeMorceau`).
- **Un dessin qui lit les doses** les prend au battement : à l'arrêt, il ne se refait que si sa page change (`void live.doses` dans `pageDeLEcran`).
- FILL joue les coups que son dessin connaît, pas ceux du vrai fill : c'est écrit dans le dessin (`bras-relance.js`).

Ses essais : `essais/unitaires/etabli-live.test.ts` ; `essais/app/etabli-live.test.ts`, devant le vrai moteur.
