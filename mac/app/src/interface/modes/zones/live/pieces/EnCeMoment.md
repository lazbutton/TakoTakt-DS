# Jouer, en mode complet (S75)

La planche `grille/JouerComplet` : à gauche le déroulé, les scènes en rangées et les treize colonnes (les cinq pistes et les huit fûts), puis les treize faders ; à droite, où l'on en est, la scène choisie et le live. Comme à Jouer, lire lit le morceau, scène après scène (`atelier.menerLeMorceau`).

La matrice, les scènes en rangées, le général, le live, les gestes et les mesures sont ceux de `../../scenes/matrice/` et de ce dossier.

| Fichier                 | Ce qu'il fait                                                          |
| ----------------------- | ---------------------------------------------------------------------- |
| `Lieu.svelte`           | l'ensemble, et les mesures de la matrice et du général resserrés d'ici |
| `Deroule.svelte`        | le morceau d'un bout à l'autre, ses scènes à leur durée                |
| `EnCeMoment.svelte`     | « En ce moment », en plus court qu'à Jouer                             |
| `SceneChoisie.svelte`   | le nom, la durée, quand elle part, Garder ici, doubler, retirer        |
| `TrancheEtroite.svelte` | couper, isoler, un fader étroit, la valeur                             |
| `scene.ts`              | Garder ici, les calculs du déroulé, la scène choisie (sans écran)      |
| `place.ts`              | les mesures selon la place                                             |
| `teintes.ts`            | les teintes des fûts que la DS ne coupe pas à part                     |
| `vue.ts`                | ce que la galerie pose pour la comparer à la planche                   |

Les textes : `textes/jouer-complet.ts`. Les essais : `essais/unitaires/jouer-complet.test.ts` (sans écran) et `essais/app/grille-deroule.test.ts` (les gestes, puis le vrai moteur).

## Ce qu'on y fait

- **Le déroulé** : toucher une scène la choisit ; la glisser la déplace (une annulation), et l'ordre qu'on entend suit. Au clavier, les flèches vont de scène en scène, Maj et une flèche déplacent. Lancer une scène se fait dans la matrice.
- **La scène choisie** : à défaut d'avoir désigné, c'est celle qui suit. Choisie, elle se suit quand elle change de rang, y compris par une annulation. « Elle part » est le réglage du morceau (`morceau.depart`) : il vaut pour toutes les scènes.
- **Garder ici** écrit dans la scène choisie ce que le moteur fait entendre à cet instant (scène jouée, coupures, écoute seule), en une annulation ; grisé à l'arrêt. Une case de fût suit le moteur, qui ne compte pas la piste Batterie : quand la batterie se tait tout entière, sa case s'éteint et celles des fûts restent, pour quand on la rallumera. Les coupures et l'écoute seule ne sont pas touchées : les lever rend ce que la scène dit.
- **Les faders** : treize colonnes, une par case de scène. En banque Macros, les colonnes 9 à 13 sont vides (une piste n'a que huit macros).

## Limites

- **Une scène déplacée pendant qu'elle joue** joue toujours, à sa mesure (`scene_deplacer`, S82) ; ce qui la suit est ce que dit le nouvel ordre. De même pour une scène demandée et pas encore partie. Retirée, elle laisse sa place à la suivante.
- **Les repères de l'APC** (huit colonnes) sont masqués ici, comme sur la planche.
- **Les fûts** s'affichent en pourcentage (l'unité du registre), la planche les note en dB.
- En petite fenêtre, les têtes de colonne perdent leur voyant et les scènes le mot « ensuite ».

## Ce qui dépend des autres pièces

`Lieu.svelte` reprend les mesures de la matrice par ses classes (`.haut`, `.tetes`, `.tete`, `.nom`, `.son`, `.matrice`, `.rangee`, `.bande`, `.pads`, `.pad`, `.vide`, `.scene`, `.rond`, `.rang`, `.ensuite`, `.duree`, `.avance`, `.neuve`, `.groupe`, `.repere`), l'ordre des colonnes (`nth-child`) et ceux du général (`.general`). Un de ces noms changé là-bas se reporte ici : `grille-vues.test.ts` (zones de `JouerComplet`) le montre.
