# effets : la chaîne d'une piste

D'après `mac/maquettes/Effets.png` (`page_effets` et les `fx_…` de `outils/maquettes_mac.py`). Les huit emplacements reliés par le fil, chaque effet en module (son écran, ses huit cellules), et la bibliothèque des 25 effets par familles. Pour les cinq pistes, batterie comprise.

| Fichier                      | Quoi                                                                                   |
| ---------------------------- | -------------------------------------------------------------------------------------- |
| `Ecran.svelte`               | la grille, le fil, les gestes sur la chaîne                                            |
| `Module.svelte`              | un effet : écran, poignée et son menu, croix, façade                                   |
| `Libre.svelte`               | un emplacement vide, et sa liste des effets                                            |
| `Rayon.svelte`               | la bibliothèque, et ce qu'on dit d'une piste côté DS                                   |
| `facade.ts`                  | les familles, les cases d'un effet, les bascules sans case : tout vient du registre    |
| `chaine.ts`                  | poser, déplacer, retirer, couper, en opérations du modèle                              |
| `glisser.svelte.ts`          | le glissé, de la poignée ou de la bibliothèque                                         |
| `dessins.ts`                 | le dessin de chaque effet ; `traces.ts` et `Traces.svelte` les tracent                 |
| `courbes.ts`                 | les lois recopiées du moteur (Saturation, Distorsion, Pli, Bits, Égaliseur, dynamique) |
| `balayage.ts`                | la bande citron d'une cellule qu'un fil mène, et où il en est                          |
| `Baisse.svelte`, `baisse.ts` | le rail d'une baisse ; le Mixage s'en sert pour le limiteur du général                 |
| `SpectreDerriere.svelte`     | le spectre de la piste derrière l'Égaliseur                                            |

## Un effet du registre s'affiche seul

La façade est celle du registre (`facade` du module) : ses huit cases, `@page` (les bandes de l'Égaliseur), la division à la place du temps quand il se cale (`synchro`). Une bascule sans case est au menu de la poignée. Un essai vérifie qu'aucun réglage des 25 effets n'est hors d'atteinte. Un effet sans dessin à lui montre ses huit places en barres : en ajouter un au registre ne demande rien ici.

Un nom de sept lettres ou plus (« Coupe-haut », « Chambre ») prend une plus grande part de sa rangée, en 13 points.

## Les gestes

Chacun s'annule d'un ⌘Z.

- **Poser** : un effet de la bibliothèque, d'un clic (à la première place libre) ou glissé sur un emplacement ; un emplacement vide cliqué ouvre la liste. Sur un emplacement pris, il le remplace, et l'app le dit.
- **Déplacer** : la poignée glissée, ses flèches (← → d'un cran, ↑ ↓ de rangée), ou son menu. Sur un emplacement vide, les deux places s'échangent ; sur un pris, ceux d'entre les deux glissent d'un cran. Les fils suivent.
- **Retirer** : la croix (au survol), Suppr sur la poignée, le menu, ou le module glissé sur la bibliothèque. Les fils qui visaient l'effet partent avec lui.
- **Couper** : le voyant du titre, ou le menu.
- Échap annule un glissé en cours.

Un échange avec un emplacement vide éloigné est fait de deux opérations : l'annuler recrée les effets dans le moteur (leurs queues repartent), là où un seul déplacement les rend tels quels.

## Les dessins

Couleur et dynamique : les lois du moteur (`courbes.ts`), sans lissage ni suréchantillonnage. Mouvement et espace : des illustrations qui suivent les réglages. Trois mesures du moteur s'y ajoutent :

- **la baisse** (Compresseur, Porte, Pompe, Limiteur) : le rail de droite se remplit de haut en bas ; plein à 24 dB, sa moitié à 6 ;
- **le spectre derrière l'Égaliseur** : celui de la piste à sa sortie, après tous ses effets et son volume, pas celui qui entre dans l'Égaliseur (le moteur ne le donne pas) ;
- **la place des LFO et du suiveur** sur les cellules qu'ils mènent.

**Dans une fenêtre basse** (l'écran sous 560 points), les cellules et la bibliothèque se serrent et rendent leur place aux dessins : 84 points de haut à 1180 × 760, contre 56 avant. Sous 96 points, les légendes s'effacent et le dessin prend tout ce qui est sous le titre (`zone`, `ampleur` de `dessins.ts`) ; à 1440 × 900, rien ne change. Un dessin neuf passe par elles : une amplitude en « h − 50 » fond avec la fenêtre.

**Ce que le moteur ne dit pas** : la phase des LFO propres aux effets, la tête des grains, ce que le Gel tient.

## « Non », au bout d'une course

Les coupe-bas à 20 Hz, les coupe-haut à 20 kHz, `saturation.graves` à 20 Hz et `bits.frequence` à 48 kHz ne font rien : la cellule écrit « Non » (`texte_min`, `texte_max` du registre). L'écoute du Compresseur et de la Porte garde « 20 Hz » : leur coupe-bas y filtre encore.

## Contre la maquette

`essais/app/cadre.test.ts`, vue `cadre-Effets` (la scène : `galerie/effets.ts`).

| Zone                  | Écart  | Pourquoi                                                                       |
| --------------------- | ------ | ------------------------------------------------------------------------------ |
| saturation            | 0,79 % | la courbe du moteur, pas la tangente hyperbolique de la maquette               |
| égaliseur             | 3,51 % | le spectre de la Mélodie, où la maquette en tire un au hasard                  |
| chorus                | 0,31 % | les jauges du registre : les voix sont un nombre, la maquette en fait un choix |
| grains                | 5,42 % | un autre tirage au hasard que celui de Python                                  |
| écho                  | 0,14 % | des jauges du registre                                                         |
| réverbe               | 1,23 % | un autre tirage                                                                |
| largeur               | 2,32 % | un autre tirage                                                                |
| emplacement vide, fil | 0,00 % |                                                                                |
| bibliothèque          | 0,00 % |                                                                                |

Hors de l'écran, le cadre diffère comme sur les autres vues (« modifié », les flèches du son, DS | Atelier, les molettes).

## Essais

`essais/unitaires/effets-chaine`, `-facade`, `-courbes` ; `essais/app/effets.test.ts` (chaque geste et son annulation à la souris et au clavier, les 25 effets avec chaque case à ses bouts et sur chaque choix, les fenêtres de 1180 × 760 à 1920 × 1100).
