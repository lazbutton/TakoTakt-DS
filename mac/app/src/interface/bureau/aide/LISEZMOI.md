# aide : la bulle et le menu du clic droit (S826)

Une demi-seconde sans bouger sur ce qui se touche, et une phrase dit ce que c'est. Le bouton droit ouvre un menu de mots : ce qu'on peut en faire, avec les raccourcis. Tous deux passent devant tout (`dessus.ts`, trouvé seul par `../trouver.svelte.ts`), dans tous les lieux.

| Fichier           | Quoi                                                                                                                    |
| ----------------- | ----------------------------------------------------------------------------------------------------------------------- |
| `loi.ts`          | sans écran : la phrase d'une cible d'après son nom (`ditDe`), et où vont la bulle (`aCote`) et le menu (`sousLaSouris`) |
| `ici.ts`          | ce que l'app en sait à cet instant : ce qu'écrit la grille, le nom des huit molettes                                    |
| `bulle.svelte.ts` | quand elle vient, quand elle s'en va                                                                                    |
| `menu.svelte.ts`  | ouvert ou non, la ligne que disent les flèches, Échap                                                                   |
| `menus.ts`        | les lignes de chaque cible                                                                                              |
| `dessus.ts`       | leur dessin                                                                                                             |

Les mots sont dans `../../textes/compose-aide.ts` (les cibles, les menus) et `compose-aide-reglages.ts` (une phrase par réglage du registre).

## Une cible de plus

- **Sa phrase** : une ligne dans `EXACTS` (son nom tel quel) ou dans `MOTIFS` (un nom à numéro). Un réglage (`réglage osc1.onde@0`) a déjà la sienne par le registre. Sans elle, pas de bulle, et `essais/unitaires/compose-aide.test.ts` la réclame.
- **Son menu** : rien à faire pour un clic, un double clic, un bouton droit, une note : il se fait tout seul, sous les mots `clic`, `double` et `droit` de sa ligne. Pour en dire plus, la cible donne `menu: () => [{ mot, touche?, faire }]` (`../souris.ts`) : ce menu-là dit tout, rien ne s'y ajoute. Sa première ligne est ce que faisait son bouton droit.
- **Un panneau qu'un clic ailleurs referme** laisse passer ceux du menu : `if (menu.ouvert !== null) return` dans son guet (`../compose/accords/etat.svelte.ts`). Sinon une ligne posée à côté de lui le referme avant d'agir.
- **RESET** fait le double clic du réglage **sur son mot** : sur son nombre, un double clic ouvre le champ.
- **Une phrase affirme.** Elle se vérifie dans la note du registre ou dans le `LISEZMOI.md` du module au moteur, pas de mémoire : CRUSH d'un fût remonte sa queue, celui des bits écrase le son.

## À savoir

- **Le bouton droit d'avant** est toujours la première ligne : deux clics au lieu d'un. M et S gardent le leur, direct, quand ils en ont un : le M d'un bras l'écoute seul, celui de MIX rend tous les bras (`DIRECT`).
- **La bulle ne se touche pas** : ce qu'elle couvre se clique. Elle se tient hors de ce qu'elle explique : dessous, dessus, à droite, à gauche. Elle s'en va au premier geste et ne revient pas tant que la souris n'est pas sortie de là ; ce qui vient sous une souris immobile ne dit rien.
- **Le menu prend toute la fenêtre** (`menu, le fond`) : le clic qui le referme ne fait rien d'autre. Il ne couvre jamais la barre, dont les vides déplacent la fenêtre. Une touche de l'app le referme et fait ce qu'elle fait.
- **Ce qui ne se clique pas** (une force qu'on dessine, un fader nu) a UNDO et REDO.
- **Dans un essai** : `await b.auMenu('fûts', MENU.futMuet, { ou })` (`essais/app/bureau.ts`).
