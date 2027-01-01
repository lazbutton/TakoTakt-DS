# pont-coque : le pont d'une coque (S402, S411)

Sur le Mac, l'interface parle au reste par `window.atelier`, que pose Electron (`../pont/`, `../principal/`). Ailleurs (l'iPhone, l'iPad, les essais sans Electron), c'est ce dossier qui le pose, **dans la page elle-même**, au-dessus de ce qu'une **coque** donne : l'app d'un système autour de la page. L'interface ne sait pas lequel des deux elle tient.

Rien d'Electron ni de Node ici. Tout ce qu'une coque doit savoir est dans `coque.ts`.

| Fichier                           | Quoi                                                                                                                                                                                           |
| --------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `coque.ts`                        | `Coque` : le tuyau, le dossier, le système, la vie de l'app, et ce que le moteur fait hors du tuyau, avec ce que chaque fonction promet ; et « Le fil », pour une coque écrite hors de la page |
| `poser.ts`                        | `poser(coque)` : rend le `Pont` de `pont/api.ts`, le pose sous `window.atelier`, lance le moteur                                                                                               |
| `moteur.ts`                       | le moteur vu de la page : le bonjour, les pings, `EtatMoteur`, les relances (c'est `principal/moteur.ts` sans Node)                                                                            |
| `vie.ts`                          | ce qui arrive à l'app (devant, derrière, la mémoire basse, un casque sans fil) : à qui cela va, et dans quel ordre (S452)                                                                      |
| `fil.ts`, `base64.ts`             | `coqueParFil(poster)` : une `Coque` faite d'un fil de texte (des demandes numérotées en JSON, les octets en base64) ; `posteDeLaPage()` trouve comment poster                                  |
| `fichiers.ts`                     | `Pont.fichiers` et `Pont.morceaux` sur le dossier de la coque (S411) : la bibliothèque, « Ouvrir avec », l'export, les samples                                                                 |
| `sons.ts`                         | `Pont.sons` (S710) : les samples, les boucles et les sons du Lab du dossier de l'app ; `ouvrirLeLab` (S711)                                                                                    |
| `ds.ts`                           | `Pont.ds` sans carte (S411) : un `.sds` arrive en fichier, le moteur le relit hors du tuyau                                                                                                    |
| `page/index.html`, `entree.ts`    | la page d'une coque : elle trouve sa coque, pose le pont (`demarrer.ts`), puis charge l'établi (`interface/etabli/`, S410)                                                                     |
| `page/fenetre.html`, `fenetre.ts` | la fenêtre du Mac par le même pont : aucune coque ne la montre, les essais du pont s'ouvrent sur elle                                                                                          |

Ce qui est repris tel quel du Mac, parce que c'est du TypeScript pur : le codec fabriqué (`gen/protocole`), la validation de ce qui part (`pont/valider.ts`), les lots (`pont/regroupeur.ts`), ce qui se remplace dans la télémétrie et le message pressé (`principal/telemetrie.ts`). Les délais de la surveillance (`CADENCE`) sont recopiés de `principal/moteur.ts`, qui ne se charge pas dans une page : un essai tient les deux ensemble.

`node outils/construire.mjs` écrit **`mac/build/app/coque/`** : la page, `pont-coque` et l'interface, 4,3 Mo en 298 fichiers, sans cartes des sources. C'est ce dossier qu'une coque embarque et ouvre (`index.html`).

## Écrire une coque

Deux façons, la même `Coque` au bout :

- **Dans la page** (TypeScript) : un objet qui a la forme de `Coque`, donné à `poser`. C'est ce que font les essais sans fenêtre (`essais/unitaires/pont-coque-faux.ts`).
- **Hors de la page** (Swift, Kotlin, un lanceur) : le fil de `coque.ts`. La page poste un texte, le JSON d'une `Demande`, par `window.webkit.messageHandlers.coque.postMessage` (une vue web d'Apple) ou par `window.coquePoste` (ailleurs) ; la coque répond et raconte en appelant `window.coque.dire(nouvelle)`. Un seul nom des deux côtés : `coque`. L'exemple complet, à lire avant d'en écrire une : `essais/app/coque-essai.ts`.

Les quatre règles qui font qu'une coque marche (le détail : `coque.ts`) :

1. **`tuyau.ouvrir` donne un moteur neuf**, et arrête celui d'avant s'il est encore là. La page ne tue jamais rien : muette depuis dix secondes, elle redemande un moteur, c'est tout.
2. **Un seul paquet du moteur en vol.** La coque attend que `dire` ait rendu avant d'en donner un autre, et ne lit pas la prise entre-temps. Le moteur jette de lui-même la télémétrie qu'on ne lui prend pas assez vite : c'est ce qui empêche le retard de grandir.
3. **Les appels à `dire` un par un, dans l'ordre.** La réponse à `tuyau.ouvrir` passe après le dernier octet du moteur d'avant.
4. **Rien ne lève, la page n'apprend aucun chemin** : un échec est `{ ok: false, raison, detail }`, un fichier est un nom dans le dossier de l'app ou des octets. Une demande inconnue : « refuse ».

## Le moteur, quand il vit dans l'app

`EtatMoteur` suppose un programme à part, qu'on lance et qu'on tue. Dans une coque, la page ne tient aucun programme. Ce que devient chaque état :

| État      | Sur le Mac                        | Dans une coque                                                                                                                                                                                                                      |
| --------- | --------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `attente` | le premier lancement est en cours | le premier `tuyau.ouvrir` est parti, le moteur n'a pas encore répondu au bonjour                                                                                                                                                    |
| `pret`    | il répond                         | il répond. `lancement` compte les moteurs neufs donnés par la coque : à chaque nombre nouveau, le magasin redonne le projet entier                                                                                                  |
| `muet`    | quatre pings sans réponse         | pareil. À vingt (dix secondes), la page ne tue rien : elle redemande un moteur, et la coque arrête l'ancien                                                                                                                         |
| `relance` | il est tombé, l'app le relance    | le tuyau s'est fermé (`arrete`), une trame était illisible (`protocole`), le bonjour n'est pas venu en quinze secondes (`depart`), ou il était muet (`muet`) : la page redemande un moteur, cinq fois, après 0, 250 ms, 1, 2 et 4 s |
| `absent`  | l'app a renoncé                   | la coque n'a pas pu en donner un (`introuvable`), ou les cinq relances n'ont rien donné ; « Restart » recommence                                                                                                                    |

- **Le secret du bonjour vient de la coque** (`tuyau.ouvrir`) : vide quand le moteur vit dans l'app (S400 n'en demande pas sur sa prise) ; celui du lanceur dans la coque d'essai, où le moteur n'accepte que le processus qui l'a lancé.
- **App derrière, rien n'est surveillé** : la coque peut avoir mis le moteur en veille (`atelier_veille`), où il ne répond plus aux pings. Au retour, le compte du silence repart de zéro. Une coque qui met le moteur en veille doit donc avoir dit « derriere » avant.
- **Pas d'au revoir** : une page ne sait pas qu'elle va disparaître. Quand l'app se ferme, la coque ferme le tuyau et le moteur s'arrête seul. Les adieux aux contrôleurs (`principal/manettes.ts`) n'existent pas ici.
- **Une page rechargée** repart de rien et demande un moteur neuf : il n'y a rien à rendre au moteur d'avant (sur le Mac, `principal/rechargement.ts`).

## Ce que `Pont` a et qu'un téléphone n'a pas

Fonction par fonction : ce que répond `poser` dans une coque. Aucune ne lève, aucune ne reste sans réponse.

### `moteur` : tout y est

| Fonction         | Dans une coque                                                                                                          |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------- |
| `etat`, `suivre` | comme sur le Mac ; les états : plus haut                                                                                |
| `envoyer`        | comme sur le Mac : chaque message vérifié, les refus rendus, un lot pour un autre moteur jeté ; écrit au tuyau aussitôt |
| `recevoir`       | comme sur le Mac : 60 lots par seconde au plus, un message pressé sans attendre                                         |
| `relancer`       | redemande un moteur à la coque, après « absent »                                                                        |

`exporter` et `exporter_deroule` restent refusés à la page, comme sur le Mac : l'export passe par `fichiers.exporter`.

### `fichiers` : le dossier de l'app est la bibliothèque (S411)

Les morceaux vivent dans le dossier de l'app, un `.atelier` chacun, à plat. Le « chemin » que voit l'interface est le nom du fichier dans ce dossier (`Song.atelier`). Ce qui vient d'ailleurs y entre **en copie** ; rien ne s'écrit au-dehors, sauf par une feuille du système.

| Fonction                                 | Sur le Mac                                     | Dans une coque                                                                                                                                                                               |
| ---------------------------------------- | ---------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `recents`                                | la liste gardée, la dernière ouverture d'abord | les `.atelier` du dossier : le dernier ouvert ou écrit d'abord (gardé dans le `localStorage` de la page), puis par date, douze au plus. Le premier est celui que l'app rouvre                |
| `rouvrir`, `regarder`                    | un projet que l'app connaît                    | un `.atelier` du dossier, à plat ; tout autre nom : « refuse ». `regarder` ne change pas l'ordre                                                                                             |
| `ouvrir`                                 | la boîte d'ouverture                           | le sélecteur du système, puis une copie dans le dossier. Le même fichier choisi deux fois (même nom, mêmes octets) ouvre celui du dossier ; un autre du même nom se pose à côté (« Song 2 ») |
| `enregistrer`                            | là où il a été ouvert                          | dans le dossier, d'un coup                                                                                                                                                                   |
| `enregistrerSous`                        | la boîte d'enregistrement                      | **dans le dossier, sous un nom libre, sans rien demander** ; rien n'est remplacé. Voir plus bas                                                                                              |
| `enregistrerTous`                        | un dossier choisi                              | chacun son fichier dans le dossier, sous un nom libre ; « dossier » vaut « Atelier »                                                                                                         |
| `oublierRecents`                         | vide la liste                                  | oublie l'ordre ; les morceaux restent                                                                                                                                                        |
| `ouvrirSons`                             | la boîte d'ouverture                           | le sélecteur du système : huit fichiers au plus, leurs octets et leur nom                                                                                                                    |
| `destination`                            | Musique › TakoTakt, ou un dossier choisi       | toujours le dossier de l'app, sous un nom libre (`Song.wav`, ou le dossier `Song` pour les pistes) ; « changer » n'y change rien                                                             |
| `exporter`                               | le moteur écrit le WAV là où l'on a choisi     | le moteur l'écrit dans le dossier de l'app, puis la feuille de partage s'ouvre. Un seul à la fois                                                                                            |
| `prendreRecu`, `lireRecu`, `suivreRecus` | le fichier que macOS donne (un double-clic)    | « Ouvrir avec » : un `.atelier` entre dans le dossier et s'ouvre (celui du dossier, touché dans Fichiers, s'ouvre sur place) ; un `.sds` mène à Importer                                     |

- **Pourquoi `enregistrerSous` ne passe pas par le sélecteur**, comme le disait la fiche : c'est par lui que s'écrit pour la première fois un morceau neuf, et l'enregistrement tout seul le fait toutes les trente secondes. Une feuille du système ne peut pas s'ouvrir là. Poser une copie ailleurs, c'est partager (`morceaux.partager`).
- **Un morceau s'enregistre tout seul** (`poser.ts`) : s'il a changé, quand l'app passe derrière, et toutes les trente secondes (`GARDE`). L'interface n'y change rien : elle dit où en est le projet (`document.dire`) et donne de quoi l'écrire (`document.suivreFermeture`), comme sur le Mac pour la question posée en fermant. Un morceau neuf auquel on a touché s'écrit donc sous son nom au bout de trente secondes au plus. À chaque écriture l'interface annonce « … is saved » : c'est elle, pas le pont.
- **L'export** : le moteur écrit lui-même le fichier, et refuse un chemin relatif (`lien/export.h`). La coque donne donc le chemin entier (`dossier.chemin`) ; pont-coque le passe au moteur et ne le garde pas, et la fin de l'export revient à l'interface sous son nom du dossier. Les pistes avec leurs noms s'écrivent d'abord dans un dossier caché (`Song/.export-…`), puis prennent le leur ; un export raté ne laisse ni ce dossier ni un dossier vide. **Un morceau qui a une piste du côté de la DS arrête la musique le temps du rendu** (moteur embarqué) : lire ou jouer répond `erreur` 4, que l'interface d'aujourd'hui annonce avec le mot de la sortie son, faute d'un mot à elle. Un morceau repris de la DS par l'import est du côté de l'Atelier, et ne s'arrête pas.
- **Les noms sont en lettres composées** (NFC) : un Mac et un iPhone rendent volontiers « é » en deux caractères, et leur disque tient les deux écritures pour le même fichier. `fil.ts` compose tout nom venu de la coque : sans cela un nom « libre » remplacerait un fichier qui existe. Vu dans le simulateur, sur un fichier nommé « Posé ».
- **Rien n'est cru de ce qui vient d'ailleurs** : 18 Mo au plus pour un `.atelier` (`TAILLE_MAX` du modèle), qui commence par son accolade ; 1 Mo pour un `.sds`, qui commence par « SYDS » ; 32 Mo pour un sample. Un nom donné par le système n'est jamais un chemin.

### Le dossier que les appareils partagent (S651)

L'utilisateur peut choisir un second dossier, une fois, dans le sélecteur du système : « TakoTakt » d'iCloud Drive, où l'app du Mac range ses morceaux (S650). La coque s'en souvient ; il n'y a aucun droit iCloud à demander. Sans lui, rien ne change. `coque.ts` (`DossierCommun`) dit ce que la coque promet, `fichiers.ts` tient la loi, la même que celle du Mac, écrite dans `mac/contrats/DOSSIER.md` :

- Un morceau qui y vit se nomme `commun/Song.atelier`. Il s'ouvre et s'enregistre **sur place**, sans copie ; un morceau neuf y va, un fichier choisi ailleurs aussi ; ceux du dossier de l'app y restent.
- **La marque** : le sha256 de ce qu'on a lu ou écrit. `enregistrer(chemin, texte, marque)` la redonne, et la coque ne remplace que ce qui la porte encore, vérifier et remplacer d'un seul tenant. Changé ailleurs entre-temps : l'autre garde son nom, le nôtre va à côté, « Song (iPhone) » (`separe`, `pont/partage.ts`). On y reste : une divergence fait un morceau de plus, pas un par enregistrement. Effacé ailleurs : il revient. Le même contenu des deux côtés n'en fait pas deux.
- **Relire** : `morceaux.suivre` prévient quand quelque chose y bouge, et quand l'app revient devant ; `Atelier.relireAilleurs` prend ce qu'y a mis l'autre appareil si l'on n'a rien changé ici, sans arrêter la musique. Une prise ou une écoute en cours : plus tard.
- **Ce qu'iCloud met de côté** (deux appareils sans réseau) prend sa place, au nom de celui qui l'a écrit, quand la liste se lit ; la coque le dit alors à iCloud (`resoudre`).
- **Le dossier qui ne répond pas, parti ou refusé** : au bout de 3,5 s pour écrire (`PATIENCE_POSER`), de 2 s pour lister, le morceau continue dans celui de l'app (`replie`), et l'écran le dit. `commun.ou()` rend son nom, et `perdu` s'il n'est plus là : le choisir de nouveau rend ses morceaux. `retirer` y met à la corbeille d'iCloud, d'où il se reprend.
- Pas ici : la version d'avant, que garde l'app du Mac.

### `morceaux` : ce que SONG appelle (S442)

`Pont.morceaux` est facultatif : le pont d'Electron n'en a pas (sur le Mac, c'est le Finder qui renomme et jette). Dans une coque :

| Pour                         | Appeler                                                                                                                                                                                                                                              |
| ---------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| NEW                          | `atelier.nouveau(…)`, comme aujourd'hui : rien du pont. Le morceau s'écrit tout seul dès qu'on y touche                                                                                                                                              |
| OPEN (un morceau du dossier) | `morceaux.lister()` pour l'étagère (tout le dossier ; `recents` s'arrête à douze), `atelier.rouvrir(chemin)`                                                                                                                                         |
| OPEN (un fichier d'ailleurs) | `atelier.ouvrir()`, soit `fichiers.ouvrir()` : le sélecteur du système                                                                                                                                                                               |
| EXPORT                       | `atelier.exporter()`, soit `fichiers.exporter(…)` : la feuille de partage s'ouvre à la fin, `export_fini` porte le nom du fichier dans le dossier                                                                                                    |
| renommer                     | `morceaux.renommer(chemin, nom)` : rend `{ chemin, nom }`, sous le nom libre d'après si celui-là est pris. Si c'est le morceau ouvert, l'enregistrer d'abord, puis lui donner ce chemin (`atelier.fichier`) : l'interface n'en sait rien d'elle-même |
| dupliquer                    | `morceaux.dupliquer(chemin)` : « Song 2 »                                                                                                                                                                                                            |
| retirer                      | `morceaux.retirer(chemin)` : pour de bon, à ne faire qu'après l'avoir demandé                                                                                                                                                                        |
| envoyer un morceau           | `morceaux.partager(chemin)` : la feuille de partage                                                                                                                                                                                                  |

### `ds` : pas de carte, des fichiers (S411)

| Fonction         | Dans une coque                                                                                                                                                                                                                                    |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `cartes`         | `[]` : un téléphone n'a pas de lecteur de carte                                                                                                                                                                                                   |
| `suivreCartes`   | jamais appelé                                                                                                                                                                                                                                     |
| `choisirDossier` | pas de dossier : des fichiers, dans le sélecteur du système (`.sds`, et les `.son` du Lab choisis avec eux, qui vont aux projets qui les nomment)                                                                                                 |
| `importer`       | le moteur relit le `.sds` hors du tuyau (`Coque.moteur.importer` : `atelier_importer` dans une app, `atelier-moteur --importer` dans la coque d'essai). Le `.sds` n'entre pas dans le dossier : pont-coque le garde, le morceau importé l'emporte |
| `apercu`         | « refuse » : `atelier-apercu` est un programme à part, qu'une app n'a pas. La feuille Importer dit « No preview for this song »                                                                                                                   |
| `ecouterLeWifi`  | `{ ecoute: 'non', … }` : l'app n'écoute pas les DS du réseau, et le dit                                                                                                                                                                           |
| `suivreLeWifi`   | jamais appelé                                                                                                                                                                                                                                     |
| `recus`          | un dossier vide                                                                                                                                                                                                                                   |

### `aquarium` : c'est le Mac qui sert l'écran de l'iPad

`ecouter` : `{ ecoute: 'non', adresses: [], ecrans: 0, neuf: 0 }`. `dire` : n'est pas écouté. `suivre`, `entendre` : jamais appelés.

### `document`, `menu`, `prete`

| Fonction                                      | Sur le Mac                                           | Dans une coque                                                                                          |
| --------------------------------------------- | ---------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| `document.quoiFaire`                          | « Save? » : enregistrer, ne pas enregistrer, annuler | toujours « enregistrer » : pas de boîte de dialogue, un morceau modifié s'enregistre et rien ne se perd |
| `document.dire` et `document.suivreFermeture` | la question posée en fermant                         | servent à l'enregistrement tout seul (plus haut)                                                        |
| `menu`                                        | le menu de macOS                                     | absent (`Pont.menu` est facultatif) : les raccourcis du clavier restent à la page                       |
| `prete`                                       | la fenêtre peut se montrer                           | `vie.prete` : la coque peut ôter ce qui cachait la page                                                 |

### Ce que la page fait d'elle-même, et qu'une coque ne lui donne pas

- **La mini-fenêtre** du Pupitre : `window.open('about:blank', 'mini')`. Une vue web qui ne crée pas de fenêtre rend `null`, et rien ne s'ouvre, sans erreur (`interface/pupitre/mini.svelte.ts`). La coque d'essai refuse de même.
- **Le micro** : `Pont.micro` ne fait que demander la permission (« systeme.micro »). C'est le moteur qui demande à la coque de l'ouvrir et de le fermer, sans la page (`atelier_options.micro`).
- **Les réglages de l'app et « Mes sons »** sont dans le `localStorage` de la page : ils durent ce que dure le stockage de la vue web (à vérifier par S403).
- **Le clic droit, la molette, le survol** : la fenêtre d'aujourd'hui s'en sert (une dizaine d'endroits ont un menu au clic droit). Sous un doigt ils n'existent pas : c'est l'établi (S410) qui les remplace.

### `vie` : ce qui arrive à l'app (S452)

`Pont.vie` est facultatif : le pont d'Electron n'en a pas. `suivre(suite)` donne chaque moment (`MomentDeVie`) ; l'établi s'en sert dans `interface/etabli/vie.svelte.ts`.

| Moment     | Ce que fait le pont, dans l'ordre                                                                      | Ce que fait l'établi                                                                                      |
| ---------- | ------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------- |
| `derriere` | l'interface d'abord ; puis le moteur n'est plus surveillé ; puis le morceau s'enregistre s'il a changé | lâche tout ce que tiennent les doigts (il annonce `blur` à la page : toute pièce qui tient l'écoute déjà) |
| `devant`   | le moteur est de nouveau surveillé, son silence repart de zéro ; puis l'interface                      | redessine tout                                                                                            |
| `memoire`  | l'interface                                                                                            | oublie les ondes que rien ne montre ; derrière, lâche aussi les images des écrans et des onglets          |
| `casque`   | l'interface ; dit avant qu'elle ne soit là, il l'attend                                                | le dit d'un dessin, une seule fois pour cet appareil                                                      |

**La page est figée derrière.** Une coque doit compter qu'après quelques secondes plus rien n'y tourne, même quand l'app joue. Un appel, la veille, lire et arrêter depuis l'écran verrouillé ne passent donc pas par elle : ils sont au moteur (`moteur/src/embarque/LISEZMOI.md`) et à la coque ; la page les voit dans la position du moteur, au retour. `Vie.titre` donne à la coque le nom du morceau, pour l'écran verrouillé.

## Le débit, mesuré

`essais/app/pont-coque.test.ts` joue la démo dix secondes en **télémétrie pleine** (l'onde à chaque étage du fil d'une piste, ses modulations, les spectres de toutes les tranches) et écrit `mac/build/pont-coque-debit.txt`. Sur le Mac, dans la coque d'essai (Chromium, le protocole de débogage à la place de la vue web), le 28 décembre 2026, sur quatre passages relevés, la machine partagée avec d'autres sessions :

|                                                                 | Mesuré                                                                                   |
| --------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| Du moteur vers la page                                          | 142 à 150 Ko/s, soit 200 Ko/s de texte en base64                                         |
| dont `sondes`                                                   | 76 Ko/s (30 messages/s de 2,6 Ko)                                                        |
| dont `spectres`                                                 | 61 Ko/s (30 messages/s de 2,1 Ko)                                                        |
| le reste (niveaux, baisses, modulations, position, voix…)       | 11 Ko/s                                                                                  |
| Paquets                                                         | 80 à 113 par seconde, 1,3 à 1,8 Ko en moyenne, 5,2 Ko au plus                            |
| Un paquet en vol (lu sur la prise → `dire` rendu)               | médiane 0,2 à 0,4 ms ; 99 % sous 1 à 9 ms ; pire 3,5 à 48 ms                             |
| Le travail de la page par paquet (base64, trames, regroupement) | 0,02 à 0,04 ms, pire 0,3 ms : 0,35 % du temps au plus                                    |
| De la page vers le moteur, en lecture                           | 32 octets/s (les pings)                                                                  |
| Aller-retour par le moteur, toutes les 500 ms                   | médiane de 3 à 16 ms selon le passage, pire 24 ms                                        |
| Une note : de l'appel dans la page à son arrivée dans la coque  | médiane 0,2 à 0,45 ms ; pire 0,3 ms sur une machine calme, 29 ms sur une machine chargée |

- **Le retard ne grandit pas** : l'aller-retour est une demande dont la réponse fait la queue derrière la télémétrie ; si le tuyau prenait du retard, il grandirait avec. L'essai compare la médiane de ses dix premiers à celle des dix derniers, et refuse 50 ms de plus. Mesuré : de 8 à 10,5 ms d'un bout à l'autre sur trois passages, et sur un passage chargé 2,6 ms puis 15,8 ms. Cet écart-là n'est pas un retard : la réponse attend le tour suivant du moteur (33 ms) puis le lot de la page (17 ms), et la demande, toutes les 500 ms, ne tombe pas toujours au même endroit de ce tour.
- **Rien n'est perdu à ce débit** : le moteur dit la télémétrie 30 fois par seconde (`CADENCE`, 33 ms, `moteur/src/lien/moteur.cpp`), et la page en reçoit 29,5 à 29,7 par seconde. Le regroupement de la page ne remplace rien non plus à cette cadence.
- **Sans personne qui regarde** (ni onde, ni spectre : le cas de presque tous les écrans), il reste 11 Ko/s.
- **Pour la coque de l'iPhone** : 200 Ko/s de texte en une centaine d'appels par seconde tiennent largement dans `evaluateJavaScript`. Rien ici ne demande un `WKURLSchemeHandler` pour le tuyau. Une coque qui lit d'un coup tout ce qui est lisible fera moins de paquets, plus gros : une trentaine par seconde. **Pas mesuré** : ce que coûte un appel dans WebKit, sur le fil principal d'un iPhone. Le temps de vol se mesure côté Swift comme ici, de la lecture de la prise au retour d'`evaluateJavaScript`.
- **Un projet qui porte des samples** part en un seul lot (S411, `mac/build/pont-coque-lourd.txt`) : un morceau de 5,2 Mo (cinq samples de quatre secondes) est redonné au moteur en un lot de 3,9 Mo, soit 5,1 Mo de texte en un message ; il se lit du dossier en 90 à 180 ms et se récrit en 240 à 260 ms, le fil et le base64 compris. Sur le Mac, dans Chromium. La borne est 16 Mo par morceau (S731) : plein, 17,6 Mo de fichier s'enregistrent en 0,2 s dans un vrai WebKit avec `Dossier.swift`, sur le Mac (base 64 : 0,14).

## Une note touchée

- **Du moteur vers la page** : un message pressé (`presse` de `principal/telemetrie.ts` : une touche ou un pad d'un contrôleur, l'onde d'un fût) part à la fin de la tâche en cours, avec ce qui attendait devant lui, sans attendre le soixantième de seconde de son lot. C'est le même `Regroupeur` que sur le Mac.
- **De la page vers le moteur** : `Pont.moteur.envoyer` écrit au tuyau avant même d'avoir rendu ; ni lot ni minuterie entre le pont et la coque (0,2 à 0,45 ms jusqu'à la coque d'essai).
- **Ce qui reste devant le pont** : le magasin de l'interface (`interface/etat/magasin.svelte.ts`) regroupe ses envois, 60 lots par seconde. Au repos, une note part à la fin de la tâche ; dans les 17 ms qui suivent un autre envoi (un réglage qu'on tire), elle attend la fin de ce délai. C'est vrai sur le Mac aussi, et ce n'est pas à ce dossier : si le doigt le sent, c'est à S412 d'y donner un « pressé ».

## WebKit

`construire.mjs` vise `chrome140` pour la fenêtre du Mac, et **`safari17` et `ios17`** pour `coque/`. La cible ne règle que la syntaxe : le JavaScript écrit trop neuf est récrit, le CSS reçoit ses préfixes (`-webkit-user-select`, que Chromium n'a pas besoin de lire). Elle ne dit rien de ce que le code **appelle**.

Ce que le code d'aujourd'hui demande de plus récent qu'iOS 17.0, relevé dans `interface/`, `modele/` et `pont/` (28 décembre 2026) :

| Quoi                                 | Où                           | Depuis      | Avant                                                                             |
| ------------------------------------ | ---------------------------- | ----------- | --------------------------------------------------------------------------------- |
| `Element.checkVisibility()`          | `interface/modes/clavier.ts` | Safari 17.4 | **lève** quand on parcourt la fenêtre au clavier (⌃Tab, ⌥Tab). Rien sous le doigt |
| `scrollbar-width`, `scrollbar-color` | onze feuilles de style       | Safari 18.2 | ignorés : les barres de défilement du système                                     |
| `content-visibility`                 | une feuille de style         | Safari 18   | ignoré : un calcul de plus, rien à l'écran                                        |
| `require-trusted-types-for` (la CSP) | `page/index.html`            | Safari 26   | ignoré : une protection de moins, et la page n'a ni `{@html}` ni `innerHTML`      |

Rien d'autre n'a été trouvé : ni `Object.groupBy`, ni `Promise.withResolvers`, ni les méthodes des itérateurs, ni `requestIdleCallback`, ni `light-dark()`, ni `@starting-style`, ni les ancres de CSS. Les popovers, `:has()`, `@container` et `color-mix()` sont dans iOS 17.0.

**Ce que ces essais ne disent pas.** Tout ce qui passe par la coque d'essai tourne dans Chromium. Ce que WebKit refuse ne se verra qu'au simulateur, chez S403, et le simulateur de cette machine est sous iOS 26.5 : **rien ne s'essaie sur iOS 17**. À regarder là-bas en premier :

- La page est faite de modules (`<script type="module" crossorigin>`, 295 fichiers chargés à la demande) sous `script-src 'self'`. Qu'une vue web les charge d'un `file://` n'est pas acquis : sinon, la servir par un schéma à soi (`WKURLSchemeHandler`), où `'self'` vaut ce schéma.
- `evaluateJavaScript` n'est pas tenu par la CSP de la page ; `Runtime.evaluate` ne l'est pas non plus ici, mais ce n'est pas le même code.
- Depuis S410, `index.html` est l'établi, à la largeur de l'appareil (`width=device-width`, `viewport-fit=cover`) ; la fenêtre du Mac, faite pour 1440 points, est dans `fenetre.html` (`width=1440`), pour les essais.

## Dans le simulateur d'iOS (S411)

`mac/iphone/iphone.sh --simulateur`, le 28 décembre 2026 (iPhone 14 Pro, iOS 26.5, sans fenêtre, sans un son), 0 échec :

- un `.atelier` posé dans le dossier de l'app s'y liste, et « Ouvrir avec » l'ouvre sur place, sans copie ;
- un export arrive dans ce dossier (`Posé.wav`, 3,2 Mo pour une mesure), et la feuille de partage s'ouvre à l'horizontal (`mac/build/iphone/simulateur-export.png`) ;
- une note posée, puis l'app derrière : le morceau s'écrit 110 à 170 ms après « derrière », avant le retour devant (trois passages) ; la page tombée ensuite se relève sur ce morceau, la note y est.

**Ce que le simulateur ne dit pas** : « Ouvrir avec » y passe par la même porte que le système (`Recus.recevoir`), pas par Fichiers ni par AirDrop ; rien n'a touché le sélecteur de fichiers ni la feuille de partage ; et le temps qu'iOS laisse vraiment à une app qui passe derrière sur un iPhone (cinq secondes sont demandées).

## Essayer

- Sans fenêtre : `npx vitest run essais/unitaires/pont-coque-*.test.ts`. `pont-coque-faux.ts` : une coque en mémoire, un faux moteur au bout de son tuyau (`FausseCoque` : `dire`, `tomber`, `fige`, `refuse`, `vivre`, `ecrireUnFichier`).
- Devant le vrai moteur : `essais/app/pont-coque.test.ts`, par la file de l'app. Les feuilles du système ne s'y ouvrent jamais : `c.systeme.choisir(…)` dit d'avance ce qu'on y choisit, `c.systeme.donner(nom, contenu)` joue « Ouvrir avec », `c.systeme.partages()` dit ce qui s'est partagé. `ouvrirCoque(nom, { reprendre: c })` relance l'app sur le même dossier ; `c.tuer()` la tue comme le système, sans prévenir. **`ouvrirCoque(nom, { fichiers, taille })`** d'`essais/app/coque-essai.ts` ouvre `mac/build/app/coque/fenetre.html` (la fenêtre du Mac ; `{ page: PAGE_DE_L_ETABLI }` : l'établi) dans une fenêtre cachée et rend `page`, `attendre`, `photo`, `taille`, `commande` (de vrais doigts : `Input.dispatchTouchEvent`), `moteur`, `vie`, `debit`, `fermer` ; `TAILLES` donne les six tailles convenues. `afterEach(toutFermerLesCoques)` : ni fenêtre ni moteur ne restent. C'est sur elle que s'essaie l'établi (`ouvrirEtabli`, S410).
- Une app pas reconstruite (`node outils/construire.mjs`) essaie la page d'avant.

## Pour les fiches d'après

- **S403** (la coque de l'iPhone) : « Le fil » de `coque.ts` est le contrat ; `essais/app/coque-essai.ts` en est une coque entière, à lire comme modèle (`servir`, `lancerLeMoteur`). La vague 0 ne demande que `tuyau.*`, `dossier.*`, `vie.suivre` et `vie.prete`. Pour que l'app s'ouvre sur la démo : un `Demo.atelier` posé dans Documents au premier lancement, l'app rouvre le dernier morceau écrit.
- **S410** (l'établi) : sa page remplace l'import de la dernière ligne de `page/entree.ts`, et le `viewport` de `page/index.html`.
- **S442** (SONG) : « `morceaux` : ce que SONG appelle », plus haut. Un mot à l'écran pour l'export qui arrête la musique (un morceau qui a une piste du côté de la DS) reste à écrire : aujourd'hui c'est celui de la sortie son.
- **S412** (les doigts) : `systeme.vibrer` est posé (la coque d'essai compte : `vibrations()`). Le lot du magasin : « Une note touchée ».
