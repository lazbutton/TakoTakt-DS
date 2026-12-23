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
