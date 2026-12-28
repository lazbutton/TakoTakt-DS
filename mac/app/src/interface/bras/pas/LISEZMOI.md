# bras/pas : STEPS (S520), et ce que les pas et la grille partagent

STEPS montre une mesure du bras choisi. `../pages/steps/page.ts` choisit : une mélodie et un kit se peignent (`../grille/grille.ts`), les accords, la basse et l'arpège ont seize pas (`pas.ts`).

## Ce qui est commun

| Fichier                      | Quoi                                                                                                                                                                                                        |
| ---------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ici.svelte.ts`              | ce qu'on regarde : la variation, le pas choisi, celui qu'on tient. `ici.ecrit` est le pas parmi les 64, `ici.rang` (et `rangDe(j)`) son rang pour une adresse, celui de la frappe du fût choisi pour un kit |
| `ligne.ts`                   | `ligne(X, y, h)` : A B C D, IDEA, la longueur, vider ; AGAIN, KEEP, BACK pendant une proposition (`enAttente.la`). Sa hauteur : `LIGNE`                                                                     |
| `panneau.ts`                 | `panneau(X, y, h, 1 ou 2)`, `dessinDuPanneau()`, `doigtDuPanneau()` : les réglages du pas choisi, puis ceux de la piste                                                                                     |
| `vue.ts`                     | `laMesure(p, tranche, variation)` : le morceau comme si la piste ne jouait qu'elle, pour les dessins du Pupitre (`surLaMesure(page)`) ; `tete(tranche, pas)` : où passe la lecture dans la mesure montrée   |
| `jouee.ts`                   | la variation que joue une piste, celle qui l'attend, le pas écrit que lit sa boucle                                                                                                                         |
| `mener.ts`, `doigt.ts`       | un doigt qui règle hors des groupes de SOUND ; un doigt sur le dessin du haut                                                                                                                               |
| `entendre.ts`                | faire entendre un pas qu'on pose, à l'arrêt                                                                                                                                                                 |
| `../idee.ts`                 | `idee.possible(tranche)`, `idee.demander(tranche)`                                                                                                                                                          |
| `../../ecrans/pas/phrase.ts` | `enPhrase`, `enMesure` : une piste lue depuis une variation                                                                                                                                                 |

Les mots : `textes/bras-pas.ts`.
