# L'écran Batterie (S23)

L'onglet Son de la batterie (`Batterie.png`) : la forme du son du fût choisi et son modèle, ses quatre modules (Corps, Claque, Bruit, Couleur), puis les huit fûts et leurs pas. Le cadre le trouve seul (`Ecran.svelte`). L'onglet Pas de la batterie est à l'écran Pas.

## Les fichiers

| Fichier            | Ce qu'il fait                                                                                                        |
| ------------------ | -------------------------------------------------------------------------------------------------------------------- |
| `fut.ts`           | ce qui s'écrit dans le projet : choisir un modèle, passer un son de la DS en couches, poser une frappe ; sans Svelte |
| `dessins.ts`       | les dessins, calculés d'après les réglages ; sans Svelte                                                             |
| `choix.ts`         | le fût choisi, gardé d'un onglet à l'autre et avec le projet                                                         |
| `Ecran.svelte`     | la page : les hauteurs de la maquette, et ce que cède une petite fenêtre                                             |
| `Forme.svelte`     | la forme du son, les huit modèles, « Tel quel » ou « Couches »                                                       |
| `ModuleFut.svelte` | un module : son écran, ses huit réglages, sa seconde page                                                            |
| `Reglette.svelte`  | les cellules d'un fût, quatre par rangée                                                                             |
| `Jeu.svelte`       | la seconde page de la Couleur : étouffe, note, vélocité vers la saturation, muet, scènes                             |
| `Grille.svelte`    | les huit fûts et leurs 64 pas                                                                                        |

Les textes : `textes/batterie.ts`. Essais : `essais/unitaires/batterie-fut.test.ts`, `essais/app/batterie.test.ts`, et les zones « Batterie : … » de `essais/app/cadre.test.ts`. La scène de la maquette : `galerie/batterie.ts`.

## Ce qui se fait

- **Choisir un fût** : son nom dans la grille (il se fait entendre à l'arrêt), ses pas, un pad ou sa touche du clavier.
- **Choisir un modèle** : il pose son son ; le muet, la note, le groupe, le pano et les envois restent (`modele/kit.ts`, tiré de `modeles.json`). Recliquer le modèle en place ne fait rien.
- **Un son de la DS** (les quatre premiers modèles) joue tel quel : le Corps montre alors ses quatre réglages de la DS, la Claque et le Bruit montrent, en grisé, ce qu'un passage en couches poserait. Tourner une de ces cellules passe le fût en couches (`fut.couches` à 1) et la règle, en une annulation. « Tel quel » y revient ; les couches réglées restent.
- **La couleur d'un son de la DS tel quel** (S35) : il n'en prend que le pano et les envois. La saturation, l'écrasement, les graves, les aigus et le volume sont ceux de ses couches : grisés, une bulle le dit, et le voyant est éteint. Allumer la Couleur la lui donne (`fut.ds_couleur` à 1) ; l'éteindre rend le son de la console. Tourner une cellule grise la fait entendre, en une annulation ; le volume seul n'amène pas la saturation des couches. Allumer la Couleur d'un modèle neuf baisse le son : le volume que la cellule montre, réglé pour ses couches, se met à valoir.
- **Un kit mis à niveau** (`--niveler-sons` : `fut.ds_couleur` à 1, `fut_couleur.actif` à 0) : voyant éteint, le volume vaut, les quatre autres sont grisés.
- **Seconde page** (le bouton en bas d'un écran, sous la souris ou au clavier) : Corps (rapport, second son, son déclin), Bruit (accord, mêle, écart, traîne, hasard), Couleur (le jeu du fût).
- **La grille** : un clic pose ou ôte ; glisser de côté peint ou efface la rangée ; de haut en bas, la vélocité ; clic droit, la chance (100, 75, 50, 25 %) et le roulement (1 à 4). Au clavier : flèches, Entrée, Suppr, + et − (vélocité ; Maj et les flèches haut et bas, d'une). Espace reste la lecture. Le voyant d'une rangée coupe le fût. Un motif plus court que 64 pas se répète, les reprises en grisé.

## Les écarts avec la maquette

Mesurés à 1440 × 900, sans la réserve de l'accord dans la barre.

| Zone                           | Écart  | Pourquoi                                                                                                                                     |
| ------------------------------ | ------ | -------------------------------------------------------------------------------------------------------------------------------------------- |
| La forme du son                | 4,6 %  | l'onde est dessinée d'après les réglages ; la maquette montre le Kick de la DS, qui décroît moins vite. « Tel quel \| Couches » n'y est pas. |
| Le corps                       | 2,1 %  | l'enveloppe suit la courbe du moteur (−40 %), la hauteur suit la vitesse                                                                     |
| La claque                      | 2,5 %  | un autre tirage du hasard                                                                                                                    |
| Le bruit                       | 4,2 %  | un autre tirage du hasard                                                                                                                    |
| La couleur                     | 1,2 %  | la courbe « Lampe » du moteur                                                                                                                |
| La grille                      | 0,15 % | le lissage des textes                                                                                                                        |
| Les macros                     | 0 %    |                                                                                                                                              |
| Le son de la piste, à l'entête | 1,0 %  | les flèches grisées                                                                                                                          |
| Son côté, Varier, Garder       | 2,0 %  | Varier et Garder grisés                                                                                                                      |

Ailleurs qu'à l'œil : « Éclats » est un nombre, sa cellule montre une jauge et non des segments.

## Ce qui manque

- **L'onde exacte d'un fût** : aucun message ne la porte. Le dessin suit les lois du moteur (enveloppe, chute, FM, saturation), pas ses filtres ni son suréchantillonnage.
- **Les verrous d'une frappe**, son élan et son décalage : la maquette ne les montre pas, l'écran non plus.
- **Fenêtre étroite** (sous 1100 de large) : les légendes de la forme et le modèle à côté du nom d'un fût se cachent.
