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
| `fichiers.svelte.ts` | ce qu'il y a, ce qu'un doigt fait entendre et prend, à qui cela va                                                        |

- **Les fichiers sont au dossier de l'app**, que Fichiers montre : IMPORT y copie ce qu'on choisit (WAV, AIFF, MP3, M4A, AAC, FLAC, 32 Mo au plus), et l'on peut y poser des paquets soi-même, un dossier de profondeur. Un fichier s'en efface dans Fichiers. **Le morceau emporte ses sons** : il se rouvre ailleurs sans eux.
- **Un sample** : douze secondes au plus, à 32 728 Hz (celle que lit la DS), dans un `.son` écrit ici (`modele/sonLab.ts`). Sa note est celle qu'on y entend, **ramenée à l'octave du bras** : une cloche sur une basse reste une cloche. Sans hauteur (un clap), il s'entend tel quel au milieu du bras. Lâché, il finit de sonner.
- **Une boucle** : une, deux ou quatre mesures. Elle les dit dans son nom (« 120bpm », « Break 174 ») ou dans son en-tête (« acid ») ; sinon, celles qui la mettent au plus près du tempo du morceau. Huit mesures : les quatre premières. Elle s'étire sans changer de hauteur. **Au tempo où on l'a prise** : changer celui du morceau ensuite coupe ses tranches ou laisse des trous, comme pour CATCH ; FIT, dans son SOUND, la refait au tempo d'aujourd'hui (`../boucle/`, « L'allure »).
- **Un vrai kit ne devient pas une boucle** : elle va dans un bras de plus. Les autres bras ne se taisent pas, contrairement à CATCH.
- **Le niveau** : une note près de celle des sons de l'app, une boucle près d'un kit. Mesuré, pas écouté.
- **Le poids** : douze secondes en stéréo font 2 Mo, quatre mesures à 120 un et demi ; un morceau en porte six. Au-delà : SONG IS FULL.
- **D'où il vient** est dans `son.origine` (« fichiers/Samples/Bell.wav ») : c'est ce que souligne la liste, et ‹ › vont à celui d'à côté. Une boucle qu'on lit autrement y ajoute comment : « fichiers/Loops/Break 174.wav//16+3 », les temps qu'on compte dans tout le fichier et le départ en doubles croches (`origineDe`, `lireOrigine`). Une app d'avant n'y trouve plus le fichier, et ne souligne rien.
- **Ce qu'on fait d'un sample pris ici** se règle dans SOUND › SAMPLE (`../sound/`, « Un fichier à soi ») : prendre un sample y ouvre SOUND.
- **OPEN LAB** : `Pont.sons.ouvrirLeLab`. La lecture s'arrête d'abord, et l'on attend que le moteur l'ait fait. Au retour, ce qu'on vient de garder est en haut de l'écran.

Essais : `essais/unitaires/bras-fichiers.test.ts` (les lois, le dossier, le `.son` relu par le vrai code de la DS) ; `essais/app/bras-fichiers.test.ts` (devant le vrai moteur ; une boucle de 120 dans un morceau de 126 y tombe sur ses noires) ; `mac/iphone/iphone.sh --lab` (WebKit lit chaque format, et le Lab).
