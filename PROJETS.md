# Les projets TakoTakt : la carte

Ce qui existe, où ça vit, ce que les projets partagent. Relevé dans le code et dans git le 28 décembre 2026 ; les lignes de l'Atelier, le 2 janvier 2027.

**Pour reprendre le travail** (où on en est, ce qui reste, comment vérifier et installer) : `REPRENDRE.md`.

À lire avant de toucher à un format, un port, un nom ou une ressource que deux projets partagent. Ce qu'il **reste à faire** n'est pas ici : c'est dans le tableau de bord de l'utilisateur, privé. Un seul endroit pour chaque chose.

## Les projets

| Projet | Ce que c'est | Où | Dernière version |
|---|---|---|---|
| **TakoTakt DS** | La ROM : synthé, accords, séquenceur, Live | `source/` ; son interface, `pieuvre/` | `roms-2064` |
| **TakoTakt Lab** | La ROM qui fabrique les sons : synthé, prises, neuf types de sampling | `labo/` | `roms-2064` |
| **App iPhone** | Les deux jeux, natifs | `ios/` | `iphone-2064` |
| **App iPad mini 1** | Les deux jeux, en pixels, pour iOS 9 | `ipad/` | installée à la main, le 25 décembre 2026 |
| **Version 3DS** | TakoTakt DS, natif | `3ds/` | `3ds-2064` |
| **La box** | Un vieil Android : point d'accès, écran de scène, boîte noire | `box/` | installée à la main, le 1er janvier 2027 |
| **TakoTakt Atelier** | L'app Mac : moteur C++, COMPOSE, MIX et LIVE, plugins | `mac/` | installée à la main, le 1er janvier 2027 |
| **L'Atelier sur iPhone et iPad** | Le moteur de l'Atelier en bibliothèque, dans une app ; même protocole, même `.atelier`. L'établi sur l'iPad ; sur l'iPhone, huit bras à la pieuvre debout et le morceau en plein écran couché | `mac/iphone/`, `mac/app/src/pont-coque/`, `mac/app/src/interface/etabli/`, `mac/app/src/interface/bras/`, `mac/moteur/src/embarque/` | le premier plan fini le 28 décembre 2026, le second le 29, réunis dans `main` le 31 ; installée à la main sur l'iPhone 14 Pro de l'utilisateur, le 1er janvier 2027 ; aucune version publiée |
| **Aquarium** | L'écran de l'Atelier sur un iPad mini 2 | `mac/ipad/`, `mac/app/src/aquarium/` | installée à la main, le 27 décembre 2026 |
| **Le Pupitre** | Le contrôleur maison : cinq molettes, un écran, une carte ESP32-S3, et un Wi-Fi ouvert pour la DS | `pupitre/` : le logiciel de la carte, la maquette, le plan de montage, 194 dessins. Hors de git : les boîtes à imprimer, la console | logiciel installé sur la carte le 29 décembre 2026 ; rien de monté |
| **Le site du Pupitre** | Le Pupitre virtuel et ses dessins | hors de git | en ligne |
| **Le Pupitre autonome** | Le même, avec un Raspberry Pi 5 : le moteur de l'Atelier sans ordinateur | hors de git | des plans |
| **TakoTakt**, la première app Mac | Studio sur le moteur SuperSonic | `../TakoTakt`, un autre dépôt | à l'arrêt depuis le 16 décembre 2026 |

Tout ce qui est dans ce dépôt vit sur **`main`, le tronc**, depuis le 27 décembre 2026 : `atelier`, l'app de l'iPad mini 1, iCloud et le passage d'un jeu à l'autre y sont réunis. L'app iPhone, la version 3DS et les ROM publiées en viennent, du même commit (2064, le 1er janvier 2027).

depuis le 28 décembre 2026, la nouvelle page Son (un son passe de 40 à 68 réglages) a monté le `.sds` en version 10, le `.son` en 3 et le miroir en 4. **Une seule interface, dans `pieuvre/`**, pour la DS, l'app iPhone, l'iPad mini et la 3DS : celle d'avant (`source/ds/ui.c`) a été retirée du code le 1er janvier 2027. La 3DS l'a depuis `3ds-2064` ; l'app de l'iPad mini installée a encore celle d'avant, jusqu'à sa prochaine version. La R4 de l'utilisateur porte la version 2064 depuis le 2 janvier 2027, les ROM d'avant à côté, en `…-avant.nds` (`pieuvre/outils/carte.sh`). Une ROM ou un Atelier d'avant n'ouvre pas un morceau en version 10, et la box ne se réinstalle pas seule.

## En chantier

Ce qui n'est pas encore dans `main` et change quelque chose de commun. Une session qui commence un chantier de ce genre s'y inscrit ; elle retire sa ligne en fusionnant.

- **Composer vite** (l'Atelier, depuis le 2 janvier 2027) : `mac/PLAN-COMPOSER.md`, sur la branche `claude/elated-lederberg-0ae7d9`, 29 fiches (S800 à S835). Ce qui y change de commun : le registre (`scene.suite`, `morceau.repart`, une suite d'accords par section) et le protocole (messages 57300 à 57319) de `mac/contrats/`, 256 pas par bras, et le `.atelier` en version 10, seulement pour un morceau qui s'en sert (l'app de l'iPhone installée ne la lit pas). L'app de cette branche s'ouvre sur COMPOSE ; restent les dernières fiches et la passe. Rien de poussé ni d'installé. La DS doit suivre (S840, S841) : des accords par scène, un projet `.sds` en version 11 et un miroir en version suivante.

## Qui parle à qui

| De | Vers | Par quoi | État |
|---|---|---|---|
| DS, iPhone, iPad mini 1, 3DS | entre eux | l'ensemble et le miroir : sans-fil local entre DS, ou UDP 5008 par la box | la DS a mené l'iPhone le 21 décembre ; pas réessayé depuis le miroir 3 (le 4 depuis la version 10 des projets). Tous à la même version. Entre deux DS : jamais essayé |
| DS, iPhone | la box | le même miroir, sourd | a marché le 21 décembre ; coupé depuis : la box est restée au miroir 1 |
| Lab | TakoTakt DS | le `.son`, sur la carte ou dans l'app | marche dans les essais ; pas écouté |
| TakoTakt DS | Lab, et retour | sur la DS, une ROM lance l'autre (`source/ds/autre_jeu.c`) | essayé dans melonDS ; pas sur une R4 |
| Carte de la DS, ou un dossier | Atelier | le `.sds` et ses `.son` | marche |
| DS, iPhone, iPad mini 1, 3DS | Atelier | `colis` : UDP 5009 | essayé dans melonDS, pas avec une vraie DS |
| DS, iPhone | n'importe quelle app du Mac | MIDI réseau : UDP 5004 et 5005 | la session tombait au bout d'une minute ; corrigé, pas réessayé sur la console |
| **Pupitre** | **DS** | le même MIDI réseau, sans Mac : la carte répond à l'adresse du Mac quand il n'est pas là ; vingt-deux contrôles, dans les deux sens (`controle` et `seq_dire_son`, `source/coeur/sequenceur.c`) | les neuf premiers marchent, avec la vraie DS (2 janvier 2027) ; les autres (version 1.3), essayés contre son code, pas encore installés |
| APC mini mk2, MiniLab 3 | Atelier | MIDI, `mac/contrats/MANETTES.md` | écrit, jamais branché |
| Atelier | iPad mini 2 | une page servie en HTTP, 8420 à 8424 | marche |
| iPhone, iPad mini 1 | iCloud Drive | une copie du dossier de l'app | iPad : marche ; iPhone : signé et publié, pas encore vu sur le téléphone |
| Atelier | DS | un `.sds` et ses `.son`, sur la carte branchée au Mac, ou par `colis` : UDP 5009, quand la DS attend (IMPORT) | essayé dans melonDS, un paquet sur cinq perdu ; pas avec une vraie DS ; la ROM de la carte ne sait pas encore attendre |
| **Un son du Lab, seul** | **Atelier** | sur l'iPhone, le Lab est dans l'app, et ses sons dans la liste (S711, 30 décembre 2026) ; ce qu'on garde d'un sample, l'allure d'une boucle (S712) ; sur le Mac, MAKE tire d'un fichier une corde, une voix, une nappe ou une bande (S752) | sur l'iPhone, marche au simulateur, pas écouté ; sur le Mac, MAKE marche dans les essais, pas écouté, et un `.son` d'ailleurs n'entre qu'avec un morceau qui le nomme |
| **Pupitre** | **Atelier** | MIDI par USB, `F0 7D 54 4B` : `pupitre/v1/logiciel/PROTOCOLE.md` | la carte marche avec la maquette ; manque son profil dans l'app |
| DS, iPhone, iPad | Mac | le Wi-Fi « Pupitre » de la carte, puis son câble USB ou la box de la maison | une vraie DS connectée ; pas essayé avec une vraie box |

## Les formats

Un format qui change monte de version, relit les anciennes, et suit **dans la même session** chez tous ceux de la dernière colonne.

| Format | Version | Défini dans | Qui doit suivre |
|---|---|---|---|
| Projet de la DS, `.sds` | 10 | `source/coeur/projet.h` | les deux ROM, `ios/`, `ipad/`, `3ds/`, `box/`, l'Atelier (`mac/contrats/IMPORT.md`), `morceaux/sds.py` |
| Son du Lab, `.son` | 3 | `source/coeur/fichier_son.h` | les deux ROM, `ios/`, `ipad/`, `3ds/`, l'Atelier (`mac/app/src/modele/sonLab.ts`) |
| Miroir | 4 | `source/coeur/ensemble.h` | la DS, `ios/`, `ipad/`, `3ds/`, `box/jni/spectateur.c` |
| Envoi à l'Atelier, `colis` | 1 | `source/coeur/colis.c` | la DS, `ios/`, `ipad/`, `3ds/`, `mac/app/src/principal/colis.ts` |
| Morceau de l'Atelier, `.atelier` | 10, pour un morceau qui a des accords à part (Composer vite, pas encore dans `main`) ; sinon 9 ou moins | `mac/app/src/modele/lire.ts` | l'Atelier, et son app de l'iPhone (`LUE_PAR_L_IPHONE`, encore 9) |
| Réglages et messages du moteur | figés | `mac/contrats/` | le moteur et l'app, fabriqués par `generer.py` |

## Les noms pris

Un port, un service ou un identifiant s'inscrit ici avant de servir.

- **UDP** : 5004 et 5005 (MIDI réseau), 5008 (ensemble et miroir), 5009 (envoi à l'Atelier, et de l'Atelier à la DS). **TCP** : 8420 à 8424 (la page de l'iPad).
- **Bonjour** : `_takotakt._tcp`, **pris deux fois** : par l'Atelier (la page de l'iPad) et par la première app Mac (le lien avec son outil iPhone). Les deux protocoles n'ont rien en commun : ne pas allumer les deux à la fois tant que l'un n'a pas changé de nom.
- **Apps** : `com.takotakt.ds` (l'iPhone et l'iPad mini 1), `com.takotakt.atelier` (l'app Mac, et l'app de l'iPhone et de l'iPad du même nom), `com.takotakt.aquarium`, `xyz.lazbutton.takotakt.box` ; la première app : `com.takotakt.studio`, `com.takotakt.outil`.
- **iCloud** : `iCloud.com.takotakt.ds`. **Fichiers** : `.sds`, `.son`, `.atelier` ; `.takotakt` est à la première app.
- **Releases du dépôt** : `iphone-N`, `3ds-N`, `roms-N` (la DS), `atelier-iphone-N` (l'Atelier sur iPhone et iPad ; aucune encore).

## Les ressources communes

Chacune a **une source** ; ailleurs, ce sont des copies faites par un outil, jamais retouchées à la main.

| Ressource | Sa source | Qui s'en sert | Avant de la changer |
|---|---|---|---|
| Le cœur de la DS | `source/coeur/` | les deux ROM, `ios/`, `ipad/`, `3ds/`, `box/`, le moteur de l'Atelier (la console), le synthé du site | `make`, `make -C labo`, les essais de ce qui est touché, l'import de l'Atelier |
| Les calculs du Lab | `labo/source/modele/`, `labo/source/moteur/` | la ROM du Lab, l'app de l'iPhone et de l'iPad (le Lab entier), l'Atelier sur le Mac (`atelier-lab`, `mac/moteur/src/outils/lab_geste.c`) | `make -C labo`, `make -C labo/essais` : `atelier` compare les octets |
| L'interface de la DS | `pieuvre/source/` ; ses numéros, `source/ds/ui_ids.h` | la ROM, `ios/`, `ipad/`, `3ds/`, l'aperçu de l'Atelier | `make -C pieuvre/essais` ; `make -C ipad` et `outils/trois_ds.sh` se compilent toujours |
| Le moteur de l'Atelier | `mac/moteur/` | l'Atelier, et l'app de l'iPhone et de l'iPad (`mac/iphone/`) ; plus tard le Pi et le plugin | onze fichiers sur 270 l'attachent à macOS, plugins à part : ne pas en ajouter |
| Les contrats | `mac/contrats/` | le moteur, l'app, les contrôleurs | on ajoute, on ne renomme ni ne retire |
| Les 194 dessins | `pupitre/ecrans-trait/` | la mini-fenêtre, Aquarium, le site (qui en a encore 181), le logiciel de la carte, les maquettes de l'Atelier, de la DS et de la groovebox | la copie de l'app est en avance (`metronome`, `nid`, `pages`, `roue`, `vague`, et trois `tablette-…`) : les rapporter ici avant de la refaire par `mac/app/outils/pupitre.mjs`, qui efface ce qu'il ne trouve pas ; puis `graver.mjs` de la carte, et `pousser.sh` du site |
| Les rôles des contrôleurs | `mac/app/src/modele/manettes/` | l'Atelier, la maquette de la groovebox, plus tard le Pi | `mac/contrats/MANETTES.md` |
| Les sons | 159 instruments (`synthe.c`), 265 sons (`mac/sons/`, dont 65 de la DS : l'Atelier n'a pas les nouveaux), 44 sons techno CC0 (`../TakoTakt/sons/`) | chacun chez soi ; l'import traduit ceux de la DS | l'ordre des `P_…` ne change jamais |
| Police, icônes, palettes | `outils/polices/`, `outils/images.swift`, `source/ds/dessin.h` | la DS, le Lab, l'iPhone, la 3DS, la box | `swift outils/images.swift` refait les deux sorties |
| Le logo | la pieuvre : `mac/app/ressources/icone/` | l'Atelier, le Pupitre | l'iPhone, la DS et la 3DS portent encore le T |
| Publier, installer | `outils/publier_*.sh`, `outils/box.sh`, `mac/app/outils/paquet.mjs`, `mac/iphone/publier.sh` et `mac/iphone/iphone.sh`, `mac/ipad/ipad.sh` et `outils/ipad.sh` (un seul installeur : `outils/ipad_installer.c`) | tous | public : sur le mot de l'utilisateur |

## Les règles

Proposées le 27 décembre 2026 ; elles valent une fois acceptées.

1. **Un seul tronc.** Tout se réunit dans `main`, `mac/` compris ; une branche de travail y revient dès qu'elle marche.
2. **Une source par ressource.** Une copie se refait par son outil.
3. **Rien ne vit que dans un `build/`.** Git l'ignore, et le ménage d'un worktree l'emporte.
4. **Une publication est un ensemble.** Ce qui se parle sort sous le même numéro : iPhone, ROM, 3DS, box, Atelier.
5. **On finit par le tableau.** Une session met à jour sa tâche, et ce fichier si une ligne d'ici a changé.

## Où sont les plans

Quinze plans, plus de 340 fiches. Un plan fini reste l'histoire de ce qu'il a tranché : on ne le relance pas.

| Plan | Fiches | Reste |
|---|---|---|
| `mac/PLAN.md` : l'Atelier, de rien à une app | S00 à S49 | **S45**, ouvrir le projet |
| `mac/PLAN-INTERFACE.md` : les quatre lieux | S60 à S89 | **S84**, la BCR32, quand elle est là |
| `mac/PLAN-COMPO.md` : la fenêtre à deux modes | S100 à S120 | rien |
| `mac/PLAN-SIMPLE.md` : au plus simple, les VST3 | S200 à S230 | rien |
| `mac/PLAN-BATTERIE.md` : la batterie repensée | S300 à S340 | rien |
| `mac/PLAN-IPHONE.md` : l'Atelier sur iPhone et iPad, le même partout | S400 à S460 | rien |
| `mac/PLAN-IPHONE-DEBOUT.md` : l'iPhone debout, huit pistes, à la pieuvre | S500 à S550 | rien |
| `mac/PLAN-MAC.md` : la nouvelle fenêtre du Mac, à la pieuvre | S600 à S661 | fini le 29 décembre 2026 ; ce qui reste à trancher : `mac/app/src/interface/bureau/RESTE.md` |
| `mac/PLAN-PAS-ET-PRISES.md` : des pas qui vivent, un morceau plus grand, le Lab dans les bras | S720 à S790 | rien ; l'entrée son et les machines externes (S740 à S761) sont dans `PLAN-POSTS.md` |
| `PLAN-POSTS.md` : ce que disent ses posts, et ce qui manque encore face à la Digitakt II | fiches 1 à 8 et 10, puis les fils A à H | rien ; l'écoute, un vrai micro et de vraies machines, par l'utilisateur |
| `mac/PLAN-COMPOSER.md` : composer vite, l'écran COMPOSE | S800 à S841 | en cours ; puis l'écoute et les essais à la main, par l'utilisateur |
| `labo/PLAN.md` : le Lab | L00 à L32 | rien |
| `PLAN-SAMPLER.md` : le sampler et le grain | E00 à E31 | rien ; iCloud sur l'iPhone (E27) reste à voir sur le téléphone |
| `labo/PLAN-TYPES.md` : la carte, les neuf types | T00 à T44 | **T31**, la bande dans Live, sur un mot |
| `pieuvre/PLAN.md` : la DS avec la pieuvre | P00 à P32 | rien |

La première app Mac a le sien, `docs/PLAN.md` dans son dépôt : seize fiches y attendent, à l'arrêt.
