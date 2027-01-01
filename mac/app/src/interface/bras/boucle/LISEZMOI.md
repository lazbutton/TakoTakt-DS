# bras/boucle : LOOP, attraper ce qui vient de passer (S534)

Une boucle est un kit de huit samples, une tranche par fût (`modele/boucle.ts`, S511). À l'écran, c'est un type à elle : `typeDe` de `../gestes.ts` dit `'boucle'`.

| Fichier             | Quoi                                                                                                       |
| ------------------- | ---------------------------------------------------------------------------------------------------------- |
| `capture.svelte.ts` | CATCH : demander, attendre s'il est trop tôt, faire taire les autres, dire pourquoi on ne peut pas         |
| `choix.ts`          | les deux choix de CATCH : combien de mesures, et de qui ; les mêmes cases sur le Mac                       |
| `loi.ts`            | sans écran : les huit cases, les échanger, tirer une tranche, mélanger ; ce qu'un bras garde de sa boucle  |
| `cases.ts`          | les réglages (SLICE, PITCH, WAY ; VOLUME, PAN, PITCH, WAY pour toutes), l'onde du moteur, le ruban du haut |
| `gestes.ts`         | ce qu'un doigt fait des cases                                                                              |
| `boucle.ts`         | STEPS d'une boucle ; `entiere.ts` : son SOUND ; `tranches.ts` : la bande, une tranche par doigt            |
| `allure.svelte.ts`  | /2, X2, ‹ START ›, FIT : la refaire autrement, d'un seul « défaire »                                       |

- **CATCH prend les dernières mesures entières** (1, 2, 4 ou 8 ; deux au départ) et en fait un bras, d'un seul « défaire ». Combien, et de qui (ALL, ou un bras) se choisissent sous LOOP, dans les feuilles d'un bras, et dans son SOUND : toucher passe au suivant, glisser y va. STEPS n'en a pas la place : CATCH y dit ce qu'il prendra, et le glisser change combien. Ces choix restent jusqu'à ce qu'on ferme l'app. Depuis « nouvelle piste », un bras de plus ; depuis TYPE, le bras choisi ; depuis STEPS ou SOUND d'une boucle, elle remplace celle qui y est.
- **Les autres se taisent.** La boucle porte tout ce qu'on entendait : par-dessus, elle le doublerait. Ils sont coupés du même geste (et plus aucun n'est écouté seul) ; on les rend un à un d'un toucher sur leur nom.
- **D'un seul bras** : lui seul se tait, elle prend ses envois à l'écho et à la réverbe, et reste seule à s'entendre s'il l'était. Prise à la place de ce bras-là, rien d'autre ne bouge.
- **Elle retombe où on l'a entendue.** Un motif de deux mesures joue sa première aux mesures paires, un de huit toutes les huit ; attrapée ailleurs, ses tranches tournent (`aSaPlace`). Le moteur dit d'où elle vient (`Boucle.mesure`).
- **Trop tôt**, LOOP écoute (« LISTENING ») et vient d'elle-même ; un second toucher y renonce. Les autres refus : PRESS PLAY, TOO SLOW (sous 40), NO TRACK LEFT, SONG IS FULL.
- **Les cases de STEPS** sont celles d'une boucle de deux mesures : quatre par lettre, A et B ensemble, C et D ensemble. De quatre mesures, elles vont de A à D ; de huit, de A à H, une mesure chacune. Une case garde tout ce qui est frappé pendant son temps (REC, la grille du Mac) ; déplacée, elle l'emmène.
- **La hauteur et le sens sont à la tranche**, pas à la case : jouée deux fois, elle sonne pareil les deux fois. Monter raccourcit, comme une bande.
- **Changer de type ne perd rien.** Un bras n'a qu'une place pour un kit ou une boucle (`gardes.batterie`). Un vrai kit ne se change donc pas en boucle (LOOP y est éteint : elle va dans un autre bras), et un bras dont le kit est une boucle a DRUMS éteint ; LOOP la lui rend. Sorti d'une boucle, un bras retrouve ses mesures vides, vides (`sortirDeLaBoucle`) : le modèle lui prêterait le rythme des huit coupes.

- **Une boucle peut venir d'un fichier** (`../fichiers/`) : elle a alors un nom, que SOUND montre, et peut durer quatre mesures ; ses huit cases vont de A à D, une blanche chacune.

- **L'allure** (S712) : en haut de son SOUND, /2 et X2 (deux fois moins, deux fois plus vite), ‹ START › (une double croche plus tôt, plus tard), et FIT quand le tempo du morceau a changé depuis (`horsTempo`) : elle s'y remet. Sa hauteur ne bouge pas, elle s'étire. Venue d'un fichier, elle se refait chaque fois de lui, d'après ce que son origine garde (`../fichiers/`) : dix allers-retours n'y laissent rien, et START compte dans le fichier, dont il fait le tour ; attrapée, ou son fichier parti, de ses huit tranches recollées (`recoller`, `boucleRefaite`), et START n'a plus de chiffre. Tout le reste tient : l'ordre de ses cases, la hauteur et le sens de chaque tranche, son volume, ses effets ; si elle change de mesures, ses cases s'écartent ou se resserrent, et sa lettre suit (`refaireLesTranches`). Les touchers qui arrivent pendant le calcul s'ajoutent : le suivant les prend d'un coup. À l'arrêt, elle s'entend une fois.

Essais : `essais/unitaires/bras-boucle.test.ts` (les lois ; l'allure dans `bras-fichiers.test.ts`), `essais/app/bras-boucle.test.ts` (devant le vrai moteur ; deux rendus comparés, relevés dans `mac/build/bras-boucle.txt` ; ses photos dans `mac/build/bras-photos/boucle-…`).
