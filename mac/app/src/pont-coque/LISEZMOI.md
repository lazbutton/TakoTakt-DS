# pont-coque : le pont d'une coque (S402)

Sur le Mac, l'interface parle au reste par `window.atelier`, que pose Electron (`../pont/`, `../principal/`). Ailleurs (l'iPhone, l'iPad, les essais sans Electron), c'est ce dossier qui le pose, **dans la page elle-même**, au-dessus de ce qu'une **coque** donne : l'app d'un système autour de la page. L'interface ne sait pas lequel des deux elle tient.

Rien d'Electron ni de Node ici. Tout ce qu'une coque doit savoir est dans `coque.ts`.

| Fichier                           | Quoi                                                                                                                                                          |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `coque.ts`                        | `Coque` : le tuyau, le dossier, le système, la vie de l'app, avec ce que chaque fonction promet ; et « Le fil », pour une coque écrite hors de la page        |
| `poser.ts`                        | `poser(coque)` : rend le `Pont` de `pont/api.ts`, le pose sous `window.atelier`, lance le moteur                                                              |
| `moteur.ts`                       | le moteur vu de la page : le bonjour, les pings, `EtatMoteur`, les relances (c'est `principal/moteur.ts` sans Node)                                           |
| `fil.ts`, `base64.ts`             | `coqueParFil(poster)` : une `Coque` faite d'un fil de texte (des demandes numérotées en JSON, les octets en base64) ; `posteDeLaPage()` trouve comment poster |
| `fichiers.ts`                     | `Pont.fichiers` sur le dossier de la coque : ce que la vague 0 en fait ; S411 le reprend                                                                      |
| `page/index.html`, `entree.ts`    | la page d'une coque : elle trouve sa coque, pose le pont (`demarrer.ts`), puis charge l'établi (`interface/etabli/`, S410)                                    |
| `page/fenetre.html`, `fenetre.ts` | la fenêtre du Mac par le même pont : aucune coque ne la montre, les essais du pont s'ouvrent sur elle                                                         |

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

Fonction par fonction : ce que répond `poser` dans une coque. Aucune ne lève, aucune ne reste sans réponse. « S411 » : la fiche qui l'apportera.

### `moteur` : tout y est

| Fonction         | Dans une coque                                                                                                          |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------- |
| `etat`, `suivre` | comme sur le Mac ; les états : plus haut                                                                                |
| `envoyer`        | comme sur le Mac : chaque message vérifié, les refus rendus, un lot pour un autre moteur jeté ; écrit au tuyau aussitôt |
| `recevoir`       | comme sur le Mac : 60 lots par seconde au plus, un message pressé sans attendre                                         |
| `relancer`       | redemande un moteur à la coque, après « absent »                                                                        |

`exporter` et `exporter_deroule` restent refusés à la page, comme sur le Mac : l'export passera par `fichiers.exporter` (S411, sur l'entrée de S400).

### `fichiers` : le dossier de l'app, sans feuille du système pour l'instant

Le « chemin » que voit l'interface est le nom du fichier dans le dossier de l'app (`Song.atelier`).

| Fonction                                 | Sur le Mac                                     | Dans une coque, vague 0                                                                                                 |
| ---------------------------------------- | ---------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| `recents`                                | la liste gardée, la dernière ouverture d'abord | les `.atelier` du dossier, **le dernier écrit d'abord**, douze au plus. C'est le premier que l'app rouvre en se lançant |
| `rouvrir`, `regarder`                    | un projet que l'app connaît                    | un `.atelier` du dossier, à plat ; tout autre nom : « refuse »                                                          |
| `enregistrer`                            | là où il a été ouvert                          | dans le dossier, d'un coup                                                                                              |
| `enregistrerSous`                        | la boîte d'enregistrement                      | dans le dossier, sous un nom libre (« Song », puis « Song 2 ») ; rien n'est remplacé. S411 : le sélecteur du système    |
| `oublierRecents`                         | vide la liste                                  | ne fait rien : la liste est le dossier                                                                                  |
| `ouvrir`                                 | la boîte d'ouverture                           | « refuse » (S411 : le sélecteur du système)                                                                             |
| `ouvrirSons`                             | la boîte d'ouverture                           | « refuse » (S411)                                                                                                       |
| `enregistrerTous`                        | un dossier choisi                              | « refuse » (S411, avec l'import d'un `.sds`)                                                                            |
| `exporter`, `destination`                | le moteur écrit le WAV là où l'on a choisi     | « refuse » (S411 : rendu dans le dossier, puis la feuille de partage)                                                   |
| `prendreRecu`, `lireRecu`, `suivreRecus` | le fichier que macOS donne (un double-clic)    | `null`, « refuse », jamais appelé (S411 : « Ouvrir avec »)                                                              |

### `ds` : la carte de la DS n'existe pas

| Fonction         | Dans une coque                                                                                                                  |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `cartes`         | `[]` : un téléphone n'a pas de lecteur de carte                                                                                 |
| `suivreCartes`   | jamais appelé                                                                                                                   |
| `choisirDossier` | « refuse »                                                                                                                      |
| `importer`       | « refuse ». Sur le Mac il lance `atelier-moteur --importer` : il lui faut une entrée dans le moteur embarqué (S400, puis S411)  |
| `apercu`         | « refuse » : `atelier-apercu` est un programme à part, qu'une app n'a pas. La feuille Importer dit « No preview for this song » |
| `ecouterLeWifi`  | `{ ecoute: 'non', … }` : l'app n'écoute pas les DS du réseau, et le dit                                                         |
| `suivreLeWifi`   | jamais appelé                                                                                                                   |
| `recus`          | un dossier vide                                                                                                                 |

### `aquarium` : c'est le Mac qui sert l'écran de l'iPad

`ecouter` : `{ ecoute: 'non', adresses: [], ecrans: 0, neuf: 0 }`. `dire` : n'est pas écouté. `suivre`, `entendre` : jamais appelés.

### `document`, `menu`, `prete`

| Fonction                   | Sur le Mac                                           | Dans une coque                                                                                                  |
| -------------------------- | ---------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| `document.dire`            | le titre de la fenêtre, le point du bouton rouge     | personne à qui le dire                                                                                          |
| `document.quoiFaire`       | « Save? » : enregistrer, ne pas enregistrer, annuler | toujours « enregistrer » : pas de boîte de dialogue, un morceau modifié s'enregistre et rien ne se perd         |
| `document.suivreFermeture` | l'app se ferme et l'on veut enregistrer              | jamais appelé : une app de téléphone passe derrière, elle ne se ferme pas d'elle-même (S411 enregistrera alors) |
| `menu`                     | le menu de macOS                                     | absent (`Pont.menu` est facultatif) : les raccourcis du clavier restent à la page                               |
| `prete`                    | la fenêtre peut se montrer                           | `vie.prete` : la coque peut ôter ce qui cachait la page                                                         |

### Ce que la page fait d'elle-même, et qu'une coque ne lui donne pas

- **La mini-fenêtre** du Pupitre : `window.open('about:blank', 'mini')`. Une vue web qui ne crée pas de fenêtre rend `null`, et rien ne s'ouvre, sans erreur (`interface/pupitre/mini.svelte.ts`). La coque d'essai refuse de même.
- **Les réglages de l'app et « Mes sons »** sont dans le `localStorage` de la page : ils durent ce que dure le stockage de la vue web (à vérifier par S403).
- **Le clic droit, la molette, le survol** : la fenêtre d'aujourd'hui s'en sert (une dizaine d'endroits ont un menu au clic droit). Sous un doigt ils n'existent pas : c'est l'établi (S410) qui les remplace.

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
- **Un projet qui porte des samples** part en un seul lot de plusieurs méga-octets (jusqu'à 6 Mo, soit 8 Mo de texte en un message). Pas mesuré.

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

## Essayer

- Sans fenêtre : `npx vitest run essais/unitaires/pont-coque-*.test.ts`. `pont-coque-faux.ts` : une coque en mémoire, un faux moteur au bout de son tuyau (`FausseCoque` : `dire`, `tomber`, `fige`, `refuse`, `vivre`, `ecrireUnFichier`).
- Devant le vrai moteur : `essais/app/pont-coque.test.ts`, par la file de l'app. **`ouvrirCoque(nom, { fichiers, taille })`** d'`essais/app/coque-essai.ts` ouvre `mac/build/app/coque/fenetre.html` (la fenêtre du Mac ; `{ page: PAGE_DE_L_ETABLI }` : l'établi) dans une fenêtre cachée et rend `page`, `attendre`, `photo`, `taille`, `commande` (de vrais doigts : `Input.dispatchTouchEvent`), `moteur`, `vie`, `debit`, `fermer` ; `TAILLES` donne les six tailles convenues. `afterEach(toutFermerLesCoques)` : ni fenêtre ni moteur ne restent. C'est sur elle que s'essaie l'établi (`ouvrirEtabli`, S410).
- Une app pas reconstruite (`node outils/construire.mjs`) essaie la page d'avant.

## Pour les fiches d'après

- **S403** (la coque de l'iPhone) : « Le fil » de `coque.ts` est le contrat ; `essais/app/coque-essai.ts` en est une coque entière, à lire comme modèle (`servir`, `lancerLeMoteur`). La vague 0 ne demande que `tuyau.*`, `dossier.*`, `vie.suivre` et `vie.prete`. Pour que l'app s'ouvre sur la démo : un `Demo.atelier` posé dans Documents au premier lancement, l'app rouvre le dernier morceau écrit.
- **S410** (l'établi) : sa page remplace l'import de la dernière ligne de `page/entree.ts`, et le `viewport` de `page/index.html`.
- **S411** (les morceaux) : reprendre `fichiers.ts` ; `ds.importer`, `document.quoiFaire` et `document.suivreFermeture` dans `poser.ts` ; `Coque.systeme` est posé, la coque d'essai y répond « refuse ».
- **S412** (les doigts) : `systeme.vibrer` est posé (la coque d'essai compte : `vibrations()`). Le lot du magasin : « Une note touchée ».
- **S452** (la vie d'une app) : `vie.suivre` porte « devant », « derriere », « memoire » ; `poser` n'en fait qu'une chose, cesser de surveiller le moteur derrière.
