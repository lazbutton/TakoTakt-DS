# La maquette de COMPOSE

L'écran où l'on compose, animé et jouable, d'après les choix de l'utilisateur du 2 janvier 2027. Elle fait foi pour `mac/PLAN-COMPOSER.md`, avec ses planches. Une fiche la lit et la joue ; aucune ne la modifie, sauf le pilote quand l'utilisateur change d'avis.

- **La voir** : les planches, `mac/maquettes/compose/*.png`, 1440 × 900.
- **La jouer** : `python3 -m http.server 8790 --bind 127.0.0.1 --directory outils/maquette_compose`, puis `http://127.0.0.1:8790/` dans un navigateur. Un clic d'abord : le son l'exige. Arrêter le serveur ensuite.
- **Refaire les planches** : `python3 outils/a_son_tour.py planches -- mac/app/node_modules/.bin/electron outils/maquette_compose/photographier.mjs` (une minute, fenêtre cachée, sans un son).

| Fichier | Quoi |
|---|---|
| `vivant.js` | l'écran : une toile de 1440 × 900, redessinée à chaque image. Ses fonctions portent le nom de ce qu'elles dessinent : `barre`, `pieuvre`, `bras`, `carte`, `harmonie`, `editeur`, `ceQuOnJoue`, `panneau`, `popover` |
| `morceau.js` | le morceau et ce qu'on en fait : les motifs et les accords qui se séparent seuls, dupliquer, varier, arranger |
| `son.js` | un petit synthé du navigateur. Ce n'est pas le moteur de l'Atelier : rien n'y est à reprendre |

## Les cinq mouvements

Chacun dit quelque chose ; aucun n'est un décor.

| Mouvement | Ce qu'il dit | Où le lire |
|---|---|---|
| **Les bras** | Elle tient chaque piste. Sa main y tombe à chaque note, le bras grossit avec le niveau, se range quand la piste est coupée ; le bras choisi est blanc, et elle le regarde | `pieuvre` |
| **La corde** | Un trait vibre quand on le règle ou qu'une note le frappe : 52 rad/s, éteint en un tiers de seconde | `pincer`, `corde` |
| **Le courant** | Chaque note du bras choisi court sur un fil, de la règle d'accords au son, puis à la sortie, en une demi-seconde | `surLeFil`, `courant` |
| **L'ambre** | Ce qui attend la mesure marche en tirets, et compte ses temps | `carte`, `tempsAvant` |
| **Le trait** | Rien n'apparaît d'un coup : une note se trace, une section s'écrit de gauche à droite, un panneau dessine son contour | `essuie`, `nes`, `vers` |

« Réduire les animations » de macOS les arrête tous (`CALME`).

## Ce qui n'y est pas

MIX, LIVE, IDEA, le son en entier, la banque, et les finitions cochées (unités, bulles, menus…). Le morceau y a cinq bras et des phrases de deux mesures ; l'Atelier en a huit, et jusqu'à huit mesures. Là où la maquette et le moteur se contredisent, le moteur a raison.

La tête de la pieuvre, les oiseaux et l'iris sont les dessins de l'utilisateur, recopiés de `mac/app/src/interface/pupitre/ecrans/`. Dans l'app, on prend les siens (`poserUnDessin`), jamais ces copies.
