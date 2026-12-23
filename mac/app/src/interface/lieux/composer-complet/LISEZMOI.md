# composer-complet : le rouleau (S74)

Composer en mode complet, sous la boucle : la piste choisie dans un rouleau de notes, la voie de la force et celle d'un réglage verrouillé, un panneau pour le pas (ou les pas), ses verrous et le motif. D'après `grille/ComposerComplet` (`composer_complet` de `outils/maquettes_grille.py`). Les cinq pistes s'y éditent ; la planche ne montre que la mélodie.

| Fichier                                            | Quoi                                                                                                        |
| -------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| `Lieu.svelte`                                      | la mise en page, les raccourcis ⌘A, ⌘C, ⌘X, ⌘V, ⌘D et Suppr, le lien avec la mesure regardée et le pas tenu |
| `Tete.svelte`                                      | la piste, les outils, les mesures qu'on voit, les pistes derrière, la gamme ou toutes, Idées, Doubler       |
| `RouleauDeNotes.svelte`, `Voie.svelte`             | les notes, le clavier (ou les huit fûts), la souris et les touches ; une voie                               |
| `Panneau.svelte`, `MenuVerrous.svelte`             | les réglages du pas, ses verrous, le motif ; la liste de ce qui se verrouille                               |
| `rouleau.svelte.ts`                                | `rouleau` : l'outil, la fenêtre de temps, ce qu'on édite (`rouleau.e`)                                      |
| `editeur.ts`                                       | ce que l'écran attend de ce qu'il édite ; il ne connaît que cela                                            |
| `notes.ts`                                         | les quatre pistes d'instrument, sur l'`edition` de l'écran Pas                                              |
| `frappes.svelte.ts`                                | les huit fûts, avec les mêmes gestes                                                                        |
| `partitions.ts`                                    | la `Partition` de l'écran Pas, gardée d'une image à l'autre                                                 |
| `geometrie.ts`, `dessins.ts`, `idees.ts`, `vue.ts` | de l'écran aux notes ; les dessins ; un motif proposé ; la vue contre la planche                            |

## Les gestes

- **Choisir** (la main) : un clic choisit ; traîner déplace, dans le temps et en hauteur ; le bout allonge ; Option recopie ; un rectangle dans le vide choisit, Maj ajoute ou retire. Un double clic pose dans le vide, efface sur une note.
- **Écrire** (le crayon) : un clic pose, glisser allonge ; une note qui est là se déplace. À la batterie, un trait pose une frappe par pas, et un clic sur une frappe l'ôte.
- **Effacer** (la corbeille) : ce sur quoi on passe.
- **Les voies** : un trait règle les pas l'un après l'autre, Option rend la valeur de départ. Sur un pas parmi plusieurs choisis, tous bougent d'autant. Le nom de la voie citron, ou un nom sous « Leurs verrous », change ce qu'elle montre.
- **Le clavier** (le rouleau a le focus) : ← → un autre pas, Maj l'ajoute, Option déplace ; ↑ ↓ monte et descend, Maj d'une octave ; + et − la durée ; Entrée allume ou éteint ; Échap ne garde qu'un pas.
- **La molette** : monter, descendre ; de côté, tourner les pages ; pincer, 4, 2 ou 1 mesures. Un double clic sur le petit clavier recentre.

Un geste se calcule toujours depuis les pas d'avant lui : une note traînée par-dessus une autre ne l'efface que si on l'y lâche, et tout le geste s'annule d'un ⌘Z.

## À savoir

- **Un pas n'a qu'une note.** Ce qu'on choisit de sa hauteur dépend du motif (`contrats/PROJET.md`) : la note (Mélodie), le degré de l'accord le plus proche (Basse), rien (Accords, Arpège) : le pas s'allume.
- **La gamme seule** : on n'écrit et on ne monte que dans elle. Une note de la piste qui n'y est pas garde sa rangée. Une note hors de ce qu'on voit laisse une marque au bord.
- **Derrière**, une piste est à sa vraie hauteur si on la voit, sinon à l'octave la plus proche : la basse sert de repère sans agrandir le rouleau. Cliquer une puce la retire ; « Derrière » ouvre la liste.
- **Le panneau** montre autant de rangées que la fenêtre en laisse ; la flèche d'un titre montre les suivantes (la note ou le degré, la glisse ; pour le motif : l'octave, ce qu'elle joue, si elle suit, la transposition, la longueur au pas près).
- **Un swing de motif à son minimum suit celui du morceau** : c'est lui qu'on lit ; le tourner donne le sien au motif, Suppr le lui rend.
- **« Doubler »** : plusieurs pas choisis, eux, juste après ; sinon tout le motif, deux fois plus long, s'il y a la place.
- **« Idées »** (`idees.ts`) : semé, dans la gamme, une note de l'accord sur les temps ; quatre mesures sur le modèle elle, elle à peu près, elle, une réponse. Il remplace le motif, d'une annulation ; la longueur, le pas et le sens restent.
- **Un verrou de fût** vise le fût de sa frappe : déplacée ou réglée avec d'autres, elle le garde au sien (`auFut`).
- **La fenêtre, les voies et les pistes derrière** se gardent avec le projet sous les clés de l'écran Pas (`pas.0` à `pas.4`) : les deux interfaces montrent la même chose. À nous : `composer-complet.notes`.
- **Le pas tenu** (`lieux.pasTenu`) suit ce qu'on choisit, et l'inverse ; `rangee` est la rangée à l'écran, comptée du haut (à la batterie, le fût).
- La boucle, en complet, entoure toujours les quatre mesures, même quand le rouleau n'en montre qu'une.

## L'écart mesuré (23 décembre 2026, à 1440 × 900)

| Zone                                                 | Pixels différents | Pourquoi                                                                                                      |
| ---------------------------------------------------- | ----------------- | ------------------------------------------------------------------------------------------------------------- |
| la ligne du haut, les accords, le clavier, les temps | 0,00 %            |                                                                                                               |
| le rouleau                                           | 2,72 %            | les pistes derrière sont à leur vraie hauteur, la planche les range à une autre octave ; le bord du rectangle |
| les voies                                            | 1,00 %            | les trois pas verrouillent la coupure : la planche le dit au panneau, pas dans la voie                        |
| le panneau                                           | 0,54 %            | les deux flèches ; la poignée de la coupure, à la place que lui donne le registre                             |

## Le calcul par image, 640 notes à l'écran

En lecture : 1,0 ms pour toute la page. Tout le motif traîné, 64 pas qui changent à chaque image : 3,9 ms pour toute la page, dont 1,4 au rouleau, 1,6 à la boucle (ses miniatures sont du SVG), 0,4 au modèle.

## Les essais

`essais/unitaires/rouleau.test.ts` (les rangées, chaque geste et son annulation, les fûts, les idées), `essais/app/grille-rouleau.test.ts` (de vrais événements dans la galerie ; quatre tailles de fenêtre ; 640 notes ; le vrai moteur ; un morceau du simple au complet et retour), `essais/app/grille-vues.test.ts -t ComposerComplet`.
