# ecrans : les quatre dessins de l'établi qui ne sont pas au Pupitre

La grille (NOTES, PATTERN), le boulier (SOUND · TUNE), l'arc (CHORDS) et le gué (PARTS), portés de `outils/maquettes_etabli/ecrans/`, tels quels : ce sont eux qui font foi, et `essais/unitaires/etabli-ecrans.test.ts` les lit et compare traits, mots, gris et zones. Une retouche de la maquette se reporte ici, l'essai la montre.

Trois en demandent un peu plus que la maquette, par des champs facultatifs qui, absents, laissent son dessin tel quel : la grille (`parTemps`, un coup `neuf`), le gué (`suite`, la pierre qui attend), l'arc (`page`, et un nom trop long s'écrit plus petit).

Chacun est une fonction pure `dessiner(toile, état)` sur une toile du Pupitre (`Fine`, `interface/pupitre/ecrans/toile-hd.js`). Elle ne sait rien de l'app et rend de quoi savoir ce qu'on touche.

| Fichier      | L'état                                                          | Ce qu'elle rend                                                                                  | À côté                                           |
| ------------ | --------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ | ------------------------------------------------ |
| `grille.ts`  | `g` (`mesures`), les lignes, les notes, les coups, les mots     | les mots d'en haut à droite (`KEEP`, `ANSWER`…) et `PAGE`                                        | `caseEn(g, x, y)` : la case d'un point           |
| `boulier.ts` | les quatre molettes, `actif`, `osc`, les trois oscillateurs     | rien : sa `FICHE` en fait un dessin comme ceux du Pupitre, ses molettes sont les quatre colonnes |                                                  |
| `arc.ts`     | quatre accords et leur tension, le choisi, ce que l'app propose | la place de la proposition, ou `null`                                                            | `main(q)`, `tensionA(x)` : tirer la corde        |
| `gue.ts`     | les parties, où elle est, la lecture, la pierre proposée        | les pierres (`i`, `x`, `r`, `neuf`)                                                              | `EAU`, `ECART` : ce qu'on touche sous une pierre |

## La toile libre

La grille est plus large que deux sur un : `../BriqueLibre.svelte` prend `largeur` et `hauteur` (points d'écran) et `echelle` (points d'écran par unité du dessin), appelle `dessiner(toile, L, H)` quand ce qu'il lit change, et rend à son parent le point touché dans les unités du dessin : `appui(x, y)` répond par un `Geste` (`bouge`, `fin`, `tape(deux)`) ou rien. La maquette prend `L = largeur / echelle`, avec `echelle` = la largeur d'un écran / 172.

`dessiner` ne doit écrire aucun `$state` qu'il lit : les zones gardées pour le doigt vont dans une variable ordinaire.

La toile transparente de la taille qu'on veut est `ToileLibre` de `../toile.ts`. `outils.js` et `outils.d.ts` : les outils de dessin du Pupitre et leurs types (rien n'y est recopié) ; `doigt.ts` : le point touché, le tapé, le deux-fois, le glissé.
