# Ce que faisait l'ancienne fenêtre, et où c'est dans la nouvelle (S660)

Relevé le 29 décembre 2026, dans le code : le registre (`essais/unitaires/bureau-reste.test.ts` en garde la part des réglages), la ligne d'aide (`../modes/aide/sortes.ts`, les `AIDE` de `../textes/`), les menus (`../../principal/menus.gabarit.ts`), les claviers des deux fenêtres. L'ancienne fenêtre reste à View › Classic window : rien n'est perdu tant qu'elle est là.

Depuis COMPOSE (S832), « COMPO » et « SOUND » ci-dessous sont l'ancienne page, à View › Classic page : où chacune de leurs choses est dans COMPOSE, [`compose/RESTE.md`](compose/RESTE.md).

**manque** : on ne peut pas le faire dans la nouvelle fenêtre. « Je le ferais » ou « je le laisserais » est un avis ; c'est l'utilisateur qui tranche.

## À trancher

Ce qui manque et demande une page, une place ou un choix, du plus utile au moins utile.

| Quoi                                                                                                          | Avis                                                                                           |
| ------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| **Dessiner la forme d'un LFO** (« Drawn »), point par point                                                   | je le ferais, plus tard : le grand dessin de l'étape LFO s'y prête                             |
| **DS ORIGINAL** : la console joue un morceau repris de la DS                                                  | je le ferais : un mot dans la feuille des morceaux                                             |
| **Ce que mène chacune des huit molettes** d'un son, et le changer                                             | je le laisserais : la règle les câble bien, et on relie un réglage à un LFO d'un clic          |
| **Le détail d'un lien** : sa courbe, ses bornes, son décalage, son lissage, une source par-dessus une autre   | je le laisserais : la quantité suffit presque toujours                                         |
| **Le suiveur** : écouter autre chose que le kick, son attaque, sa tenue, sa relâche, son seuil                | je le laisserais                                                                               |
| **La molette, la pression, le hasard, la hauteur** comme sources d'un lien                                    | la molette et la pression, si un clavier branché sert ; le reste, je le laisserais             |
| **Une scène fût par fût** : le kick joue dans celle-ci, pas dans celle-là                                     | je le laisserais : une variation du kit le fait                                                |
| **Les notes hors de la gamme** dans la grille                                                                 | à demander                                                                                     |
| **« Follow tempo » d’un nuage de grains** (S751) : une boucle du Lab qui sait son tempo                       | je le laisserais : l’import la dit déjà, et l’iPhone ne le montre pas non plus                 |
| **Écouter un fût seul**, le couper seulement par le bouton droit                                              | je laisserais SOLO                                                                             |
| **Garder un fût dans ses sons**, le varier, la carte des fûts, une épingle qui le retient quand le kit change | je le laisserais : la banque prend un fût d'un autre kit                                       |
| **Trier les sons à l'oreille**, en croiser quatre ; ôter un des siens                                         | ôter un des siens, oui ; le reste, je le laisserais : VARY, BLEND et le ciel y sont            |
| **La distorsion au doigt** en LIVE ; les faders d'une autre chose que le volume                               | je le laisserais : CRUSH, et les lignes de MIX                                                 |
| **Le limiteur éteint, les envois avant le fader**                                                             | je le laisserais                                                                               |
| **Choisir la couleur d'un bras**                                                                              | décidé : une teinte par place                                                                  |
| **La bascule Expert**                                                                                         | décidé : une seule fenêtre pour tout ; la bulle et le clic droit disent ce qu'est chaque chose |
| **Aller d'un bouton à l'autre au clavier** (⌃Tab), un lecteur d'écran                                         | à demander : la nouvelle fenêtre est une image, rien n'y a de nom pour lui                     |

## Écrire

| L'ancienne                                            | La nouvelle                                                                            |
| ----------------------------------------------------- | -------------------------------------------------------------------------------------- |
| poser, ôter, peindre des pas, tirer une note          | COMPO, la grille                                                                       |
| choisir plusieurs notes, ⌘A ⌘C ⌘X ⌘V ⌘D, flèches      | COMPO : SELECT, ou les mêmes touches                                                   |
| force, longueur, chance, quand, répétitions, décalage | COMPO, sous la grille                                                                  |
| une note plus courte qu'un pas (« Gate »)             | **ajouté** : COMPO, sous la grille, LENGTH descend à 0.1 ; ou tirer le bout de la note |
| RAMP, les répétitions qui montent                     | **ajouté** : sous la grille, dès qu'un pas roule                                       |
| degré, glissé d'une basse                             | COMPO, sous la grille ; les lignes de la grille                                        |
| la bande de la force, un réglage pas après pas        | SOUND, STEP BY STEP ; CLEAR rend tout                                                  |
| 1, 2, 4 mesures, doubler                              | COMPO, BARS ; les quatre variations A à D sont nouvelles                               |
| une longueur au pas près (7 pas, 11 pas)              | **ajouté** : COMPO, tirer sur les chiffres de BARS                                     |
| vider un motif                                        | COMPO, la corbeille                                                                    |
| une idée                                              | COMPO, IDEA                                                                            |
| vitesse, swing, Humanize, octave d'une piste          | COMPO, PATTERN                                                                         |
| arpège : sens, étendue                                | COMPO, PATTERN                                                                         |
| énergie d'un kit, fill tous les 4, 8, 16              | COMPO, sous la grille du kit                                                           |
| rouler un fût, le frapper                             | la bande du bas ; ROLL sous la grille                                                  |
| les autres bras derrière la grille (« Behind »)       | **ajouté** : un autre bras, en filigrane                                               |
| couper un fût                                         | **ajouté** : COMPO, le bouton droit sur son nom                                        |
| le tour qu'un fût fait à lui, son retard (« Late »)   | **ajouté** : SOUND, HIT, LOOPS et LATE                                                 |
| REC                                                   | la barre                                                                               |
| reprendre ce qu'on vient de jouer (« Capture »)       | **ajouté** : CAPTURE, à gauche de REC, quand il y a de quoi                            |

## Accords

| L'ancienne                                    | La nouvelle                                         |
| --------------------------------------------- | --------------------------------------------------- |
| la suite, ajouter, ôter, ranger, allonger     | COMPO, la rangée du haut ; EARLIER, LATER, REMOVE   |
| les sept de la gamme, tous les accords        | IN KEY, ANY CHORD                                   |
| empruntés à une autre gamme                   | ANY CHORD                                           |
| renversement, écart, octave                   | le panneau de l'accord                              |
| tonalité, gamme, tempo, swing, taper le tempo | COMPO, un clic sur la tonalité ; le tempo, la barre |
| des septièmes partout                         | manque : on les pose accord par accord              |

## Le son

| L'ancienne                                                                        | La nouvelle                                                                                                        |
| --------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| les huit molettes                                                                 | COMPO, à droite ; SOUND, KIT et HIT                                                                                |
| taper une valeur au clavier                                                       | **ajouté** : Entrée sur le réglage encadré ; un nombre, avec ou sans son unité                                     |
| choisir un son, chercher, par famille, les siens                                  | la banque ; ‹ et › autour du nom                                                                                   |
| Vary, Keep, tel quel ou poussé                                                    | la banque : VARY, KEEP IN YOUR SOUNDS, ORIGINAL et PUSHED                                                          |
| la carte des sons, croiser                                                        | la banque : le ciel, BLEND avec le son d'avant                                                                     |
| trois oscillateurs, leurs tables, leur niveau                                     | SOUND, OSC 1 à 3                                                                                                   |
| la phase, la largeur de l'unisson                                                 | **ajouté** : OSC 1 à 3, WIDTH et PHASE                                                                             |
| le sub, le bruit, la FM, le jeu, la glisse                                        | SOUND, OSC, BODY                                                                                                   |
| l'onde et l'octave du sub, le grain du bruit                                      | **ajouté** : BODY                                                                                                  |
| deux filtres                                                                      | SOUND, FILTER 1 et 2                                                                                               |
| la part d'un filtre, sa voyelle, l'un après l'autre ou de front                   | **ajouté** : FILTER, MIX, VOWEL (à la place de CUTOFF) ; ROUTING sur le second                                     |
| trois enveloppes                                                                  | SOUND, ENV                                                                                                         |
| la courbe de l'attaque ; la tenue et la boucle de la troisième                    | **ajouté** : ENV                                                                                                   |
| quatre LFO, leur but, leur dose                                                   | SOUND, LFO ; MOVED BY                                                                                              |
| toutes les vitesses calées d'un LFO : triolets, pointées, 5/16, 7/16, 16 mesures  | **ajouté** : SOUND, LFO, RATE                                                                                      |
| la phase d'un LFO                                                                 | manque, faute de place : START dit déjà d'où il part                                                               |
| l'enveloppe, le kick, la force d'une note mènent un réglage                       | SOUND, MOVED BY                                                                                                    |
| les vingt-six effets, tous leurs réglages                                         | SOUND, +                                                                                                           |
| l'écho : un autre temps à droite (« Right »), les deux côtés écartés (« Offset ») | SOUND, l'écho, après ses quatre premiers réglages. L'iPhone, à quatre molettes par effet, les joue sans les régler |
| ranger, éteindre, changer, ôter un effet                                          | SOUND                                                                                                              |
| un plugin, son synthé, sa fenêtre                                                 | SOUND, PLUG-INS, USE A PLUG-IN SYNTH                                                                               |
| comparer avec le son d'avant                                                      | SOUND, HOLD TO COMPARE                                                                                             |

## Un kit

| L'ancienne                                                                  | La nouvelle                                                               |
| --------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| changer de kit, prendre un fût d'un autre                                   | la banque                                                                 |
| un fichier de son sur un fût                                                | COMPO : le glisser depuis le Finder ; la banque, FILES                    |
| niveau et place d'un fût                                                    | SOUND, HIT                                                                |
| ses couches : corps, claque, bruit, couleur                                 | **ajouté** : SOUND, HIT, BODY, SNAP, NOISE, COLOR ; TUNE TO KEY dans BODY |
| ce qui l'étouffe                                                            | **ajouté** : SOUND, HIT, CHOKE (les fûts du même numéro se coupent)       |
| Rumble, la traîne du kick : sa quantité, sa coupure, sa longueur, son creux | **ajouté** : SOUND, KIT                                                   |
| Glue du kit                                                                 | SOUND, un effet COMP sur le kit ; GLUE sur ALL, dans MIX                  |
| Ducks bass                                                                  | MIX, PUMP sur la basse                                                    |

## Les pistes et le mixage

| L'ancienne                                             | La nouvelle                                             |
| ------------------------------------------------------ | ------------------------------------------------------- |
| ajouter, nommer, dupliquer, déplacer, ôter une piste   | la colonne de gauche ; TYPE change la sorte             |
| couper, écouter seule                                  | la colonne ; MIX ; LIVE                                 |
| tout rendre                                            | **ajouté** : le bouton droit sur un M, dans MIX et LIVE |
| volumes, panos, envois, largeur                        | MIX                                                     |
| l'écho et la réverbe communs                           | MIX, les deux colonnes de droite                        |
| l'égaliseur, le compresseur, le plafond de ce qui sort | MIX, ALL : quatre bandes, GLUE, PUSH, CEILING           |
| le spectre, l'intensité, la baisse du limiteur         | MIX, en haut                                            |

## Le live

| L'ancienne                                               | La nouvelle                                                                    |
| -------------------------------------------------------- | ------------------------------------------------------------------------------ |
| lancer une scène, à la mesure, à 4, à la fin             | LIVE ; 8 BARS est nouveau                                                      |
| une piste dans une scène, ou non                         | LIVE, une case, qui dit aussi sa lettre                                        |
| nommer, dupliquer, ranger, ôter, garder ce qui joue      | LIVE ; KEEP                                                                    |
| les huit effets tenus                                    | LIVE                                                                           |
| l'énergie d'une scène, l'énergie à la main, un fill tenu | **ajouté** : LIVE, sous les scènes : SCENE ENERGY, ENERGY NOW, HOLD FOR A FILL |
| filtre, écho, réverbe au fader                           | LIVE, le pavé                                                                  |
| choisir la scène de la boucle depuis Compo               | LIVE : la boucle continue en y venant                                          |

## Le morceau, l'app

| L'ancienne                                                                        | La nouvelle                                                                                 |
| --------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| nouveau, cinq départs, ouvrir, les récents                                        | la feuille des morceaux (⌘N, ⌘O) : une fiche chacun ; taper cherche, Échap efface ; on trie |
| enregistrer, sous un autre nom                                                    | il s'enregistre seul ; ⌘S, ⇧⌘S                                                              |
| reprendre de la DS, la carte, un dossier, le Wi-Fi                                | FROM THE DS, dans la feuille d'avant                                                        |
| exporter : le morceau, la boucle, piste par piste                                 | EXPORT (⌘E), qui annonce le poids, le temps et l'intensité                                  |
| les entrées MIDI, l'horloge, les molettes                                         | MIDI, View › Controllers                                                                    |
| la sortie, la fréquence, le tampon, les plugins, l'iPad, à propos, les raccourcis | la feuille des réglages (`feuilles/reglages/`)                                              |
| la petite fenêtre, la page de l'iPhone, le zoom                                   | le menu View, comme avant                                                                   |
| la frise du morceau : ses scènes à leur longueur                                  | **ajouté** : la carte de COMPOSE ; sous la barre dans MIX et LIVE                           |
| la ligne d'aide                                                                   | **ajouté** : la bulle et le menu du clic droit ; le tour (Help)                             |
| la pastille du son en peine                                                       | **ajouté** : la charge et les coupures, dans la barre                                       |
| défaire, refaire, l'espace, le piano sur les touches                              | les mêmes ; 1 à 8 choisissent un bras, ou lancent une scène dans LIVE                       |
