# Plan : l'Atelier sur iPhone, et le même partout

L'Atelier ne vit que sur un Mac. Son moteur est un programme à part, branché sur la carte son du Mac, et sa fenêtre est faite pour 1440 × 900. Ce plan en fait **une app pour l'iPhone et l'iPad, avec le même moteur et le même morceau**, et pose de quoi la porter ailleurs sans la récrire :

- **le moteur de l'Atelier, tel quel** : les mêmes sons, le même calcul, dans l'app ;
- **un morceau `.atelier` s'ouvre partout** : commencé sur le Mac, repris sur l'iPhone, et retour ;
- **une seule interface**, celle de la maquette « TakoTakt Atelier » : tout en noir, sans bord, tes dessins pour régler, la pieuvre aux pistes ; deux écrans à la fois sur l'iPhone, tenu à l'horizontal, les quatre de la section sur l'iPad, l'étagère sur un grand moniteur ;
- **une seule couture entre l'interface et la machine** : `window.atelier`, celle qui existe déjà. Une plateforme de plus n'a qu'à la fournir.

Chaque fiche est une session Claude Code, comme dans les plans d'avant : son worktree part de `main` (le seul tronc depuis le 27 décembre 2026), elle committe et pousse sa branche, le pilote vérifie, fusionne et lance la suite. Les règles sont celles de `mac/CLAUDE.md`. Les fiches **S400 à S499** sont à ce plan.

**La maquette** : l'artefact privé « TakoTakt Atelier », et ses sources, aujourd'hui hors de git, chez la session qui la fait (son `LISEZMOI.md` fait foi). Elle entre dans le dépôt avant la vague 1 : ses sources dans `outils/maquettes_etabli/`, ses planches dans `mac/maquettes/etabli/` (une planche se nomme `etabli/Compose`). Une fiche la lit, aucune ne la modifie. Là où ce plan et la maquette se contredisent, le plan a raison, et dit pourquoi.

## Ce que tu as demandé

« Combien de sessions ca te prendrait de faire une version iphone avec le moteur de l'atelier si possible. Je veux que ce soit cross platforms », puis, devant l'estimation (une trentaine de sessions), « Oui, écris-le » (le 27 décembre 2026). Tu n'as rien dit du détail : les choix de ce plan sont de moi, et « Tes décisions », à la fin, dit ce qui attend ton mot.

**Le 28 décembre 2026**, à la session de la maquette : « L'app iphone se fera uniquement a l'horizontal », confirmé au pilote (« Oui, horizontal seul »). L'iPhone ne se tient donc qu'à l'horizontal, 844 × 390 ; l'iPad garde ses deux sens, tu n'en as rien dit. La maquette n'a pas encore cette mise en page : ses planches du téléphone arrivent, et les fiches qui disent où va chaque chose sur un téléphone (S410, S412, S432, S450) se relisent contre elles avant la vague 1.

## Où on en est (27 décembre 2026)

- **Le plan est fini, le 28 décembre 2026** : S460, sa dernière fiche, est faite et fusionnée dans la branche du pilote ; il n'est pas dans `main` (il y est depuis le 31). La suite de l'iPhone est `PLAN-IPHONE-DEBOUT.md`. La passe entière : 36 essais de contrats, 770 du moteur, 754 sous AddressSanitizer et autant sous RealtimeSanitizer, 2 476 sans fenêtre, 927 devant l'app, le simulateur (parcours, marges, banc, mise à jour), à 0 échec sauf un, `coque.test.ts`, qui ignorait l'écran de l'iPad : corrigé depuis.
  - **La mise à jour de l'app** est écrite (`iphone/publier.sh`, la release `atelier-iphone-N`), jamais essayée de bout en bout : rien n'est publié.
  - **À faire avec `main`** : une étape de la CI qui compile l'app de l'iPhone (Xcode 26 sur la machine de GitHub), proposée par S460, jamais lancée, donc pas posée.
- Fait : la maquette (muette, sur un faux morceau) et ce plan. **Rien n'est codé, rien n'est compilé pour un iPhone, rien n'y est mesuré.** Le plan part de `00a0a159`.
- Vérifié dans le code, pour ce plan : les fichiers que nomment les fiches existent à `00a0a159`. Le moteur a déjà une sortie son et un MIDI qu'on remplace (`materiel/sortie.h`, `materiel/midi.h`, chacun en deux versions). L'interface ne parle au reste que par `window.atelier` (`pont/api.ts`). L'app sait déjà quel dessin montre quel réglage, avec ses vraies valeurs (`interface/pupitre/pages.ts`, pour la mini-fenêtre). Sur les 272 fichiers du moteur, une quinzaine incluent un en-tête propre à Apple, et presque tous existent sur iOS. Ce qui n'y passe pas : la carte son du Mac (`materiel/sortie_coreaudio.*`), lancer un autre programme (`spawn.h`, deux fichiers), et les plugins avec leur fenêtre (`plugins/`, AppKit).
- **Le 27 décembre 2026 vers minuit**, l'utilisateur : « Envoie le plan dans une snouvelle session et creer toutes les maquettes détaillées nessecaire pour que l'app soit reelement foncitonnelle, utilisable agreable et ludique ». Le plan a donc son pilote, à part, et la maquette se complète de son côté : toutes les pages, tous les parcours. **La vague 0 n'en dépend pas**, sauf S433, qui attend `theorie.js`. Les fiches des vagues 1 à 3 se relisent contre la maquette finie avant de partir : ce qu'elle ajoute (des pages, des parcours) s'y reporte.
- Pas vérifié, et c'est ce que la vague 0 dit en premier : la charge du moteur sur un iPhone (S404), que deux moteurs tiennent dans un même programme (S400), le débit du tuyau entre la page et le moteur (S402).
- **Relu contre le code par le pilote, le 27 décembre 2026**, avant tout lancement (les « Relevé du pilote » des fiches S400 à S404). La machine a ce qu'il faut : Xcode 27.3 et ses SDK d'iOS 27.3, CMake 4.5.1 (il configure le moteur pour iOS tel quel, appareil et simulateur), le clang de LLVM 22, un simulateur d'iPhone 14 Pro. Un seul système de simulateur, iOS 26.5 : **rien ne s'essaie ici sur iOS 17**. Vérifié à la syntaxe pour iOS, sur les fichiers qui incluent un en-tête d'Apple : seuls `materiel/sortie_coreaudio.cpp` et `materiel/sortie.cpp` (qui l'inclut) ne passent pas. Deux moteurs dans un programme : le moteur de l'Atelier le permet, **la console de la DS non** (`ds/console.cpp` arrête le programme à la seconde). Trois fiches nommaient mal un fichier (S400, S403, S404) : corrigé plus bas.
- **La vague 0 est faite, le 28 décembre 2026** (S400 à S404, trois sessions, une nuit). Dans le simulateur (iPhone 14 Pro, iOS 26.5, sans fenêtre et sans un son), l'app s'ouvre sur la fenêtre d'aujourd'hui, charge la démo, la lit, et repart une fois quittée ; le banc y tourne et écrit son fichier. Sur le Mac, le moteur rend les mêmes octets qu'avant : le pilote l'a remesuré après la fusion, avec un moteur compilé avant la vague et un après (la démo par la console, la démo du côté Atelier, la démo poussée), et a repassé le parcours du simulateur, l'iPhone verrouillé à l'horizontal, à 0 échec. **Rien n'est mesuré ni entendu sur un iPhone** : c'est le banc, lu par toi, qui dit la suite (« À écouter, à faire à la main »). Ce que la vague a appris, et qui change la suite :
  - **Deux moteurs** : un morceau sans piste du côté DS s'exporte pendant que l'autre joue ; pour un morceau repris de la DS, la musique s'arrête le temps de l'export.
  - **iOS 17** : la page appelle `Element.checkVisibility()` (`interface/modes/clavier.ts`), né avec iOS 17.4. Viser 17.4, ou corriger cette ligne : « Tes décisions ». Rien ne s'essaie ici sous iOS 26.5.
  - **La page ne se charge pas du disque** dans la vue web : elle est servie sous `atelier://app/`.
  - **Le tuyau** : 142 à 150 Ko/s en télémétrie pleine (200 en base64), 80 à 113 paquets par seconde, sans retard qui grandit, mesuré sur le Mac dans Chromium. Sur un iPhone : pas mesuré.
  - **À 4 au lieu de 8** : rien de perdu sur une FM aiguë (−138 dB sur C7), 17 dB sur une scie saturée à fond (−90 → −73 dB sur C6).
  - **`pont-coque/fichiers.ts` existe déjà** (les derniers morceaux, rouvrir, enregistrer dans le dossier) : sans lui l'app ne s'ouvrait sur aucun morceau. S411 en part. `atelier_importer` est là pour elle aussi.
  - **Une page qu'iOS arrête** derrière rouvre le dernier morceau, mais perd ce qui n'était pas enregistré : S411 enregistre en passant derrière.
- **Sur ton iPhone 14 Pro, le 28 décembre 2026 vers 1 h** : l'app installée par `iphone.sh --signer` puis `--installer` (essayés pour la première fois, sur ton « Installe sur mon iphone »), lancée par toi : « Ça marche, la démo joue ». C'est le premier son du moteur de l'Atelier sur un téléphone. Pas encore dit : s'il craque, ce qu'il donne au casque, et le verdict du banc.
- **Le banc, une première fois** (28 décembre 2026, iPhone 14 Pro, iOS 27.4) : il s'est arrêté après sa première mesure, « the sound output did not open ». Cette mesure : le morceau plein à 8, deux fils, 52 % d'habitude, 62 % pour 99 blocs sur 100, 64 % au pire, aucun trou, à 48 kHz par blocs de 256. La cause, lue dans le code : une sortie fermée rendait la session audio sous la sortie suivante (`materiel/session.h` le corrige, `178f36b4`). Réinstallée, la correction suffit : le banc suivant est allé au bout.
- **Le banc, en entier** (28 décembre 2026, 1 h 18, iPhone 14 Pro, iOS 27.4, 48 kHz par blocs de 256, une minute par morceau) : « 8x FITS ». Le morceau plein (huit pistes, huit effets chacune) à 8 : 51 % d'habitude, 61 % pour 99 blocs sur 100, 63 % au pire, aucun trou ; à 4 : 45, 51, 53. La démo poussée à 8 : 44, 53, 54. La démo à 8 : 23, 33, 42. Aucun trou nulle part. Deux fils d'aide gardés ; à trois et à quatre, les mêmes nombres au point près, ce qui reste à comprendre (un iPhone n'a que deux cœurs rapides, mais des nombres identiques trois fois peuvent aussi dire que le réglage n'a pas pris). Le téléphone était « warm » à la fin des deux mesures du morceau plein : ce que fait une heure de jeu reste à voir. **La puissance reste donc à 8, le son du Mac** (« Tes décisions »), et la vague 1 peut partir. Tous les nombres : `mac/moteur/essais/mesures/LISEZMOI.md`, « Sur un iPhone ».
- **S433 est faite** (28 décembre 2026) : `modele/oreille/`. Les lois rendent ce que rend la maquette, avec trois écarts : les durées s'arrondissent au pas ; les pistes d'accords et d'arpège n'ont pas de hauteur à elles, l'oreille n'en porte que le rythme ; la maquette monte la septième de la mélodie sous la dominante, le moteur non, et « l'accord qui irait mieux » change sur environ 5 % des progressions. Hors du mineur, la tension des accords est une généralisation sans témoin. À savoir pour la vague 2 : l'énergie d'une partie est la part des pistes que la scène fait jouer ; `former`, `etirer`, `peupler` et `aerer` sont portées, mais la page de la maquette ne les appelle pas, et leurs mots, sauf les quatre formes, ne sont pas de toi ; `ONE BAR` non plus. Rien n'a été écouté.
- **La vague 1 est faite, le 28 décembre 2026** (S410 à S414, quatre sessions), fusionnée dans la branche du pilote. L'établi s'ouvre sur le vrai morceau aux cinq tailles ; à 844 × 390, tourner CUTOFF change le son du vrai moteur et s'annule ; la bande se joue à plusieurs doigts ; les pistes s'ajoutent, se doublent, s'ôtent ; un morceau s'enregistre tout seul, s'exporte et se partage. Repassé par le pilote, tout réuni : les types, 172 essais sans fenêtre, et devant le vrai moteur le socle, la bande, les pistes, le pont et l'app Mac, à 0 échec. **Dans le simulateur, l'établi s'ouvre dans WebKit, joue la démo, et la position avance** (852 × 393, capture regardée) ; la suite du parcours échouait (il cherchait encore la fenêtre du Mac, et l'établi ne prenait pas un fichier que le système lui donne) : corrigé le jour même par la session de S411 (`interface/etabli/recus.ts`), et le parcours repassé par le pilote finit à 0 échec à ses deux lancements (un fichier posé qui s'ouvre, l'export, l'enregistrement 99 ms après être passé derrière, la page qui tombe et se relève). Rien n'a été vu ni touché sur un iPhone. Ce que la vague laisse, et qui pèse sur la suite :
  - **Les touches noires font 33 × 41 points** sur l'iPhone, sous les 44 des règles de l'écran : des blanches de 44 à 46 points n'en laissent pas plus. À juger au doigt, comme les lignes de la grille.
  - **Le plan des pages ne montre que les cinq noms** tant que les sections ne déclarent pas leurs pages (`export const auPlan`) : chaque fiche de la vague 2 le fait.
  - **« Enregistrer sous » n'ouvre pas le sélecteur**, contre la fiche S411 : il écrit dans le dossier de l'app, qui est la bibliothèque ; une copie ailleurs passe par le partage.
  - **Une note ou une frappe jouée à la main n'attend plus son lot**, sur le Mac non plus (`etat/envois.ts`).
  - **Deux sections d'essai** (`etabli/essai/sound`, `essai/mix`) font tourner un réglage en attendant : S420 et S440 les suppriment.
  - À reprendre par leur fiche : « écouter seule en tenant » (S440) ; un écran pour couper la vibration (S450) ; l'annonce du démarrage (S452) ; une annonce peut encore couvrir l'écran qu'on règle à la roulette ; après l'annulation d'un retrait de piste, le morceau a le même contenu mais ses clés dans un autre ordre.
- **La vague 2 est faite, le 28 décembre 2026** (les quatorze fiches, cinq sessions), fusionnée dans la branche du pilote : l'établi a ses cinq sections, et SOUND ses dix étapes. Sept conflits à la fusion, tous de deux files qui ajoutaient au même endroit ; les deux côtés gardés. Repassé par le pilote, tout réuni : les types ; devant le vrai moteur, les parcours de la bande, des accords, des effets, du kit, du live, du mixage, du mouvement, des notes, des parties, de PICK, du sample, de SONG, de SOURCE, de TONE, du pont et de l'app Mac, à 0 échec ; **dans le simulateur, l'établi entier s'ouvre dans WebKit et le parcours finit à 0 échec** (capture regardée : PICK, sa carte du ciel, les onglets avec leurs écrans en petit). Ce qui reste rouge, et pourquoi :
  - **L'essai du socle** (`etabli-socle`, 7 sur 8) et un cas d'`etabli-pistes` décrivaient les sections d'essai : la session de S410 les remet sur les vraies sections.
  - **ASK TAKO, l'iPad debout** : la page dépasse de 6 points en largeur. À S451.
  - Deux attentes d'essai dépassées par la réunion des files (les clés de `Pont.morceaux`, les pages de SOUND au plan), mises à jour par le pilote.
  Ce que la vague laisse à juger au doigt, en plus des touches noires et des lignes de la grille : les étoiles voisines de PICK (5 à 10 points l'une de l'autre ; ALL NAMES donne les mêmes sons en grandes cibles), les lampions des effets (37 × 60), et dans COMPOSE le mot d'une suggestion (22 de haut), BACK et KEEP (42), le numéro de page (42), la longueur d'une partie (38). Pour la grille, à huit lignes, 7 à 36 % des touchers simulés tombent sur la ligne voisine selon la dispersion du doigt (des hypothèses, pas sa main). LOOP d'une partie est tenu par la page : derrière une autre app, le morceau continue sans boucler (S452). Rien n'a été écouté, ni touché sur un iPhone.
- **L'établi à cinq sections est sur ton iPhone** depuis le 28 décembre 2026 à 15 h 15 (l'état de la vague 2, sur ton « installe »), par le Wi-Fi. La signature avait d'abord échoué : Xcode gardait l'ancienne quand seule la page avait changé (corrigé, `202780d4`). Ton avis n'est pas encore donné.
- **La vague 3 est faite, le 28 décembre 2026** (S450, S451, S452, trois sessions), fusionnée dans la branche du pilote avec la réparation de l'essai du socle. Repassé par le pilote, tout réuni, **à 0 échec partout** : le moteur du Mac rend les mêmes octets qu'avant la vague 0 (la console, la démo, la démo poussée), ses essais `embarque` passent ; les types ; 301 essais sans fenêtre ; devant le vrai moteur, les vingt parcours de l'établi, le pont et l'app Mac ; dans le simulateur, le parcours à trois lancements (la démo, un fichier posé, l'export, derrière et devant, la page qui tombe, l'app tuée derrière qui repart où elle était, un appel qui arrête la lecture, l'écran verrouillé qui l'arrête et la relance) et les marges (la page tient entre 59 points de chaque côté et 20 en bas, l'encoche à gauche puis à droite). Ce que le simulateur ne dit pas, et qui reste à voir sur l'iPhone : un vrai appel et Siri, une heure d'écran éteint en jouant, ▶ depuis l'écran verrouillé une minute après l'arrêt, un vrai casque Bluetooth, le clavier du téléphone (jamais apparu dans le simulateur sans fenêtre), le pouce. Le simulateur ne fige pas la page derrière, un iPhone si.
  - **Les cibles sous 44 points à 844 × 390**, mesurées par S450, pas corrigées : les touches noires (32 × 67, et 33 × 41 dans SOUND) ; les lignes de la grille (18 de haut à huit lignes, des pas de 37 de large) ; les étoiles de PICK (12 à 28 l'une de l'autre) ; les lampions (35 de large) ; les verres du kit (37) ; les lettres de NAME (26) ; les disques de SONGS (8 à 19) ; quelques mots de COMPOSE (26 à 40 de haut).
  - Les noms des scènes de la démo sont en français (INTRO, COUPLET, REFRAIN, PONT, FIN) sur un écran en anglais : ils viennent du morceau.

## Ce qui reste, ce qui change, ce qui s'ajoute

- **Reste tel quel** : l'app Mac, sa fenêtre à deux modes, ses plugins, ses contrôleurs ; le son du moteur sur le Mac, octet pour octet ; le fichier `.atelier`, le protocole et le registre.
- **Change** : le moteur se compile aussi en bibliothèque ; `lien/serveur` accepte une prise déjà ouverte ; l'export sait se faire dans le même programme.
- **S'ajoute** : `mac/iphone/` (la coque), `mac/app/src/pont-coque/` (le pont d'une coque), `mac/app/src/interface/etabli/` (la nouvelle interface), `mac/app/src/modele/oreille/` (ce que l'app propose), une sortie son et une cible de compilation pour iOS.
- **Ne passe pas sur l'iPhone** : les plugins VST3 (iOS n'en a pas : un morceau qui en porte s'ouvre, joue sans eux, et les garde quand on l'enregistre) ; la carte de la DS (pas de lecteur : un `.sds` arrive par Fichiers) ; l'écran Aquarium et la mini-fenêtre ; le micro (le moteur n'a aucune entrée son).

## Comment ça tient

| Couche | Sur le Mac, aujourd'hui | Sur l'iPhone et l'iPad | Ailleurs, plus tard |
|---|---|---|---|
| Le moteur, en C++ | un programme, `atelier-moteur` | une bibliothèque, dans l'app | la même bibliothèque |
| Le son et le MIDI | `sortie_coreaudio`, `midi_coremidi` | `sortie_ios`, `midi_coremidi` | un fichier par système |
| L'hôte | Electron : `principal/` et `pont/` | la coque (`mac/iphone/`) et `pont-coque/` | une coque par système |
| L'interface | la fenêtre à deux modes | l'établi | l'établi |

**La couture**, c'est `Pont` (`pont/api.ts`), ce que la page trouve sous `window.atelier`. `pont-coque/` le fournit dans la page elle-même, avec le codec fabriqué depuis les contrats (`gen/protocole`), au-dessus de quatre choses qu'une coque donne, et rien de plus : un tuyau d'octets vers le moteur ; un dossier où lire et écrire ; de quoi demander un fichier au système ou en partager un ; la vie de l'app (devant, derrière, mémoire basse). Tout le reste est commun.

## Les vagues

Chaque vague laisse une app qui s'ouvre. **S'arrêter après la vague 0 répond déjà à « si possible »** : cinq fiches, et la mesure dit si un morceau plein tient sur ton iPhone.

| Vague | Fiches | Part quand | Ce que tu y gagnes |
|---|---|---|---|
| **0 · Ça sonne** | S400 à S404, et S433 | Ton mot (S433 : la maquette dans le dépôt) | Un morceau de l'Atelier joue sur ton iPhone, dans la fenêtre d'aujourd'hui, trop grande ; on connaît la charge |
| **1 · Le socle** | S410 à S414 | S402 (S411 : S403 aussi) | L'établi s'ouvre sur un vrai morceau : les pistes, les sections, un réglage qui tourne, les touches sous les doigts, le morceau qui s'enregistre |
| **2 · Les sections** | S420 à S426, S430 à S432, S434, S440 à S442 | S410 | SOUND, COMPOSE, MIX, LIVE, SONG |
| **3 · Dans la main** | S450 à S452 | La vague 2 | L'iPhone, à l'horizontal seulement, l'iPad, la vie d'une app |
| **La fin** | S460 | Tout | La passe, la mise à jour de l'app, l'installation sur ton mot |

29 fiches (S414 s'est ajoutée le 28 décembre 2026, à la relecture contre la maquette). Une installation par Xcode est possible après chaque vague.

## Les files

L'app laisse cinq sessions d'un pilote travailler à la fois. Les fiches vont donc par files : une session en fait plusieurs, à la suite, sans attendre qu'on le lui dise.

| Vagues | File | Ses fiches, dans l'ordre |
|---|---|---|
| 0 et 1 | **Le moteur** | S400, S401, S404 |
| 0 et 1 | **Le pont** | S402, S411 |
| 0 et 1 | **La coque** | S403, S412 |
| 0 et 1 | **L'écran** | S410, S413, S414 |
| 0 et 1 | **L'oreille** | S433 |
| 2 | **Le son** | S420, S421, S422 |
| 2 | **Le mouvement** | S423, S424 |
| 2 | **Les fûts** | S425, S426, S442 |
| 2 | **Composer** | S432, S430, S431 |
| 2 | **Le reste** | S440, S441, S434 |
| 3 | à trois | S450, S451, S452 |
| La fin | seule | S460, quand tout est fusionné |

- **Une fiche finie se committe et se pousse aussitôt**, puis la suivante commence, sur la même branche. Dis au pilote d'un message (`SendMessage`) laquelle est poussée : il fusionne dans `main` au fil de l'eau, sans pousser `main` (voir « Lancer la suite »).
- **Ce dont tu dépends** : `git merge main` au début de chaque fiche. S'il n'y est pas encore, prends-le dans la branche de sa file ; s'il n'y est pas non plus, code contre les noms convenus et reviens-y.
- **Tu n'attends personne** : une pièce qui manque se remplace par un bouchon de trois lignes, que tu ôtes quand elle arrive. S403 commence par le projet Xcode et le côté Swift de `Coque` ; S410 par la mise en page, sur le faux pont (`etat/faux.ts`).
- **Une fiche ne change de file que si sa session l'a confirmé** (deux fiches du plan de la batterie ont été écrites deux fois).

## Les essais

- **Une loi** (le moteur, le modèle, le pont) : ses essais à elle, une fois, avant de pousser. Pour le moteur, un de plus : sur le Mac, les mêmes octets qu'avant.
- **Le fil du son** (S400, S401, S404) : RealtimeSanitizer sur ses essais à elle, une fois.
- **Un écran** : les types une fois à la fin de la fiche (`npm run verifier`), et **un seul essai de l'app, court**, qui fait le geste principal devant le vrai moteur, à 844 × 390. Trois photos regardées : 844 × 390, 1180 × 820, 1440 × 900.
- **Le simulateur d'iOS** : S401, S403 et S404 seulement, puis le pilote à la fin de chaque vague. Démarré sans fenêtre (`simctl`), la capture prise par `simctl io`. **Sans un son** : le rappel calcule tout, et un drapeau d'essai met la sortie à zéro au dernier moment. Une app à la fois sur la machine : il passe par le verrou des apps.
- **Sur ton iPhone** : toi seul. Une fiche ne dit jamais « ça sonne » : elle dit ce qu'elle a mesuré, et ce que le simulateur ne dit pas.
- **Un essai d'avant que ta fiche casse** ne se répare pas : son nom et la raison, dans ton message ; S460 les prend tous.

## La machine

Ta consigne du 25 décembre 2026, telle qu'elle est dans `mac/CLAUDE.md` (« La machine »), passe avant le « Fini quand » de chaque fiche. En bref : une fiche n'essaie que ce qui touche ses fichiers ; deux fils au plus ; un essai qui ouvre l'app ou la galerie par l'un des trois verrous `takotakt-atelier-N.verrou` ; une compilation du moteur par `takotakt-essais.verrou`, une à la fois ; pas de paquet sans ta demande.

De plus, pour ce plan :

- **Une compilation pour iOS** (la bibliothèque, puis l'app par `xcodebuild`) est lourde : par `takotakt-essais.verrou`, comme le moteur.
- **Le simulateur est une app** : par `takotakt-app.verrou`, et fermé dès la capture prise. Jamais deux simulateurs.
- **Une IPA est un paquet** : aucune sans ta demande, `--essai` compris.

## Le bon modèle, le bon effort

Le barème de `mac/PLAN.md`, tel quel :

| Travail | Modèle | Effort | Fiches |
|---|---|---|---|
| Ce dont toutes les autres dépendent | Fable 5.2 | `high` | S402, S410 |
| Le moteur et le son, là où un cas oublié s'entend ou perd un morceau | Opus 5.6 | `xhigh` | S400, S401 |
| Ce qu'il faut inventer : des gestes neufs, des lois neuves, un système qu'on ne connaît pas | Opus 5.6 | `high` | S403, S404, S411, S412, S420, S423, S424, S425, S430, S432, S433, S441, S452 |
| Suivre ce plan avec une logique qui existe déjà | Sonnet 5.6 | `high` | S413, S414, S421, S422, S426, S431, S434, S440, S442, S450, S451, S460 |

29 fiches : deux en Fable, quinze en Opus, douze en Sonnet. Jamais `max` ; une fiche qui échoue repart un cran au-dessus.

## Les noms convenus

Sauf mention, un chemin part de `mac/app/src/`. S402 et S410 posent les premiers ; `interface/etabli/LISEZMOI.md` et `pont-coque/LISEZMOI.md` feront foi.

- **La coque** : l'app d'un système autour de la page. Celle de l'iPhone et de l'iPad : `mac/iphone/`, en Swift, iOS 17 au moins, son projet Xcode écrit à la main comme `ios/TakoTaktDS.xcodeproj`. Identifiant `com.takotakt.atelier`, nom affiché « Atelier ».
- **`Coque`** (`pont-coque/coque.ts`) : ce qu'une coque donne à la page. `tuyau` (écrire des octets au moteur, en recevoir), `dossier` (lister, lire, écrire, retirer, dans le dossier de l'app), `systeme` (demander un fichier, en proposer un, partager, vibrer), `vie` (devant, derrière, mémoire basse). Côté Swift, tout passe par un seul nom, `coque`.
- **Le pont d'une coque** : `pont-coque/`, `poser(coque)`, qui rend un `Pont` et le pose sous `window.atelier`. Du TypeScript sans Node ni Electron.
- **Le moteur embarqué** : `mac/moteur/src/embarque/`, la cible CMake `atelier-embarque`, `make -C mac moteur-ios`. Son entrée, en C : `atelier_lancer`, `atelier_arreter`, `atelier_veille`. **La sortie d'iOS** : `mac/moteur/src/materiel/sortie_ios.*`.
- **La puissance** (S404) : combien de fois la fréquence de la carte calculent les voix, 8, 4 ou 2 (`noyau/bloc.h`, `facteur_pour`). Un réglage de l'app, jamais du morceau ; 8 sur le Mac ; l'export prend toujours le plus fin.
- **L'établi** : `interface/etabli/`, la nouvelle interface. Son état : `interface/etat/etabli.svelte.ts`, `etabli` (`section`, `etape`, `feuille`, `quel`, `choix`), gardé avec le projet comme `lieux`. Ses tailles : `etabli/taille.ts`.
- **Une brique** : un dessin du Pupitre et ses quatre molettes, `etabli/Brique.svelte`. Ce qu'elle montre vient de `interface/pupitre/pages.ts` et `effets.ts` ; ce qu'on y règle s'écrit par les opérations du modèle. **Rien dans `interface/pupitre/ecrans/` ne se change à la main.**
- **Une section** se pose seule : `etabli/sections/<nom>/Section.svelte`, où le nom est `song`, `compose`, `sound`, `mix` ou `live`. Une étape de SOUND : `etabli/sections/sound/etapes/<nom>/Etape.svelte`.
- **Les quatre écrans neufs** (S413) : `etabli/ecrans/` : `grille`, `boulier`, `arc`, `gue`. Des fonctions pures.
- **La bande** (S412) : `etabli/bande/`, ce qu'on joue en bas.
- **L'oreille** (S433) : `modele/oreille/`, du TypeScript pur. Ce qu'elle rend est une proposition : rien ne s'écrit tant qu'on ne l'a pas prise.
- **Les tailles** des essais et des photos : `iphone` 844 × 390 (il ne se tient qu'à l'horizontal : aucune taille debout pour lui), `ipad` 1180 × 820, `debout` 820 × 1180, `mac` 1440 × 900, `grand` 2560 × 1175.
- **Les textes** : `interface/textes/etabli-<fiche>.ts`, en anglais, d'après le glossaire de `mac/PLAN-SIMPLE.md` ; ce sont les dessins qui les mettent en capitales.
- **Les essais** : `mac/app/essais/unitaires/etabli-<nom>.test.ts`, `mac/app/essais/app/etabli-<nom>.test.ts` ; `ouvrirEtabli(nom, taille)` (`mac/app/essais/app/etabli.ts`), sur la coque d'essai de S402.
- **Les codes des messages**, s'il en faut : cent fois le numéro de la fiche (S400 : 40000 à 40099).

**Les règles de l'écran**, celles de la maquette : un écran noir de deux sur un, une idée par écran ; trait plein, ce qui est décidé ; pointillé, ce que l'app propose ; un mot dans un cadre se touche ; rien ne défile ; sous un doigt, aucune cible sous 44 points ; aucun bord, un seul cadre, blanc, autour de ce qu'on a choisi.

## Les fiches

### Vague 0 · Ça sonne

### S400 · Le moteur embarqué : Opus 5.6, `xhigh`, L
- Après : rien. **Pousse d'abord l'en-tête** (`atelier_embarque.h`), avant tes essais : S403 l'attend.
- **Le moteur se compile aussi en bibliothèque**, sans rien changer au programme du Mac. La cible `atelier-embarque` prend les sources de `mac/moteur/src/` moins `principal.cpp`, `plugins/`, `materiel/sortie_coreaudio.*`, et ce qui lance un autre programme (`spawn.h` : `lien/export.cpp`, `plugins/recherche.cpp`).
- **Une entrée en C**, `src/embarque/atelier_embarque.h` : lancer le moteur sur une prise déjà ouverte (un bout d'un `socketpair`) ; l'arrêter ; le mettre en veille (la sortie fermée, plus un fil qui tourne) et l'en sortir. `lien/serveur.*` apprend cette prise : ni chemin, ni secret, ni `LOCAL_PEERPID`, ni entrée standard ; il s'arrête quand elle se ferme.
- **Sans plugins** : un bouchon répond « aucun » à tout ce qui les touche. Un projet qui en porte se relit sans erreur et garde leur place.
- **L'export dans le même programme** : un second moteur dans un fil, pendant que le premier joue. S'il reste un état que deux moteurs se partagent (une variable de fichier, un registre), le lever ; sinon arrêter la musique le temps de l'export, et le dire.
- **Le son du Mac ne bouge pas** : `atelier-moteur --rendre` rend les mêmes octets avant et après, sur la démo et sur la démo poussée (`mac/moteur/essais/mesures/`).
- Elle se compile pour macOS (pour s'essayer ici) et pour iOS, appareil et simulateur. Ce qui ne compile pas pour iOS, fichier par fichier et pourquoi : `src/embarque/LISEZMOI.md`.
- **Relevé du pilote** (27 décembre 2026, contre le code) :
  - Le moteur ne lit aucun fichier en marche : les sons d'usine entrent dans la page à sa construction (`interface/ecrans/sonotheque/sources.ts`). L'entrée ne prend donc pas de dossier des sons ; seul le banc de S404 lit les siens.
  - `materiel/sortie.cpp` inclut `sortie_coreaudio.h` pour `creer_sortie` : c'est le seul fichier, avec `sortie_coreaudio.cpp`, qui ne passe pas la syntaxe pour iOS. Sur iOS, en attendant S401 : la sortie muette.
  - Les plugins se voient de `lien/moteur.*`, `effets/plugin.*`, `outils/rendre_projet.cpp` et `outils/commandes.cpp`. Leurs `.cpp` passent la syntaxe pour iOS ; ce qui n'y existe pas, ce sont les `.mm` (AppKit) et la recherche (`posix_spawn`, que le SDK d'iOS déclare : le refus se lit aux symboles, pas à la compilation).
  - L'état que deux moteurs se partagent est le cœur de la DS : `ds/console.cpp` (`une_console`) appelle `std::abort()` à la seconde console, et `lien/Moteur` en tient toujours une (`ds/fil_console.h`). Le rendu n'en crée une que si le morceau a une piste du côté DS (`une_ds`, `outils/rendre_projet.cpp`). Lever cet état demanderait de toucher à `source/` : hors de ton périmètre. Un morceau sans piste du côté DS s'exporte donc pendant que l'autre joue ; pour un morceau repris de la DS, il reste l'autre branche de la fiche (arrêter la musique, prêter la console, la rendre).
  - `atelier` est une bibliothèque d'objets parce qu'un module du son s'inscrit par une variable de son fichier : d'une archive, l'éditeur de liens jetterait ces fichiers sans rien dire. Ce que lie l'app (S403) doit les garder tous, et un essai doit le compter.
  - `installer_signaux` et son tuyau sont au programme, pas à une app. `principal/ds.ts` importe un `.sds` en lançant `atelier-moteur --importer` : sur un téléphone, il faudra une entrée de plus (S411 la demande ; `outils/importer.cpp` ne touche pas à la console).
- Fichiers : `mac/moteur/CMakeLists.txt`, `mac/Makefile` (la cible `moteur-ios`, à la fin : ce plan te le permet), `mac/moteur/src/embarque/`, `mac/moteur/src/lien/serveur.*`, `mac/moteur/src/lien/export.*`, `mac/moteur/src/materiel/sortie.cpp` (la fabrique), `mac/moteur/essais/embarque/`.
- Fini quand : un essai lance le moteur embarqué dans le programme d'essai, lui parle par sa prise (le bonjour, un projet, la lecture) et lit sa position ; la veille, puis le réveil, rendent le même son ; deux moteurs rendent ensemble le WAV qu'un seul rend ; le Mac sort les mêmes octets qu'avant ; la bibliothèque d'iOS se lie sans un symbole d'AppKit ni de `posix_spawn`.

### S401 · Le son et le MIDI d'iOS : Opus 5.6, `xhigh`, M
- Après : S400 (la cible d'iOS).
- **`materiel/sortie_ios.*`** : la sortie de l'iPhone, à la fréquence et au bloc que l'appareil donne ; en lecture seule, jamais le micro ; son groupe de travail audio, où entrent les fils de piste (`noyau/equipe.*`), comme sur le Mac (`groupe()` de `materiel/sortie.h`).
- **Ce qui arrive à un téléphone** : un appel ou Siri (le son se coupe en 2 ms, comme `rappel.*` le fait déjà, et reprend au retour) ; un casque branché ou retiré, un casque Bluetooth (la fréquence et le retard changent : `changement()` dit de rouvrir) ; l'app qui passe derrière (elle joue encore si la lecture tourne).
- **`midi_coremidi.*` sur iOS** : ce qui se compile tel quel, ce qui change. Rien ne s'ouvre avant `midi_lire`.
- `materiel/ancre.h`, `ds/fil_console.cpp`, `noyau/outils.h` : ce que `mach` donne est le même sur iOS ; le vérifier en compilant, pas en lisant.
- **Relevé du pilote** (27 décembre 2026) : `midi_coremidi.cpp`, `noyau/equipe.cpp`, `ds/fil_console.cpp` et `materiel/ancre.h` passent la syntaxe pour iOS tels quels. S403 n'est pas encore là quand tu arrives au simulateur : ton programme d'essai y entre seul (`xcrun simctl spawn`, ou un paquet d'app minimal posé par `simctl install`, sans projet Xcode). RealtimeSanitizer n'a pas de bibliothèque pour le simulateur : sur le Mac seulement.
- Fichiers : `mac/moteur/src/materiel/sortie_ios.*`, `mac/moteur/src/materiel/sortie.cpp` (la fabrique), `mac/moteur/src/materiel/LISEZMOI.md`, `mac/moteur/essais/materiel/`.
- Fini quand : la bibliothèque d'iOS se lie avec sa sortie ; dans le simulateur, un programme d'essai sans page joue la démo une minute sans un son (« Les essais ») et le rappel compte zéro décrochage ; une interruption coupe et reprend ; RealtimeSanitizer passe sur le rappel, sur le Mac, avec des tampons fabriqués (`mac/moteur/essais/materiel/rappel.cpp`). Dis ce que le simulateur ne dit pas : le vrai retard, le Bluetooth.

### S402 · Le pont d'une coque : Fable 5.2, `high`, L
- Après : rien (il s'essaie sur le Mac). **Pousse d'abord `Coque`** (`pont-coque/coque.ts`), avant tes essais : trois files l'attendent.
- **`pont-coque/`** : `poser(coque)` rend le même `Pont` que celui d'Electron (`pont/api.ts`), dans la page. Il reprend, sans Node, ce que fait `principal/` : le codec (`gen/protocole`), l'état du moteur (`EtatMoteur`), les lots et le message pressé (`principal/telemetrie.ts`, `pont/regroupeur.ts`), la validation de ce qui part (`pont/valider.ts`).
- **`Coque`** (« Les noms convenus ») : ce qu'une plateforme doit donner, et rien de plus, avec ce que chaque fonction promet. Une coque de plus ne doit rien avoir à lire d'autre.
- **Ce que `Pont` a et qu'un téléphone n'a pas** (`ds.cartes`, `aquarium`, le menu de macOS, la mini-fenêtre) : une réponse nette, que l'interface lit sans planter. La liste, fonction par fonction : `pont-coque/LISEZMOI.md`.
- **Une coque d'essai**, sur le Mac : `mac/app/essais/app/coque-essai.ts` lance le vrai moteur (`atelier-moteur --sans-son`), fait le bonjour du lanceur, et donne son tuyau à une page ouverte sans le pont d'Electron. C'est par elle que les fiches de l'établi s'essaient devant le vrai moteur, sans iPhone.
- **Ce que la coque embarque** : `mac/app/outils/construire.mjs` écrit une sortie de plus, `mac/build/app/coque/` (la page, `pont-coque`, l'interface).
- Tu es propriétaire des fichiers communs de l'app pour ce plan (`package.json`, `tsconfig.json`, `eslint.config.js`, `outils/construire.mjs`).
- **Relevé du pilote** (27 décembre 2026) :
  - Le codec fabriqué (`gen/protocole`) n'a besoin que de `Uint8Array`, `DataView` et `TextEncoder` : il vit dans une page tel quel.
  - Sur le Mac, c'est le processus principal qui dit bonjour avec le secret, répond aux pings et tient `EtatMoteur` (`principal/moteur.ts`). Dans une coque, c'est `pont-coque` : le secret vient de la coque (vide sur l'iPhone, où S400 n'en demande pas ; celui du lanceur dans la coque d'essai).
  - `ds.importer`, `ds.apercu` et l'export lancent chacun un programme (`principal/ds.ts`, `principal/apercu.ts`, `lien/export.cpp`) : aucun ne passe tel quel dans une coque.
  - `construire.mjs` vise `chrome140` et la page se charge du disque (`loadFile`, `<script type="module">`). La sortie `coque/` vise le WebKit d'iOS. Tout ce qui passe par la coque d'essai tourne dans Chromium : ce que WebKit refuse ne se voit qu'au simulateur (S403).
- Fichiers : `pont-coque/`, `mac/app/essais/unitaires/pont-coque-*.test.ts`, `mac/app/essais/app/coque-essai.ts`, `mac/app/essais/app/pont-coque.test.ts` (`coque.test.ts` existait déjà : la coque d'Electron, S02), `mac/app/outils/construire.mjs`.
- Fini quand : la fenêtre d'aujourd'hui s'ouvre sur un morceau et le joue à travers `pont-coque` et la coque d'essai, sans une ligne d'Electron entre la page et le moteur ; une note touchée part sans attendre son lot ; le moteur arrêté puis relancé retrouve son projet, et l'interface le dit ; dix secondes de télémétrie pleine passent sans retard qui grandit, et le débit est écrit.

### S403 · La coque de l'iPhone : Opus 5.6, `high`, L
- Après : S400 et S402 (S401 pour le son ; sans elle, la sortie muette). Commence par le projet Xcode et le côté Swift de `Coque`.
- **`mac/iphone/`** : l'app. Une vue web plein écran sur la page embarquée (`mac/build/app/coque/`), le moteur lancé dans l'app (`atelier_lancer`, sur un `socketpair`), et `Coque` côté Swift : le tuyau (les octets par lots, en base64, par `WKScriptMessageHandlerWithReply` et `evaluateJavaScript` ; si le débit de S402 n'y tient pas, un `WKURLSchemeHandler`) ; le dossier de l'app (Documents, visible dans Fichiers) ; la vie de l'app.
- Le projet lie la bibliothèque de S400 et embarque la page (les sons d'usine y sont déjà, Vite les y met : `mac/sons/` ne s'embarque pas à part). L'iPhone à l'horizontal seulement, l'iPad dans ses deux sens, l'icône de l'app Mac.
- **Relevé du pilote** (27 décembre 2026) : la page est faite de modules (`<script type="module">`) sous une CSP à `script-src 'self'` et `connect-src 'none'` : vérifie en premier qu'elle se charge dans la vue web depuis le disque, sinon sers-la par un `WKURLSchemeHandler` dès le départ, pas seulement pour le tuyau. La bibliothèque de S400 doit se lier sans perdre les modules du son qui s'inscrivent seuls (son `LISEZMOI.md` dit comment). Le simulateur de cette machine est sous iOS 26.5 : iOS 17 ne s'y essaie pas. `mac/ipad/ipad.sh` est le modèle de `--signer` et `--installer` ; il n'a pas de `--simulateur`. `com.takotakt.atelier` est déjà l'identifiant de l'app Mac (`app/package.json`).
- **Aucune permission demandée** au premier lancement : ni réseau, ni micro, ni suivi.
- `mac/iphone/iphone.sh` : `--simulateur` (compiler, installer, lancer, une capture), `--signer` et `--installer` sur l'appareil branché, comme `mac/ipad/ipad.sh`. `make -C mac iphone`.
- Rien d'autre que les bibliothèques du système : aucune dépendance de plus.
- Fichiers : `mac/iphone/` en entier, `mac/Makefile` (la cible `iphone`, à la fin : ce plan te le permet).
- Fini quand : dans le simulateur, l'app s'ouvre sur la fenêtre d'aujourd'hui (trop grande pour l'écran : c'est attendu, l'établi vient après), charge la démo, la lit, et la position avance ; quittée puis rouverte, elle repart ; la capture est regardée. Pas vérifié sans l'iPhone : le son, le toucher, la signature.

### S404 · La charge sur l'iPhone : Opus 5.6, `high`, M
- Après : S401 et S403.
- **Un banc dans l'app** : la démo, la démo poussée et un morceau plein (huit effets par piste), à 8 puis à 4. Pour chacun, sur une minute : la part du temps d'un bloc, le pire bloc, les décrochages. À l'écran, et dans un fichier du dossier de l'app.
- **La puissance** (« Les noms convenus ») : le facteur des voix devient un choix. À 4, mesurer ce que le son y perd (le repliement d'une FM aiguë et d'une scie saturée, comme dans `mac/TECHNOS.md`) et l'écrire.
- **Les fils** : un iPhone a deux cœurs rapides, le Mac quatre. Mesurer deux, trois et quatre fils de piste (`noyau/equipe.*`) et garder le meilleur pour l'appareil.
- **Relevé du pilote** (27 décembre 2026) : le facteur se décide dans `noyau/bloc.h` (`Contexte::regler`), le nombre de fils est une constante de `lien/moteur.cpp` (`FILS_DE_PISTE`, 4), passée par `OptionsAtelier` (`noyau/atelier.h`), où le facteur n'est pas encore. La démo poussée et le morceau plein sont dans `essais/mesures/morceau.*`, hors de `src/`, et lisent leurs sons dans `mac/sons/`, sur le disque : le banc les embarque. Dans le simulateur, les nombres sont ceux du Mac : ils ne disent rien de l'iPhone.
- Fichiers : `mac/moteur/src/embarque/banc.*`, `mac/moteur/src/noyau/bloc.h`, `mac/moteur/src/noyau/atelier.*` et `mac/moteur/src/lien/moteur.*` (le facteur et les fils, donnés au lancement), `mac/moteur/essais/mesures/morceau.*` (à partager avec le banc), `mac/iphone/` (l'écran du banc), `mac/moteur/essais/mesures/LISEZMOI.md` (un tableau de plus, vide tant que l'utilisateur n'a pas mesuré).
- Fini quand : le banc tourne dans le simulateur et écrit son fichier ; le Mac, à 8, sort les mêmes octets qu'avant ; à 4, l'écart est mesuré. **Les nombres de l'iPhone, c'est l'utilisateur qui les lit** : laisse-lui la marche à suivre en trois lignes.

### S433 · L'oreille : ce que l'app propose : Opus 5.6, `high`, M
- Après : rien (aucun écran). Elle part avec la vague 0.
- **`modele/oreille/`** : les lois de la maquette (`outils/maquettes_etabli/theorie.js`), en TypeScript pur, sur le vrai projet : la tension d'un accord dans la tonalité ; l'accord qui irait mieux sous ce que joue la mélodie ; finir une phrase sur la tonique ; lui répondre ; laisser la place au kick sous la basse ; la partie qui vient après celles qu'on a ; une idée et une variation d'un motif, semées.
- **Une proposition, jamais un fait** : chaque loi rend ce qu'elle poserait (des notes, un accord, une scène) et le mot qui la nomme à l'écran (`ENDS HOME`, `ANSWER`, `CLEARS KICK`). Rien ne s'écrit avant qu'on la prenne, et la prendre est une opération du modèle, qui s'annule.
- Ni réseau ni modèle de langage : du calcul, le même à chaque fois pour la même graine.
- **Relevé du pilote** (28 décembre 2026, contre la maquette, entrée dans la branche du pilote) : `theorie.js` exporte plus que cette fiche ne nomme (la forme d'une ligne, l'étirer, la peupler, l'aérer, ce qui sert aux accords) : tout ce que la page appelle se porte. La maquette ne connaît qu'une gamme mineure, des degrés, une liste fixe d'accords et des parties nommées avec une énergie ; le projet a des notes MIDI, sa tonalité et sa gamme, ses accords, huit scènes : le passage entre les deux est le cœur de la fiche. La gamme de l'app est du côté de l'interface (`interface/ecrans/morceau/gamme.ts`), et `modele/` n'importe rien d'elle.
- Fichiers : `modele/oreille/`, `modele/index.ts` (les exports), `mac/app/essais/unitaires/oreille-*.test.ts`.
- Fini quand : sur le morceau des planches, chaque loi rend ce que rend la maquette ; mille tirages semés ne posent jamais une note hors de la gamme ni hors du motif ; ce qu'on prend puis qu'on annule rend le projet d'avant, aux mêmes octets.

### Vague 1 · Le socle

### S410 · Le socle de l'établi : Fable 5.2, `high`, L
- Après : S402 (la coque d'essai). **Pousse d'abord l'état et `Brique`**, avant tes essais : toutes les fiches de la vague 2 les attendent.
- **`interface/etabli/`** : la page de la maquette, sur le vrai morceau. Une ligne en haut (le nom du morceau, SONG, COMPOSE, SOUND, MIX, LIVE, défaire et refaire, la lecture, le tempo) ; les pistes à gauche, elle à l'instrument de chacune ; les écrans au milieu, leurs noms au-dessus ; la bande en bas. Partout pareil, l'iPhone compris. Les règles de l'écran : « Les noms convenus ».
- **`Brique.svelte`** : un dessin du Pupitre sur une toile de deux sur un (`interface/pupitre/dessin.ts`, la toile fine de `interface/pupitre/ecrans/toile-hd.js`), nourri par `interface/pupitre/pages.ts`. Une molette se règle en glissant sa valeur, ou à la roulette ; elle écrit par `atelier.regler` (`interface/etat/atelier.svelte.ts`), le même numéro de geste pour tout un glissé : une seule annulation ; une molette à choix avance d'un choix par toucher. Une brique ne se redessine que si son état change ou si la lecture tourne.
- **L'état `etabli`**, gardé avec le projet par `Garde` (`interface/etat/garder.ts`), et **la mise en page** : `mesurer()` de la maquette, recopiée dans `etabli/taille.ts`, un seul calcul pour toutes les sections, avec ses trois façons de tenir : l'iPhone à l'horizontal (`court()` : une seule ligne de noms, deux écrans côte à côte, la bande), l'iPad et le Mac (les écrans de la section, deux par rangée ; debout, l'un sous l'autre), l'étagère à 2100. La mise en page d'un téléphone tenu debout (`etroit()`) ne se porte pas.
- **Une section se pose seule** ; tant qu'elle manque, sa place dit son nom et rien d'autre : `main` s'ouvre après chaque fusion. Le mode d'emploi, dans `etabli/LISEZMOI.md` : poser une section, une étape, une brique, un essai.
- **L'entrée** : `etabli/page.html` et `etabli/entree.ts`, à côté de celle d'aujourd'hui (`interface/entree.ts`), qui ne change pas. Dans l'app Mac, View › Pocket layout ouvre l'établi dans la fenêtre (`principal/menus.gabarit.ts`) ; dans une coque, c'est la page.
- **Les essais et la galerie** : `ouvrirEtabli(nom, taille)` ; `node outils/galerie.ts --etabli <nom>` ; les textes `etabli-*.ts` sous les règles de `grille-regles.test.ts`.
- **Relu contre la maquette** (28 décembre 2026) : les planches `Sound`, `SoundIphone`, `SoundIpad`, `SoundDebout`, `SoundGrand` jugent le socle ; `donnees.json` dit la place de chaque écran. Ce qui est au socle et que cette fiche ne nommait pas : **les écrans qui se partagent une place** (`volets` : leurs noms au-dessus, celui qu'on voit en blanc, on en touche un autre pour l'amener) ; **les mots d'action** à droite d'un nom (un mot dans un cadre) ; sur l'iPhone, **la ligne des noms** (`feuillets()`, `visibles()`, `deux()` : tous les écrans de la section, les deux qu'on voit allumés, un autre vient avec son voisin de rangée) ; **défaire et refaire**, deux flèches à côté de la lecture, sur l'historique de l'app (un seul fil : le morceau et les sons). L'état `etabli` garde aussi le volet de chaque place. Le plan des pages, le « + » des pistes et les annonces sont à S414 : laisse-leur leur place.
- Fichiers : `interface/etabli/` (le socle), `interface/etat/etabli.svelte.ts`, `interface/textes/etabli.ts`, `principal/menus.gabarit.ts` (une ligne), `mac/app/essais/unitaires/etabli-socle.test.ts`, `mac/app/essais/app/etabli.ts`, `mac/app/essais/app/etabli-socle.test.ts`.
- Fini quand : aux cinq tailles la page tient sans défiler, avec des sections d'essai puis sans elles ; choisir une piste puis tourner CUTOFF sur l'iris change le son du vrai moteur et s'annule d'un ⌘Z ; aucune cible sous 44 points au doigt ; les photos sont regardées contre les planches `etabli/…`.

### S411 · Les morceaux dans une coque : Opus 5.6, `high`, L
- Après : S402 et S403.
- **`pont-coque/fichiers.ts`** : `Pont.fichiers` au-dessus du dossier de la coque. Les morceaux vivent dans Documents, un `.atelier` chacun ; `ouvrir` et `enregistrerSous` passent par le sélecteur du système (iCloud Drive y est) ; `recents`, `regarder` et `enregistrer` restent dans le dossier.
- **Un morceau s'enregistre tout seul** : quand l'app passe derrière, et toutes les trente secondes s'il a changé. Un téléphone ferme une app sans prévenir.
- **Ouvrir avec** : un `.atelier` ou un `.sds` reçu d'une autre app (Fichiers, AirDrop) arrive par `fichiers.prendreRecu`, comme le double-clic du Finder. Un `.sds` s'importe par `ds.importer`, sans carte.
- **Exporter** : `fichiers.exporter` rend dans le dossier de l'app (S400 : dans le même programme), puis propose la feuille de partage. **Les samples d'un fût** : `fichiers.ouvrirSons`, par le sélecteur.
- Fichiers : `pont-coque/fichiers.ts`, `pont-coque/ds.ts`, `mac/iphone/` (Documents, le partage, les sortes de fichier), `mac/app/essais/unitaires/pont-coque-fichiers.test.ts`.
- Fini quand : sur la coque d'essai, créer, enregistrer, fermer, rouvrir et renommer un morceau ; un morceau fait par l'app Mac s'ouvre et se réécrit aux mêmes octets ; une app tuée en plein geste retrouve son morceau à trente secondes près ; dans le simulateur, un `.atelier` posé dans Fichiers s'ouvre dans l'app.

### S412 · La bande : jouer avec les doigts : Opus 5.6, `high`, M
- Après : S410.
- **`etabli/bande/`** : les touches (autant qu'il en tient à 44 points au moins : la maquette en met deux octaves et demie sur l'iPhone), les huit fûts d'un kit, les scènes en LIVE et en SONG, les pistes qu'on coupe en MIX. Plusieurs doigts à la fois ; glisser d'une touche à l'autre joue la suivante ; la hauteur du doigt sur la touche donne la force.
- **Une note part sans attendre son lot** (le message pressé), par `interface/etat/jeu.svelte.ts` ; jouer un fût le choisit, comme une touche du Mac (`futs.toucher`, `interface/etat/futs.svelte.ts`).
- Sur l'iPhone, à l'horizontal, la bande prend la hauteur qui reste sous les deux écrans, et ne les pousse jamais hors de la page.
- **Sous le doigt** : une vibration courte par touche (`coque.systeme.vibrer`), que « Tes décisions » peut couper.
- Fichiers : `etabli/bande/`, `interface/textes/etabli-bande.ts`, `mac/app/essais/app/etabli-bande.test.ts`.
- Fini quand : trois doigts tiennent un accord et le moteur compte trois notes ; un doigt qui glisse ne laisse aucune note tenue ; du toucher au message parti, le temps mesuré dans la page reste sous 4 ms sur le Mac. Pas vérifié sans l'iPhone : le retard qu'on sent.

### S413 · Les quatre écrans neufs : Sonnet 5.6, `high`, M
- Après : S410 (la brique).
- La grille (NOTES, PATTERN), le boulier (TUNE), l'arc (CHORDS) et le gué de PARTS ne sont pas des dessins du Pupitre : ils sont à la maquette (`outils/maquettes_etabli/ecrans/`). Les porter en TypeScript dans `etabli/ecrans/`, tels quels : une fonction pure `dessiner(toile, état)`, qui rend ses zones, et ne sait rien de l'app. Ils dessinent avec `toile.js`, `lettres.js` et `poulpe.js` d'`interface/pupitre/ecrans/`.
- Le gué de la maquette n'est pas `interface/pupitre/ecrans/gue.js` (celui du Pupitre, où une balle traverse) : les deux restent.
- **`BriqueLibre.svelte`** : une toile de la taille qu'on veut (la grille est plus large que deux sur un), qui rend à son parent le point touché, dans les unités du dessin.
- Fichiers : `etabli/ecrans/`, `etabli/BriqueLibre.svelte`, `mac/app/essais/unitaires/etabli-ecrans.test.ts`.
- Fini quand : chaque écran, donné l'état de la maquette, rend la même image qu'elle, à l'épaisseur d'un trait près ; ses zones tombent où la maquette les met.

### S414 · Les pistes, le plan, les annonces : Sonnet 5.6, `high`, M
- Après : S410. Ajoutée le 28 décembre 2026 : la maquette finie montre trois choses que le plan n'avait pas.
- **Le « + » après les pistes** ouvre la feuille des pistes : huit instruments à prendre, et pour la piste choisie DUPLICATE et REMOVE (planches `Tracks`, `Eight`, `TracksIphone`, `EightIphone`). Ce sont les opérations du modèle (`ajouter_piste`, `dupliquer_piste`, `retirer_piste`), huit pistes au plus ; au-delà de cinq, l'iPhone les range sur deux colonnes. Dans la maquette, BACK rend une piste retirée tant que la feuille est ouverte : ici, c'est l'annulation de l'app, qui le fait toujours.
- **Le nom du morceau ouvre le plan** : toutes les pages, section par section, chacune avec son écran en petit, tel qu'il est ; on en touche une, on y est (planches `Plan`, `PlanIphone`). Les vignettes prennent la plus grande taille qui tient sans défiler ; sur l'iPhone, le plan prend la place de la bande.
- **Elle annonce ce qu'on vient de faire** : un de ses quinze dessins (`ANNONCES` de `page.js`) passe une seconde ou deux sur le premier grand écran de la page, sur l'étagère s'il y en a une, puis l'écran revient. Jamais un texte d'aide, jamais par-dessus l'écran qu'on est en train de régler. Une pièce que les sections appellent (`annoncer(dessin, état)`), pas une liste de cas dans le socle.
- Fichiers : `etabli/pistes/`, `etabli/plan/`, `etabli/annonces/`, `interface/textes/etabli-pistes.ts`, `mac/app/essais/app/etabli-pistes.test.ts`.
- Fini quand : ajouter, dupliquer, retirer une piste, puis ⌘Z trois fois, rendent le morceau d'avant, entendu au moteur ; à huit pistes, rien ne défile à 844 × 390 ; le plan mène à chaque page en un toucher et montre ses vraies valeurs ; une annonce passe sur un écran qu'on ne règle pas, jamais sur celui qu'on règle.

### Vague 2 · Les sections

Chaque fiche pose une section ou une étape, d'après `interface/etabli/LISEZMOI.md` (S410) : elle rend `<Lieu page places>`, **déclare ses pages au plan** (`export const auPlan`, S414), et appelle `annoncer(dessin, état)` pour ce qu'on vient de faire. Elle lit le vrai projet par `atelier`, écrit par `atelier.regler` et `atelier.faire`, jamais par `magasin.envoyer`, et ne redessine aucun dessin. Ce que montre une brique vient de `interface/pupitre/pages.ts` et `effets.ts` : s'il y manque une page, on l'y ajoute, **sans rien changer à ce que la mini-fenêtre du Mac montre aujourd'hui**. Les gestes qui existent dans la fenêtre du Mac se reprennent, sans leur écran.

### S420 · SOUND › PICK, et le fil des étapes : Opus 5.6, `high`, M
- Après : S410. **Pousse d'abord le fil des étapes**, avant PICK : quatre files l'attendent.
- **Le fil des étapes** (`etabli/sections/sound/`) : un onglet par étape, dans l'ordre où le son les traverse : PICK, SOURCE, TONE, SHAPE, MOTION, EFFECTS ; pour un kit, KIT, HIT, SAMPLE, FEEL, EFFECTS. L'image d'un onglet est son écran en petit, avec ses vraies valeurs ; un point dit qu'on y a touché. Une étape se pose seule.
- **PICK** : la carte du ciel sur la sonothèque (`modele/sons.ts`, et les gestes d'`interface/ecrans/sonotheque/` : `voisin(sens)`, `varier()`), elle qui joue ce qu'on touche. Glisser d'une étoile à l'autre fait entendre sans charger (`atelier.essayer`) ; ← et → prennent le son d'avant, d'après.
- **VARY, COMPARE, KEEP** : `modele/varier.ts` propose une autre version du son ; tant qu'on tient COMPARE on entend celui d'avant ; KEEP le garde. Un seul pas d'annulation.
- **Relu contre la maquette** (28 décembre 2026) : planches `SoundPick`, `SoundPickIphone`, `SoundPickIpad`, `SoundNames` (la liste des sons, par leur nom). Sur l'iPhone, le nom du son, ses onglets (44 points de haut) et VARY, COMPARE, KEEP tiennent sur une seule ligne ; les deux flèches du nom s'en vont si un onglet passait sous 44 points de large (`largeurDOnglet()`). À PICK, la ligne des noms porte les familles.
- Fichiers : `etabli/sections/sound/` (le fil, `etapes/pick/`), `interface/textes/etabli-sound.ts`, `mac/app/essais/app/etabli-pick.test.ts`.
- Fini quand : passer d'une étoile à une autre change le son du moteur sans un clic ; VARY, COMPARE tenu puis lâché, KEEP, ⌘Z rendent chacun le son attendu, mesuré à la sortie ; les six onglets montrent leurs vraies valeurs.

### S421 · SOUND › SOURCE et TUNE : Sonnet 5.6, `high`, M
- Après : S420 (le fil), S413 (le boulier).
- **SOURCE** : le spirographe pour OSC 1, 2 et 3 (au-dessus de l'écran, lequel on règle) ; à droite, deux volets : TABLE (le kaléidoscope) et TUNE (le boulier : la hauteur d'une perle est l'accord de son oscillateur, sa taille son niveau ; BLEND choisit MIX, SYNC, FM ou RING).
- Les réglages sont ceux de la page « source » de la fenêtre du Mac (`interface/modes/tiroirs/son/sculpter/pages/source/`).
- Fichiers : `etabli/sections/sound/etapes/source/`, `mac/app/essais/app/etabli-source.test.ts`.
- Fini quand : chaque molette des trois écrans change le réglage attendu du registre, et le dessin suit ; toucher à la table la choisit pour onde ; OSC 2 montre ses valeurs à lui.

### S422 · SOUND › TONE et SHAPE : Sonnet 5.6, `high`, M
- Après : S420.
- **TONE** : l'iris pour FILTER 1 et 2, le diapason pour BODY. **SHAPE** : les montagnes russes pour AMP, FILTER et MOD, le patineur pour VOICE.
- Les réglages : ceux de `interface/modes/tiroirs/son/sculpter/pages/filtres/` et, pour les enveloppes, de `pages/mouvement/`.
- Fichiers : `etabli/sections/sound/etapes/tone/`, `etapes/shape/`, `mac/app/essais/app/etabli-tone.test.ts`.
- Fini quand : comme S421, sur ces quatre écrans ; le type d'un filtre se touche et s'annule.

### S423 · SOUND › MOTION : Opus 5.6, `high`, M
- Après : S420.
- Le bateau pour LFO 1 à 4, la marionnette pour LINK 1 à 4 : un fil de modulation, sa source, son but, sa quantité (`pageDUnFil` de `pages.ts`). Changer le but d'un LFO se lit aussi sur la marionnette.
- Ce que le moteur dit des modulations en jouant fait bouger le dessin : demandé par `regarder` (`interface/etat/regarder.svelte.ts`), lu dans `atelier.regards`. Les lois : `interface/ecrans/modulation/`.
- Fichiers : `etabli/sections/sound/etapes/motion/`, `mac/app/essais/app/etabli-motion.test.ts`.
- Fini quand : un LFO posé sur la coupure s'entend (la coupure mesurée bouge à sa vitesse) ; ôter le lien l'arrête ; quatre liens tiennent, le cinquième est refusé sans rien casser.

### S424 · SOUND › EFFECTS : Opus 5.6, `high`, M
- Après : S420.
- **La chaîne** : la guirlande de lampions (`pageDeLaChaine`), une place par effet. **L'effet de la place choisie** : son écran à lui (`interface/pupitre/effets.ts` : un dessin et quatre molettes par effet). ADD AN EFFECT sur une place vide, CHANGE et REMOVE sur une place prise : la liste des effets, chacun par son dessin en petit.
- **Une place qui porte un plugin** (un morceau venu du Mac) : son nom, éteint, et ON MAC ONLY. On ne peut ni le régler ni l'ôter par mégarde. À l'écran on écrit « plugin », jamais « VST ».
- Les retours et le général ont leur chaîne aussi : par MIX (S440), avec la même pièce.
- **Relu contre la maquette** (28 décembre 2026) : planche `SoundEffects`. Deux écrans : CHAIN (les lampions) et EFFECT (celui de la place choisie, CHANGE à droite de son nom) ; la liste des effets est une feuille, qui tient sans défiler sur l'iPhone.
- Fichiers : `etabli/sections/sound/etapes/effects/`, `etabli/pieces/chaine/`, `mac/app/essais/app/etabli-effects.test.ts`.
- Fini quand : poser, changer, régler, déplacer et ôter un effet, chaque geste entendu à la sortie et annulé d'un ⌘Z ; un morceau à plugins s'ouvre, s'enregistre, et retrouve ses plugins sur le Mac.

### S425 · La batterie : KIT, HIT, FEEL : Opus 5.6, `high`, M
- Après : S420.
- **KIT** : les huit verres, un par fût ; toucher un verre choisit et fait entendre le fût (`pageDesFuts`). **HIT** : la goutte et les ronds dans l'eau pour la frappe et sa queue (`pageDUnFut`, les huit molettes d'un fût). **FEEL** : le parapluie pour tout le kit (Energy, Fill, et ce que le plan de la batterie a posé).
- Tout ce que ce plan dit d'un kit vaut pour toute piste qui en est un (`aUnKit`), comme dans le plan de la batterie.
- **Relu contre la maquette** (28 décembre 2026) : planches `Kit`, `KitHit`, `KitIphone`. Chaque étape a deux écrans : KIT, les verres et celle qui joue ; HIT et TAIL, la goutte et les ronds ; FEEL, le parapluie (ALL DRUMS) et, à côté, PATTERN, la grille du kit (celle de S432). THIS NOTE ne vaut pas pour une frappe dans la maquette : tenir un coup ne choisit rien.
- Fichiers : `etabli/sections/sound/etapes/kit/`, `etapes/hit/`, `etapes/feel/`, `mac/app/essais/app/etabli-kit.test.ts`.
- Fini quand : choisir un fût à l'écran, sur la bande et par une note le montre partout ; ses huit molettes changent son onde (`ondes.de`) ; Energy change ce qu'on entend, jamais ce qui est écrit.

### S426 · La batterie : SAMPLE : Sonnet 5.6, `high`, S
- Après : S425, S411.
- Les ciseaux dans le ruban pour couper un sample ; le charger par `fichiers.ouvrirSons`. Quatre secondes au plus, comme sur le Mac.
- **Pas de micro** : l'écran RECORD de la maquette ne se fait pas. À sa place, LOAD A SAMPLE.
- **Relu contre la maquette** (28 décembre 2026) : planche `KitSample`. Deux écrans : CUT (les ciseaux) et LOAD (celle qui charge).
- Fichiers : `etabli/sections/sound/etapes/sample/`, `mac/app/essais/app/etabli-sample.test.ts`.
- Fini quand : un WAV choisi se pose sur le fût, se coupe, s'entend, et revient avec le morceau.

### S430 · COMPOSE › PARTS : le gué : Opus 5.6, `high`, M
- Après : S413, S433.
- **Le gué de la maquette sur les huit scènes du morceau** (`pageDeLOrdre`, `pageDesScenes`, les gestes de `interface/modes/zones/scenes/gestes.ts`) : une pierre par scène qui fait jouer quelque chose, plus large si son cycle est long (`scene.cycle`), sa pile d'autant plus haute qu'elle fait jouer de pistes.
- **Elle traverse avec la lecture** : un rebond par temps, un bond vers la scène d'après à la fin du cycle. Toucher une pierre lance la scène à sa mesure ; toucher la sienne lit ou arrête ; le nombre règle le cycle ; tirer la pile ajoute ou retire une piste, dans l'ordre que dit l'oreille.
- **La pierre en pointillé** : la première scène vide, avec ce que l'oreille y mettrait. La toucher la pose.
- **Relu contre la maquette** (28 décembre 2026) : planches `Compose`, `ComposePartsIphone`. À droite du nom, LOOP boucle la partie, COPY la recopie juste après et elle y saute, REMOVE la retire ; huit parties au plus, comme les scènes du moteur. Sur l'iPhone, PARTS et CHORDS forment une rangée, la grille l'autre. L'oreille dit la partie d'après (`oreille`, S433) : l'énergie d'une pierre est la part des pistes que la scène fait jouer.
- Fichiers : `etabli/sections/compose/parts/`, `mac/app/essais/app/etabli-parts.test.ts`.
- Fini quand : la pierre où elle est suit la scène que joue le moteur, à la mesure près ; chaque geste change la scène attendue et s'annule ; huit scènes tiennent, la vue la suit.

### S431 · COMPOSE › CHORDS, CHORD, LENGTH, ARP : Sonnet 5.6, `high`, M
- Après : S413, S433.
- L'arc sur les accords du morceau (`interface/etat/accords.ts`, la palette de `interface/modes/tiroirs/accords/palette/`) : plus l'accord est loin de la tonique, plus la corde est tirée. Tirer la corde change l'accord ; en pointillé, celui que l'oreille essaierait à cette place.
- **Relu contre la maquette** (28 décembre 2026) : la place de l'arc se partage : CHORDS (l'arc), CHORD (la flûte de Pan : l'accord exact), LENGTH (l'escargot : longueur, vitesse, swing et octave du motif), ARP (la grenouille), et THIS NOTE, qui est à S432. Les quatre premiers sont à toi : trois dessins du Pupitre de plus, par `pages.ts`. Dans la maquette, l'arc et CHORD ne se parlent pas ; ici ils règlent le même accord du morceau, et l'un suit l'autre.
- Fichiers : `etabli/sections/compose/chords/`, `mac/app/essais/app/etabli-chords.test.ts`.
- Fini quand : l'accord choisi est celui que jouent les pistes qui suivent les accords ; l'accord proposé se prend et s'annule.

### S432 · COMPOSE › NOTES et PATTERN : la grille : Opus 5.6, `high`, L
- Après : S413. Part la première de sa file : c'est la plus longue.
- **La grille de la maquette sur les gestes d'écriture du Mac** (`ecriture`, `interface/modes/zones/grille/`), sans leur écran. Le temps de gauche à droite ; une ligne par note de la gamme, ou par fût ; une note est une pastille aussi longue qu'elle dure, un coup un rond d'autant plus grand qu'il est fort. Toucher une ligne vide pose ; glisser à droite allonge ; toucher une note l'ôte ; la tirer la déplace.
- **Les lignes ne bougent pas sous le doigt** : la grille s'agrandit quand une note touche son bord. Sur un téléphone, seize pas par page ; la page suit la lecture (`interface/ecrans/morceau/lecture.svelte.ts`).
- **En pointillé**, ce que l'oreille propose (S433 ; sans elle, rien), puis KEEP et BACK.
- Ce que la grille du Mac sait et que celle-ci ne montre pas (les verrous, la chance, l'avance d'une frappe) reste écrit et joué : rien ne se perd à l'ouvrir ici.
- **Relu contre la maquette** (28 décembre 2026) : planches `ComposeIphone`, `ComposeNote`, `ComposeIdea`, `ComposePattern`, `ComposePatternIphone`. **Tenir une note** (0,4 s) la choisit sans l'ôter : elle s'épaissit, et THIS NOTE (le nid : chance, répétition, avance, glissé) vient à la place de CHORDS ; toucher sans tenir l'ôte. **Jouer sur les touches** : une seconde après la dernière note (il en faut deux), la grille propose ce qu'on vient de jouer, en pointillé, puis KEEP. CLEAR vide le motif, à droite du nom. Sur l'iPhone, la grille prend la largeur des deux écrans, ASK TAKO en colonne à sa droite, et ses lignes n'ont que 17 à 19 points de haut : c'est sous les 44 points des règles de l'écran, la maquette le sait, et c'est au doigt que cela se jugera. Dis ce que tu mesures (la part des touchers qui tombent sur la ligne voisine, au doigt simulé), et ne change pas la mise en page pour autant.
- Fichiers : `etabli/sections/compose/notes/`, `mac/app/essais/app/etabli-notes.test.ts`.
- Fini quand : poser, allonger, déplacer, ôter une note, puis ⌘Z quatre fois, rendent le motif d'avant ; pareil pour un kit ; une note posée s'entend au tour suivant ; un motif de 64 pas se feuillette ; un morceau du Mac plein de verrous s'ouvre, se touche et s'enregistre sans en perdre un.

### S434 · COMPOSE › ASK TAKO : Sonnet 5.6, `high`, S
- Après : S432, S433.
- Quatre petits écrans, ses annonces telles quelles : IDEAS (le chapeau), VARY (les dés), DOUBLE (elle étire le motif), UNDO (le yo-yo). Chacun demande à l'oreille, pour la piste choisie ; ce qui vient reste en pointillé dans la grille jusqu'à KEEP.
- **Relu contre la maquette** (28 décembre 2026) : les quatre demandes passent par `oreille` (S433) : `atelier.essayer(x.operation)` pour entendre, `atelier.faire` pour KEEP, `finirEssai` pour BACK. DOUBLE ne fait rien sur un kit, et revient à une mesure quand 64 pas ne suffisent plus. Sur l'iPhone, elles sont en colonne à droite de la grille, et viennent avec NOTES.
- Fichiers : `etabli/sections/compose/tako/`, `mac/app/essais/app/etabli-tako.test.ts`.
- Fini quand : chacun des quatre fait son geste, joué une fois ; BACK rend le motif d'avant ; UNDO annule le dernier geste, quel qu'il soit.

### S440 · MIX : Sonnet 5.6, `high`, M
- Après : S410.
- Les bougies pour les volumes, quatre pistes par page (`pageDuVolume`) ; le phare pour l'espace d'une piste (PAN, WIDTH, ECHO, REVERB) ; elle en chandelier pour toutes les pistes ; le ballon sous le plafond pour le général. Sur la bande : couper, et écouter seule en tenant (`interface/modes/zones/pistes/gestes.ts`).
- **Relu contre la maquette** (28 décembre 2026) : planches `Mix`, `MixIphone`, `MixIpad`. Quatre places : TRACKS 1-4 et 5-8 (les bougies), SPACE (le phare), ALL TRACKS (elle au mixage), et MASTER, qui partage la sienne avec les deux retours, ECHO et REVERB.
- Fichiers : `etabli/sections/mix/`, `mac/app/essais/app/etabli-mix.test.ts`.
- Fini quand : une bougie soufflée coupe la piste, mesuré à la sortie ; huit pistes tiennent sur deux pages ; le niveau d'une piste qui joue se lit sur sa flamme.

### S441 · LIVE : Opus 5.6, `high`, M
- Après : S410, S412.
- Le mobile pour les effets du live (les douze gestes, par `live.doser`, `live.tenir`, `live.lacher` d'`interface/etat/live.svelte.ts`) ; la grande roue pour les scènes ; les deux rubans pour ce qu'on tient. Le carton d'une scène quand elle part (`interface/pupitre/regie.svelte.ts`). Sur la bande : les huit scènes.
- **Tenir** est un geste de doigt : il tient tant que le doigt reste, et lâche même si le doigt sort de l'écran ou si l'app passe derrière (`Tenue`, `interface/modes/zones/futs/tenue.svelte.ts`).
- **Relu contre la maquette** (28 décembre 2026) : planches `Live`, `LiveTracks`, `LiveIphone`. Quatre places, dont trois se partagent : EFFECTS (le mobile) et TRACKS (un bras par piste : couper, et SOLO, qui la laisse seule dans un rond de lumière) ; SCENES (la roue) et FILL ; HOLD et HOLD 2 (les rubans) ; VIEW, qu'un toucher fait passer à la suivante (huit dans la maquette, les vingt-quatre de l'app ici, par `interface/pupitre/`).
- Fichiers : `etabli/sections/live/`, `mac/app/essais/app/etabli-live.test.ts`.
- Fini quand : une scène touchée part à sa mesure ; un effet tenu s'entend et se relâche à zéro, toujours ; rien du live ne s'écrit dans le morceau.

### S442 · SONG : Sonnet 5.6, `high`, M
- Après : S410, S411.
- L'étagère de disques pour les morceaux du dossier (ouvrir, nouveau depuis un départ de `modele/departs.ts`, dupliquer, retirer après une question) ; le métronome pour TEMPO, SWING, KEY, SCALE ; la plume pour le nom ; le coucou pour l'horloge.
- **Relu contre la maquette** (28 décembre 2026) : planches `Song`, `SongNew`, `SongIphone`. SONGS : NEW ouvre les cinq départs (TEKNO, TECHNO, HOUSE, AMBIENT, EMPTY), OPEN passe par le sélecteur (S411), EXPORT rend le morceau puis propose de le partager (S411 ; la bouteille : elle attend, c'est fait). TIME : TAP, le tempo tapé, et CLICK, le clic (s'il n'y en a pas dans le moteur, dis-le au lieu d'en inventer un). NAME, la plume. CLOCK partage sa place avec SCREEN (le réverbère). Ce que la maquette n'a pas : retirer ou recopier un morceau entier, que cette fiche garde.
- Fichiers : `etabli/sections/song/`, `mac/app/essais/app/etabli-song.test.ts`.
- Fini quand : un morceau neuf joue dès qu'on l'ouvre ; le tempo changé s'entend et se lit en haut de la page ; renommer un morceau renomme son fichier.

### Vague 3 · Dans la main

### S450 · L'iPhone : Sonnet 5.6, `high`, M
- Après : la vague 2.
- À l'horizontal seulement, d'après les planches du téléphone de la maquette. Un écran à la fois, qu'on feuillette par son nom (`FILTER 1 2 · BODY`). Les zones sûres (l'encoche, à gauche ou à droite selon le sens, la barre du bas). Le clavier du téléphone, pour un nom seulement. Ni zoom, ni rebond de la page ; un glissé qui part du bord reste à l'app tant qu'il règle une molette.
- **Relu contre la maquette** (28 décembre 2026) : la mise en page de l'iPhone est au socle depuis S410 (`court()`, la ligne des noms). Il reste ici ce qui ne se voit que sur l'appareil : les marges sûres (`env(safe-area-inset-*)`, `viewport-fit=cover`), et les quatre autres téléphones de la maquette : 734 × 372 (un 14 Pro dans ses marges), 712 × 354 (un mini), 667 × 375 (un SE), 932 × 430 (un Pro Max).
- Fichiers : `etabli/taille.ts`, `mac/iphone/` (la vue), `mac/app/essais/app/etabli-iphone.test.ts`.
- Fini quand : à 844 × 390 et aux quatre autres tailles de téléphone, chaque section tient sans défiler, chaque écran s'atteint en deux touchers au plus, aucune cible sous 44 points ; dans le simulateur, la page évite l'encoche. Pas vérifié sans l'iPhone : le pouce.

### S451 · L'iPad et le grand écran : Sonnet 5.6, `high`, S
- Après : la vague 2.
- Deux écrans côte à côte, les touches dessous ; debout, empilés. En fenêtre réduite (Split View), la page repasse aux feuillets. Un clavier branché : ⌘Z, espace, 1 à 5, les flèches. Une souris ou un trackpad : la roulette règle. Sur un grand moniteur du Mac, l'étagère.
- **Relu contre la maquette** (28 décembre 2026) : planches `…Ipad`, `…Debout`, `…Grand`. Couché, l'iPad est comme le Mac ; debout, les quatre écrans l'un sous l'autre, à la largeur qui les fait tenir avec la bande.
- Fichiers : `etabli/taille.ts`, `etabli/etagere/`, `etabli/raccourcis.ts`, `mac/app/essais/app/etabli-ipad.test.ts`.
- Fini quand : aux tailles `ipad`, `debout`, `mac` et `grand`, rien ne défile ni ne se chevauche ; chaque raccourci fait son geste.

### S452 · La vie d'une app : Opus 5.6, `high`, M
- Après : S411, S412.
- **Devant, derrière** : elle joue encore derrière si la lecture tourne ; sinon le moteur se met en veille (`atelier_veille`) et ne prend plus rien à la batterie. **Un appel** : la lecture s'arrête, et ne repart que sur un geste. **L'écran verrouillé** : lecture et pause depuis l'écran verrouillé. **La mémoire basse** : lâcher ce qui se recalcule (les ondes, les images des onglets). **Au lancement** : le morceau, la piste et la section où l'on était (`interface/etat/laisse.svelte.ts`).
- **Un casque Bluetooth** : le retard se sent sous les doigts ; le dire une fois, à l'écran, par un dessin et deux mots.
- Fichiers : `pont-coque/vie.ts`, `mac/iphone/` (la session, l'arrière-plan), `mac/app/essais/unitaires/pont-coque-vie.test.ts`.
- Fini quand : sur la coque d'essai, chaque événement de `vie` fait ce que dit la fiche, sans une note tenue ni un morceau perdu ; dans le simulateur, l'app tuée derrière repart où elle était. Pas vérifié sans l'iPhone : un vrai appel, un vrai casque, une heure d'écran éteint.

### La fin

### S460 · La passe, la mise à jour, les modes d'emploi : Sonnet 5.6, `high`, M
- Après : tout.
- **La seule passe**, courte : les types, les essais sans fenêtre, les essais `etabli-*`, `pont-coque-*`, `oreille-*` et `embarque`, la fenêtre du Mac (rien n'y a bougé : ses essais d'avant le disent), et les essais d'avant que les fiches ont dits cassés.
- **La mise à jour de l'app**, comme celle de l'app de la DS (à lire, sans y toucher : `ios/TakoTaktDS/MiseAJour.swift`, `outils/publier_iphone.sh`) : `mac/iphone/publier.sh` prépare une release `atelier-iphone-N` ; l'app dit sa version et cherche la suivante. `--essai` seulement, et sur la demande de l'utilisateur : une IPA est un paquet, et publier attend son mot.
- **Ce qui est au pilote**, écrit mot pour mot dans ton message de fin : la part d'iOS dans la CI (`.github/workflows/atelier.yml` : compiler la bibliothèque, passer les essais du pont), « Sur l'iPhone et l'iPad » pour `mac/LISEZMOI.md`, les lignes de `README.md` et de `PROJETS.md`, « Depuis S400 à S460 » pour `mac/CLAUDE.md`.
- Fichiers : `mac/iphone/publier.sh`, `mac/iphone/` (la version, la mise à jour), `mac/iphone/LISEZMOI.md`.
- Fini quand : la passe est à 0 échec, ou chaque échec est nommé avec sa raison ; ce qui n'a pas été essayé tient en une liste ; le pilote a de quoi mettre à jour ses fichiers sans rien chercher.

## Partout ailleurs

Pas dans ce plan. Chiffré pour que tu saches ce que coûte chaque porte, une fois ce plan fini.

| Où | Fiches | Ce qu'il faut écrire |
|---|---|---|
| **Le Mac, avec l'établi à la place de la fenêtre** | 2 | Ce que la fenêtre a et que l'établi n'a pas : les plugins, les contrôleurs, la mini-fenêtre, Importer |
| **Android** | 4 | Une coque, une sortie son, le MIDI, les fichiers. Et un téléphone récent pour mesurer : la box Logicom ne suffit pas |
| **Windows** | 3 | Electron y tourne déjà : une sortie son, le MIDI, le paquet |
| **Linux** | 3 | Les mêmes trois. C'est aussi le chemin du Pupitre autonome, sur son Raspberry Pi 5 |

## À écouter, à faire à la main

Les sessions mesurent ; elles n'entendent pas, et n'ont pas ton iPhone.

- **Après la vague 0** : lancer l'app depuis Xcode, avec ton équipe. Lire le banc : les trois morceaux, à 8 puis à 4. Écouter la démo au casque : est-ce le son de l'Atelier ? À 4, entends-tu ce qu'on perd ? La marche à suivre, en trois étapes chacune : `mac/iphone/LISEZMOI.md` (« La lancer sur ton iPhone », « Le banc »). Le banc joue à voix haute sept minutes, l'app devant, le mode économie d'énergie éteint.
- **Après la vague 1** : ouvrir un de tes morceaux du Mac. Jouer des doigts : le retard se sent-il, haut-parleur, casque à fil, casque Bluetooth ? Tourner un réglage en lecture.
- **Après la vague 2** : faire un morceau en entier sur le téléphone, sans le Mac. Ce que tu cherches et ne trouves pas vaut plus que le reste.
- **Après la vague 3** : une heure de jeu, l'écran qui s'éteint, un appel au milieu. Le morceau est-il toujours là ?

## Tes décisions

Ce que ce plan décide sans que tu l'aies tranché ; il part de la colonne de droite. Un mot de toi change la fiche avant qu'elle parte.

| Quoi | En attendant ton mot |
|---|---|
| L'interface de l'iPhone | La maquette « TakoTakt Atelier », telle que tu l'as vue le 27 décembre 2026 : noire, sans bord, le gué pour PARTS, la grille pour les notes |
| La fenêtre du Mac | Elle reste. L'établi s'y ouvre par un menu, et sert aux essais. La remplacer : deux fiches de plus |
| Les plugins | Absents sur l'iPhone. Le morceau les garde et les retrouve sur le Mac |
| La puissance | **8, tranché par ton banc du 28 décembre 2026** : le morceau plein tient à 61 % pour 99 blocs sur 100, sans un trou. La règle était : 8 sous 70 %, sinon 4 |
| iOS | 17 au moins. Ton iPhone 14 Pro y est. La vague 0 a trouvé une ligne qui demande 17.4 (`checkVisibility`) : 17.4, ou la corriger |
| Le nom et l'identifiant | « Atelier », `com.takotakt.atelier` : le même identifiant que l'app Mac. Il se change en une ligne (`mac/iphone/Reglages.xcconfig`) |
| La pile d'une pierre, dans PARTS | Combien de pistes la scène fait jouer. Dans la maquette, c'était une énergie de 0 à 100 |
| Ce que l'app propose | Les lois de la maquette, portées telles quelles. Du calcul : ni réseau, ni modèle de langage |
| Le micro | Aucun : le moteur n'a pas d'entrée son. Un sample se charge depuis Fichiers |
| iCloud | Pas de synchro à elle. Les morceaux passent par Fichiers, où iCloud Drive est déjà |
| La vibration sous le doigt | Une par touche, courte, à l'arrêt comme en lecture |
| L'APC mini et le MiniLab sur l'iPhone | Pas dans ce plan : il leur faut un adaptateur, et leurs rôles sont faits pour la fenêtre du Mac |
| Android, Windows, Linux | Pas dans ce plan : « Partout ailleurs » |
| Ce que l'établi ne montre pas | Les réglages qu'on ne trouve qu'en Expert sur le Mac restent dans le morceau, intacts. On ne les règle que sur le Mac |
| Les essais | Un par écran, ceux d'une loi, RealtimeSanitizer sur le fil du son, une passe courte à la fin |
| L'installation | Par Xcode, après la vague que tu veux. Aucune publication sans ton mot |
| Ton adhésion Apple | Elle était annoncée finie au 31 décembre 2026. Sans elle, une app signée ne dure que sept jours : à regarder avant la vague 0 |

## Lancer la suite

Le pilote de ce plan : la session qui l'a écrit, ou celle à qui tu dis « Lance la suite de `mac/PLAN-IPHONE.md` ». Il suit « Lancer la suite » de `mac/PLAN.md` (cinq sessions à la fois par pilote, huit sur la machine, tous plans confondus ; une session ne part que sur ton mot ou ton clic ; jamais `--force`), avec ceci en plus :

- **Avant de lancer**, sur ton mot : committer ce plan ; ajouter le plan à `PROJETS.md`, et à `mac/CLAUDE.md` une section « L'Atelier sur iPhone (S400 et après) ». **Avant la vague 1** : poser la maquette finie dans le dépôt (`outils/maquettes_etabli/`, `mac/maquettes/etabli/`, ses planches aux cinq tailles), et relire les fiches des vagues 1 à 3 contre elle.
- **Tant que le plan n'est pas dans `main`** (la première case, sur ton mot), les fiches partent de la branche du pilote, que leur consigne nomme, et c'est là que le pilote fusionne.
- **`main` ne se pousse pas à chaque fusion** : chaque poussée de `main` republie l'app iPhone et la version 3DS de la DS. Le pilote fusionne dans `main` en local, pousse les branches des fiches, et te demande avant de pousser `main`, à la fin d'une vague.
- **Une fiche qui empêche l'app Mac de s'ouvrir** se corrige avant toute autre chose.
- **Les conflits attendus**, à garder des deux côtés : `mac/moteur/CMakeLists.txt` et `mac/Makefile` (S400, S401, S403, S404) ; `mac/iphone/` (S403, S404, S411, S450, S452, S460 : un dossier par sujet) ; `pont-coque/coque.ts` (S402, puis S411, S412, S452) ; `interface/pupitre/pages.ts` (toute la vague 2 : ajouter à la fin) ; `etabli/taille.ts` (S410, S450, S451) ; `etabli/LISEZMOI.md`.
- **Après la vague 0**, le pilote s'arrête et te donne la marche à suivre pour ton iPhone. La vague 1 ne part pas avant que tu aies lu le banc : s'il dit non, ce plan se revoit.
- La consigne d'une session : « Fais la fiche Sxx de `mac/PLAN-IPHONE.md` », ce qu'il faut lire d'abord (`mac/CLAUDE.md`, sa fiche, « Les noms convenus », « Tes décisions », la maquette et ses planches, le `LISEZMOI.md` de ses dossiers), ses fichiers, son « Fini quand », la règle de git, ce que doit dire son message de fin.

- [ ] Le plan dans `main`
- [x] S400 · [x] S401 · [x] S402 · [x] S403 · [x] S404 · [x] S433 (dans la branche du pilote, pas dans `main`)
- [x] Le banc lu sur l'iPhone (28 décembre 2026 : 8 tient)
- [x] La maquette finie, avec ses planches du téléphone à l'horizontal, dans la branche du pilote (pas dans `main`) ; les fiches des vagues 1 à 3 relues contre elle le 28 décembre 2026
- [x] S410 · [x] S411 · [x] S412 · [x] S413 · [x] S414 (dans la branche du pilote)
- [x] S420 · [x] S421 · [x] S422 · [x] S423 · [x] S424 · [x] S425 · [x] S426
- [x] S430 · [x] S431 · [x] S432 · [x] S434
- [x] S440 · [x] S441 · [x] S442 (la vague 2, dans la branche du pilote)
- [x] S450 · [x] S451 · [x] S452 (la vague 3, dans la branche du pilote)
- [ ] S460
