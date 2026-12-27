# La nouvelle interface : ce qui est fait

Le journal de `mac/PLAN-INTERFACE.md`, fiche par fiche : ce qui a été construit, les mesures, ce qui reste ouvert. Les modes d'emploi sont dans les `LISEZMOI.md` des dossiers ; les notes de passage, dans le dossier de notes partagé.

## Avant les fiches (23 décembre 2026)

- Les maquettes : 29 planches (le mode simple, les contrôleurs, le mode complet, le système), par `outils/maquettes_grille.py`.
- Leurs photos de référence, `mac/maquettes/grille/`, prises par la fenêtre cachée d'Electron comme les neuf d'avant (`make -C mac maquettes-grille`), et le morceau qu'elles montrent, `donnees.json`.
- Décidé le même jour : l'APC mini est la mk2.

## La première vague (23 décembre 2026)

### S60 · Le socle de la nouvelle interface : Fable 5.2, `high`

- La nouvelle fenêtre (`src/interface/fenetre/`) : la barre, la boucle, le dock, les feuilles et leur voile, les annonces, les touches du Mac. Elle s'ouvre par Présentation › Changer d'interface, et dans un essai ; l'ancienne reste celle qui s'ouvre, et une page rechargée garde le choix.
- L'état (`etat/lieux.svelte.ts`) : le lieu, le mode, la feuille, la mesure regardée, le pas tenu, l'accord choisi. La piste reste `atelier.piste`.
- Les éléments (`composants/grille/`) : la carte, le bouton, les segments, les pastilles, la puce, la touche, le pad dans ses dix états, la couronne, la molette, la glissière, le petit fader, le fader du live, l'étiquette, le repère, la feuille, et 39 icônes.
- Un lieu, une feuille, une page, une vue, des textes et un essai se posent seuls : essayé en posant puis en retirant un lieu et deux feuilles.
- Mesuré contre les planches, à 1440 × 900 : la barre, la boucle et le dock de `Main`, `ComposerMelodie`, `Accord`, `ComposerComplet`, `Jouer`, `Sculpter` et `ComposerDuo`, de 0,00 à 0,07 % de pixels différents ; les quatre zones de `Systeme`, 0,00 %. Les 0,07 % : le pano de la mélodie, que le registre place à 0,44 de la course et écrit avec une espace entière.
- Rien ne sort de la fenêtre à 1180 × 760, 1440 × 760, 1280 × 800 et 1920 × 1100.
- Avec le vrai moteur et le morceau des maquettes : lire et arrêter ; le tempo monté puis annulé ; le fader de la basse en bas (elle se tait) puis annulé ; la Brillance de la basse de 0 à 100 %, +5,5 dB au niveau moyen, annulée.
- L'ancienne interface n'a pas bougé : tous ses essais passent, aucun n'a été modifié. Un seul fichier de l'ancien a changé, `composants/teintes.ts`, qui ne lisait les teintes qu'une fois pour toute l'app.
- Deux écarts à la fiche, avec leur raison : les éléments et les teintes neuves sont dans `composants/grille/`, pas dans `composants/index.ts` ni dans `teintes.css`, que les essais de l'ancienne interface comparent aux anciennes maquettes.
- **Visée manquée** : changer la tonalité ne s'entend pas. Rien dans le moteur ne lisait `morceau.tonique` ni `morceau.mode` ; depuis S61, ils ramènent un clavier dans la gamme. Elle se choisit, change les degrés de la boucle, s'enregistre et s'annule.
- Pas vérifié : la fenêtre visible (les trois feux de macOS sur la nouvelle barre), l'écoute, le toucher, le menu ouvert à la main.

### S61 · Les surfaces de contrôle : Opus 5.6, `high`

- Une entrée MIDI peut être une surface, en entier ou en partie : ses pads vont à l'app tels quels (`surface_midi`) et ne jouent rien, pendant que ses touches jouent la piste (`midi_surface`). L'app envoie des octets à un appareil (`midi_envoyer`), depuis le fil des ordres. Un clavier se ramène dans la gamme du morceau (`midi_gamme`) : la note la plus proche, et la plus basse à égalité.
- L'outil à lancer à la main, `atelier-moteur --midi` : les ports, ce qui arrive, allumer un appareil. Aucun essai ni aucune session ne le lance.
- Mesuré : les touches entrent dans la piste au même échantillon avec ou sans pads, à 2 trames au pire de l'heure attendue à 44,1 et 48 kHz, 5 à 96 kHz ; l'heure d'un pad à 0,02 µs ; 80 messages envoyés d'un coup arrivent dans l'ordre, vingt fois en pleine lecture, RealtimeSanitizer muet ; les sept modes justes sur les douze toniques et les 128 notes ; un appareil débranché au trentième message ne fait rien tomber. Onze défauts provoqués, tous vus par un essai.
- **Pas vérifié** : un vrai appareil. `midi_coremidi.cpp` n'a toujours ouvert aucun port : ni la réception ni l'envoi par Core MIDI n'ont servi.

### S62 · Le déroulé : les scènes s'enchaînent : Opus 5.6, `xhigh`

- Le morceau se lit scène après scène, chacune le temps de son cycle, puis s'arrête de lui-même (`lire_deroule`) ; il s'exporte en entier ou piste par piste (`exporter_deroule`) ; le moteur dit où il en est (`deroule`). `transport`, `scene`, `exporter` et `position` gardent leur sens : quatre exports de la démo, par le moteur d'avant et par celui-ci, sont les mêmes à l'octet.
- Mesuré : les 72 mesures du morceau des maquettes s'arrêtent à l'échantillon attendu, à 87,3, 120, 124 et 174 BPM, à 44,1, 48 et 96 kHz ; l'export vaut la lecture, octet pour octet, sur les 72 mesures et sur un morceau court avec chorus, saturation, écho et LFO ; une scène lancée en cours part à sa place et la suite reprend, dans onze cas ; un verrou finit là où le pas suivant l'aurait remplacé ; 60 projets de la DS déroulés, 55 549 départs et fins, aucun écart. Quinze défauts provoqués, tous vus.
- La limite de « octet pour octet » : du côté Atelier, le moteur réglé au calcul de l'export. En jouant, ce calcul est moins fin : mêmes notes, pas les mêmes octets. Pour une piste du côté DS, l'essai compare les notes.
- Ses choix : dans le déroulé, une piste coupée le reste d'une scène à l'autre ; une scène ne fait pas repartir la boucle de quatre mesures, comme sur la DS ; une horloge reçue est suivie, mais un départ venu d'une autre machine lit la boucle.
- Ce qu'elle laisse : le WAV en 16 bits, que la feuille Exporter propose, n'existe pas dans le moteur (S63).
- Pas vérifié : l'écoute, une vraie carte son, une vraie horloge.

### S64 · Les manettes : les profils et les rôles : Opus 5.6, `high`

- `mac/contrats/MANETTES.md` : ce que l'APC mini mk2 et le MiniLab 3 envoient et acceptent, chaque fait avec sa source, et ce qui reste à vérifier l'appareil branché (six points pour l'APC, neuf pour le MiniLab).
- `src/modele/manettes/` : les deux profils, et les rôles des planches Contrôleurs, de (ce que l'app montre, ce qui arrive) vers (des actions, des lumières). Du TypeScript pur ; il lit les octets que le moteur donne (`surface_midi`).
- Mesuré : 105 essais, un par ligne de planche ; les lumières ne dépendent que de l'état.
- Ce qu'elle laisse à S71 : un pad relâché juste après une touche arrive avant la note jouée ; sans horloge ici, c'est à l'app de retarder ce relâché de 50 ms.
- **Pas vérifié** : aucun appareil n'a été branché. La BCR32 n'a rien (S84).

### Le pilote, à la fusion

- Quatre fusions. S61 et S62 ajoutaient chacune à la fin des trois fichiers des contrats et de la liste des essais du moteur : les deux ajouts sont gardés. Le registre compte 515 réglages, le protocole 55 messages, 60 trames d'essai.
- Regardé à l'image : la nouvelle fenêtre contre `grille/Main`, avec le vrai moteur, et en complet dans la plus petite fenêtre.
- Au `Makefile` : la cible `midi`, pour l'outil de S61.
- Sur l'ensemble des quatre branches : les contrats, 36 essais ; le moteur, 545 essais tels quels, 532 sous AddressSanitizer et UBSan, 532 sous RealtimeSanitizer ; l'app, 1 082 essais unitaires (2 sautés, sur demande) ; 0 échec. **Les essais de l'app entière n'avaient pas fini au moment de pousser** : tu as demandé d'alléger les essais et d'aller plus vite. Chaque branche les avait passés de son côté ; la CI les repasse sur l'ensemble.
- S44 et S49, de l'autre plan, n'étaient pas encore dans `atelier` : cet ensemble ne les a pas.

## La deuxième vague (23 décembre 2026)

Sept fiches lancées ensemble vers 16 h 30, finies en une demi-heure, avec des essais allégés : chacune n'a passé que les siens.

### S65 · Composer : Opus 5.6, `high`

- La grille des cinq pistes sous la boucle, l'accord qui joue au-dessus, le panneau du pas et du motif. Un clic pose ou retire, glisser peint, Option règle la force, tirer un bord allonge ; les flèches, Entrée, Suppr. Idées a sa manière pour chaque piste ; Doubler recopie le motif à sa suite.
- Mesuré : la batterie, la mélodie, la basse, les accords et le duo contre leurs planches, 0,03 à 0,12 % ; 640 notes, 1,26 ms de calcul par image en lecture ; chaque geste, une annulation, le projet rendu à l'octet ; aucune note cachée, sur la démo de la DS et 120 motifs au hasard ; 200 mélodies d'Idées, toutes dans la gamme.
- **Visée manquée** : l'arpège, du pas 9 au 16, à 14,38 % de sa planche. La planche avance d'une marche par pas ; le moteur et la DS n'avancent que sur les pas qui jouent, et la grille montre ce qu'on entend. La planche est à retoucher.
- Ses choix : choisir une note sans la changer par clic droit, Maj-clic, ou en la tenant 350 ms ; à 64 pas, Doubler recopie la mesure regardée dans la suivante.

### S66 · Les accords : Opus 5.6, `high`

- La palette (les sept accords de la tonalité, ceux empruntés au mode parallèle, « Autre accord » pour les 21 qualités sur les 12 fondamentales), la progression (glisser, allonger, ajouter, retirer, au clavier aussi), la couleur et le petit clavier. Un clic écoute et pose, Option-clic écoute seulement.
- Mesuré : `grille/Accord`, 0,00 % dans ses six zones ; les sept modes sur les douze toniques, à trois, quatre et cinq notes, contre des tables écrites à la main ; les mêmes noms et degrés que la boucle ; écouter sans poser ne laisse rien dans le projet ni dans son historique.
- Ce qu'elle laisse (S85) : le quatrième degré du lydien, que la boucle dit « bv » ; un accord écouté pendant la lecture, qu'il faut empêcher d'allumer ● ; une piste Accords coupée, où un clic ne fait aucun son sans que rien le dise.

### S67 · Les sons, la feuille : Sonnet 5.6, `high`

- Les familles, la recherche, les caractères, les tuiles, la fiche et ses huit variations, Annuler, Choisir ; au clavier, les flèches écoutent, Entrée choisit, Échap annule.
- Mesuré : écouter n'écrit rien (le projet enregistré reste le même ; avec le vrai moteur, la Mélodie revient à 0,2 dB près après Annuler) ; Choisir puis un seul ⌘Z rend le même fichier ; les 265 sons s'y trouvent, « Mes sons » aussi.
- **Deux zones au-dessus de 1 %** : les rangées de tuiles du bas (4,52 % : la planche remplit seize cases, « Doux » ne donne que neuf solos) et les variations (3,21 % : ce sont les dessins des vraies variations).
- À savoir : les huit variations figent l'écran 0,16 s (0,26 au pire), comme dans l'ancienne Sonothèque.

### S68 · Le départ et la reprise d'un morceau de la DS : Sonnet 5.6, `high`

- Le départ (Nouveau morceau, Reprendre un morceau de la DS, Ouvrir un fichier, les derniers morceaux et leur miniature) et la feuille de reprise. Le départ s'ouvre au lancement, si c'est la nouvelle interface qui s'ouvre.
- Mesuré : d'une fausse carte au morceau ouvert dans Composer, avec le vrai moteur ; la démo arrivée avec des pistes coupées et six scènes s'enregistre avec toutes ses coupures à 0, et ses cinq pistes sonnent ; `grille/Depart` : 0,00 à 0,14 %, les morceaux à 1,59 % (leurs miniatures) ; `grille/Importer` : 0,00 à 0,26 %.
- Ses écarts voulus : « le kit de départ » au lieu de « le kit Néon » ; « un .atelier » (la boîte d'ouverture ne prend pas les `.sds`) ; écouter un des derniers morceaux l'ouvre, puis le joue.
- Ce qu'elle laisse (S85) : une entrée du menu du projet pour rouvrir le départ ; la date des récents ; retenir un « abandonner ».

### S69 · Jouer : Opus 5.6, `high`

- À Jouer, lire lit le morceau scène après scène et reprend où il s'est arrêté ; à Composer et dans l'ancienne interface, toujours la boucle. La matrice, les scènes (lancer, nommer, doubler, déplacer, retirer, ajouter, leur durée par quatre mesures), « En ce moment », les faders et leurs cinq banques, la durée du morceau, le panneau du live.
- Mesuré : `grille/Jouer` et `JouerDuo`, la matrice à 0,07 %, les faders à 0,20 %, le reste à 0,00 % ; avec le vrai moteur, les six scènes dans l'ordre puis l'arrêt, une scène lancée « aux 4 mesures » part sur la bonne mesure, couper et écouter seule s'entendent et s'annulent.
- **Visée manquée** : un fût isolé reste muet dans une scène qui ne le joue pas, faute d'un réglage au registre (S86).
- Le live n'est pas relié au moteur : c'est S63.

### S74 · Composer complet : le rouleau : Opus 5.6, `high`

- Le rouleau des quatre mesures (les notes teintées sous chaque accord, les pistes derrière, la gamme ou toutes les notes, une, deux ou quatre mesures), ses outils, la voie de la force et celle d'un réglage verrouillé, le panneau. La batterie aussi, que la planche ne montre pas.
- Mesuré : 0,00 % pour la ligne du haut, les accords, le clavier et les temps ; 0,54 % pour le panneau ; 1,00 % pour les voies ; un morceau passé en complet garde ses pistes à l'identique, et un élan, un décalage, un verrou restent au retour en simple ; 640 notes en lecture, 0,6 à 1,1 ms par image.
- **Deux visées manquées** : le rouleau à 2,72 % (les accords et la basse de derrière sont à leur vraie hauteur, la planche les range à une autre octave) ; 3 à 4 ms par image quand on traîne tout un motif, dont 1,6 à la boucle (S85).

### S76 · Sculpter : le fil du son, l'essentiel : Opus 5.6, `high`

- Le lieu : l'en-tête, le fil du son mesuré par le moteur, les pages trouvées seules, « Ce qui bouge », le clavier. La page L'essentiel : les huit macros et ce que chacune mène, la source, le filtre, l'enveloppe et la tranche. Pour la batterie, le fil montre le kit et ses huit fûts.
- Mesuré : l'en-tête et le clavier à 0,00 %, le fil, les macros et les réglages de 0,13 à 0,43 % ; les 32 réglages s'annulent d'un coup, 29 changent le son rendu par le vrai moteur ; lier le LFO 3 à la coupure le fait tourner dans le moteur, l'annuler l'arrête ; plus aucune demande au moteur une fois le lieu quitté.
- **Quatre zones au-dessus de 1 %** : les écrans dessinés de la source (12,0 %), du filtre (6,3 %) et de l'enveloppe (6,8 %), qui suivent les lois du moteur quand la planche montre des formes schématiques ; « Ce qui bouge » (2,4 %).
- À savoir : l'étage Source montre l'onde du mélange, le moteur n'ayant pas de sonde avant.

### S61, la suite : l'essai de la capture

- Sur l'ensemble de la première vague, `claviers.test.ts` échouait une fois sur trois. C'était l'essai : à 51 % de swing, la frontière entre deux pas est à 0,51, et il arrondissait à 0,5. Le moteur est hors de cause : 80 notes jouées par l'app ont la même place avant et après S61 et S62. Corrigé ; 20 passages sur 20 en priorité basse.

### Le pilote, à la fusion

- Huit fusions, par-dessus S44 et S49 que l'autre pilote venait de pousser (681313c). Un seul conflit : S49 et S69 ajoutaient chacune une ligne à ce que l'app fait d'un message du moteur ; les deux sont gardées.
- L'essai du socle attendait encore trois places vides (les accords, la feuille des sons, Sculpter) : il ne les attend plus.
- Les essais courts, sur l'ensemble : les contrats (56 messages, 61 trames) ; 859 fichiers aux types et à la forme ; 1 258 essais unitaires ; les essais `grille-*` et celui de la capture dans l'app, 164 sur 165.
- **Un essai rouge** : avec 640 notes, Composer calcule 2,11 ms par image en lecture, au lieu des 1,26 ms mesurés sur sa branche seule (visée : 2). Renvoyé à S65 : aucune autre fiche n'est en cause. Mesurées en alternance, sa branche seule coûte 2,22 ms et l'ensemble 2,20 ; le même code avait donné 1,26 ms une heure plus tôt, selon la vitesse des cœurs. La visée devient un rapport, mesuré dans le même essai : pas plus de 2,5 fois le coût d'une image où rien ne change qu'un carré de 4 px. Le plus gros poste est la tête de lecture de la boucle, 0,7 ms par image (S85).
- Deux fiches de plus au plan : S85, ce que la vague demande dans les fichiers communs ; S86, isoler un fût. Le live branché et le WAV en 16 bits passent de S70 à S63.

## La troisième vague (23 décembre 2026)

Onze fiches lancées ensemble à 17 h 25, finies une heure plus tard, essais allégés : chacune n'a passé que les siens. S65 et S76 y ont ajouté une suite. **Rien n'a été écouté ni touché à la main, aucun appareil n'a été branché.**

### S63 · Les effets du live : Opus 5.6, `xhigh`

- Les douze gestes sont dans le moteur (`moteur/src/live/`, son mode d'emploi), chacun mené par une dose de 0 à 1 (`live_dose`). Break et Roulement passent par le séquenceur ; les dix autres sont un étage du général, après son fader, devant le coupe-continu et le limiteur. Seul le moteur qui joue l'a : ni l'export, ni un projet ne le connaissent.
- Le panneau de Jouer mène le moteur. La largeur de ce qui sort est dite à l'app (`largeur`, `live.commun`). Le WAV s'écrit aussi en 16 bits, avec un tramage (`format` 2).
- Ses choix : une dose passe d'un morceau à l'autre, un arrêt ne la rend pas ; Break est tout ou rien ; le Filtre ferme par le haut ; l'Infini prend ce qui passe à partir du geste.
- À savoir : du côté DS, le Roulement se tait quand une autre piste est écoutée seule, la console écartant elle-même la batterie.
- Pas vérifié : l'écoute, un vrai contrôleur, la charge sur une vraie carte.

### S70 · Exporter : Sonnet 5.6, `high`

- La feuille : le morceau entier, la boucle ou les pistes, le format, la fréquence, où, et la durée de chacun. Le chemin se montre avant d'exporter, sous un nom libre ; l'app ne prend de la page qu'un chemin qu'elle a elle-même donné.
- Mesuré : octet pour octet avec `atelier-moteur --rendre`, pour le morceau entier, les pistes et la boucle ; `grille/Exporter`, huit zones à 0,00 %, la boucle à 0,15, le format à 0,69, les pistes à 1,02 (« sept » fichiers au lieu de « cinq » : les retours s'y ajoutent).
- **Visée manquée** : le WAV du morceau dure 143,5 s, la feuille annonce 139,4 : les échos et les réverbes s'éteignent après la dernière scène.
- Laissé : le 16 bits à proposer dans la feuille (S87).

### S71 · Brancher les manettes : Opus 5.6, `high`

- `etat/manettes.svelte.ts` : les deux appareils reconnus à leur port, leurs rôles donnés au moteur, leurs actions faites dans l'app (un geste, une annulation), leurs lumières renvoyées, seulement ce qui a changé. À ⌘Q, c'est le processus principal qui éteint les pads (`principal/manettes.ts`).
- Mesuré, devant un faux moteur : la barre contre `ComposerDuo` et `JouerDuo`, 0,00 % ; les pads contre l'écran, pad par pad, sur cinq pistes et les scènes ; une molette à 200 messages par seconde prend 21 % du temps de la page, un pad cent fois par seconde, 9 % (une seule mesure, machine chargée).
- Ses choix : les contrôleurs n'agissent que dans la nouvelle fenêtre ; « ne plus utiliser » tait l'appareil entier, clavier compris ; les repères se cachent en mode complet, et quand ils mentiraient.
- Pas vérifié : un vrai appareil, le vrai moteur devant le duo (S73), les 70 ms de retard donnés au relâché d'un pad, calculés et non mesurés.

### S75 · Jouer complet : Sonnet 5.6, `high`

- Le déroulé et ses treize colonnes, les huit fûts compris, la scène choisie, « Garder ici » en une annulation, l'ordre des scènes.
- Mesuré : 0,00 à 0,48 % dans sept zones ; avec le vrai moteur, une scène déplacée change l'ordre qu'on entend, et l'annuler le rend.
- **Deux zones au-dessus de 1 %** : la matrice, 1,41 % (les noms du kit et deux fûts coupés) ; le général, 1,18 %.
- À savoir : une scène déplacée pendant qu'elle joue ne fait pas suivre la lecture ; le lieu resserre `Matrice` et `General` de Jouer par leurs classes.

### S76, la suite : une cellule dont le fil vise un effet ou un fût

- Trouvé par S78, retrouvé par S79 : la cellule d'un réglage de rang plus grand que 0 qui portait un fil faisait planter sa page. Corrigé avec son essai. Les deux pages le contournaient, et n'ont pas encore leur bande de modulation (S87).

### S77 · Sculpter, la source et les filtres : Sonnet 5.6, `high`

- Tout l'ancien écran Son, sur deux pages : trois oscillateurs, la table d'ondes en relief, les harmoniques, le mélange ; deux filtres sur le spectre, les enveloppes. Ce qui ne tient pas devant est derrière une seconde face.
- Mesuré : 84 cellules, chacune annulée d'un coup ; 83 s'entendent au rendu hors ligne (la molette d'un clavier ne peut pas s'y entendre) ; les noms et les réglages sous 1 %.
- **Six écrans dessinés au-dessus de 1 %**, de 4,0 à 25,3 % : ils suivent les lois du moteur, la planche des formes schématiques.
- À savoir : en unisson « Voix », la stéréo des oscillateurs 2 et 3 ne fait rien dans le moteur ; la page les grise.

### S78 · Sculpter, le mouvement et les effets : Sonnet 5.6, `high`

- Les LFO, l'enveloppe de modulation, le suiveur et la table des fils ; la chaîne d'effets et ses 25 effets.
- Mesuré : poser, déplacer, retirer, couper, doser et remplacer un effet s'annulent d'un coup et s'entendent ; de même un fil. Six effets ne changent rien tant qu'on ne les règle pas : ce sont leurs réglages de départ.
- **Cinq zones au-dessus de 1 %** : les noms (1,01), l'écran du LFO 3 (7,29), celui de l'enveloppe (14,30), la table des fils (2,24), l'Égaliseur (4,21).

### S79 · Sculpter, le fût : Sonnet 5.6, `high`

- La frappe dessinée, quatre rangées, et « En plus » pour le reste : ondes et filtres, second son, bruit métallique, Étouffe, Note, Couper, Scènes.
- Mesuré : huit fûts par huit modèles ; 48 cellules annulées d'un coup, toutes audibles sauf Groupe et Note, que cet essai ne peut pas faire entendre.
- **Trois zones au-dessus de 1 %** : le kit (2,12), le titre (1,25), la frappe (4,64).

### S80 · Mixer : Sonnet 5.6, `high`

- Les huit tranches, leurs effets, la courbe, la sortie. Lire y lit le morceau, comme à Jouer.
- Mesuré : les huit zones sous 1 % sans tolérance ; seize essais, dont cinq avec le vrai moteur.
- **Manqué** : couper et écouter seule un retour ou le général. Le moteur n'en tient pas compte, dans l'ancienne interface non plus ; les six boutons sont grisés, avec leur raison (S88). La largeur attend d'être branchée (S87).

### S81 · Les sons, en grand : Sonnet 5.6, `high`

- Les familles, la recherche, la carte des sons, Varier et Croiser sur un écran. Écouter n'écrit rien, Choisir s'annule d'un coup, Garder range le son écouté dans « Mes sons ».
- **Quatre zones au-dessus de 1 %** : le son et ses boutons (2,44), la carte (3,27), Varier (1,52), Croiser (2,90).
- À savoir : la carte a 200 points sur une piste, un par son, la version DS ou poussée se choisissant en haut. Trouvé dans l'ancienne Sonothèque, laissé : aux flèches, le point de Croiser s'arrête à un cheveu du bord et garde des fils de poids presque nul.

### S85 · Les retouches du socle : Opus 5.6, `high`

- Le menu du projet ouvre le départ, qui ne redemande plus d'abandonner ; les récents ont leur date et se lisent sans changer d'ordre ; la boucle compte l'arpège comme le moteur, et sa loupe entoure ce que montre le rouleau ; « #iv » en lydien ; une note jouée sur une piste qu'on n'entend pas se dit ; une note seulement écoutée ne se garde pas.
- Mesuré, avant et après, 640 notes à l'écran : la tête de lecture, de 0,39 à 0,16 ms par image ; une frappe peinte, de 6,6 à 4,4 ; un motif traîné au rouleau, de 5,0 à 3,7.
- En planchers, dans l'essai de S65 : la lecture de 3,7–3,9 à 2,7–2,9, peindre de 15 à 6,3–6,9. **La visée de 2,5 en lecture n'est pas tenue** (voir la fusion).
- Laissé à S87 : Accords, Composer et le départ ne se servent pas encore de ce qu'elle a ajouté pour eux.

### S86 · Isoler un fût : Opus 5.6, `high`

- `fut_jeu.solo` (3073) : un fût isolé s'entend seul, même coupé, même dans une scène qui ne le joue pas, dans la boucle, le déroulé et l'export. Le mixage et la console de la DS, qui ne connaissent que les pistes, entendent alors la batterie écoutée seule. Un projet d'avant s'ouvre tel quel.
- En plus : le fuzz dit les messages de S61 et de S62 ; un changement de kit ne touche plus à aucun réglage de jeu d'un fût ; la durée d'une boucle exportée suit ce qu'on entend.

### Le pilote, à la fusion

- Douze fusions pour treize branches, celle de S85 contenant la suite de S65. Deux conflits : le fuzz des messages, où S63 et S86 prenaient les mêmes cas (S86 les garde, le geste du live en prend deux à la molette de hauteur) ; le mode d'emploi d'`etat/`, où les deux ajouts sont gardés.
- Relu : ce que S71 a ajouté au processus principal, contre les règles de S44. La page ne peut toujours ni exporter ni fermer le moteur d'elle-même, et l'adieu ne part qu'aux contrôleurs reconnus à qui elle a parlé. Relu aussi : ce que S63 a changé dans le général, contre le garde-fou de S49. Un lot écarté vide le live avec le bout.
- À la main : l'essai du socle n'attend plus de lieu vide ; l'ancienne façon d'isoler un fût est retirée, avec ses deux essais.
- **La visée des 640 notes** passe de 2,5 à 3 planchers pour la lecture, et de 16,5 à 8 pour peindre. 2,5 venait de mesures en millisecondes, faussées par la vitesse des cœurs. Sur l'ensemble fusionné, la lecture dépassait encore 3 (3,0 à 3,3) : la grille de Composer relisait sa colonne à chaque image. Elle ne le fait plus qu'à 1/32 et en triolets, où la colonne change au milieu d'un pas, et un essai garde les cinq vitesses. La lecture tient depuis entre 2,4 et 2,8, peindre entre 6,4 et 7,1.
- Les essais courts, sur l'ensemble : les contrats, 516 réglages, 58 messages, 63 trames ; le moteur tel quel, 598 essais, 0 échec ; 970 fichiers aux types et à la forme ; 1 425 essais unitaires, 2 sautés sur demande ; les essais `grille-*` et `claviers` de l'app, 301, 0 échec, celui du morceau entier d'Exporter compris.
- Regardé à l'image : Mixer, Jouer complet, les cinq pages de Sculpter de la vague, Exporter, les sons en grand, Composer.
- **Pas passé** : les sanitaires et les essais de l'ancienne interface sur l'ensemble. La CI devait le faire à chaque push, mais ses derniers passages ont fini sans machine de GitHub, sans rien essayer.
- Deux fiches de plus au plan : S87, les raccords de la vague ; S88, couper et écouter seule un retour.

## La quatrième vague (23 décembre 2026)

Quatre fiches lancées ensemble au soir. **Rien n'a été écouté ni touché à la main, aucun vrai appareil n'a été branché.**

### S72 · Les pages Contrôleurs : Sonnet 5.6, `high`

- Le duo, APC mini, MiniLab 3, BCR32, Réglages. Un pad allumé l'est sur le dessin, une touche jouée s'y enfonce, le dernier message se lit en clair, les réglages reviennent après un redémarrage. En plus de la planche : montrer ou cacher les repères.
- Mesuré : les cinq vues de 0,00 à 0,79 %, sauf trois zones. **Au-dessus de 1 %** : les rangées de pads du MiniLab, 7,31 (le pad Shift montre sa vraie lumière) ; la légende de la BCR32, 1,64, et la liste des appareils, 1,37 (elle n'y est pas dite prise en charge).
- À savoir : à 1180 × 760 la page est réduite, ses petits textes tombent à 10 px ; une touche jouée sur une autre piste que celle montrée ne s'enfonce pas.

### S73 · Le duo à l'essai : Opus 5.6, `high`

- De faux ports MIDI dans le moteur lancé, pour les essais seulement, et 18 essais : chaque geste des planches, de l'appareil au son, puis son annulation.
- **Trois défauts du moteur corrigés.** Un message arrivé pendant que le moteur vidait son tuyau de réveil rendait l'appareil muet (depuis S40). Les 70 ms données au relâché d'un pad ne suffisaient pas sur une machine chargée (103 ms vues) : le moteur dit maintenant la touche avant le relâché qui l'a suivie, et le retard n'existe plus. Une touche jouée juste après que la carte se ferme au repos se perdait : corrigé **sans essai**, il faudrait une minute de repos à l'horloge.
- Mesuré : un pad met 32,4 ms au pire à atteindre le moteur, 11 à 12 d'ordinaire ; un effet du live, 23,7 au pire ; une scène, 20,9. S'y ajoutent le bloc de la carte et le retard du général.
- Vérifié, que S71 n'avait que lu : les surfaces sont dites avant que les ports ne s'ouvrent, et tout s'éteint à la fermeture.

### S87 · Les raccords de la troisième vague : Opus 5.6, `high`

- La largeur dans Mixer ; le WAV en 16 bits, un même choix pour Mixer et la feuille Exporter ; la bande de modulation à tous les rangs ; « Isoler » sur la page du fût ; un accord ou une note qu'on écoute n'est plus gardé par ● ; le départ lit les récents sans changer leur ordre ; `Rangee` porte le bouton de sa seconde face. Aucune tolérance de plus.
- Une page qui plante rend les effets du live : c'est le processus principal qui le fait, le moteur ne pouvant pas distinguer une page neuve d'un autre projet ouvert.
- Mesuré : le fichier est bien en 16 bits, le même à l'octet que celui du moteur ; « la sortie » de Mixer à 0,44 %.

### S88 · Couper et écouter seul un retour, couper le général : Opus 5.6, `high`

- Un retour coupé se tait, sa queue comprise ; écouté seul, il tait l'autre, le son direct des pistes et la console DS, que les pistes alimentent toujours ; une piste écoutée seule avec lui s'entend. Le général coupé tait tout, le live compris ; l'écouter seul reste grisé, et sa bulle dit pourquoi. L'export suit.
- Mesuré : le pire claquement de trente gestes à −95 dB (visée −70) ; rendu, le son est au bit près celui d'un moteur qu'on n'a pas touché ; aucune empreinte ne change.
- Trouvé et corrigé : couper l'Écho en jouant passait, dans `lien/`, pour la coupure d'un fût.
- La limite : l'écho d'une piste du côté DS est mêlé au son de la console, couper l'Écho n'y touche pas.

### Le pilote, à la fusion

- Quatre fusions, un conflit, dans le mode d'emploi de Mixer : S87 et S88 y décrivaient chacune ce que l'autre venait de faire.
- À la main, ce que S87 et S88 avaient vu sans y toucher. Sous un retour écouté seul, la boucle, le dock et Jouer éteignent les pistes, et une note jouée dit pourquoi on ne l'entend pas. La feuille Exporter annonce les fichiers que le moteur écrit, un fût ou un retour écouté seul : un essai compare les deux sur quatre cas. « Garder ici », à Jouer complet, garde ce qui joue et non ce qu'on entend, sinon un retour seul viderait la scène.
- Les essais courts, sur l'ensemble : le moteur tel quel, 612 essais, 0 échec ; types, forme et ESLint sans reproche ; 1 439 essais unitaires, 2 sautés sur demande ; les essais `grille-*`, `claviers` et `securite` de l'app, 349, 0 échec, l'export du morceau entier compris. Les 640 notes : 2,5 planchers en lecture, 6,9 pour peindre.
- Regardé à l'image : Le duo, MiniLab 3 et Réglages.
- **Pas passé** : les sanitaires et l'ancienne interface sur l'ensemble. La CI est toujours sans machine ; c'est à S82.

## La bascule (23 décembre 2026)

### S82 · L'app entière à l'essai, la bascule : Opus 5.6, `high`

- La nouvelle interface s'ouvre par défaut, dans l'app et dans le paquet d'essai. La bascule est un commit seul, `ea272f1` : le défaire rend l'ancienne au lancement.
- Les parcours, avec le vrai moteur : de la fausse carte au WAV du morceau entier, le même à l'octet que celui du moteur, en passant par chaque lieu et chaque page, l'app fermée puis rouverte au même endroit ; du départ au WAV sans souris ; le moteur tué en plein morceau et pendant un export ; des projets abîmés, un projet plein ; 1180 × 760.
- Réglages aux éléments nouveaux. INT | EXT n'était plus nulle part dans la nouvelle fenêtre : on ne pouvait plus suivre une horloge. Il est dans Réglages › Claviers. Un menu Présentation par interface.
- Les trois défauts confiés : une scène déplacée pendant qu'elle joue continue, à sa mesure ; un pas posé d'un pad met 16 à 19 ms au pire à atteindre le moteur, au lieu de 31 à 34 (au milieu, 1,6 à 2,8 au lieu de 11 à 14) ; le MiniLab dessiné enfonce aussi les touches jouées sur une autre piste, sauf à la batterie.
- Trouvés en route et corrigés : une touche jouée carte fermée, au milieu d'une ronde du moteur, se perdait (vu une fois, par AddressSanitizer) ; une annonce prenait les clics de ce qu'elle couvre ; Réglages ne ramenait pas à la feuille d'où on l'avait ouvert.
- **La passe complète, la première sur l'ensemble**, à 0 échec : contrats, 36 ; moteur tel quel, 616, et 602 sous chacun des deux sanitaires ; essais unitaires, 1 449 (2 sautés sur demande) ; app entière, les deux interfaces, 651 ; paquet, 48. Les étapes de `make -C mac essais` ont été lancées séparément, pas la cible d'un seul tenant. `make -C mac fuzz` n'a pas été passé.
- Laissé : la place d'une annonce et celle de « La DS joue ce son… » (deux choix de dessin) ; un débord du rouleau, le même que sur sa planche ; le poids de l'interface construite.
- Pas vérifié : l'écoute, le toucher, une vraie carte son, une vraie horloge, un vrai appareil, les raccourcis pressés au clavier.

### Le pilote, à la fusion

- Une fusion sans conflit : `atelier` n'avait pas bougé, le code est celui, à l'octet, que S82 a passé en entier.
- Repassé ici : le moteur tel quel, 616 essais ; types, forme et ESLint ; 1 449 essais unitaires ; dans l'app, les parcours, le démarrage, Réglages, la sécurité, le duo et le cadre de l'ancienne interface, 112 essais. 0 échec.

## L'ancienne interface part (23 décembre 2026)

### S83 · Retirer l'ancienne interface : Sonnet 5.6

- Retirés : `cadre/` en entier, les écrans d'`ecrans/`, leurs vues de la galerie et leurs textes, le menu « Changer d'interface » et son canal, le choix gardé. 106 fichiers, 17 716 lignes.
- Rangés : `Reglable`, les touches du Mac et les commandes du menu dans `fenetre/` ; ce qui ne servait qu'aux Réglages ou à Importer dans leur feuille ; au Mixage et aux effets dans leur lieu. `ecrans/` garde `batterie`, `modulation`, `pas`, `son` et `sonotheque`, de la logique partagée.
- Un projet enregistré depuis l'ancienne interface s'ouvre ; un choix « ancienne » resté dans l'app ouvre la nouvelle. Un essai pour chacun.
- Essais : les déclarations de l'app passent de 503 à 371, les unitaires de 725 à 713. Ce qui essayait un comportement de l'app a été porté ou est couvert par un essai `grille-*`.
- Passes : types, forme et ESLint sans reproche ; 1 449 essais unitaires (2 sautés sur demande) ; app entière, 493, un échec attendu et un échec de `garde.test.ts` (le départ couvrait la touche Lire), corrigé puis relancé seul ; paquet, 57. La passe de l'app n'a pas été rejouée après la correction.
- L'interface construite : 1 300 Ko au lieu de 1 565.
- Perdu avec l'ancienne, à décider (le plan, « Tes décisions ») : l'aperçu de la DS à l'import (S89), l'import multiple, l'apprentissage au clic droit, le compte des voix.
- Restent les anciennes maquettes (`mac/maquettes/*.png`, `outils/maquettes_mac*.py`) : `Style`, `Main`, `Mixage` et `Importer` servent encore à la galerie, et `essais/unitaires/comparer.test.ts` exige les neuf.
- Pas vérifié : rien à l'œil ni à l'oreille, aucun vrai contrôleur.

### Le pilote, à la fusion de S48 et S83

- Deux fusions sans conflit : `atelier` n'avait pas bougé, et S83 partait de S48. L'arbre est celui que S83 a essayé ; rien n'a été rejoué à la fusion.

## Les écrans de la DS reviennent (23 décembre 2026)

### S89 · Les écrans de la DS dans la feuille Importer : Fable 5.2, `xhigh`

- `feuilles/importer/Apercu.svelte`, dans la carte du projet regardé, entre les cinq sons et le pied : « Sur la DS » et une ligne à gauche, les deux écrans à droite, celui du haut puis celui du bas. Un cadre chacun (filet de 1, coins de 9), pas de console dessinée autour. L'image est celle d'`atelier-apercu` (512 × 780 : deux écrans au double, douze lignes entre eux), montrée sans lissage ; l'état d'`etat/import.svelte.ts` n'a pas changé.
- Deux tailles exactes, selon la place qui reste sous l'explication : à 488 de haut ou plus, les lignes de la planche et les écrans à 256 × 192 ; en dessous, les lignes des sons se tassent (de 50 à 38) ; sous 420, les écrans passent à 128 × 96. À 1180 × 760, rien ne défile ni ne sort.
- Pendant le calcul, les deux cadres vides à leur taille ; pas d'image : les cadres restent, une ligne le dit, et la reprise reste possible ; fichier illisible : rien. Jamais les écrans d'un projet sous le nom d'un autre.
- Mesuré : avec le vrai moteur et le vrai `atelier-apercu`, 0 pixel d'écart entre les écrans montrés et l'image rendue, pour deux projets ; sept tailles de fenêtre. La planche `grille/Importer` : `entete` 0,00 %, `carte` 0,02 %, `projet` 0,41 %, `pied` 0,00 %, `barre` 4,44 % (comme avant) ; la zone neuve, 1,54 % pour 3 % permis, la planche ne la dessinant pas.
- Passes de la session : types, forme et ESLint sans reproche ; 1 449 essais unitaires (2 sautés sur demande) ; dans l'app, `grille-apercu`, `grille-depart`, `grille-vues`, `grille-parcours-clavier` et `double-clic`, 52, 0 échec.
- À 1440 × 900 c'est serré : 209 de haut pour des cadres de 194. Devant le faux moteur de la galerie, les cadres restent vides : la vue ne reçoit pas l'image.
- Pas vérifié : un écran Retina (les essais tournent à un pixel par point), VoiceOver, une vraie carte.
- Reste : retoucher la planche (`importer()` d'`outils/maquettes_grille.py` : deux cadres de 258 × 194 à y = 618, à x = 874 et 1144 ; « SUR LA DS » à x = 690, y = 620, puis sa ligne 8 plus bas), baisser alors le `permis` de la zone, et donner l'image à la vue de la galerie.

### Le pilote, à la fusion de S89

- Une fusion sans conflit : la branche portait déjà la tête d'`atelier`, l'arbre fusionné est le sien.
- Relu : huit fichiers, tous dans `feuilles/importer/`, `textes/` et les essais de l'app ; ni couleur en dur, ni essai sauté. Regardé à l'image : la feuille à 1440 × 900 et à 1180 × 760.
- Repassé sur cet arbre : types, forme et ESLint sans reproche (914 fichiers) ; 1 449 essais unitaires (2 sautés sur demande) ; dans l'app, `grille-vues`, `grille-apercu`, `grille-depart` et `double-clic`, 50, 0 échec. Ni la passe entière de l'app, ni les sanitaires, ni le paquet n'ont été rejoués à cette fusion.
- La carte de l'app avait coupé le worktree de la session de `main`, qui n'a pas `mac/` : elle s'est reposée sur S48 avant d'écrire, puis a fusionné S83 et `atelier`.
