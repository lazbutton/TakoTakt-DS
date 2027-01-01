# bras/fichiers : FILES, les sons à soi (S710)

Dans la liste des sons d'un bras, la dixième famille ; sous un fût, le troisième rayon ; sous « + », un mot en bas de la feuille. La même feuille s'ouvre (`../feuilles/fichiers/`), à trois rayons :

| Rayon   | Ce que c'est                              | Ce que prend le bras                                                      |
| ------- | ----------------------------------------- | ------------------------------------------------------------------------- |
| SAMPLES | `Samples/` du dossier de l'app            | le fichier, à la place du premier oscillateur ; sur un kit, le fût choisi |
| LOOPS   | `Loops/`                                  | il devient LOOP : huit tranches au tempo du morceau                       |
| LAB     | `takotakt/sons/`, ce qu'on a gardé au Lab | le son entier, son patch traduit par le moteur                            |

| Fichier              | Quoi                                                                                                                      |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `onde.ts`            | le son d'un fichier, travaillé : une autre fréquence, une autre durée à la même hauteur, sa force, la note qu'on y entend |
| `loi.ts`             | d'un fichier à un son, un fût, une boucle : des fonctions pures                                                           |
| `decoupe.ts`         | CHOP (S725) : couper, recoller, poser les pas, et ce que chaque geste en fait ; sans écran                                |
| `touches.ts`         | KEYS (S750) : la note d'un nom, sa série, un seul son de plusieurs fichiers ; sans écran                                  |
| `fichiers.svelte.ts` | ce qu'il y a, ce qu'un doigt fait entendre et prend, à qui cela va                                                        |

- **Les fichiers sont au dossier de l'app**, que Fichiers montre : IMPORT y copie ce qu'on choisit (WAV, AIFF, MP3, M4A, AAC, FLAC, 32 Mo au plus), et l'on peut y poser des paquets soi-même, un dossier de profondeur. Un fichier s'en efface dans Fichiers. **Le morceau emporte ses sons** : il se rouvre ailleurs sans eux.
- **Un sample** : une minute au plus, à 32 728 Hz (celle que lit la DS), dans un `.son` écrit ici (`modele/sonLab.ts`). Sa note est celle qu'on y entend, **ramenée à l'octave du bras** : une cloche sur une basse reste une cloche. Sans hauteur (un clap), il s'entend tel quel au milieu du bras. Lâché, il finit de sonner.
- **Une boucle** : une, deux ou quatre mesures. Elle les dit dans son nom (« 120bpm », « Break 174 ») ou dans son en-tête (« acid ») ; sinon, celles qui la mettent au plus près du tempo du morceau. Huit mesures : les quatre premières. Elle s'étire sans changer de hauteur. **Au tempo où on l'a prise** : changer celui du morceau ensuite coupe ses tranches ou laisse des trous, comme pour CATCH ; FIT, dans son SOUND, la refait au tempo d'aujourd'hui (`../boucle/`, « L'allure »).
- **Un vrai kit ne devient pas une boucle** : elle va dans un bras de plus. Les autres bras ne se taisent pas, contrairement à CATCH.
- **Le niveau** : une note près de celle des sons de l'app, une boucle près d'un kit. Mesuré, pas écouté.
- **Le poids** : au-delà de quatre secondes, le moteur range le sample en AAC avant qu'il entre au morceau (`etat/serre.svelte.ts`, S731) : une minute en stéréo fait 2 Mo, quatre mesures de boucle à 120, elles, un et demi ; un morceau en porte seize. Au-delà : SONG IS FULL. Prendre une minute en stéréo demande 2,9 s sur le Mac, presque tout à la page (changer de fréquence, chercher la note).
- **`faconner`, puis `preparer`** : ce qu'on tire d'un fichier se fait et se range d'abord, une fois ; l'opération, elle, se fait d'un trait sur le morceau tel qu'il est alors.
- **D'où il vient** est dans `son.origine` (« fichiers/Samples/Bell.wav ») : c'est ce que souligne la liste, et ‹ › vont à celui d'à côté. Une boucle qu'on lit autrement y ajoute comment : « fichiers/Loops/Break 174.wav//16+3 », les temps qu'on compte dans tout le fichier et le départ en doubles croches (`origineDe`, `lireOrigine`). Une app d'avant n'y trouve plus le fichier, et ne souligne rien.
- **Ce qu'on fait d'un sample pris ici** se règle dans SOUND › SAMPLE (`../sound/`, « Un fichier à soi ») : prendre un sample y ouvre SOUND. Un WAV fait de cycles de 2048 trames se prend en table d'ondes (S751, `tableDuFichier`).
- **CHOP**, en bas de SAMPLES et de LOOPS : allumé, le fichier qu'on touche se coupe à ses coups, seize tranches au plus (les plus forts). Le bras devient MELODY, chaque tranche a sa touche à partir de C2 (`PREMIERE`, 48), et ses pas la rejouent à l'instant de son coup (`pas.decalage`). Ses quatre variations sont remplacées, comme par une boucle ; un vrai kit garde sa place. Rien ne s'étire : au tempo du fichier, on retrouve le fichier ; plus vite, une tranche coupe la précédente ; plus lent, il y a des trous.
- **Une découpe se reconnaît** à la dernière note de sa dernière zone : la sienne, et non 127 (`recoller`). Deux tranches voisines se croisent sur 33 trames, et leurs deux parts s'ajoutent au bit près : on recoupe autant qu'on veut sans rien perdre. Son origine finit par « //4+0 » : les temps sur lesquels il se rejoue.
- **Jusqu'où tient une note** (`tenir`) : à la suivante, ou au bout de sa tranche. Toujours un peu plus loin que la suivante, jamais plus qu'elle : à une seule voix, le moteur reviendrait sinon à une note encore tenue. Une durée réglée à la main reste.
- **KEYS**, en bas de SAMPLES : le premier nom amène sa série (même dossier, même nom à la note près), les suivants s'ajoutent ou s'en vont, TAKE en fait un instrument. La note est celle du nom (C3 = 60) ; si toute la série s'entend une octave à côté, elle suit ce qu'on entend ; un fichier faux de moins d'un quart de ton est corrigé. Sans note dans le nom : celle qu'on y entend. Tous au niveau du plus faible, une zone va jusqu'à mi-chemin de la suivante. Le tout pèse au plus comme un sample d'une minute en stéréo : au-delà, mono, puis chacun est raccourci (« CUT AT 2 S »).
- **Sur le Mac** (`../../bureau/banque/`) : `arriver` fait ce qu'`ouvrir` fait sans la feuille ; `essayer` et `rendre` remplacent le doigt ; `choisirLeDossier` ; `ou` dit l'écran des annonces.
- **OPEN LAB** : `Pont.sons.ouvrirLeLab`. La lecture s'arrête d'abord, et l'on attend que le moteur l'ait fait. Au retour, ce qu'on vient de garder est en haut de l'écran.

Essais : `essais/unitaires/bras-decoupe.test.ts` (CHOP et KEYS, rendus par le vrai moteur) ; `essais/unitaires/bras-fichiers.test.ts` (les lois, le dossier, le `.son` relu par le vrai code de la DS) ; `essais/app/bras-fichiers.test.ts` (devant le vrai moteur ; une boucle de 120 dans un morceau de 126 y tombe sur ses noires) ; `mac/iphone/iphone.sh --lab` (WebKit lit chaque format, et le Lab).
