# Plan : de rien à TakoTakt Atelier

Chaque fiche ci-dessous est une session Claude Code. Elle part de la branche `atelier` dans son propre worktree, travaille sur sa branche, committe et la pousse. Le pilote (la session qui lance les autres) vérifie son travail, le fusionne dans `atelier`, pousse, puis lance ce qui en dépend. `main` ne bouge pas : c'est toi qui y fusionnes `atelier`, quand tu veux. Ce qui est fait passe dans `mac/PLAN-FAIT.md`.

Les technos et leurs raisons : `mac/TECHNOS.md`. Les maquettes : la toile « TakoTakt Atelier — maquettes de la version Mac » (`outils/maquettes_mac.py`). Les règles que suit toute session : `mac/CLAUDE.md`.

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
- **Les jalons B, C et D sont atteints, à l'écoute près.** Le jalon E est en cours : S41 tient la charge, S42 essaie l'app entière avec le vrai moteur et a trouvé six défauts, rangés dans la fiche S46.

## Les jalons

| Jalon | Ce que tu peux faire | Après |
|---|---|---|
| **A · Elle joue** | L'app se lance, lit la carte de la R4, importe un projet et le joue avec le son exact de la DS. Enregistrer, exporter un WAV. | S00 à S05 |
| **B · Le son Atelier** | Le nouveau moteur joue les sons de la DS, plus propres. Le bouton DS / Atelier compare. L'écran Son règle tout. | S06 à S08, S10 à S14, S20, S35 |
| **C · Effets et mixage** | Les 25 effets, les retours, le général, l'export fin. Les écrans Pas, Modulation, Batterie, Effets, Mixage. | S15 à S19, S21 à S25, S29 |
| **D · Les sons** | La sonothèque : 200 sons, la carte, Varier, Croiser. | S26, S30 à S34 |
| **E · Prête à sortir** | Claviers MIDI, charge tenue, app essayée de bout en bout, DMG, dépôt prêt à s'ouvrir. | S27, S28, S40 à S45 |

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

### S41 · La charge et le temps réel : Fable 5.2, `high`, L
- Après : S14, S19, S35 (elle retouche les mêmes fichiers des voix).
- Mesurer d'abord, puis tenir : le profil de la démo poussée avec huit effets par piste ; vectoriser là où la mesure le dit (NEON, Accelerate) ; le vol de voix ; les réveils des fils ; des blocs de 64 à 1 024 trames.
- À savoir, de S06 : `make -C mac banc` donne la charge du projet de charge (avec les voix d'exemple : 21 % d'un cœur à 48 kHz en un fil ; 30 % tous fils comptés et 7 % du temps à l'horloge avec un fil par piste). La vraie carte n'a jamais été ouverte par un essai : le groupe de travail audio et la priorité des fils de piste n'ont tourné que par la sortie muette. Un fil qui n'arrive pas à entrer dans le groupe continue hors du groupe sans le dire : le faire savoir à l'app.
- À savoir, des fiches du son (leurs `LISEZMOI.md` donnent chaque coût) : une voix d'une scie 0,19 % d'un cœur, de 21 tables 6,9 % ; un filtre 0,38 % par voix, 1,2 % quand sa saturation travaille ; huit fûts de l'Atelier 9 % ; un effet de couleur de 0,4 à 2,2 % ; la grille pleine 22 %. Les huit tables d'ondes sont fabriquées au lancement (17 Mo, 88 ms). Concevoir un `Surech` prend 5 à 10 ms : les effets de couleur gardent les leurs (`effets/couleur/surech_partage.*`), à remonter dans `noyau/surech.cpp` pour qu'un projet plein d'effets s'ouvre plus vite. Les essais du moteur prennent quatre minutes, dont une vingtaine de secondes pour les filtres. `banc_cout_compte_le_calcul` (un rapport de deux temps de calcul) échoue parfois quand la machine est chargée.
- À savoir, de S19 (`mac/moteur/src/mixage/LISEZMOI.md`) : les filtres de `noyau/surech.*` sont plus raides (une saturation ne replie plus dans ce qu'on entend) : 0,12 point d'un cœur de plus par piste et par effet qui sature, et du retard (à 48 kHz : 58 trames pour les voix, 117 pour une Saturation, 660 pour un Limiteur ; le double à 44,1). Le projet de charge en un fil : de 24,3 à 26,4 % d'un cœur à 48 kHz ; le bout du général, 1,1 % de plus. Une note du clavier met de 5,5 à 6,9 ms dans le moteur, dont 4,3 pour le limiteur du général. L'export tourne dans un seul fil : l'équipe rendrait le même son, plus vite. Tout cela est à remesurer au calme.
- À savoir, de S40 : une note de clavier sonne un bloc et 1 ms après son heure, plus le moteur et la carte (à 128 trames et 48 kHz : 3,7 ms avant le moteur) : c'est le prix d'un écart toujours égal. Le tableau des sons (`--banc tels_quels_tableau`) prend 5 minutes depuis S35.
- À savoir, de S35 (la note `S35-tels-quels-suite.md`, « Pour S41 ») : `atelier-essais --banc s35` donne le coût de chaque ajout par note tenue. Une voix entière d'unisson coûte un filtre DS de plus (Reese à quatre voix : de 0,45 à 0,71 % d'un cœur) ; le bruit de la DS, de 0,10 à 0,27 % (il filtre à 192 kHz : un bruit né à 65 kHz ferait moins de calcul) ; le coupe-continu, 0,02 %. Accordéon et Stab quinte coûtent cinq fois Reese par note, avant comme après : pas regardé pourquoi. Une quarantaine de Ko de plus par voix. Le Bits casse 8 dB de plus sous un verrou de `bits.frequence` que tenu (`--banc effets_verrous`) : le seul des 179 réglages d'effets au-dessus de la borne.
- À savoir, des sons neufs (S32 à S34) : leurs coûts ont été mesurés sur une machine très chargée, à refaire au calme (`--banc s32`, `s33`, `s34`). Les plus lourds : Canopée, Ruche, Banquise, Nef et Voûte à quatre voix ; Chorale et Enfants, 3 % d'un cœur par note ; Boréale, Abysse et Chute parmi les textures et les bruitages.
- À savoir, de S31 : `mac/app/src/modele/varier.niveau.ts` prévoit le niveau d'un son par une voix réduite, qui recopie les lois de `moteur/src/voix/` (oscillateurs, filtres, enveloppes, LFO, grille) : une loi changée dans le moteur s'y reporte, et l'essai « la prévision suit ce que le moteur a mesuré des sons de la DS » le réclame. `atelier-moteur --intensites` mesure des sons à la chaîne, un par ligne.
- Fichiers : là où la mesure mène, dans `mac/moteur/src/`.
- Fini quand : le projet de charge tient sous la moitié du temps disponible à 128 trames, sur la machine des mesures de `mac/TECHNOS.md` ; aucune empreinte de rendu ne change ; dix minutes sur une sortie muette (BlackHole, s'il est installé) sans un seul décrochage.

### S42 · L'app entière à l'essai : Opus 5.6, `high`, L
- Après : tous les écrans, S19.
- Les parcours complets, fenêtre cachée, avec le vrai moteur : importer, régler, jouer, enregistrer, exporter. Chaque écran contre sa maquette. La robustesse : le moteur tué en lecture, la carte retirée, un fichier abîmé, un projet énorme. Une heure de morceau rendue sans que la mémoire monte.
- Ce qu'aucun essai de l'app ne fait encore sur le vrai moteur : muet et écoute seule ensemble (l'écoute seule l'emporte, des deux côtés), le passage d'une piste de la DS à l'Atelier pendant la lecture.
- À faire avec le vrai moteur, d'après S21 et S22 : poser une note et un verrou pendant la lecture et les entendre ; lancer une scène ; annuler en jouant ; enregistrer, rouvrir, retrouver les verrous ; poser un fil pendant la lecture, le retirer pendant une tenue sans clic ; dessiner un LFO, enregistrer, rouvrir ; suivre le kick. De S08 : au-delà de 8 192 verrous par morceau, le moteur en perd un sans le dire à l'app.
- Aucun des écrans n'a été essayé avec le vrai moteur ni vu dans une fenêtre visible : Son (une coupure réglée s'entend, DS | ATELIER en jouant), Batterie (un modèle changé, une couche tournée, un pad du côté Atelier), Effets (poser, déplacer, retirer en jouant, sans clic), Mixage (les spectres, l'intensité, la vraie crête, l'export d'un WAV par piste). À 1180 × 760, les dessins des modules d'effets ne font que 55 px de haut : à regarder.
- À savoir, de S19 : `Regie` (`essais/lien/regie.h`) a le vrai général, tout y sort 208 trames plus tard ; l'établi (`banc::Etabli`) ne l'a pas. De S40 : `Regie` a une heure simulée et des ports MIDI écrits d'avance ; à faire avec le vrai moteur : une phrase capturée puis entendue au tour suivant, EXT coupé en pleine lecture. De S27 : une entrée de menu s'essaie par `app.demander({ faire: 'menu', id })`. De S28 : l'aperçu d'Importer, pour la démo, un autre projet et un fichier abîmé.
- À savoir, de S29 (la note `S29-moteur-aux-ecrans.md`) : `projetQuiBouge()` de `essais/app/telemetrie.test.ts` fait tout bouger avec le vrai moteur (LFO, suiveur, Compresseur, Égaliseur, limiteur, scène) : à reprendre. `FAUX_MIDI=1` donne au faux moteur trois claviers et un port. « Script failed to execute » de `app.page` veut souvent dire qu'un élément n'est pas encore là (l'écran Pas pose ses voies une image après son arrivée : attendre `button.voie`). Fermer l'app d'un essai dont le projet est modifié : `kill('SIGKILL')`, un arrêt poli demande s'il faut enregistrer et l'app reste ouverte. Pas essayé avec le vrai moteur : une piste du côté DS sous une scène, la baisse d'une Porte et d'une Pompe, la place d'un LFO qui mène un effet. `apercu.test.ts` a échoué une fois dans la suite entière, puis passé seul : à surveiller.
- À savoir, de S26 (la note `S26-ecran-sonotheque.md`) : écouter un son sans le charger passe par `atelier.essayer(operation)` et `finirEssai()` ; `faire`, `annuler`, `refaire`, `choisirPiste`, `aller`, `ecouter` et `exporter` défont l'essai d'abord. Un essai qui attend un import attend l'onglet « Sonothèque ». Pas essayé : la liste dans une fenêtre visible (son défilement), l'écoute d'un kit (à l'arrêt, elle ne frappe que le premier fût), précédent et suivant sur la batterie.
- À savoir, de S35 : pas encore comparé à la console, un projet entier joué des deux côtés avec son écho (une note et son écho le sont), ni l'écho d'une piste qui n'est pas au centre.
- À savoir, de S31 : l'app ne mesure pas le niveau d'une variation ni d'un croisement, elle le prévoit. À la mesure, parmi les 257 instruments, 988 croisements sur 1 000 et 979 variations sur 1 000 tiennent à ±3 LU (7,6 et 8,2 au pire : la prévision connaît mal la Distorsion, les Bits, le Résonateur et les Grains des sons neufs) ; le niveau d'un kit n'est pas prévu (33 croisements sur 40, 45 variations sur 48). Une cellule qui fait passer un temps de moins de 1 ms par `versNorme` puis `deNorme` le ramène à zéro, et l'import de S35 écrit de ces temps-là : `placeDe` et `aLaPlace` de `modele/varier.commun.ts` l'évitent, à vérifier dans les écrans.
- `essais/app/apercu.test.ts` échouait parfois sur une machine chargée : corrigé par S42 dès son premier commit (l'essai décodait l'image avant le premier dessin), fusionné en avance.
- Fichiers : `mac/app/essais/`.
- Fini quand : tout est vert trois fois de suite ; ce qui s'écarte encore des maquettes est listé.

### S46 · Les défauts trouvés par l'essai de l'app : Opus 5.6, `high`, M
- Après : S42. Lancée le 23 décembre 2026 en parallèle de S41, à la demande de l'utilisateur : `Emplacement::traiter`, `verrouiller`, `dire_ce_qui_joue` et l'envoi d'une tranche sont à elle, S41 est prévenue.
- S42 a essayé l'app entière avec le vrai moteur et trouvé six défauts. Chacun a son essai dans `mac/app/essais/app/`, écrit avec `it.fails` : il passe tant que le défaut est là, se plaint quand il est corrigé, et devient alors un `it`. Le détail : la note `S42-app-a-l-essai.md`.
- Un effet qui a du retard claque quand on le pose sous une note (−49 dB entre 3,5 et 20 kHz, contre −108 ou moins pour un effet sans retard), quand on annule son retrait, et quand on le rallume (−52 à −55 dB) : `moteur/src/effets/chaine.cpp`, `Emplacement::traiter`. Quatorze effets, tous ceux dont `retard()` n'est pas nul.
- Au-delà de 8 192 verrous, un pas joue sans le sien et rien ne le dit : `moteur/src/lien/moteur.cpp`, `verrouiller`. Le dire à l'app, qui le montre.
- À l'arrêt, sortie fermée, une piste coupée reste allumée dans la colonne et au Mixage : le moteur ne redit pas `jouent` après un `tranche.muet`, et `sEntendent` (`etat/vues.ts`) croit le dernier reçu.
- L'écho d'une piste décentrée sort 4 dB trop bas du côté Atelier : la DS envoie avant le panoramique, une tranche après. À trancher dans la fiche : un envoi avant le panoramique que l'import pose pour les pistes de la DS (un réglage de plus), ou un autre remède. Il se mesure contre la console (`essais/tels_quels/`, `deux-cotes.test.ts`).
- Les deux qui ne touchaient que l'app sont corrigés : la barre compte les voix sur 64 quand la DS et l'Atelier jouent ensemble, sur 32 sinon (S29) ; un son gardé prend « Reese 2 » quand « Reese » existe déjà, dans l'app ou dans « Mes sons » (S26). S42 retourne leurs deux essais.
- Fichiers : `mac/moteur/src/effets/chaine.*`, `lien/moteur.*`, `noyau/tranche.*` ou `mixage/` pour l'envoi, le registre et l'import s'il faut un réglage, `mac/app/src/interface/etat/vues.ts`, ce qu'il faut de l'écran Pas pour dire le verrou perdu, et les `it.fails` de S42 à retourner.
- Fini quand : les essais de S42 sont des `it` verts ; poser, retirer ou rallumer un effet sous une note reste sous −90 dB ; aucune empreinte ne change pour un projet qui ne s'en sert pas.

### S44 · La sécurité : Opus 5.6, `xhigh`, M
- Après : S42.
- La coque Electron relue (CSP, pont, navigation bloquée, aucun réseau). Les fichiers hostiles (`.sds`, `.atelier`, sons) passés au fuzz dix minutes chacun, avec le LLVM de Homebrew. La prise du moteur : ses droits, son secret.
- Décider si le mode d'essai reste dans l'app publiée : il laisse exécuter du code dans la page.
- Au lancement par `make -C mac lancer`, Electron écrit une ligne `sandbox_extension_issue_file failed … Electron Helper.app/Contents/Resources … Operation not permitted`. L'app marche (la fenêtre, le son, le moteur) : dire d'où vient cette ligne, si le bac à sable des processus d'Electron est bien en place malgré elle, et si elle reste dans l'app empaquetée.
- À savoir, de S28 : `window.atelier.ds.apercu(sds)` prend les octets du projet, pas un chemin, et lance `atelier-apercu` sur un fichier d'un dossier temporaire de l'app, retiré aussitôt. De S40 : rien n'ouvre le MIDI avant que l'app le demande (`midi_lire`) ; `midi_coremidi.cpp` n'a jamais ouvert un vrai port.
- Fichiers : ce que la revue trouve.
- Fini quand : aucun plantage au fuzz ; chaque trouvaille est corrigée avec son essai, ou listée.

### S43 · Le paquet : Sonnet 5.6, `medium`, M
- Après : S42.
- `electron-builder` : un DMG pour puce Apple, le moteur dans les ressources, l'icône, les types de fichier `.atelier` et `.sds`, une signature « ad hoc ». La signature et la notarisation avec tes identifiants sont documentées, et jamais lancées par une session.
- Le texte que macOS montre pour demander l'accès aux volumes amovibles (la carte de la R4).
- La construction de l'app prévient qu'un morceau de code dépasse 500 Ko (`outils/construire.mjs`) : sans effet dans Electron, à faire taire ou à découper.
- À savoir, de S28 : un programme de plus à embarquer et à signer, `atelier-apercu` (460 Ko), dans le même dossier qu'`atelier-moteur`. S'il manque, rien ne plante : Importer écrit « Pas d'aperçu ». À vérifier dans le paquet. De S27 : « Ouvrir un récent » n'est pas au menu de macOS (les récents sont dans le menu du projet).
- Fichiers : `mac/app/electron-builder.*`, `mac/app/ressources/`.
- Fini quand : le DMG s'ouvre, l'app s'installe, se lance et joue la démo, sur un compte sans outils de développement.

### S45 · Ouvrir le projet : Sonnet 5.6, `medium`, M
- Après : S43.
- La section Atelier du `README.md` (en anglais), `mac/LISEZMOI.md` complet, `CONTRIBUTING.md`, un modèle de ticket, `mac/TIERS.md` vérifié et repris dans À propos, le journal des versions, la version 0.1.0. Le fichier de licence se prépare ; c'est toi qui choisis la licence.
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
- À la main : jouer au clavier MIDI (la latence au doigt), brancher la carte de la R4, essayer le DMG.

## Tes décisions

| Quoi | Avant | En attendant |
|---|---|---|
| La licence du projet | S45 | Aucune dépendance sous GPL, AGPL ou LGPL, pour garder le choix |
| Le nom définitif | S43 | « TakoTakt Atelier », identifiant `com.takotakt.atelier` |
| Fusionner `atelier` dans `main` | Quand tu veux | Ce push vers `main` appellera tes publications iPhone et 3DS |
| Signer et notariser | La première sortie | Signature « ad hoc » |
| Une retouche des maquettes | À tout moment | Elle se reporte par une fiche de plus |
| La correction de l'égrenage de la DS dans `main` | Quand tu veux | Elle est dans `atelier` (`61a9ee5`) : `main` l'aura à la fusion, ou avant par un `cherry-pick` de ce seul commit |
| Le LFO stéréo (`lfo.stereo`) | Quand tu veux | Sans effet aujourd'hui : une source de modulation ne porte qu'une valeur, la même des deux côtés. Sa cellule est grisée et dit pourquoi (S29). Le faire demande un second bus et une fiche de plus ; sinon il est marqué « retiré », et la maquette perd une cellule |
| Le swing des notes égrenées | Quand tu veux | Sous certains swings, dont celui de la démo (51 %), les notes égrenées d'un pas impair partent trop tard après la première (2,88 impulsions au lieu de 2), sur la DS comme dans l'Atelier. Gardé tel quel des deux côtés : le corriger change un peu le jeu des projets existants |
| Capturer un accord joué à la main (S40) | Avant S40 | Un pas ne porte qu'une note : la capture garde la plus haute. En garder plusieurs demande un autre format de pas, donc une fiche de plus |
| Le kit de départ d'un projet neuf | Quand tu veux | Écrit par S29, tel que S23 le proposait : Kick « Rond », Caisse « Claire », Charley « 808 » (les sons de la DS, tels quels), Ouvert « Long », Clap « Salle », Tom « Peau », Perc « Bois », Ride « Cloche » ; Charley et Ouvert dans le même groupe d'étouffement. Il se change dans `mac/app/src/modele/kit.ts`. Un projet importé garde « DS 1 » à ses cinq fûts que la DS n'a pas |
| Six sons poussés qui ont à peine changé | À l'écoute | Basse acide, Basse FM, Contrebasse, Clavinet, 8 bits, Conga : leurs visées (hauteur, niveau, enveloppe de l'original) refusent presque tout ce qu'on y ajoute. Les pousser vraiment demande de lâcher une visée, à l'oreille |
| Des macros « Attaque » et « Lenteur », comme dans les maquettes | Quand tu veux | Impossible aujourd'hui : les enveloppes ne se modulent pas, le Gel non plus (`gel.geler`, `grains.geler`). Les rendre modulables est une fiche de plus dans le moteur ; en attendant, les sons d'usine nomment d'autres macros, et aucun ne se sert du Gel |
| Le limiteur du général, allumé par défaut | Quand tu veux | Il retarde tout de 4,3 ms (sur 5,5 à 6,9 ms dans le moteur pour une note du clavier). `general.limiteur` le coupe ; S41 mesurera ce qu'on peut y gagner |
| Un projet importé reste du côté DS | Quand tu veux | Choix de S14 : l'import traduit les sons mais ne passe aucune piste du côté Atelier ; DS \| ATELIER le fait, piste par piste. Une ligne suffit pour l'inverser |
| En EXT sans horloge reçue, « lire » joue au tempo du morceau | Quand tu veux | Choix de S40 ; sur la DS, la touche ne fait alors rien |
| Une règle de mesure qui cache un écart | Quand tu veux | Des quatre règles que la suite de S14 a ajoutées à la comparaison avec la console, trois sont justes. Celle qui ne compare pas sous le repliement de la console fait entrer deux sons au hasard dans les visées et ne laisse plus lire le +1,97 dB du Clavinet sur C5 : S35 propose d'en faire une raison nommée, pour que ces sons restent dits hors des visées. Aucune ne change le verdict d'un son d'usine |
| Une glisse qui monte n'arrive pas à sa note, sur la DS | Quand tu veux | Un arrondi de `rendre_voix` (`source/coeur/rendu.itcm.arm.c`) la laisse dessous : 5 centièmes à `P_GLISSE` 60, 13 à 80, 52 à 110. L'Atelier, en glisse « Expo », suit la console telle qu'elle est. Le corriger dans la DS change un peu le son des projets existants |
| Un canal d'écoute à part dans le moteur | Quand tu veux | Écouter un son de la sonothèque change le son de la piste elle-même, le temps de l'écoute : la queue d'un effet dont la sorte change se coupe, une piste de la DS passe du côté Atelier. Un canal à part est une fiche de plus dans le moteur |
| L'Exciteur creuse les bruits | À l'écoute | Trouvé par S31 : ses harmoniques impaires retranchent le son lui-même quand il est loin de sa crête (`effets/couleur/exciteur.cpp`) : jusqu'à 2,3 dB de moins sur un charley, au lieu de quelque chose en plus. Le corriger change les 52 sons poussés qui ont un Exciteur |
| Mesurer le niveau d'une variation dans l'app | Quand tu veux | Varier et Croiser prévoient le niveau au lieu de le mesurer. Parmi les sons neufs, une à deux variations sur cent sortent de ±3 LU, jusqu'à 8 : la visée « toutes » de la fiche S31 est manquée. Le moteur sait mesurer (`--intensites`), l'app ne le lui demande pas : un message de plus, donc une fiche |
| Le calcul de Varier bloque l'écran un instant | À l'essai | 0,2 s en moyenne, 0,4 au pire, 150 ms après le dernier changement du son de départ ; un clic pendant ce temps attend. S'il se sent, le calculer dans un fil à part (un Web Worker) est une fiche de plus. Une variation chargée s'appelle encore « Brume, modifié » dans l'en-tête, pas « variation 3 » |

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
- S41 et S42 sont lancées (le 23 décembre 2026). S42 a reçu le mot du pilote pour comparer chaque écran à sa maquette, une fois les suites de S26 et de S29 fusionnées. S46 est lancée aussi : elle part des essais de S42, donc la branche de S42 se fusionne avant la sienne ; si S41 et elle touchent le même fichier du moteur, les accorder avant de fusionner.
- La CI est allée jusqu'aux essais pour la première fois sur le push du 22 décembre 2026 : « moteur : 460 essais, 1 échec », un essai de l'onde qui comptait des passages par zéro et dépendait du bloc où le moteur la prenait. S41 l'a rendu sûr (`f6d7b98`, fusionné en avance) : relire le passage suivant, et lui renvoyer ce qui échouerait encore sur cette machine lente.
- `make -C mac cadence` après chaque vague d'écrans, quand rien d'autre ne tourne : pas refait depuis les quatre derniers écrans.
- Les essais du moteur prennent quatre minutes tels quels : si une fiche en ajoute beaucoup, lui demander `--court` pour ses mesures longues, ou un `BANC`.

- [x] S00
- [x] S01 · [x] S02 · [x] S03 · [x] S04
- [x] S05 · [x] S06 · [x] S07
- [x] S08 · [x] S10 · [x] S11 · [x] S12
- [x] S14 · [x] S13 · [x] S15 · [x] S20
- [x] S16 · [x] S17 · [x] S21 · [x] S22
- [x] S18 · [x] S23 · [x] S24 · [x] S19
- [x] S25 · [x] S27 · [x] S28 · [x] S40
- [x] S29 · [x] S30 · [x] S35
- [x] S26 · [x] S31 · [ ] S41
- [x] S32 · [x] S33 · [x] S34
- [ ] S42 · [ ] S46
- [ ] S44 · [ ] S43
- [ ] S45
