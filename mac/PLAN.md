# Plan : de rien à TakoTakt Atelier

> **Depuis le 27 décembre 2026, l'Atelier vit dans `main`, le tronc.** Là où ce plan et les autres disent « la branche `atelier` », lire `main` : une session en part, et le pilote y fusionne. Pousser `main` appelle la publication de l'app iPhone et de la version 3DS : seulement sur un mot de l'utilisateur.

Chaque fiche ci-dessous est une session Claude Code. Elle part de la branche `atelier` dans son propre worktree, travaille sur sa branche, committe et la pousse. Le pilote (la session qui lance les autres) vérifie son travail, le fusionne dans `atelier`, pousse, puis lance ce qui en dépend. `main` ne bouge pas : c'est toi qui y fusionnes `atelier`, quand tu veux. Ce qui est fait passe dans `mac/PLAN-FAIT.md`.

Les technos et leurs raisons : `mac/TECHNOS.md`. Les maquettes : la toile « TakoTakt Atelier — maquettes de la version Mac » (`outils/maquettes_mac.py`). Les règles que suit toute session : `mac/CLAUDE.md`.

La refonte de l'interface a son propre plan, `mac/PLAN-INTERFACE.md`, et son propre pilote : les fiches S60 à S99 sont à lui, S50 à S59 restent ici.

## Où on en est (23 décembre 2026)

- Fait : les maquettes (huit écrans et la planche de style), le choix des technos, mesuré sur un prototype jetable.
- Décidé le 22 décembre 2026 : construire toute l'app, les sessions lancées à mesure, en committant et en poussant.
- Fait le 22 décembre 2026 : **S00**, le socle et les contrats (495 réglages, 36 messages, deux squelettes qui se lancent).
- Fait le 22 décembre 2026 : **S01 à S04**, la vague 1. Le moteur joue, importe et exporte les projets de la DS avec leur son exact ; la coque de l'app surveille le moteur et lit la carte ; 41 composants suivent les maquettes ; le projet `.atelier` s'ouvre, s'annule et se traduit en messages. Le détail : `mac/PLAN-FAIT.md`.
- Fait le 22 décembre 2026 : **S05 à S07**, la vague 2, et **le jalon A**. L'app importe un projet de la DS, le joue avec son son exact, coupe, isole, enregistre, rouvre et exporte. Le moteur Atelier a son ossature, ses interfaces figées et son banc de mesure. Le séquenceur Atelier joue ce que joue la DS, note par note ; la comparaison a trouvé deux défauts du séquenceur de la DS, corrigés dans `source/coeur/sequenceur.c`.
- Fait le 22 décembre 2026 : **S12**, les enveloppes, les LFO et la grille des modulations. Depuis, les sessions vont jusqu'à huit à la fois (voir « Conseils »).
- Fait le 22 décembre 2026 : **S08, S10, S11, S13, S15, S18, S21 et S22**. Ce qu'on change dans l'Atelier s'entend : le séquenceur Atelier mène le moteur et la console, tempo au dixième. Le moteur a ses vrais oscillateurs (huit tables d'ondes), ses filtres (dix types, dont celui de la DS), sa batterie (huit fûts, les sons de la DS à l'échantillon près, 32 modèles neufs), douze effets (la couleur et la dynamique). L'app a ses écrans Pas et Modulation. Le registre compte 509 réglages. **Rien de tout cela n'a encore été écouté.**
- Fait le 22 décembre 2026 : **S16, S20, S23, S24 et S25**. Les sept effets de mouvement (19 effets sur 25), et les écrans Son, Batterie, Effets et Mixage : il ne manque que la Sonothèque et les Réglages. DS | ATELIER passe une piste d'un côté à l'autre.
- Fait le 22 décembre 2026 : **S14, S17, S19, S27, S28 et S40**. Les sons de la DS se traduisent pour le moteur Atelier (37 des 57 sons d'usine tiennent les quatre visées contre la console ; les 20 autres ont leur raison, et S35 les reprend). Les 25 effets sont là. Le mixage : les deux côtés alignés, le général et son limiteur, l'intensité, les spectres, l'export du projet entier par le moteur Atelier. Les claviers MIDI, l'horloge reçue et envoyée, la capture de ce qu'on joue. Les réglages et les menus de macOS. Importer montre les vrais écrans de la DS. Le registre compte 510 réglages, le protocole 47 messages.
- Fait le 22 décembre 2026 : **S29 et S30**. Les écrans montrent ce que le moteur mesure (l'onde du son, les LFO, les baisses, le spectre, ce qu'une scène laisse jouer), les Réglages ont leurs claviers, l'écran se garde avec le projet, un projet neuf a son kit. La sonothèque a son format (`mac/contrats/SON.md`) et ses 114 premiers sons : les 57 de la DS et leur version poussée, tous à la même intensité.
- Fait le 23 décembre 2026 : **S35, S26 et S31 à S34**. Les sons de la DS sonnent dans le moteur Atelier comme sur la console, à la mesure : 42 des 57 sons d'usine tiennent les quatre visées, onze autres ne s'en écartent que par la console du moteur elle-même, et un seul des 257 sons comparés reste sans raison. La sonothèque a ses 200 sons (les 57 de la DS et 143 neufs), 57 versions poussées et huit kits, nivelés à −23 LUFS, et son écran : chercher, filtrer, écouter sans charger, charger, garder. Varier fait huit variations d'un son, Croiser en mêle quatre. Le registre compte 514 réglages. **Aucun de ces sons n'a été écouté.**
- Fait le 23 décembre 2026 : **les suites de S26 et de S29**. Varier et Croiser sont branchés dans la Sonothèque (huit vraies variations, le point de Croiser qui suit la main), et les kits vont à la batterie. L'app suit ce que S35 a changé : elle allume le coupe-continu avec la première piste passée à l'Atelier et le coupe avec la dernière revenue à la DS ; l'écran Son a l'unisson par voix et la loi de la glisse, l'écran Batterie dit ce que la couleur fait à un fût tel quel, l'écran Mixage a les bascules du coupe-continu et du limiteur.
- Fait le 23 décembre 2026 : **S41, S42 et S46**. La charge est mesurée et tenue : le projet de charge à 22,5 % d'un cœur à 128 trames, la démo poussée (huit effets par piste) de 52,9 à 42,9 %, dix minutes sur une sortie muette sans un décrochage, aucune empreinte de rendu changée. L'app entière est essayée avec le vrai moteur, de la carte au WAV : les parcours, les gestes en jouant, les 265 sons un par un, la robustesse, une heure de morceau sans que la mémoire monte. Les six défauts que cet essai a montrés sont corrigés : un effet se pose, se retire et se rallume sous une note sans claquer (−94 dB au pire), l'écho d'une piste décentrée suit la console à 0,14 dB près. Le registre compte 515 réglages, le protocole 48 messages.
- Fait le 23 décembre 2026 : **S47 et S43**. L'app montre ce que le moteur disait de plus : la barre et Réglages › Son préviennent quand des fils de calcul ne sont pas prioritaires, le Mixage a « Avant pano ». Ses écrans rejoignent leurs maquettes (les zones nommées sous 1 %, sauf la liste de la Sonothèque, à 2,06 % avec sa raison), et Effets se lit dans la plus petite fenêtre. L'app s'empaquette : un DMG de 118 Mo pour puce Apple et macOS 13 ou plus, signé « ad hoc », avec ses deux programmes, son icône et ses types de fichier ; ses fusibles sont fermés, rien de la machine n'y reste. **Ce DMG n'a été ouvert sur aucun autre compte.**
- Fait le 23 décembre 2026 : **S44 et S49**. La coque est relue et durcie : une app publiée n'écoute ni son environnement ni aucune option, le moteur n'accepte que l'app qui l'a lancé, aucun texte ne devient du HTML, un fichier hostile est refusé avec ses mots ; douze cibles passées au fuzz dix minutes chacune, quatre défauts trouvés et corrigés. Le paquet porte ce que la sécurité demandait : le témoin du mode d'essai dans l'archive, huit fusibles dits, une troisième forme, « gardée », pour regarder ce qu'une app publiée écoute sans qu'une fenêtre puisse s'ouvrir. Le son qui mourait après un kit chargé est expliqué et corrigé (un « pas un nombre » né dans la batterie quand le plan des modulations changeait), et un garde-fou écarte tout lot qui n'est pas du son.
- Fait le 24 décembre 2026, hors fiche : **le synthé laisse son filtre de retour finir sa queue**. L'essai « une note et un verrou posés », rouge sous la charge avec toujours les mêmes chiffres, montrait un vrai défaut du moteur : la fin d'une note restait dans le filtre et sortait avec la suivante, même muette (−150 dB au pire pour un sinus, jusqu'à −78 dB pour un bruit coupé au plus court). Un seul fichier d'écoute change, de 2 pas de 24 bits au plus. Le détail : `mac/PLAN-FAIT.md`.
- Fait le 24 décembre 2026, hors fiche : **la CI en quatre travaux de front, et quitter l'app éteint les contrôleurs**. Un seul travail ne tenait plus dans sa limite : le moteur tel quel puis sous RealtimeSanitizer, le moteur sous AddressSanitizer et UBSan, et l'app en deux parts passent maintenant ensemble, en 27 à 38 minutes chacun sur les machines de GitHub. En chemin, un vrai défaut : en quittant, le moteur pouvait finir sans lire les adieux aux contrôleurs, les pads restés allumés (9 passes sur 15 sous la charge) ; il lit maintenant la prise avant de finir, et l'app ne ferme son entrée qu'une fois les adieux partis. Le détail : `mac/PLAN-FAIT.md`.
- La CI a été verte en entier une première fois (`a30391e`, en 60 minutes). Depuis : un échec par le défaut que S49 a corrigé, des passages restés sans machine chez GitHub, puis une passe devenue trop longue pour sa limite ; découpée en quatre travaux le 24 décembre 2026, elle n'a pas encore été verte en entier sur `atelier`.
- **Les jalons B, C et D sont atteints, à l'écoute près.** Il reste au jalon E l'ouverture du dépôt (S45), qui attend ta licence : S48, le double-clic dans le Finder, est faite le 23 décembre 2026.

## Les jalons

| Jalon | Ce que tu peux faire | Après |
|---|---|---|
| **A · Elle joue** | L'app se lance, lit la carte de la R4, importe un projet et le joue avec le son exact de la DS. Enregistrer, exporter un WAV. | S00 à S05 |
| **B · Le son Atelier** | Le nouveau moteur joue les sons de la DS, plus propres. Le bouton DS / Atelier compare. L'écran Son règle tout. | S06 à S08, S10 à S14, S20, S35 |
| **C · Effets et mixage** | Les 25 effets, les retours, le général, l'export fin. Les écrans Pas, Modulation, Batterie, Effets, Mixage. | S15 à S19, S21 à S25, S29 |
| **D · Les sons** | La sonothèque : 200 sons, la carte, Varier, Croiser. | S26, S30 à S34 |
| **E · Prête à sortir** | Claviers MIDI, charge tenue, app essayée de bout en bout, DMG, dépôt prêt à s'ouvrir. | S27, S28, S40 à S49 |

Le jalon A arrive vite parce qu'il reprend le code de la DS tel quel. Il reste utile ensuite : c'est le côté DS du bouton DS / Atelier, et la référence de tous les essais.

## Combien ça coûte

La première fiche a coûté bien moins que le barème de l'app TakoTakt ne le laissait prévoir : à ce rythme, les 41 fiches tiennent dans **une semaine de quota**. C'est une estimation, que chaque vague corrige : le pilote relève la jauge avant et après.

**C'est la jauge qui fixe le rythme.** Le pilote ne lance une fiche que si la jauge de la semaine laisse sa taille plus 10 %. Sinon il s'arrête et le dit.

### Le bon modèle, le bon effort

| Travail | Modèle | Effort |
|---|---|---|
| Ce dont tout dépend (les contrats, l'ossature du moteur) ; le cœur du son, là où il faut l'état de l'art ; la tenue du temps réel | Fable 5.2 | `high` |
| Le moteur, module par module ; le socle de l'interface ; ce qu'il faut inventer | Opus 5.6 | `high` |
| Là où tout tient à des cas faciles à oublier : le rappel du son, l'équivalence avec la DS, le limiteur, la sécurité | Opus 5.6 ou Fable 5.2 | `xhigh` |
| Suivre une maquette validée | Sonnet 5.6 | `high` |
| La mécanique : le paquet, les menus, la documentation | Sonnet 5.6 | `medium` |

Pourquoi, d'après la documentation de Claude Code :
- **Fable** est fait pour les tâches les plus dures et les plus longues, et coûte le double d'Opus par token : il va aux sept fiches qui en ont besoin. La documentation conseille de le lancer en `high` : au-dessus, le gain est inégal.
- **Opus** est le point de départ conseillé pour le code complexe. **Sonnet** convient aux tâches bien cadrées, et une maquette validée cadre bien.
- L'effort par défaut est `medium`. Ici personne ne regarde par-dessus l'épaule des sessions : `high` leur fait relire, lancer les essais et vérifier davantage.
- **Jamais `max`** : sur une tâche ordinaire il réfléchit trop, pour un résultat qui n'est pas meilleur.
- Une fiche dont la session a échoué repart un cran au-dessus : Sonnet `high`, puis Opus `high`, puis Opus `xhigh`, puis Fable `high`.

## L'architecture en bref

Deux processus. Le **moteur** (`mac/moteur/`, C++20) fait tout le son et tient le séquenceur ; il ne lit jamais de JSON et n'attend jamais l'interface. L'**app** (`mac/app/`, Electron, TypeScript, Svelte) tient le projet : c'est elle qui l'ouvre, l'enregistre, l'annule, et qui l'envoie au moteur sous forme de messages.

Trois contrats, dans `mac/contrats/`, écrits avant tout le reste :
- **le registre des réglages** : un fichier par module ; chaque réglage a un identifiant qui ne change jamais, son nom à l'écran, son unité, ses bornes. Le C++ et le TypeScript en sont fabriqués ;
- **le protocole** : les messages entre l'app et le moteur, fabriqués des deux côtés depuis un seul fichier, avec des trames d'essai communes ;
- **le projet** (`.atelier`) : un JSON versionné, que l'app relit de version en version.

Le **côté DS** : `source/coeur` compilé tel quel, sans en changer une ligne. C'est la console entière, à sa fréquence exacte (32 728,5 Hz), ramenée à celle de la carte son.

```
mac/
  contrats/     reglages/, messages.json, generer.py, vecteurs/, PROJET.md
  moteur/src/   noyau/ ds/ voix/ batterie/ effets/ mixage/ sequence/ materiel/ lien/ outils/
  moteur/essais/  les essais et le banc de mesure
  app/src/      principal/ pont/ modele/ interface/{composants,cadre,ecrans,etat,textes}/
  app/essais/   unitaires ; l'app entière, fenêtre cachée ; captures contre maquettes
  maquettes/    les photos de référence des maquettes
  sons/         les sons d'usine et les tables d'ondes
```

## Les fiches

Une ligne de titre donne le modèle, l'effort et la taille. « Après » dit ce qui doit être fusionné avant. L'ordre des vagues est celui des cases de « Lancer la suite ». Les seuils chiffrés sont des visées : une visée manquée se dit et s'explique, elle ne se contourne pas.

### Le son Atelier, les premiers écrans

Faits : le séquenceur branché au moteur (S08), les oscillateurs (S10), les filtres (S11), les modulations (S12), la batterie (S13), les sons de la DS traduits pour ce moteur (S14) et ce qui lui manquait pour les rejoindre (S35), les écrans Son (S20), Pas (S21), Modulation (S22) et Batterie (S23). Le détail et les mesures : `mac/PLAN-FAIT.md`.

Ce que S35 laisse, avec sa raison (`mac/moteur/essais/tels_quels/LISEZMOI.md`) : quinze sons d'usine hors des visées, dont onze par le seul retard des oscillateurs fins de la console du moteur (0,72 ms entre l'onde et ses enveloppes, pas copié) ; un son au hasard sans raison (le repliement de la saturation de la console) ; un projet entier joué des deux côtés avec son écho, pas encore comparé (S42). Ce que l'app doit suivre (le coupe-continu, trois choix de plus à l'écran Son, la couleur d'un fût tel quel) : « Ce qui attend le pilote ».

### Les effets, le mixage, les écrans qui vont avec

Faits : les 25 effets (la couleur S15, le mouvement S16, l'espace S17, la dynamique S18), le mixage, les mesures et l'export (S19), les écrans Effets (S24) et Mixage (S25), et ce que le moteur dit aux écrans (S29). Le détail : `mac/PLAN-FAIT.md`.

### Les sons

Faits : la sonothèque (S30), ses 143 sons neufs et ses huit kits (S32, S33, S34), son écran (S26), Varier et Croiser (S31). Un son est un JSON de `mac/sons/<famille>/` (`mac/contrats/SON.md`) ; `mac/sons/index.json` porte les mesures des 265 fichiers : les 57 sons de la DS, leur version poussée, 143 sons neufs (26 nappes, 25 basses, 18 claviers, 18 solos, 12 cloches, 10 percussions, 6 bruitages, 16 textures, 12 voix) et huit kits. Le mode d'emploi, les commandes, les règles de « Poussés » et ce que les trois fiches ont appris : `mac/sons/LISEZMOI.md`. L'écran : `mac/app/src/interface/ecrans/sonotheque/LISEZMOI.md`. Varier et Croiser : `mac/app/src/modele/LISEZMOI.md`. Ils sont branchés dans l'écran (la suite de S26).

### Prête à sortir

Faits : la charge et le temps réel (S41), l'app entière à l'essai (S42), les défauts que cet essai a trouvés (S46), ce que les écrans devaient encore (S47), le paquet (S43), la sécurité (S44), le son qui meurt (S49). Le détail et les mesures : `mac/PLAN-FAIT.md`.

Ce qu'elles laissent : les oscillateurs, 29 % du temps d'un morceau plein, ne sont pas accélérés (leur boucle ne se range pas en parallèle sans changer d'arrondi, donc d'empreinte) ; les coûts « au calme » n'ont jamais été mesurés, la machine ne l'ayant jamais été ; une vraie carte son, la fenêtre visible, l'écoute et le toucher restent à faire à la main ; EXT n'a été essayé que sans horloge reçue. L'envoi compensé d'un unisson étalé s'arrête à 100 % : deux voix tout étalées avec un écho très fort en manquent, 6 dB au pire (aucun son d'usine).

Ce que S47 et S43 laissent : la liste de la Sonothèque à 2,06 % de sa maquette (la barre de défilement, les formes mesurées par le moteur, une dix-septième nappe) ; l'alerte des fils de calcul n'a été montrée que par le faux moteur, et un message arrivé pendant la seconde où une page plantée se recharge serait perdu. Le DMG n'a été ouvert ni sur un autre compte ni sur un vrai macOS 13 ; le dialogue de Gatekeeper et la demande d'accès aux volumes amovibles n'ont pas été vus à l'écran ; le chemin de la vraie signature (`ATELIER_SIGNATURE`) n'a jamais tourné ; les licences d'Electron, de Svelte et d'Inter ne sont pas dans l'app (S45, avec « À propos ») ; la CI ne construit pas le paquet ; l'essai du DMG se sert d'`hdiutil attach`, que macOS 27 dit dépassé (il prévient, sans échouer).

Ce que S44 et S49 laissent : un programme qui copie l'app et y remplace `atelier-moteur` n'est vu ni par l'archive ni par un fusible (vérifier la signature du moteur avant de le lancer n'a de sens qu'avec une vraie signature) ; `NODE_COMPILE_CACHE` reste lu si l'app est lancée par son programme, sans passer par macOS ; une app tuée en plein import peut laisser une copie du `.sds` dans le dossier temporaire ; le fuzz n'est pas dans la CI, qui rejoue seulement ce qu'il a trouvé, et ses deux cibles lentes (`moteur`, `rendre`) sont les moins fouillées. L'export passe par le garde-fou mais ne dit rien s'il joue ; son coût n'a pas pu se lire au banc, la machine étant trop chargée : compté en instructions, 0,7 % de plus sur le projet de charge.

Le paquet a trois formes (`mac/app/outils/paquet.mjs`) : celle à publier ; celle d'essai, la même avec le témoin `essais-permis` dans son archive ; la gardée, celle à publier qui finit au moment de créer sa fenêtre. **Celle à publier ne se lance dans aucun essai** : ce qu'une app publiée écoute se regarde sur la gardée (`lancerGardee`, `essais/app/gardee.ts`).

### S48 · Ouvrir un fichier par double-clic : Opus 5.6, `high`, S
- Après : S43, S44, S47.
- Le paquet déclare les types `.atelier` et `.sds` (S43), mais rien dans l'app n'écoute `open-file` : un double-clic dans le Finder la lance sans rien ouvrir. Un `.atelier` s'ouvre comme un récent (le projet en cours demande d'abord s'il faut l'enregistrer) ; un `.sds` mène à Importer, sur ce fichier. Un chemin arrivé avant que la fenêtre soit prête attend ; l'app déjà ouverte le reçoit aussi.
- Un chemin venu du système est désigné par l'utilisateur, comme celui d'un dialogue : il entre dans la liste que le principal tient, et la page ne choisit toujours aucun chemin elle-même. Lire d'abord ce que S44 en dit (`S44-securite.md`) et ce que S43 dit du paquet (`S43-paquet.md`).
- À savoir, de S44 (sept points dans sa note) : n'importe quel programme peut envoyer un chemin à l'app (`open -a`), donc il ne passe pas par la page : le principal le garde et dit « un fichier attend », la page le demande par un canal sans argument. Un `.atelier` passe par `lireProjet` de `canaux.ts`, un `.sds` par `importerSds` ; l'extension, la sorte et la taille se vérifient dans l'app ; « Enregistrer ? » se pose avant de lire, un seul fichier à la fois ; sur une carte de la DS, l'écriture reste refusée.
- À savoir, de S43 : les types sont déclarés dans `electron-builder.cjs` (`fileAssociations`), sans UTI exporté ; l'écoute d'`open-file` se pose avant `whenReady` ; dans un essai, `open -a` ouvrirait une vraie fenêtre : émettre l'événement par un ordre d'essai ; `RunAsNode` étant coupé, `process.fork` ne marche pas dans l'app empaquetée. De S47 : l'alerte des fils de calcul est à la carte, pas au projet : elle reste d'un projet à l'autre.
- Fichiers : `mac/app/src/principal/` (un fichier neuf et son branchement), `mac/app/src/pont/` (un canal de plus), ce qu'il faut de l'interface pour obéir, leurs essais ; dans `essais/paquet/`, ce qu'une app publiée fait d'un fichier qu'on lui donne, sur la forme gardée.
- Fini quand : dans un essai, un `open-file` simulé ouvre le projet ou mène à Importer, avant et après que la fenêtre est prête, projet modifié ou non ; ce qui n'est ni un `.atelier` ni un `.sds` est refusé ; `make -C mac essais-app` à 0 échec. Le vrai double-clic dans le Finder se fait à la main, sur l'app installée.

### S45 · Ouvrir le projet : Sonnet 5.6, `medium`, M
- Après : S43, S44.
- La section Atelier du `README.md` (en anglais), `mac/LISEZMOI.md` complet, `CONTRIBUTING.md`, un modèle de ticket, `mac/TIERS.md` vérifié et repris dans À propos, le journal des versions, la version 0.1.0. Le fichier de licence se prépare ; c'est toi qui choisis la licence.
- À savoir, de S43 : la version est `version` de `mac/app/package.json`, le paquet la prend (`essais/paquet/forme.test.ts` nomme `0.0.0` dans le nom du DMG) ; ouvrir, signer et notariser le DMG : `mac/app/ressources/LISEZMOI.md` ; aucun texte de licence d'Electron, de Svelte ni d'Inter n'est dans l'app : à traiter avec « À propos ». De S44 : un fichier de sécurité pour le dépôt (ce que l'app promet : aucun réseau, un fichier reçu n'exécute rien ; ce qu'elle ne promet pas : un programme déjà lancé par le même utilisateur peut beaucoup), `make -C mac fuzz` à relancer avant une sortie, et pour une sortie signée, la signature du moteur à vérifier avant de le lancer. De S47 : l'app prévient quand le son risque de décrocher.
- La CI ne construit pas le paquet : le décider ici (un passage à part, `make -C mac essais-paquet` ; le premier DMG télécharge un outil, et l'essai de Gatekeeper suppose ses vérifications allumées).
- Fichiers : la documentation.
- Fini quand : quelqu'un qui clone le dépôt compile et lance l'app en suivant le `README.md`, sans rien d'autre.

## À écouter, à faire à la main

Les sessions mesurent, elles n'entendent pas. `make -C mac ecoute` écrit tout dans `mac/build/ecoute/`.

- Après S01 : la démo par la console DS, contre ta DS.
- Après S05 : l'app elle-même. `make -C mac lancer`, « Importer de la DS », Écouter, puis jouer la piste choisie au clavier du Mac (la latence au doigt, les craquements).
- Après S08 : `brancher/`, trois WAV. Dans l'app : poser une note, retirer un pas, changer le tempo pendant la lecture.
- Après S10, S11, S13 : les oscillateurs, les filtres, chaque fût (`oscillateurs/`, `filtres/`, `batterie/` : chaque son de la DS, deux frappes telles quelles puis deux en couches ; les 32 modèles neufs, réglés à la mesure seule).
- Après S14 : les 57 sons, DS puis Atelier. C'est l'écoute la plus importante.
- Après S15 à S18 : chaque effet, avant et après (`effets/` : la couleur et la dynamique y sont, ramenées au même volume quand la crête le permet).
- Après S35 : `tels-quels/`, chaque son d'usine, la DS puis l'Atelier ; les fichiers « S35 » : Reese, Accordéon et Stab quinte (la DS, l'Atelier, l'Atelier d'avant), une glisse qui monte et qui descend, un Pluck avec son écho.
- Après S30 à S34 : les sons d'usine, dans l'app (l'écran Sonothèque) ou en WAV (`atelier-moteur --ecouter-sons mac/sons mac/build/ecoute/sons`). Garder ou jeter. Les moins sûrs d'abord : ils sont nommés dans `mac/PLAN-FAIT.md`, fiche par fiche.
- Après S31 : `varier/` et `croiser/` (61 WAV : trois sons et leurs variations à 25 et 60 %, un son vers sa version poussée en cinq pas, une diagonale entre quatre sons), écrits par `ATELIER_ECOUTE=1 npx vitest run src/modele/varier src/modele/croiser -t écouter` dans `mac/app`.
- Après les suites de S26 et de S29, dans l'app : Varier et Croiser sur un son et sur un kit (le calcul de Varier bloque l'écran 0,2 s, 0,4 au pire : le sentir à la main) ; allumer la Couleur d'un fût de la DS neuf baisse son volume, celui écrit pour ses couches (de 54 à 83 %) se mettant à valoir.
- Après S46, dans l'app : poser, retirer, rallumer un effet pendant qu'une note tient (l'Égaliseur, le Limiteur, l'Écho) ; l'écho d'une piste décentrée, DS puis Atelier ; les huit sons de la DS dont l'envoi vers l'écho a monté (Accordéon +2,3 dB, Super scie +2,8, Chœur +3,0, Stab quinte +4,3, Pad FM +4,9, Aube et Brume +5,5, Bol +6,0).
- Après S47, dans l'app : Effets dans la plus petite fenêtre ; « Avant pano » au Mixage, sur une piste décentrée qui a de l'écho ; charger une variation et lire son nom dans l'en-tête.
- Après S43 : `make -C mac paquet`, puis ouvrir `mac/build/paquet/publier/TakoTakt Atelier-0.0.0-arm64.dmg` sur un compte sans outils de développement. macOS refuse une première fois une app signée « ad hoc » : la marche à suivre est dans `mac/app/ressources/LISEZMOI.md`. Vérifier la pastille du moteur, la carte de la R4 (macOS demande l'accès aux volumes amovibles, avec notre phrase), la démo qui joue, un son chargé, enregistrer, exporter.
- Après S44, sur l'app installée depuis le DMG : elle s'ouvre par double-clic, depuis le Dock, et après un redémarrage du Mac qui rouvre ses fenêtres. Une app publiée refuse toute option et finit alors sans fenêtre : si macOS lui en passait une, elle ne s'ouvrirait pas, et aucun essai ne lance la forme à publier.
- Après S49, dans l'app : double-cliquer des kits pendant la lecture, sous une frappe. Avant, une bouffée jusqu'à deux fois trop forte sortait quatre fois sur dix (262 cas sur 678 à la mesure), et le son mourait parfois ; plus rien de cela à la mesure.
- À la main : jouer au clavier MIDI (la latence au doigt), brancher la carte de la R4, essayer le DMG.
- Après S48, sur l'app installée depuis le DMG : double-cliquer un `.atelier`, app fermée puis ouverte ; « Ouvrir avec » sur un `.sds` ; glisser l'un et l'autre sur l'icône du Dock ; recommencer avec un projet modifié (la question vient d'abord), puis l'app réduite dans le Dock.

## Tes décisions

| Quoi | Avant | En attendant |
|---|---|---|
| La licence du projet | S45 | Aucune dépendance sous GPL, AGPL ou LGPL, pour garder le choix |
| Le nom définitif | La première sortie | S43 est partie avec « TakoTakt Atelier », identifiant `com.takotakt.atelier`, écrits à un seul endroit du paquet : en changer est un geste, puis refaire le DMG |
| L'icône de l'app | Fait, le 26 décembre 2026 | Une pieuvre d'un seul trait, blanc sur noir : l'onde d'un coup de kick. L'utilisateur l'a choisie, à la place du T en pads ; elle est aussi dans la barre de l'app et ses réglages (`composants/Logo.svelte`). Ses trois dessins sont dans `mac/app/ressources/icone/` ; `npm run icone` refait `icone.icns`, et la nouvelle icône ne se voit qu'une fois le paquet refait |
| Deux outils du paquet sous des licences hors de la règle | Avant S45 | `argparse` (Python-2.0) et `truncate-utf8-bytes` (WTFPL), que demande electron-builder : permissives, jamais embarquées. Tolérées et notées dans `mac/TIERS.md`. Une règle sans exception demanderait un autre outil pour faire le paquet |
| Fusionner `atelier` dans `main` | Fait, le 27 décembre 2026 | Avec l'iPad mini 1, iCloud et le passage d'un jeu à l'autre ; les publications iPhone et 3DS ont suivi |
| Signer et notariser | La première sortie | Signature « ad hoc » |
| Une retouche des maquettes | À tout moment | Elle se reporte par une fiche de plus |
| La correction de l'égrenage de la DS dans `main` | Fait, le 27 décembre 2026 | Venue avec la fusion (`61a9ee5`) |
| Le LFO stéréo (`lfo.stereo`) | Quand tu veux | Sans effet aujourd'hui : une source de modulation ne porte qu'une valeur, la même des deux côtés. Sa cellule est grisée et dit pourquoi (S29). Le faire demande un second bus et une fiche de plus ; sinon il est marqué « retiré », et la maquette perd une cellule |
| Le swing des notes égrenées | Quand tu veux | Sous certains swings, dont celui de la démo (51 %), les notes égrenées d'un pas impair partent trop tard après la première (2,88 impulsions au lieu de 2), sur la DS comme dans l'Atelier. Gardé tel quel des deux côtés : le corriger change un peu le jeu des projets existants |
| Capturer un accord joué à la main (S40) | Avant S40 | Un pas ne porte qu'une note : la capture garde la plus haute. En garder plusieurs demande un autre format de pas, donc une fiche de plus |
| Le kit de départ d'un projet neuf | Quand tu veux | Écrit par S29, tel que S23 le proposait : Kick « Rond », Caisse « Claire », Charley « 808 » (les sons de la DS, tels quels), Ouvert « Long », Clap « Salle », Tom « Peau », Perc « Bois », Ride « Cloche » ; Charley et Ouvert dans le même groupe d'étouffement. Il se change dans `mac/app/src/modele/kit.ts`. Un projet importé garde « DS 1 » à ses cinq fûts que la DS n'a pas |
| Six sons poussés qui ont à peine changé | À l'écoute | Basse acide, Basse FM, Contrebasse, Clavinet, 8 bits, Conga : leurs visées (hauteur, niveau, enveloppe de l'original) refusent presque tout ce qu'on y ajoute. Les pousser vraiment demande de lâcher une visée, à l'oreille |
| Des macros « Attaque » et « Lenteur », comme dans les maquettes | Quand tu veux | Impossible aujourd'hui : les enveloppes ne se modulent pas, le Gel non plus (`gel.geler`, `grains.geler`). Les rendre modulables est une fiche de plus dans le moteur ; en attendant, les sons d'usine nomment d'autres macros, et aucun ne se sert du Gel |
| Le limiteur du général, allumé par défaut | Quand tu veux | Il retarde tout de 4,3 ms (sur 5,5 à 6,9 ms dans le moteur pour une note du clavier). `general.limiteur` le coupe, sans retirer ce retard : le retirer avancerait une note du clavier d'autant, mais décalerait tout le projet à l'instant où on le coupe (S41) |
| Un projet importé reste du côté DS | Quand tu veux | Choix de S14 : l'import traduit les sons mais ne passe aucune piste du côté Atelier ; DS \| ATELIER le fait, piste par piste. Une ligne suffit pour l'inverser |
| En EXT sans horloge reçue, « lire » joue au tempo du morceau | Quand tu veux | Choix de S40 ; sur la DS, la touche ne fait alors rien |
| Une règle de mesure qui cache un écart | Quand tu veux | Des quatre règles que la suite de S14 a ajoutées à la comparaison avec la console, trois sont justes. Celle qui ne compare pas sous le repliement de la console fait entrer deux sons au hasard dans les visées et ne laisse plus lire le +1,97 dB du Clavinet sur C5 : S35 propose d'en faire une raison nommée, pour que ces sons restent dits hors des visées. Aucune ne change le verdict d'un son d'usine |
| Une glisse qui monte n'arrive pas à sa note, sur la DS | Quand tu veux | Un arrondi de `rendre_voix` (`source/coeur/rendu.itcm.arm.c`) la laisse dessous : 5 centièmes à `P_GLISSE` 60, 13 à 80, 52 à 110. L'Atelier, en glisse « Expo », suit la console telle qu'elle est. Le corriger dans la DS change un peu le son des projets existants |
| Un canal d'écoute à part dans le moteur | Quand tu veux | Écouter un son de la sonothèque change le son de la piste elle-même, le temps de l'écoute : la queue d'un effet dont la sorte change se coupe, une piste de la DS passe du côté Atelier. Un canal à part est une fiche de plus dans le moteur |
| L'Exciteur creuse les bruits | À l'écoute | Trouvé par S31 : ses harmoniques impaires retranchent le son lui-même quand il est loin de sa crête (`effets/couleur/exciteur.cpp`) : jusqu'à 2,3 dB de moins sur un charley, au lieu de quelque chose en plus. Le corriger change les 52 sons poussés qui ont un Exciteur |
| Mesurer le niveau d'une variation dans l'app | Quand tu veux | Varier et Croiser prévoient le niveau au lieu de le mesurer. Parmi les sons neufs, une à deux variations sur cent sortent de ±3 LU, jusqu'à 8 : la visée « toutes » de la fiche S31 est manquée. Le moteur sait mesurer (`--intensites`), l'app ne le lui demande pas : un message de plus, donc une fiche |
| Le calcul de Varier bloque l'écran un instant | À l'essai | 0,2 s en moyenne, 0,4 au pire, 150 ms après le dernier changement du son de départ ; un clic pendant ce temps attend. S'il se sent, le calculer dans un fil à part (un Web Worker) est une fiche de plus |
| Un nom de projet abîmé fait lire la DS un peu trop loin | Quand tu veux | Trouvé par le fuzz de S44 : `nom_borne` (`source/coeur/projet.c`) lit un ou deux octets après la fin d'un nom dont l'avant-dernier octet commence un caractère de quatre. Sans effet dans l'Atelier, où la lecture reste dans la structure. Le fichier qui le montre : `S44-nom_borne.sds`, dans les notes. C'est du code de la DS : une session à part, avec ses essais |
| La touche que joue la lecture, sur le clavier du dock | Quand tu veux | La maquette l'allume ; l'app n'allume que ce qu'on tient à la main ou en MIDI (S42) |

## Conseils

**Pour que le son soit le meilleur possible**
- Mesurer avant d'écouter. Chaque module a son essai chiffré au banc. Ensuite seulement, ton oreille.
- Écouter à chaque jalon, pas à la fin. Un défaut d'oscillateur trouvé après les 200 sons coûte les 200 sons.
- Garder la DS comme étalon. Aucune fiche ne modifie son code : c'est ce qui permet de dire « pareil » avec un chiffre. Un défaut de la DS que la comparaison trouve se corrige à part, dans sa propre session, avec les essais de la DS (l'égrenage, le 22 décembre 2026).
- Ne jamais affaiblir un essai pour qu'il passe. Une visée manquée s'écrit, avec sa raison.
- Se méfier d'une mesure qui ne peut pas échouer. Celle des clics du banc passait toujours : deux sessions l'ont vu en écrivant la leur (corrigée le 22 décembre 2026). Un essai nouveau se vérifie une fois en cassant ce qu'il garde.

**Pour que le code tienne**
- Les contrats d'abord. Une fois le registre et le protocole fixés, moteur et interface avancent sans se parler.
- Un dossier par session. Deux sessions n'écrivent jamais le même fichier : pas de conflit, des fusions simples.
- Les formats ont une version dès le premier jour, et un identifiant ne change jamais de sens. C'est la règle des `P_…` de la DS.
- Peu de dépendances, toutes notées dans `mac/TIERS.md` avec leur licence, versions figées.
- Les textes de l'interface dans un seul fichier : l'anglais viendra sans tout rouvrir.
- Rien ne bloque le fil du son. Le compilateur le vérifie (`-Wfunction-effects`), RealtimeSanitizer aussi.

**Avec Claude**
- Une fiche, une session neuve. Une session courte reste précise ; une longue relit tout à chaque message.
- Donner à chaque session de quoi se vérifier seule : c'est le « Fini quand » de sa fiche.
- Si une session se trompe en ayant tout lu et vraiment essayé, monter le modèle. Si elle a sauté un fichier ou un essai, monter l'effort. Si la fiche était floue, réécrire la fiche.
- Huit sessions à la fois au plus sur la machine des mesures (16 Go, dix cœurs dont six économes) : c'est elle qui limite, pas la jauge. Pour qu'elles ne se gênent pas : chaque session compile avec `FILS=3`, ne passe que les essais du côté qu'elle touche (`essais-moteur` ou `essais-app`), et le pilote passe tout à la fusion, plus `make -C mac cadence` quand la machine est calme.
- Faire relire par un autre modèle ce qui compte, dans une session neuve : tape `/code-review high` sur le moteur, `/security-review` sur la coque.
- Si la conversation du pilote devient lourde, en ouvrir une neuve : « Lance la suite de `mac/PLAN.md` ». L'état est dans ce fichier et dans git, pas dans la conversation.

**Pour l'ouvrir un jour**
- Un dépôt public sans licence n'est pas open source : tant que tu n'en choisis pas une, personne n'a le droit de réutiliser le code. MIT est la plus simple ; GPL v3 oblige les versions modifiées à rester libres. Pour les sons d'usine, CC0.
- Tout ce que l'app embarque doit être fait par le projet ou venir d'une source notée : les tables d'ondes et les sons sont fabriqués par le code, la police Inter est sous OFL.
- Un historique propre dès maintenant : des commits qui disent pourquoi, l'adresse anonyme, aucun secret, aucun gros fichier.
- Une compilation en une commande, et une CI qui la refait à chaque push : c'est ce qui permet à un inconnu de contribuer.
- Signer et notariser reste ton geste, avec tes identifiants.

## Lancer la suite

Le pilote, dans le dossier du projet : « Lance la suite de `mac/PLAN.md` ».

1. Il lit l'état : les cases ci-dessous, les branches `…atelier-sNN-…` poussées, les sessions en cours.
2. Pour chaque session finie et pas encore fusionnée, il vérifie : les fichiers touchés sont ceux de la fiche ; la fusion dans `atelier` passe ; `make -C mac essais` est à 0 échec sur le tout ; les captures sont regardées. Avant de fusionner, il regarde `git log origin/atelier..atelier` (une autre session a pu y fusionner à la demande de l'utilisateur) ; après avoir poussé, il relit la CI (`gh run list --branch atelier`). Puis il fusionne (« Fusion de S01 : … »), pousse `atelier`, coche la case, et note les mesures dans `PLAN-FAIT.md`. Il reporte dans `mac/CLAUDE.md` et `mac/LISEZMOI.md` ce que la session a demandé d'y mettre.
3. Si la vérification échoue, il renvoie à la session ce qui casse. Si elle échoue encore, la fiche repart un cran au-dessus.
4. Il lance les fiches prêtes (tout leur « Après » est fusionné), dans l'ordre des cases, huit à la fois au plus, si la jauge le permet. Chacune dans son worktree coupé d'`atelier`, sur une branche `atelier-sNN-…`, avec le modèle et l'effort de sa fiche, et sa fiche pour consigne.
5. Il dit ce qui est lancé, ce qui attend et pourquoi.

Dans l'app Claude, une session ne part que sur un mot de l'utilisateur : à la fin d'une vague, le pilote vérifie, fusionne, prépare la suivante et demande. Répondre « lance » suffit.

La consigne d'une session : « Fais la fiche Sxx de `mac/PLAN.md` », ce qu'il faut lire d'abord (`mac/CLAUDE.md`, sa fiche, le `LISEZMOI.md` de ses dossiers), ses fichiers, ce que les fiches fusionnées lui apprennent, son « Fini quand », la règle de git, et ce que doit dire son message de fin.

Ce qui attend le pilote :
- Les sons de la DS de la sonothèque se refont par une commande (`atelier-moteur --sons mac/sons`, puis committer `mac/sons`) dès que l'import ou le moteur change de son : après S41, si une empreinte bouge. Un son ajouté, retiré ou renommé : `--mesurer-sons`, et le compte de l'essai de sa fiche (`s34_le_compte_y_est` refuse aussi deux sons du même nom).
- La tolérance de la carte de la Sonothèque (`PERMIS` de `essais/app/cadre.test.ts`) suit les mesures des sons : à revoir, en regardant l'image, si elles bougent.
- La CI : sa limite de trente minutes arrêtait les passages en pleine passe d'AddressSanitizer ; elle est à 90 depuis la fusion de S41. Elle a été verte en entier une première fois le 23 décembre 2026, sur `a30391e`, en 60 minutes ; puis rouge sur `7c89ebb`, qui ne changeait que ce plan : « les kits » de `sonotheque-moteur.test.ts`, un défaut du moteur que S49 a corrigé. Un échec en CI sur un push qui ne change pas le code se rejoue ici sous la charge avant de conclure à un essai fragile (six boucles vides en `taskpolicy -b`, l'essai en `taskpolicy -b`, trente fois). Les passages suivants sont restés sans machine (« not acquired by Runner », à lire dans les annotations). `equipe_dit_les_fils_hors_du_groupe_de_travail` est le seul essai qui parle au système : s'il échoue sur la machine de GitHub, c'est là qu'il faut regarder.
- Deux pilotes poussent `atelier` depuis le 23 décembre 2026 : celui-ci, et celui de `mac/PLAN-INTERFACE.md`. Avant toute fusion, `git fetch` et fusionner `origin/atelier` ; les essais passés, pousser aussitôt par `git push origin HEAD:atelier`. Jamais `--force`, jamais `git branch -f atelier` : les sessions partent de l'`atelier` local, qui n'avance que par `git fetch . HEAD:atelier`.
- Le paquet n'est pas dans `make -C mac essais` ni dans la CI : `make -C mac essais-paquet` se passe à la main à chaque fusion qui touche à `mac/app/src/principal/`, au moteur ou à ce qui s'embarque. Il prend deux minutes et demie, le moteur compilé (trois formes, 44 essais) ; elles pèsent 860 Mo dans `mac/build/paquet/`. Il ne se construit pas depuis un dépôt posé sous `/tmp`.
- Le fuzz (`make -C mac fuzz`, une heure et demie, avec le clang de LLVM) n'est ni dans `essais` ni dans la CI : à passer avant une sortie, et quand un lecteur de fichier ou un message change. Les cinq messages vers le moteur de S61 et S62 (`midi_surface`, `midi_gamme`, `midi_envoyer`, `lire_deroule`, `exporter_deroule`) ne sont pas encore dans `essais/fuzz/messages.cpp` : dit au pilote de l'interface, à qui sont ces fiches.
- `essais/app/parcours-jouer.test.ts` (« une note et un verrou posés s'entendent au tour suivant ») échouait sous la charge, toujours aux mêmes chiffres (−175,54, −176,51 ou −188,25 dB pour −190) : c'était un vrai défaut du moteur, corrigé le 24 décembre 2026 (`mac/PLAN-FAIT.md`). Comme pour « les kits » : un échec qui revient sous la charge avec le même chiffre se rejoue sous la charge (six boucles vides en `taskpolicy -b`, l'essai en `taskpolicy -b`, trente fois) avant d'être dit fragile.
- `essais/app/grille-rouleau.test.ts` (« la lecture : moins de 2 ms de calcul par image ») affirme une borne en millisecondes : 2,02 à 2,27 ms selon la machine et le moment, rouge sur la CI et ici un jour sur deux, devant un faux moteur. C'est la machine, pas le code : la même lecture prend 0,6 puis 2,2 ms à vingt minutes d'écart, et 1,6 à 1,7 fois le prix d'une image presque vide les deux fois. La session de la CI l'avait ramenée à ce rapport ; sa retouche n'est pas dans `atelier`, puisque S115 retire cet essai avec la fenêtre des quatre lieux.
- La CI passe en quatre travaux de front depuis le 24 décembre 2026 (`.github/workflows/atelier.yml` ; chaque part est une cible de `mac/Makefile`) : un seul ne tenait plus dans 90 minutes (sur `0afdb21`, le moteur en prenait 66 et l'app était coupée à 15 fichiers finis sur 55). Mesuré sur les machines de GitHub, sur la branche de la session qui l'a découpée (`de2260f`, 55 fichiers d'essai de l'app) : 38 minutes pour le moteur tel quel puis sous RealtimeSanitizer, 27 sous AddressSanitizer et UBSan, 35 et 37 pour les deux parts de l'app, pour des limites de 50 à 75. Les trois premiers verts, le quatrième rouge de trois essais : « débranchés en plein geste » de `grille-duo` (que S115 retire), `compo-grille` (`peindre.ms` à 8,011 pour une borne de 8, absolue) et « percussions » de `sonotheque-moteur` (`entendre` ne regarde que le dernier relevé : un son de quelques dizaines de millisecondes se manque, 1 passe sur 10 ici sous la charge ; pas corrigé). **Elle n'a pas encore passé sur `atelier` même.** GitHub manque de machines macOS : un travail resté un quart d'heure sans machine est annulé ; il se relance seul, le passage fini, par `gh run rerun <numéro> --failed`, les autres gardant leur verdict. Vitest répartit les fichiers de l'app d'après leur nom : un fichier ajouté ou retiré refait les deux parts, sans rien à changer au workflow. Les retouches que cette session avait faites à `grille-rouleau`, `grille-mixer` et `grille-duo` ne sont pas dans `atelier` : S115 retire ces essais.
- `mac/build/essais-app` grossit : les essais de l'app n'effacent pas leurs dossiers (8 Go dans le worktree de S42). `make -C mac propre` le vide.
- Les essais du moteur prennent six minutes tels quels, neuf et cinq sous les sanitaires (S41 les a raccourcis) : un essai de précision s'écrit `ESSAI_DE_MESURE`, pour que `--court` le saute.

- [x] S00
- [x] S01 · [x] S02 · [x] S03 · [x] S04
- [x] S05 · [x] S06 · [x] S07
- [x] S08 · [x] S10 · [x] S11 · [x] S12
- [x] S14 · [x] S13 · [x] S15 · [x] S20
- [x] S16 · [x] S17 · [x] S21 · [x] S22
- [x] S18 · [x] S23 · [x] S24 · [x] S19
- [x] S25 · [x] S27 · [x] S28 · [x] S40
- [x] S29 · [x] S30 · [x] S35
- [x] S26 · [x] S31 · [x] S41
- [x] S32 · [x] S33 · [x] S34
- [x] S42 · [x] S46
- [x] S44 · [x] S43 · [x] S47
- [x] S48 · [x] S49 · [ ] S45
