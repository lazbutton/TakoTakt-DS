# bras/scenes : SCENES, ce qu'on joue et ce qu'on écrit (S530)

La page est `../pages/scenes/page.ts` ; la feuille d'une scène, `../feuilles/scene/feuille.ts`. Ici, ce qu'elles font.

**Toucher joue, tenir ouvre.** La maquette faisait écrire une case de la scène qui joue et lancer les autres : le doigt ne savait pas lequel des deux il ferait. Ici un toucher ne fait jamais que jouer, à la mesure, et rien n'en va au morceau ; ce que dit une scène s'écrit dans sa feuille, qu'on ouvre en tenant son nom ou une de ses cases.

| Le doigt                         | En jouant                                                                    | À l'arrêt                      |
| -------------------------------- | ---------------------------------------------------------------------------- | ------------------------------ |
| touche un nom                    | la scène part à la mesure ; retouché, elle n'attend plus                     | le morceau partira de là       |
| touche une case                  | ce bras seul prend ce qu'elle dit, à la mesure ; retouchée, il n'attend plus | ouvre la feuille de la scène   |
| tient un nom, une case           | ouvre la feuille de la scène                                                 | de même                        |
| touche le nom d'un bras, en haut | le coupe, ou le rend                                                         | de même                        |
| touche la roue                   | la scène qui vient part à la mesure                                          | le morceau partira d'elle      |
| touche KEEP                      | écrit dans la scène qu'on entend ce qui joue : qui, et quelle lettre         | n'y est pas                    |
| touche ADD A SCENE               | une scène de plus au bout, telle qu'on entend celle-ci                       | une copie de celle où l'on est |

- **`jeu.svelte.ts`** : lancer. Le moteur dit ce qui joue et ce qui attend (`atelier.quiJouent`, `magasin.variations`, `atelier.caseEnAttente`, `atelier.demandee`) ; il ne dit pas de quelle case c'est venu. C'est tout ce qui est gardé ici, et seulement pour allumer la bonne case.
- **`ecrire.svelte.ts`** : écrire, une annulation par geste. `garder` prend les opérations de `aGarder` (`modes/zones/scenes/gestes.ts`) et y ajoute les lettres, en un seul « ensemble ». Écrire une case de la scène qu'on entend rend le bras à sa scène : une case lancée l'emporterait sur ce qu'on vient d'écrire.
- **Une scène qui part remplace les cases lancées** ; une case lancée après une scène qui attend part avec elle et l'emporte. C'est la loi du moteur (`moteur/src/sequence/LISEZMOI.md`), l'écran n'en rajoute aucune.
- **Une case dit une lettre, ou un silence** : lancée, elle fait entrer un bras que la scène tait, ou fait sortir celui qui joue (`atelier.lancerLaCase`). Celle de la scène qu'on entend rend le bras à sa scène ; si une scène attend, elle l'y garde au contraire tel qu'il est. Un bras coupé à la main le reste : c'est son nom, en haut, qui le rend.
- **La feuille** nomme la scène (le clavier du téléphone), la déplace (PLACE), règle BARS, ENERGY, et WHEN, qui vaut pour tout le morceau (`cases.ts`).
- **LOOP**, à la place de REC (`etabli/boucle.svelte.ts`), reste sur la scène qui joue jusqu'à ce qu'on en lance une autre ou qu'on l'éteigne.
- **En LIVE, lire lit le morceau**, scène après scène (`atelier.menerLeMorceau`, dans `Toile.svelte`). Une boucle qui jouait déjà en venant de COMPO continue : une scène lancée y part aussi, et y reste.
- **Seize scènes** (S732) : chaque ligne garde ses 44 points ; quand elles ne tiennent plus, on les feuillette par huit au plus (glisser une ligne vers le haut ou le bas, ou toucher « 9–16 » en haut à gauche, quand KEEP n'y est pas). La page suit la scène qui joue (`feuillet.svelte.ts`). Passé huit lignes, ce qu'on joue en bas se serre d'un cran. Un rond, après la durée, dit une scène qui retient du son.
- **Les lettres** dans la feuille : quatre par bras, celles où il joue, et OFF ; « E–H » montre les quatre suivantes à tous (`ecrite.page`), puis « A–D » ; I à P n'y passent que si un bras s'en sert (`pagesDeLettres`, `../pas/ecrite.ts`).
- **Les accords d'une scène** (S830) : la sixième case, CHORDS, dit le numéro de leur suite ; deux scènes au même numéro les partagent. La mener va d'une suite écrite à l'autre, et une place de plus, au bout, lui donne les siens. Tenue, elle s'entend sans s'écrire (`sousLeDoigt`). Les accords eux-mêmes s'écrivent dans CHORDS.
- **Le tempo d'une scène** est une case de la feuille : SONG, celui du morceau ; jamais entre 0 et 40.
- **Le son d'une scène** : SOUND, dans la feuille, ouvre `../feuilles/scene-son/`. Ce qu'on y tourne s'écrit par l'opération « retenir », jamais au bras, et se lit sur le morceau tel que la scène l'entend (`son.svelte.ts`) ; un rond le dit. Une scène ne tient que ce qui se verrouille : le reste est éteint. GIVE BACK rend au bras le réglage choisi, CLEAR tous ceux de ce bras. Tourner au bras, dans SOUND, un réglage que la scène qui joue retient ne s'entend pas.
- Jusqu'à six bras, une case fait 44 points de large ; à huit, 41 sur un Pro et 39 sur un SE : les noms des scènes se serrent alors en 44 unités.

Essais : `essais/app/compose-iphone.test.ts` (la sixième case, aux six tailles) ; `essais/app/bras-scenes.test.ts`, devant le vrai moteur ; ses photos vont dans `mac/build/bras-photos/scenes-…`.
