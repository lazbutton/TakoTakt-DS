# La zone du son (S106)

À droite de la grille en Compo : le son de la piste choisie, ses huit macros, puis le motif ou le pas tenu. Les planches : la zone du son de `compo/Compo`, `CompoMelodie`, `CompoReperes`, `CompoMoyen` et `CompoGrand` (`panneau2()` d'`outils/maquettes_compo.py`).

| Fichier               | Ce qu'il est                                                                         |
| --------------------- | ------------------------------------------------------------------------------------ |
| `Zone.svelte`         | Le panneau : « Le son » et Sculpter, puis les blocs ci-dessous                       |
| `LeSon.svelte`        | La tuile, le nom, la famille ; précédent, suivant, Changer, Varier                   |
| `LesMacros.svelte`    | Deux rangées de quatre molettes ; la valeur verrouillée par le pas tenu, en citron   |
| `LeMotif.svelte`      | Un pas, Sens et Octaves (arpège), Égrener (accords), Swing, Humain                   |
| `LePas.svelte`        | Force, Durée ou Répéter, Chance, puis les verrous                                    |
| `Ligne.svelte`        | Une rangée : le nom, ce qui le règle, la valeur                                      |
| `disposition.ts`      | La mise en page, sans écran : à quel point se resserrer, et si le motif reste        |
| `pas.ts`              | Le pas tenu, lu dans la piste : son nom et ses verrous                               |
| `vue.ts`              | Les vues contre les planches : `node outils/galerie.ts --compo Son`                  |
| `textes/compo-son.ts` | Les mots propres à la zone ; les autres viennent du dock, de Composer et de la barre |

L'essai : `essais/app/compo-son.test.ts`.

## Ce qu'elle lit, ce qu'elle écrit

- La piste : `atelier.piste`. Le pas tenu : `lieux.pasTenu` (`{ pas, rangee }` ; à la batterie, la rangée est le fût), **seul** : ni la mesure regardée ni l'octave de la grille. Elle n'en tient ni n'en lâche aucun : c'est à la grille (S104).
- La place : `modes.taille` (`zones.son`, `panneauDuSon`, `grand`).
- Le projet ne change que par `atelier.regler` et `atelier.faire` (`verrouiller`).
- « Sculpter » : `modes.ouvrirTiroir('son')`. Changer et Varier : la grande feuille `sons-complet` (la seconde sur sa page `varier`) ; cette fenêtre n'a pas de mode simple.

## Choix

- Un pas tenu prend la place du motif ; dans une grande fenêtre (`grand`), il se montre au-dessus de lui, si les deux tiennent.
- Seul un pas qui joue se montre : retirer la note tenue rend le motif.
- Swing règle celui du morceau, sauf sur une piste qui a le sien (`motif.swing` au-dessus de 50) : la réglette et son étiquette le disent.
- Quand la hauteur manque, trois degrés (`disposition.ts`) : la maquette, puis des marges et des rangées plus basses, puis des molettes et des tuiles plus petites. La longueur du motif et la vitesse ne sont pas ici : la barre des mesures est à la grille.
- Trois verrous ou plus dans la plus petite fenêtre : leur liste défile, seule.
- Le nom d'un verrou a 84 px (les autres rangées 60) : « Brillance » s'y lit, les noms de douze lettres se coupent (la bulle de la réglette les dit).

## Pour les étiquettes des contrôleurs (S111)

`CompoReperes` encadre le son et les macros et les nomme. Les deux blocs sont prêts : `.bloc` de `LeSon.svelte` et `.macros` de `LesMacros.svelte` sont en `position: relative`, avec la marge de la maquette (8 px autour, sans déplacer ce qu'ils contiennent) ; le panneau ne rogne pas ces 8 px. Il suffit d'y poser une `Etiquette` et la classe du cadre. La molette 1 « tenue » est la propriété `tenue` de `Molette`.

## Les écarts mesurés (24 décembre 2026)

La zone du son seule, à la taille de sa planche, devant le faux moteur.

| Vue (planche)                       | Taille      | Zone      | Pixels différents |
| ----------------------------------- | ----------- | --------- | ----------------- |
| `Son` (`compo/Compo`)               | 1440 × 900  | 316 × 636 | 0,68 %            |
| `SonMelodie` (`compo/CompoMelodie`) | 1440 × 900  | 316 × 636 | 0,00 %            |
| `SonReperes` (`compo/CompoReperes`) | 1440 × 900  | 316 × 636 | 2,66 %            |
| `SonMoyen` (`compo/CompoMoyen`)     | 1920 × 1080 | 348 × 571 | 0,76 %            |
| `SonGrand` (`compo/CompoGrand`)     | 2560 × 1440 | 392 × 761 | 0,57 %            |

Ce qui reste : le dessin du son est la forme du son de la sonothèque, pas les barres tracées à la main des planches ; `SonReperes` a `permis` 4,5 %, parce que les étiquettes, les cadres et la molette tenue du MiniLab sont à S111, et que « Brillance » s'y lit en entier (la planche écrit « Brill. »).
