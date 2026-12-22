# tables : les tables d'ondes d'usine

Écrit par S10. Rien d'un tiers, aucun échantillon : chaque table est une formule.

## Où elles sont

Dans **`usine.h`** : une recette par table, qui dit les harmoniques de chacun de ses 32 cadres (leur amplitude et leur phase, de la position 0 à la position 100 %). C'est le programme qui refait les tables, et le seul endroit où elles se décrivent.

Aucun fichier de table n'est dans le dépôt, ni dans l'app. Le moteur compile `usine.h` (`mac/moteur/src/voix/oscillateurs/tables.cpp` l'inclut) et **fabrique les tables à son lancement**, en mémoire : 17 Mo, 88 ms. Il n'a donc rien à trouver sur le disque, dans un essai comme dans l'app installée, et ne lit aucun JSON.

Pour chaque cadre, le moteur met l'onde à la crête 1, puis en tire onze ondes, une par octave, chacune avec deux fois moins d'harmoniques que la précédente (de 1 024 à une seule) : une note ne lit jamais une harmonique de trop. Le détail : `mac/moteur/src/voix/oscillateurs/tables.h`.

## Les huit tables

Dans l'ordre des choix de `osc.table` (`mac/contrats/reglages/osc.json`) : cet ordre ne change jamais, un projet garde le rang de sa table.

| Rang | Nom | Ce que fait la position |
|---|---|---|
| 0 | Voyelles | A, É, I, O, OU : cinq formants qui glissent d'une voyelle à l'autre |
| 1 | Verre | la fondamentale et des harmoniques aux rangs carrés (4, 9, 16…), de plus en plus hautes |
| 2 | Formes | sinus, triangle, scie, carré |
| 3 | Harmoniques | une bosse qui parcourt la série, de la fondamentale à l'harmonique 32 |
| 4 | Résonance | une scie dans un passe-bas qui résonne, la coupure de l'harmonique 2 à la 64 |
| 5 | Orgue | quatre registrations de tirettes, de la flûte aux anches |
| 6 | Impulsion | un créneau de la moitié du cycle à 3 % |
| 7 | Cloche | les raies d'une modulation de fréquence (modulante à 3 fois la porteuse), l'indice de 0 à 6 |

## Ajouter une table

1. Sa recette dans `usine.h`, à la **fin** de `TABLES` (et `NOMBRE` plus un).
2. Son nom à la fin des choix de `osc.table`, puis `make -C mac figer`.
3. `make -C mac essais` : un essai compare les deux listes, un autre balaie chaque table et vérifie qu'elle ne clique pas.

## Les voir, les entendre

`make -C mac ecoute` écrit dans `mac/build/ecoute/oscillateurs/` un fichier par table (« 09 table Voyelles… » à « 16 table Cloche… ») : la position de 0 à 100 % et retour, sur une note puis en unisson.
