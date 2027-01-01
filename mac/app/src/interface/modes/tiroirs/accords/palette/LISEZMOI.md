# modes/tiroirs/accords/palette : les accords (S66)

Ce que Composer montre quand la progression est choisie, dans les deux modes (`grille/Accord`, `editeur_accord()` de `outils/maquettes_grille.py`). Quelqu'un qui ne connaît pas l'harmonie y pose des accords qui sonnent : les sept de la tonalité d'abord, ceux qu'elle emprunte ensuite, « Autre accord » pour le reste.

| Fichier              | Quoi                                                                                             |
| -------------------- | ------------------------------------------------------------------------------------------------ |
| `Lieu.svelte`        | l'en-tête (l'accord, sa mesure, sa durée, Écouter, avancer, reculer, retirer) et les trois zones |
| `Tuile.svelte`       | un accord de la palette : plein, c'est l'accord choisi ; teinté, la progression l'a déjà         |
| `Tous.svelte`        | « Autre accord » : douze fondamentales, trente et une qualités ; en clair, celles de la tonalité  |
| `Progression.svelte` | les accords à la suite : choisir, glisser, tirer le bord, ajouter, le clavier du Mac             |
| `Couleur.svelte`     | Notes, Renversement, Étalé, Octave ; `Clavier.svelte`, les notes telles qu'elles sonnent         |
| `harmonie.ts`        | l'harmonie, sans écran (voir plus bas)                                                           |
| `gestes.ts`          | où tombe un accord glissé, ce que dure un bord tiré, les mesures d'un accord                     |
| `actions.ts`         | ce qu'on fait au projet : un geste, une opération, une annulation                                |
| `ecoute.ts`          | faire entendre un accord sans rien écrire, ni le laisser parmi les notes à garder                |

## Les gestes

- **Un clic écoute et pose, Option-clic écoute seulement** : la palette, « Autre accord », la couleur, « + Accord ». Sur « Autre accord », choisir une fondamentale ne fait que regarder.
- Poser un accord garde la durée, le renversement, l'étalement et l'octave de celui qu'il remplace.
- **La progression** : glisser déplace (rien n'est écrit avant de lâcher) ; tirer le bord droit allonge, un temps tous les 16 pixels, et la boucle suit ; au clavier, les flèches choisissent, Option et les flèches déplacent, Maj et les flèches allongent d'un temps, Suppr retire. Au-delà de huit accords, ils se serrent. Seize au plus, un au moins.
- **« + Accord »** ajoute au bout un accord de la tonalité qui suit bien le dernier : depuis le premier degré, I V vi IV, puis V (`SUITE`). Il en prend la durée et la couleur.

## L'harmonie : `harmonie.ts`

Des fonctions pures. Un accord y est toujours ce que dit le registre : `accord.fondamentale` (0 à 11) et `accord.qualite` (21). Ses notes et son nom viennent d'`etat/accords.ts`, son degré de `degreDe` (`ecrans/morceau/gamme.ts`) : la boucle dit donc les mêmes.

```ts
const g = gammeDe(atelier.projet); // ecrans/morceau/gamme.ts
accordsDe(g, SEPTIEME); // les sept de la gamme : { fondamentale, qualite, nom, degre, notes }
empruntes(g, SEPTIEME); // ceux de parallele(g) que la gamme n'a pas
avecCesNotes(g, accord, NEUVIEME); // la qualité qu'il prend, ou null : aucune n'est juste
suivant(g, dernier); // celui que « + Accord » ajoute
dansLaGamme(g, fondamentale, qualite); // toutes ses notes sont-elles dans la gamme ?
```

- **`Notes`** : `TROIS`, `SEPTIEME`, `NEUVIEME`, `SUSPENDU`. La palette a autant de notes que l'accord choisi (`notesProposees`) ; la planche en montre quatre parce que son accord choisi, Bm7, en a quatre.
- **Tout ce qui est proposé reste dans la gamme.** Là où elle n'a pas l'accord demandé, il a une note de moins : la neuvième du troisième degré en majeur ; la septième du troisième en mineur harmonique (une augmentée à septième majeure, que le registre n'a pas).
- **Le mode parallèle** : le mineur pour un mode à tierce majeure (majeur, lydien, mixolydien), le majeur pour les autres. Un accord des deux gammes ne s'emprunte pas : la seconde rangée peut avoir moins de sept tuiles.
- **Notes** d'un accord : celles de la tonalité s'il y est, sinon du mode parallèle, sinon de sa famille (`HORS_GAMME`). Ce qui ne serait pas juste est gris.
- La tonalité dit la gamme : la changer change la palette et les degrés, jamais les accords écrits.

## Écouter

L'accord passe par la piste des accords du projet, comme si on le jouait au clavier (`atelier.jeu`), 900 ms ; sans elle, par l'instrument qui s'en approche le plus (un arpège, une mélodie, sinon une basse), et par aucun s'il n'y a que la batterie. Coupée, ou quand une autre est seule à s'entendre, on ne l'entend donc pas. Le moteur redit toute note jouée à la main, et l'app garde celles de la lecture pour ● : `ecoute.ts` écarte les siennes avant de les jouer (`atelier.prises.ecarter`).

## À savoir

- Les altérations sont des dièses, comme sur la DS. Le quatrième degré du lydien se dit « #iv », comme dans la boucle.
- `morceau.septiemes`, que la DS emploie pour sa propre palette, n'est pas lu ici.
- `premiereTouche` cale le clavier sur la tonique : il ne glisse que si l'accord n'y tient plus.

## L'écart mesuré (23 décembre 2026, à 1440 × 900)

`Accord` contre `grille/Accord`, tout le lieu en six zones : 0,00 % partout.

## Ce que les essais vérifient

`essais/unitaires/grille-accords.test.ts` : l'harmonie écrite à la main, huit modes et douze toniques, à trois, quatre et cinq notes ; la boucle dit les mêmes noms et degrés ; le clavier montre toutes les notes. `essais/app/grille-accords.test.ts` : chaque geste et son annulation, quatre tailles de fenêtre, et, avec le vrai moteur, le spectre de la piste, note par note.
