# Les accords de COMPOSE (S822)

Chaque section peut avoir ses accords (`modele/suites.ts`). Ici : la règle au-dessus de la grille, l'accord ouvert sur place, la ligne HARMONY sous le nom des sections, la tonalité.

| Fichier                           | Quoi                                                                                                 |
| --------------------------------- | ---------------------------------------------------------------------------------------------------- |
| `loi.ts`                          | les lois : où tombe chaque accord (`regle`, `degres`), ce que fait chaque geste, et `ecrireDans`     |
| `lire.ts`                         | leurs noms et leurs degrés                                                                           |
| `vue.svelte.ts`                   | ce qui se montre, tenu à jour par son texte : rien ne se redessine tant que l'accord ne change pas   |
| `regle.ts`, `harmonie.ts`         | la règle ; la ligne HARMONY                                                                          |
| `ouvert.ts`                       | l'accord et la tonalité ouverts sur place, et ce qu'on tire, devant tout (`../../accords/dessus.ts`) |
| `etat.svelte.ts`, `dit.svelte.ts` | ce qui est ouvert, ce qu'on tire d'une section à l'autre ; la phrase qui dit ce qui vient de changer |
| `../../harmonie/accord.svelte.ts` | `accord` : celui qu'on règle, dans COMPOSE comme dans COMPO                                          |

## Écrire un accord

**Jamais `atelier.regler('accord…')` dans COMPOSE** : la suite est peut-être à trois sections.

- `accord.faire(quoi, numero)` : ce que ce geste fait de l'accord ouvert. `quoi(q, ks)` reçoit une **vue** où la suite est à la place d'A, et les places de l'accord ; il rend une opération comptée de 0, et la place à tenir ensuite. Tout ce qui se fait d'une suite d'accords (`bras/chords/`) marche donc de n'importe laquelle. Jamais rien ne s'écrit de la vue elle-même.
- `ecrireDans(p, section, avec, k, quoi)` : le même, sans écran, pour n'importe quelle section. `ecrireLaSuite(p, suite, k, quoi)` : dans une suite nommée, elle change partout où elle se joue (COMPO).
- **La mise à part est dans la même opération** que le geste : un seul « défaire ». Le rang de chaque accord y est neuf, et un accord que le début de la section coupait en fait deux : `ks` les donne tous les deux, et un réglage va aux deux. `placeApres` dit où est passé celui qu'on tenait.
- **Donner ses accords** à une autre section : `donnerLesAccords(p, de, vers)`, jamais `prendreLaSuite` seule. Dans un morceau d'avant (`morceau.repart` à 0), deux sections de la suite A n'y sont pas au même endroit : « vers » reçoit alors une copie de ce qu'on entend dans « de ».
- **ALSO IN** (`accord.avec`) n'est jamais d'office : ouvrir un accord l'oublie.

## Ce que dit la règle

- **Ce qu'on entend**, à partir du premier pas de la grille : dans un morceau d'avant, une section peut prendre la suite en son milieu. En lecture, le tour qui passe.
- **Une phrase plus courte que la suite** passe sous ses accords en plusieurs tours : la règle montre la suite entière, et le trait d'en bas dit quel tour est dans la grille. Sinon elle est en face des pas, zoom compris.
- **Un accord que la section ne laisse pas entendre** (elle finit avant) est pâle, sur un trait en pointillé fin.
- **Un bord** se tire au temps ; le total ne change pas. BEATS, dans l'accord ouvert, allonge la suite. Le premier n'a pas de bord.
- **REMOVE** rend la durée à l'accord d'avant ; « + » coupe le dernier en deux, ou le plus long : un temps au moins, seize accords au plus.
- **En pointillé** : l'app le propose (`atelier.essai`), ou bien on le tire d'une autre section.

## Dire, et montrer

- **Un mot sur la ligne HARMONY** (`dit.dire`) prend la place du mot six secondes ; un « défaire » l'ôte. Ce qui n'est pas ce que vient de faire le geste se dit à sa suite (`dit.ensuite(mot, vrai)`) : ainsi « NOT ON IPHONE YET », une fois par morceau ouvert, et rien ne passe sur les bras.
- **La teinte d'un accord** est `teinteDesAccords()` (`../../harmonie/teinte.ts`) : celle du bras qui les joue, comme sur la planche 02 et devant les lignes de la grille ; sans ce bras, du blanc. La tonalité est au morceau : du blanc.

Les essais : `essais/unitaires/compose-accords.test.ts` ; `essais/app/compose-accords.test.ts` relève en notes ce que rend le moteur, section par section (`mac/build/compose-accords.txt`), et fait les gestes à la souris.
