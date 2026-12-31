# Les projets TakoTakt : la carte

Ce qui existe, où ça vit, ce que les projets partagent. Relevé dans le code et dans git le 28 décembre 2026.

À lire avant de toucher à un format, un port, un nom ou une ressource que deux projets partagent. Ce qu'il **reste à faire** n'est pas ici : c'est dans le tableau de bord de l'utilisateur, privé. Un seul endroit pour chaque chose.

## Les projets

| Projet | Ce que c'est | Où | Dernière version |
|---|---|---|---|
| **TakoTakt DS** | La ROM : synthé, accords, séquenceur, Live | `source/` ; sa nouvelle interface, `pieuvre/` | `roms-1264` |
| **TakoTakt Lab** | La ROM qui fabrique les sons : synthé, prises, neuf types de sampling | `labo/` | `roms-1264` |
| **App iPhone** | Les deux jeux, natifs | `ios/` | `iphone-1264` |
| **App iPad mini 1** | Les deux jeux, en pixels, pour iOS 9 | `ipad/` | installée à la main, le 25 décembre 2026 |
| **Version 3DS** | TakoTakt DS, natif | `3ds/` | `3ds-1264` |
| **La box** | Un vieil Android : point d'accès, écran de scène, boîte noire | `box/` | à réinstaller : elle date du miroir 1 |
| **TakoTakt Atelier** | L'app Mac : moteur C++, Compo et Live, plugins | `mac/` | installée à la main, le 31 décembre 2026 |
| **L'Atelier sur iPhone et iPad** | Le moteur de l'Atelier en bibliothèque, dans une app ; même protocole, même `.atelier`. L'établi sur l'iPad ; sur l'iPhone, huit bras à la pieuvre debout et le morceau en plein écran couché | `mac/iphone/`, `mac/app/src/pont-coque/`, `mac/app/src/interface/etabli/`, `mac/app/src/interface/bras/`, `mac/moteur/src/embarque/` | le premier plan fini le 28 décembre 2026, le second le 29, dans la branche du pilote, pas dans `main` ; installée à la main sur l'iPhone 14 Pro de l'utilisateur, le 31 décembre 2026 ; aucune version publiée |
| **Aquarium** | L'écran de l'Atelier sur un iPad mini 2 | `mac/ipad/`, `mac/app/src/aquarium/` | installée à la main, le 27 décembre 2026 |
| **Le Pupitre** | Le contrôleur maison : une console, une carte ESP32, 187 dessins | hors de git, sauf les dessins recopiés dans l'Atelier | rien de monté |
| **Le site du Pupitre** | Le Pupitre virtuel et ses dessins | hors de git | en ligne |
| **Le Pupitre autonome** | Le même, avec un Raspberry Pi 5 : le moteur de l'Atelier sans ordinateur | hors de git | des plans |
| **TakoTakt**, la première app Mac | Studio sur le moteur SuperSonic | `../TakoTakt`, un autre dépôt | à l'arrêt depuis le 16 décembre 2026 |

Tout ce qui est dans ce dépôt vit sur **`main`, le tronc**, depuis le 27 décembre 2026 : `atelier`, l'app de l'iPad mini 1, iCloud et le passage d'un jeu à l'autre y sont réunis. L'app iPhone, la version 3DS et les ROM publiées en viennent, du même commit (1264), et la R4 de l'utilisateur les a gardées, à côté de la nouvelle.

**`main` est en avance sur ce qui est publié** : depuis le 28 décembre 2026, la nouvelle page Son (un son passe de 40 à 68 réglages) y monte le `.sds` en version 10, le `.son` en 3 et le miroir en 4. **La ROM de la DS a depuis sa propre interface**, dans `pieuvre/` (`make -C pieuvre` ; l'app iPhone la prend aussi depuis le 29 décembre, tracée à sa définition ; celle de `source/ds/ui.c` reste à l'iPad, à la 3DS et à la ROM de la racine). L'app iPhone est publiée ainsi le 29 décembre, seule, à la demande de l'utilisateur ; les ROM, la 3DS, la box et l'Atelier publiés sont encore d'avant : ils ne se lisent pas avec elle ; la nouvelle ROM et le Lab du même code sont sur la R4 de l'utilisateur depuis le 28 décembre 2026, les ROM 1264 à côté, en `…-avant.nds` (`pieuvre/outils/carte.sh`). À choisir avant de publier : laquelle des deux ROM `outils/publier_roms.sh` prend. La prochaine publication est donc un ensemble (les ROM, l'iPhone, la 3DS, la box, l'Atelier) : une ROM ou un Atelier d'avant n'ouvre pas un morceau en version 10, et la box ne se réinstalle pas seule.

## En chantier

Ce qui n'est pas encore dans `main` et change quelque chose de commun. Une session qui commence un chantier de ce genre s'y inscrit ; elle retire sa ligne en fusionnant.

| Chantier | Où | Ce qu'il change de commun | À savoir |
|---|---|---|---|
| **L'Atelier sur iPhone** | branche locale `claude/nifty-rubin-89659b`, `mac/PLAN-PAS-ET-PRISES.md` : elle réunit depuis le 30 décembre 2026 (S720) la version de l'iPhone (S712), `claude/moteur-mental` (S700), `claude/iphone-mac` et `claude/dossier-commun-iphone` | le moteur de l'Atelier aussi en bibliothèque (`mac/moteur/src/embarque/`), un pont sans Electron (`mac/app/src/pont-coque/`), `mac/iphone/` ; la gamme « Phryg. dom. » (`morceau.mode` 7), que la DS n'a pas : elle la reçoit en mineur harmonique (`mac/contrats/VERS-DS.md`). Depuis le plan des pas et des prises (S721 à S752) : les conditions par pas, huit variations de 128 pas, seize scènes avec leur son et leur tempo (`.atelier` version 9, que les apps d'avant ne lisent pas ; la DS n'en prend rien), des samples d'une minute, les grains et les tables d'ondes dans la voix, et `labo/source/` compilé par le Mac (`atelier-lab`) | le Raspberry Pi et le plugin pourront partir de cette bibliothèque |
| **L'écran de l'iPad, rangé depuis l'Atelier** | worktree `laughing-lovelace-9bf7b1` | trois dessins de plus ; `mac/moteur/src/noyau/atelier.*` et `mac/app/essais/app/coque.test.ts`, que les fiches S402 et S404 touchent aussi | à fusionner avant elles ; répare les essais de la CI |
| **Le visualiseur de la box** | branche locale `claude/sharp-pike-b7e575` (`dfad891e`, 21 décembre 2026) | `box/` | installé sur le téléphone, jamais fusionné : le reprendre avant d'installer la box, sinon il s'efface |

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
| APC mini mk2, MiniLab 3 | Atelier | MIDI, `mac/contrats/MANETTES.md` | écrit, jamais branché |
| Atelier | iPad mini 2 | une page servie en HTTP, 8420 à 8424 | marche |
| iPhone, iPad mini 1 | iCloud Drive | une copie du dossier de l'app | iPad : marche ; iPhone : signé et publié, pas encore vu sur le téléphone |
| Atelier | DS | un `.sds` et ses `.son`, sur la carte branchée au Mac, ou par `colis` : UDP 5009, quand la DS attend (IMPORT) | essayé dans melonDS, un paquet sur cinq perdu ; pas avec une vraie DS ; la ROM de la carte ne sait pas encore attendre |
| **Un son du Lab, seul** | **Atelier** | sur l'iPhone, le Lab est dans l'app, et ses sons dans la liste (S711, 30 décembre 2026) ; ce qu'on garde d'un sample, l'allure d'une boucle (S712) ; sur le Mac, MAKE tire d'un fichier une corde, une voix, une nappe ou une bande (S752) | sur l'iPhone, marche au simulateur, pas écouté ; sur le Mac, MAKE marche dans les essais, pas écouté, et un `.son` d'ailleurs n'entre qu'avec un morceau qui le nomme |
| **Pupitre** | **Atelier** | rien | manque : le programme de la carte, et son profil dans l'app |

## Les formats

Un format qui change monte de version, relit les anciennes, et suit **dans la même session** chez tous ceux de la dernière colonne.

| Format | Version | Défini dans | Qui doit suivre |
|---|---|---|---|
| Projet de la DS, `.sds` | 10 | `source/coeur/projet.h` | les deux ROM, `ios/`, `ipad/`, `3ds/`, `box/`, l'Atelier (`mac/contrats/IMPORT.md`), `morceaux/sds.py` |
| Son du Lab, `.son` | 3 | `source/coeur/fichier_son.h` | les deux ROM, `ios/`, `ipad/`, `3ds/`, l'Atelier (`mac/app/src/modele/sonLab.ts`) |
| Miroir | 4 | `source/coeur/ensemble.h` | la DS, `ios/`, `ipad/`, `3ds/`, `box/jni/spectateur.c` |
| Envoi à l'Atelier, `colis` | 1 | `source/coeur/colis.c` | la DS, `ios/`, `ipad/`, `3ds/`, `mac/app/src/principal/colis.ts` |
| Morceau de l'Atelier, `.atelier` | 6 | `mac/app/src/modele/lire.ts` | l'Atelier |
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
| L'interface de la DS | `source/ds/ui.c` ; pour la DS seule, `pieuvre/source/` | la ROM d'avant, `ios/`, `ipad/`, `3ds/` ; la nouvelle ROM | deux interfaces, une seule vue du miroir (`ui_ids.h`) : `pieuvre/essais/duel` les fait jouer l'une contre l'autre |
| Le moteur de l'Atelier | `mac/moteur/` | l'Atelier, et l'app de l'iPhone et de l'iPad (`mac/iphone/`) ; plus tard le Pi et le plugin | onze fichiers sur 270 l'attachent à macOS, plugins à part : ne pas en ajouter |
| Les contrats | `mac/contrats/` | le moteur, l'app, les contrôleurs | on ajoute, on ne renomme ni ne retire |
| Les 187 dessins | hors de git (`ecrans-trait/`) | la mini-fenêtre, Aquarium, le site (qui en a encore 181), les maquettes de l'Atelier, de la DS et de la groovebox | les recopier par `mac/app/outils/pupitre.mjs`, puis `pousser.sh` du site |
| Les rôles des contrôleurs | `mac/app/src/modele/manettes/` | l'Atelier, la maquette de la groovebox, plus tard le Pi | `mac/contrats/MANETTES.md` |
| Les sons | 65 préréglages (`synthe.c`), 265 sons (`mac/sons/`), 44 sons techno CC0 (`../TakoTakt/sons/`) | chacun chez soi ; l'import traduit ceux de la DS | l'ordre des `P_…` ne change jamais |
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

Douze plans, 294 fiches, 288 faites. Un plan fini reste l'histoire de ce qu'il a tranché : on ne le relance pas.

| Plan | Fiches | Reste |
|---|---|---|
| `mac/PLAN.md` : l'Atelier, de rien à une app | S00 à S49 | **S45**, ouvrir le projet |
| `mac/PLAN-INTERFACE.md` : les quatre lieux | S60 à S89 | **S84**, la BCR32, quand elle est là |
| `mac/PLAN-COMPO.md` : la fenêtre à deux modes | S100 à S120 | rien |
| `mac/PLAN-SIMPLE.md` : au plus simple, les VST3 | S200 à S230 | rien |
| `mac/PLAN-BATTERIE.md` : la batterie repensée | S300 à S340 | rien |
| `mac/PLAN-IPHONE.md` : l'Atelier sur iPhone et iPad, le même partout | S400 à S460 | rien ; pas encore dans `main` |
| `mac/PLAN-IPHONE-DEBOUT.md` : l'iPhone debout, huit pistes, à la pieuvre | S500 à S550 | la fin (S540, S541, S550), sur le mot de l'utilisateur |
| `mac/PLAN-MAC.md` : la nouvelle fenêtre du Mac, à la pieuvre | S600 à S661 | fini le 29 décembre 2026 ; ce qui reste à trancher : `mac/app/src/interface/bureau/RESTE.md` |
| `mac/PLAN-PAS-ET-PRISES.md` : des pas qui vivent, un morceau plus grand, le Lab dans les bras | S720 à S790 | rien ; l'entrée son et les machines externes (S740 à S761), sur un mot |
| `labo/PLAN.md` : le Lab | L00 à L32 | rien |
| `PLAN-SAMPLER.md` : le sampler et le grain | E00 à E31 | rien ; iCloud sur l'iPhone (E27) reste à voir sur le téléphone |
| `labo/PLAN-TYPES.md` : la carte, les neuf types | T00 à T44 | **T31**, la bande dans Live, sur un mot |
| `pieuvre/PLAN.md` (branche `pieuvre`) : la DS avec la pieuvre | P00 à P32 | en cours |

La première app Mac a le sien, `docs/PLAN.md` dans son dépôt : seize fiches y attendent, à l'arrêt.
