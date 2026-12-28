# bras/scenes : SCENES, ce qu'on joue et ce qu'on écrit (S530)

La page est `../pages/scenes/page.ts` ; la feuille d'une scène, `../feuilles/scene/feuille.ts`. Ici, ce qu'elles font.

**Toucher joue, tenir ouvre.** La maquette faisait écrire une case de la scène qui joue et lancer les autres : le doigt ne savait pas lequel des deux il ferait. Ici un toucher ne fait jamais que jouer, à la mesure, et rien n'en va au morceau ; ce que dit une scène s'écrit dans sa feuille, qu'on ouvre en tenant son nom ou une de ses cases.

| Le doigt                         | En jouant                                                               | À l'arrêt                      |
| -------------------------------- | ----------------------------------------------------------------------- | ------------------------------ |
| touche un nom                    | la scène part à la mesure ; retouché, elle n'attend plus                | le morceau partira de là       |
| touche une case                  | ce bras seul prend sa lettre, à la mesure ; retouchée, il n'attend plus | ouvre la feuille de la scène   |
| tient un nom, une case           | ouvre la feuille de la scène                                            | de même                        |
| touche le nom d'un bras, en haut | le coupe, ou le rend                                                    | de même                        |
| touche la roue                   | la scène qui vient part à la mesure                                     | le morceau partira d'elle      |
| touche KEEP                      | écrit dans la scène qu'on entend ce qui joue : qui, et quelle lettre    | n'y est pas                    |
| touche ADD A SCENE               | une scène de plus au bout, telle qu'on entend celle-ci                  | une copie de celle où l'on est |

- **`jeu.svelte.ts`** : lancer. Le moteur dit ce qui joue et ce qui attend (`magasin.variations`, `atelier.demandee`) ; il ne dit pas de quelle case une lettre est venue. C'est tout ce qui est gardé ici, et seulement pour allumer la bonne case.
- **`ecrire.svelte.ts`** : écrire, une annulation par geste. `garder` prend les opérations de `aGarder` (`modes/zones/scenes/gestes.ts`) et y ajoute les lettres, en un seul « ensemble ». Écrire une case de la scène qu'on entend rend le bras à sa scène : une lettre lancée l'emporterait sur ce qu'on vient d'écrire.
- **Une scène qui part remplace les lettres lancées** ; une lettre lancée après une scène qui attend part avec elle et l'emporte. C'est la loi du moteur (`moteur/src/sequence/LISEZMOI.md`), l'écran n'en rajoute aucune.
- **Ce qu'une case ne peut pas encore faire seule** : taire un bras, ou faire entrer un bras que la scène tait. Le moteur ne lance à la mesure que des lettres. Ces cases-là sont éteintes pendant la lecture (`partSeule`) et partent avec leur ligne.
- **En LIVE, lire lit le morceau**, scène après scène (`atelier.menerLeMorceau`, dans `Toile.svelte`). Une boucle qui jouait déjà en venant de COMPO continue : une scène lancée y part aussi, et y reste.
- Une ligne fait 44 points de haut jusqu'à huit scènes sur un Pro ; sur un SE, le dessin rétrécit d'abord, puis les lignes (36 points à huit scènes). Une case fait 24,5 unités de large (38 points sur un Pro, 36 sur un SE), comme sur la maquette : les 58 premières sont aux noms. La feuille d'une scène a toutes ses cibles à 44 points.

Essai : `essais/app/bras-scenes.test.ts`, devant le vrai moteur ; ses photos vont dans `mac/build/bras-photos/scenes-…`.
