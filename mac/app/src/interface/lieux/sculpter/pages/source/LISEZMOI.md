# lieux/sculpter/pages/source : « La source »

Les trois oscillateurs et leur mélange (S77), d'après `grille/SculpterSource`.

| Fichier                                | Quoi                                                                             |
| -------------------------------------- | -------------------------------------------------------------------------------- |
| `Page.svelte`                          | les quatre rangées                                                               |
| `Oscillateur.svelte`, `Melange.svelte` | une rangée : son voyant, sa note, son écran, ses réglages                        |
| `Table.svelte`                         | la table d'ondes en relief : dix cadres, l'onde jouée en blanc à sa place exacte |
| `Harmoniques.svelte`                   | les trente raies du mélange, le lit du bruit, la barre du sub                    |
| `Suite.svelte`                         | la seconde face d'une rangée ; `pages/filtres/` s'en sert aussi                  |
| `lois.ts`                              | sans Svelte : les réglages de chaque face, les notes, les voix, les raies        |
| `vue.ts`                               | la vue `SculpterSource`, contre `grille/SculpterSource`                          |

Les lois des ondes sont importées d'`ecrans/son/`, l'onde et la glisse dessinées par les dessins du lieu et d'`ecrans/son/` ; les textes sont dans `textes/sculpter-source.ts`.

## La seconde face

Une rangée n'a que huit places (celles de la BCR32) et `Rangee.svelte` pas de bouton en plus : `Suite.svelte` en pose un sous le nom, « ⋯ n de plus ». La face montrée est gardée avec le projet (`sculpter.source.face.osc1`…, `sculpter.source.face.melange`), sans s'annuler.

Un réglage qui ne s'applique pas n'a pas de cellule : la position et la table n'en ont qu'en onde Table, la quantité qu'avec une torsion, l'indice qu'en FM. Un réglage qui s'applique mais qu'on n'entendrait pas est grisé, et sa bulle dit pourquoi. En unisson « Voix » (les sons de la DS), le moteur ne lit que la stéréo du premier oscillateur : celle des deux autres est grisée.

L'ampli de la voix (volume, pano, vélocité, molette), que l'ancien écran Son montrait dans le mélange, est derrière l'enveloppe du volume (`pages/filtres/`).

## Essais

`essais/unitaires/grille-sculpter-source.test.ts` (les lois, et qu'aucun réglage ne manque) ; `essais/app/grille-sculpter-source.test.ts` (les deux pages : tailles, chaque réglage, gestes) ; `essais/app/grille-vues.test.ts` (contre les planches).
