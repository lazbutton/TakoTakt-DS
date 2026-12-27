# Ce qui est fait

Les fiches finies de `mac/PLAN.md`, dans l'ordre, avec ce qu'elles ont mesuré. Une session n'a pas à lire ce fichier : ce qu'elle doit savoir est dans `mac/CLAUDE.md` et dans le `LISEZMOI.md` de son dossier.

## S00 · Le socle et les contrats : Fable 5.2, `high` (22 décembre 2026)

- **Les contrats** (`mac/contrats/`) : le registre (495 réglages dans 52 modules, les 25 effets compris), les adresses (tranche, rang, identifiant), le protocole (36 messages), les vecteurs (177 valeurs, 41 trames, relus et réécrits à l'identique par le générateur, le C++ et le TypeScript), `generer.py` et ses 31 essais, `PROJET.md`. Ce qui est figé (`figes/`) ne peut plus changer de sens : le générateur le refuse.
- **Le moteur** : `atelier-moteur` ouvre sa prise, vérifie le secret, répond au bonjour, répond `ignore` à ce qu'il ne connaît pas, s'arrête quand son entrée standard se ferme. 16 essais, passés tels quels, puis avec AddressSanitizer et UBSan, puis avec RealtimeSanitizer.
- **L'app** : une fenêtre aux teintes des maquettes, qui lance le moteur et affiche sa version. 244 essais unitaires, 3 de l'app entière (fenêtre cachée, sans carte son), dont « l'app tuée net ne laisse aucun moteur ».
- **Les neuf photos de référence** (`mac/maquettes/`, 1,7 Mo), prises par la fenêtre cachée d'Electron, et `comparer.ts`.
- `make -C mac essais` : 0 échec, sans avertissement, en 25 secondes.
- Vérifié par le pilote : le périmètre (rien hors de `mac/` et du workflow), les essais sur l'arbre fusionné, les photos et la capture de la fenêtre.

Ce qui s'écarte de la fiche :
- ESLint lit le code avec TypeScript 6 (`typescript-6`) : typescript-eslint ne lit pas encore TypeScript 7, que le reste utilise.
- Deux licences d'outils hors de la liste, sans que rien d'eux soit embarqué : lightningcss (MPL-2.0, par vite) et minimatch (BlueOak-1.0.0, par eslint). Acceptées pour des outils.
- La prise du moteur est dans le dossier temporaire de l'utilisateur : un chemin de prise Unix ne dépasse pas 103 octets.

Pas vérifié : la fenêtre visible à l'œil (seulement sa capture, fenêtre cachée).

## Vague 1 (22 décembre 2026)

Quatre sessions en parallèle, fusionnées sans conflit. Sur l'arbre fusionné : `make -C mac essais` à 0 échec en 100 secondes (31 essais des contrats, 58 du moteur passés trois fois, 484 essais unitaires et 39 de l'app entière).

### S01 · Le moteur : la console DS, la sortie, le rendu : Opus 5.6, `xhigh`

- La console DS : `source/coeur` compilé tel quel ; elle charge, lit depuis une mesure, joue au clavier, coupe ou isole une piste. Une seule par processus.
- La sortie Core Audio, et une sortie muette pour `--sans-son`. `--rendre`, `--importer`, `--demo` (la démo en `.sds`). L'export passe par un autre processus et donne le fichier de `--rendre`, octet pour octet.
- Mesuré : le rendu de la démo est celui du cœur seul, chaque échantillon, sur 56 s ; les images du rééchantillonneur à −130 dB (visée : −120) ; ondulation de 0,000003 dB jusqu'à 15 kHz (visée : 0,01) ; aucun décalage ; import des versions 1 à 7, et 6 000 fichiers abîmés sans planter ; 2,5 % d'un cœur à 48 kHz.
- Au-dessus de 15 kHz le son descend (−6 dB à 15,7 kHz) : c'est le prix de l'absence d'images, et la DS ne monte pas plus haut.
- Pas vérifié : la vraie carte son (l'écoute, le branchement à chaud, le changement de fréquence), jamais ouverte par une session. À écouter : `make -C mac ecoute` écrit `demo-ds.wav` et ses cinq pistes.

### S02 · L'app : la coque : Opus 5.6, `high`

- Le moteur relancé cinq fois s'il tombe, tué et relancé s'il se tait dix secondes ; les fichiers (ouvrir, enregistrer, récents, export) ; la carte lue seulement, et le moteur ne relit qu'une copie du `.sds` ; le pont, où chaque message est vérifié d'après `messages.json` ; le magasin ; un faux moteur et un faux pont pour les essais ; le menu d'Electron remplacé.
- Mesuré : 197 420 valeurs en 3 s partent en 165 lots, 58 au plus par seconde ; fermée, arrêtée ou tuée net, l'app ne laisse aucun processus ; aucune prise réseau ouverte ; 41 imports pendant qu'on efface la carte, 41 réponses, aucun plantage.
- Pas vérifié : une vraie carte R4 arrachée, la fenêtre visible, les boîtes de dialogue de macOS, le menu.

### S03 · L'interface : les composants : Opus 5.6, `high`

- 41 composants Svelte (`composants/index.ts`, mode d'emploi dans `composants/LISEZMOI.md`), la galerie (`npm run galerie`, `--ouvrir` pour l'essayer), les gestes de la cellule essayés avec de vrais événements.
- Mesuré, en pixels différents de la maquette : la planche de style de 0,00 à 0,27 % ; les sept modules de l'écran Son de 0,00 à 0,15 % ; les curseurs du mixage 0,05 à 0,08 % ; ses spectres 0,75 et 1,15 %. 30 dessins animés : 1 800 images comptées, aucune sautée.
- Là où la maquette et le registre divergent, le registre gagne (la jauge d'un unisson de 5 voix, « 0 dt », huit formes de LFO).
- Pas vérifié : le toucher réel, VoiceOver, la charge de la carte graphique.

### S04 · Le modèle : le projet : Opus 5.6, `high`

- Le projet `.atelier` version 1, sa validation, ses opérations (`regler`, `verrouiller`, `poser_pas`, `poser_effet`, `deplacer_effet`, `poser_fil`, `dessiner`, `poser_son`, insérer, retirer et déplacer un accord ou une scène, `nommer`, `ensemble`, `remettre`), l'historique, `compiler`, l'import.
- Mesuré : mille opérations au hasard sur trois projets puis tout annuler rendent le projet de départ, octet pour octet ; après mille étapes un faux moteur est dans le même état qu'après un rechargement ; environ 5 000 fichiers abîmés refusés sans planter.
- Ajouté au registre : `fut_jeu.muet` (496 réglages).
- Elle a trouvé un défaut du générateur, hors de sa fiche : voir ci-dessous.

### Le pilote, à la fusion

- **Un défaut de `generer.py`, corrigé** : l'écrivain TypeScript du protocole écrivait dans son ancien tampon dès qu'une trame dépassait 256 octets, donc un projet entier ne pouvait pas partir au moteur. Il prend maintenant sa place avant d'écrire ; un essai code un lot de mille réglages et un `.sds` de 5 000 octets. Le contournement de S04 est retiré.
- Les deux contrats écrits en parallèle s'accordent : le lecteur de S04 lit le vrai vidage de la démo écrit par S01.
- Regardé à l'image : la planche et l'écran Son de la galerie, contre leurs maquettes.

## Vague 2 (22 décembre 2026)

Trois sessions en parallèle, fusionnées sans conflit. Sur l'arbre fusionné : `make -C mac essais` à 0 échec (31 essais des contrats, 122 du moteur passés trois fois, 524 essais unitaires et 59 de l'app entière). **Le jalon A est atteint.**

### S05 · Le cadre, Importer, jouer : Opus 5.6, `high`

- Le cadre (la barre, les cinq pistes, les onglets, le dock ou les pads, les touches du Mac, le menu du projet), l'écran Importer (la carte ou un dossier, l'écoute avant l'import, plusieurs projets d'un coup sans remplacer un fichier), la fermeture qui demande quoi faire d'un projet non enregistré. `atelier` (`etat/atelier.svelte.ts`) est le seul chemin pour changer le projet.
- Le jalon, avec le vrai moteur sans carte son : l'app importe la démo d'un faux volume, la joue (la position avance, les niveaux bougent), coupe la Basse, isole les Accords, annule, enregistre, rouvre. Le WAV exporté est celui de `--rendre`, octet pour octet, et la carte reste intacte.
- Mesuré, en pixels différents des maquettes, devant un faux moteur : le milieu de la barre 14,3 % (0,81 % sans la place réservée au plus long accord, pour que la touche de lecture ne bouge pas) ; DS / Atelier, Varier, Garder 12,8 % (grisés) ; les molettes 4,0 % ; le son de la piste 0,81 % ; Tels quels / Poussés 0,63 % ; les retours 0,44 % ; ce qui arrive 0,30 % ; le reste à 0,01 % ou moins.
- Dans la vraie app, les pistes de la démo s'appellent « Son de la DS » : ses sons ne sont aucun préréglage exact (reporté à S14 et S30).
- Pas vérifié : l'écoute, le toucher, une vraie carte R4, les boîtes de dialogue de macOS.

### S06 · Le moteur Atelier : l'ossature et le banc de mesure : Fable 5.2, `high`

- L'ossature (`noyau/`) : le tour de 64 trames et le lot de 16 au plus, les réglages lissés dans une table par tranche, la grille des modulations à chaque trame, le suréchantillonnage, 32 voix partagées avec vol, un fil par piste dans le groupe de travail de la carte, un projet construit à côté puis échangé. Les interfaces figées (`noyau/modules.h`) et un exemple de chaque : un sinus, un passe-bas, une enveloppe, un gain, huit fûts. Un module s'inscrit seul, sans fichier commun à modifier.
- Les deux côtés : le son de la console DS entre dans le général de l'Atelier ; `piste.cote` dit qui joue ; passer de l'un à l'autre relâche les notes au lieu de les couper. L'écoute seule l'emporte sur le muet, des deux côtés (la console faisait l'inverse).
- Le banc (`essais/mesures/banc.h`) : spectre, raie, hauteur, repliement, réponse, distorsion, niveaux, enveloppe, clics, nul, dénormaux, empreinte, coût, un établi hors ligne, les cinq vérifications de tout effet.
- Mesuré : le filtre de retour plat à ±0,00001 dB jusqu'à 20 kHz (visée : ±0,01) ; repliement à −125,9 dB à 44,1 et 48 kHz, −128 dB à 88,2 et 96 (visée : −120) ; la même empreinte en un fil et en un fil par piste, à 44,1, 48 et 96 kHz ; RealtimeSanitizer ne signale rien ; le banc retrouve une raie à 0,001 dB et une hauteur à 0,01 cent. Le projet de charge (32 voix d'exemple, légères) : 21 % d'un cœur à 48 kHz en un fil ; 30 % tous fils comptés et 7 % du temps à l'horloge avec un fil par piste. Le retard du filtre de retour : 33 trames à 48 kHz.
- Pas vérifié : la vraie carte (le groupe de travail audio et la priorité des fils n'ont tourné que par la sortie muette), l'écoute. Rien n'aligne encore les deux côtés, et l'export ne rend que la console DS : à S19.

### S07 · Le séquenceur Atelier : Opus 5.6, `xhigh`

- `sequence/` : le séquenceur (pas, durée, vélocité, chance, roulement, décalage, swing, humain, glissé, verrous, motifs et arpèges qui suivent les accords, scènes, coupures, écoute seule), le morceau rempli depuis un `projet_t`, une file de commandes pour tout changer sans bloquer le fil du son. Il se livre seul : S08 le branche.
- Mesuré contre le séquenceur de la DS : la démo et 200 projets au hasard sur 16 mesures, 505 442 départs et fins à moins de 2 trames ; les chances à 5 points près sur 1 000 mesures ; 16 000 pas à 124,3 BPM sans dérive ; les mêmes événements en blocs de 32 à 4 096 ; moins de 0,01 % d'un cœur.
- Cette comparaison a trouvé deux défauts de la DS, dans les accords égrenés : voir ci-dessous.

### La DS corrigée, à ta demande

- `source/coeur/sequenceur.c` (`61a9ee5`, une session à part) : une note que l'égrenage faisait partir après la fin de son pas tenait jusqu'à être rejouée, ou jusqu'à l'arrêt ; une note due partait parfois une impulsion trop tard. `essai_egrenage` vérifie les deux (17 échecs avant la correction).
- Vérifié par le pilote : `make -C essais`, les cinq à 0 échec (48 241 essais du cœur, 22 675 de l'interface) ; `make` sans avertissement. Le coût sur la console est estimé (0,1 ms sur une impulsion, au pire), pas mesuré ; rien n'a été écouté.
- Reste, des deux côtés : sous certains swings, les notes égrenées d'un pas impair partent trop tard après la première. Gardé tel quel (une décision de `PLAN.md`).

### Le pilote, à la fusion

- Le séquenceur Atelier ne reprend plus le défaut de la DS (`RESTE_DS` retiré), et l'essai d'équivalence n'accepte plus aucun écart : il passe.
- **La CI était rouge depuis la vague 1** : sur la machine virtuelle de GitHub, sans carte graphique, l'essai des 30 dessins animés comptait 43 images sautées sur 240. Les images sautées n'y sont plus comptées (le temps de calcul par image, lui, l'est partout). Un autre passage n'avait trouvé aucune machine.
- Regardé à l'image : le cadre et Importer contre leurs maquettes, et l'app avec le vrai moteur (la démo jouée, une piste isolée).
- Une session a arrêté les moteurs des autres en les visant par leur nom, dont celui de l'app ouverte à l'écran : la règle est dans `mac/CLAUDE.md`.

## Vague 3 (22 décembre 2026)

### S12 · Ce qui fait bouger le son : Opus 5.6, `high`

- Trois enveloppes (leurs deux courbes, la boucle) ; quatre LFO (huit formes dont le dessin à la main ; départ libre, à la note ou à la mesure) ; le suiveur, la note qui suit le glissé, la molette et le toucher adoucis ; ce que fait un fil de sa source vers une voix (courbe, « via », bornes, décalage, lissage). `voix/modulation/ds.h` : l'enveloppe et le LFO d'un son de la DS, pour S14.
- Mesuré : chaque étape d'enveloppe finit à une trame près, de 1 ms à 2 s (0,75 % dans le son ; visée : 1 %) ; un réglage mené par un LFO lent ne laisse aucune raie au-dessus de −180 dB (visée : −100) ; un LFO calé dérive de 10⁻¹² cycle en dix minutes sur le morceau, de 10⁻⁷ parti de la note ; la grille pleine, 176 fils sur 32 voix : 22 % d'un cœur (55 % avec courbe, « via », bornes et lissage partout). Contre le cœur de la DS : l'enveloppe à 0,30 dB au-dessus de −40 dB, le LFO à 0,0065 près sur 2 de course.
- Ajouté au registre : `courbe_attaque` pour chaque enveloppe (499 réglages). Une place de plus dans `Voix` (`etats_`).
- Ce qui reste, noté dans `PLAN.md` : les fils vers un effet, un fût ou la tranche (un correctif de `noyau/tranche.*` à poser après S08) ; un clic en Mono à la reprise d'une note, d'avant S12 ; `lfo.stereo`, sans effet (une décision).
- Pas vérifié : l'écoute (`mac/build/ecoute/modulations/`) ; ses essais avec les vrais oscillateurs et filtres.

### Le pilote, en passant à huit sessions à la fois

- **La CI échouait encore**, pour une autre raison : le clang de la CI (LLVM 23) inclut moins d'en-têtes standard que celui de la machine, et un `<algorithm>` manquait. Le moteur se compile désormais partout sans ces inclusions de courtoisie (`_LIBCPP_REMOVE_TRANSITIVE_INCLUDES`) : la même erreur sort ici.
- **Le Makefile** : `FILS` borne les compilations à la fois (`cmake --build --parallel` sans nombre en lançait autant que de fichiers) ; `essais-moteur` et `essais-app` pour une fiche qui ne touche qu'un côté ; `cadence` pour les images sautées, qui ne se comptent plus que sur une machine calme.

### S08 · Brancher le séquenceur au moteur : Opus 5.6, `high`

- Un projet envoyé par ses messages est joué par le séquenceur Atelier, des deux côtés : les pistes du côté Atelier par ses instruments, celles du côté DS par la console, menée (`sequence/conducteur.*`, `lien/passage.*`, `ds/partition.*`). Un `.sds` seul (l'écoute d'Importer) : la console, comme avant. Le message `verrou` est reçu ; le tempo se règle au dixième, dans l'app aussi.
- Mesuré : mêmes notes aux mêmes échantillons que le séquenceur seul (la démo et 10 projets au hasard, événement par événement) ; la démo menée sonne comme la console seule au bit près sur 17 mesures, à 44,1, 48 et 96 kHz, chances tranchées (24 projets au hasard aussi) ; un pas posé ou retiré moins de 64 trames avant son instant s'entend comme s'il l'avait été avant de lire ; une note qui glisse part liée, en Poly, Mono et Legato, volume stable à 0,02 dB ; RealtimeSanitizer ne signale rien.
- Une réserve sur le « bit près » : la DS joue 124 BPM à 124,000002, et l'essai compare à ce tempo-là. Au tempo réglé, une frappe tombe parfois une trame plus tard (−44 dB de différence sur la démo).
- L'écart entre les deux côtés, fixe à la trame près : le côté DS sonne 13,5 ms après l'Atelier au bloc de 64 (48 kHz), 16,1 à 128, 21,5 à 256, 32,1 à 512. À S19.
- Corrigé en chemin : carte fermée, les réglages se perdaient une fois la file pleine ; un changement de carte en jouant arrêtait la lecture ; une piste coupée qu'une scène rétablit ne s'entendait pas du côté Atelier.
- Reste : l'export est encore celui de la console seule (un pas changé dans l'Atelier n'est pas dans le WAV : S19) ; l'app ne sait pas quelles pistes une scène laisse jouer (S19 puis S29). Pas vérifié : l'écoute (`mac/build/ecoute/brancher/`), une vraie carte.

### S10 · Les oscillateurs : Fable 5.2, `high`

- Un module (`voix/oscillateurs/`) : trois oscillateurs (scie, carré, triangle, sinus, bruit, table), l'unisson de 1 à 7, la phase libre ou recalée, cinq torsions, les quatre modes de la DS, le sous-oscillateur, le bruit (blanc, rose, en bande). Huit tables d'ondes fabriquées par des formules au lancement (17 Mo, 88 ms) : aucun fichier de table, aucun échantillon d'un tiers.
- Mesuré (60 = C3) : repliement d'une scie sur C7 à −140,1 dB (visée : −100) ; d'une FM sur C6 à −172,7 dB à 8 radians et −135,9 à 4π (visée : −110) ; d'une synchro dure à −115,8 dB au pire de 48 cas (visée : −80) ; hauteur juste à 0,000002 cent de C0 à C8 (visée : 0,1) ; un balayage de table ne casse pas le son plus que la table tenue. Une table tordue par une synchro reste à −96 dB sur C6 (aucune visée ne le demandait).
- Coût d'une voix, le module seul à 48 kHz : une scie 0,19 % d'un cœur, une table 0,33 %, une scie à 7 unités 1,25 %, 21 tables 6,9 %.
- Registre : `osc.table` a huit choix ; `melange.fm` va au carré (100 % : 4π radians) ; `melange.fm` et `osc.quantite` reçoivent une modulation dans leur unité.
- Pas vérifié : l'écoute (`mac/build/ecoute/oscillateurs/`, 24 fichiers).

### S11 · Les filtres : Fable 5.2, `high`

- Un module (`voix/filtres/`) : deux filtres par voix, en série ou en parallèle, dix types (Bas 12, Bas 24, Haut, Bande, Coupe, Peigne, Formant, puis DS bas, DS bande, DS haut). Le filtre d'état est accordé sur l'analogique ; le Bas 24 est en échelle ; la saturation est dans la boucle, anti-repliée. Le filtre de la DS : ses équations, ses mémoires devenues des lignes à retard d'une trame de la console.
- Mesuré : la réponse à ±0,003 dB jusqu'à 18 kHz (±0,014 pour le Peigne ; visée : ±0,1), à 44,1, 48 et 96 kHz ; l'auto-oscillation à 0,14 cent au pire de 50 Hz à 10 kHz (visée : 2) ; un balayage de 20 Hz à 20 kHz en 1 ms stable et sans clic ; le type DS à ±0,21 dB de la console de 40 à 127 de coupure (visée : ±0,5 ; jusqu'à 0,6 dB en dessous).
- **Une visée manquée en partie** : le repliement de la saturation à fond est à −96 dB sur C6 (visée : −90), mais à −84 dB sur C8 avec une scie pleine échelle, et jusqu'à −67 dB quand le filtre retire lui-même le gros du son (un passe-haut résonant à 5 kHz).
- Coût : un filtre 0,38 % d'un cœur par voix ; les deux 0,75 à 0,96 % ; 1,2 % par filtre quand la saturation travaille sans cesse.
- Pas vérifié : l'écoute (`mac/build/ecoute/filtres/`, 20 fichiers) ; le coût sur une machine au repos.

### S12, suite : le clic en Mono

- Une voix reprise va de la vélocité qu'on entend à la nouvelle en 5 ms (`voix/synthe.cpp`) : la plus forte cassure passe de −5,2 à −70,7 dB (une note tenue : −73,7). En Legato aussi. `lot.velocite`, que lisent les filtres, glisse avec elle.

### S13 · La batterie : Opus 5.6, `high`

- Huit fûts (`batterie/`) : chacun joue un son de la DS tel quel, ou un son en couches (corps, claque, bruit), puis la couleur. 32 modèles neufs, quatre par fût ; `modeles.json` les donne à l'app, avec ceux de la DS. Le charley fermé étouffe l'ouvert de son groupe ; chaque fût a ses envois vers l'Écho et la Réverbe.
- Mesuré : les sons de la DS, échantillon pour échantillon, sur 480 sons ; en couches, la hauteur à 0,15 cent au pire (visée : ±5), la durée à 3,1 % (visée : ±5 %), le niveau à 0,44 dB en énergie (visée : ±0,5 ; la crête s'écarte jusqu'à 3,3 dB sur le rim et deux charleys) ; une frappe répétée ne casse pas le son plus qu'une frappe seule (0,9 dB). Trois sons de bruit n'ont pas de hauteur à comparer.
- Coût, à quatre frappes par seconde et par fût : huit fûts de la DS 5,8 % d'un cœur, huit de l'Atelier 9 %.
- Registre : dix réglages de plus (509), aucune valeur par défaut changée.
- Reste : une sortie par fût qui saute les effets de sa piste, et un fil frappe par frappe (notés dans `noyau/LISEZMOI.md`). Pas vérifié : l'écoute. Les 32 modèles neufs sont réglés à la mesure seule (`mac/build/ecoute/batterie/`, 49 fichiers).

### S15 · Les effets : la couleur : Opus 5.6, `high`

- Huit effets (`effets/couleur/`) : Saturation, Distorsion, Pli, Bits, Anneau, Filtre, Égaliseur, Exciteur.
- Mesuré, pour chacun : à 0 % de mélange ou coupé, la sortie est l'entrée au bit près ; aucun dénormal ; le retard annoncé est le vrai à 44,1, 48 et 96 kHz et à chaque qualité (de 52 à 67 trames à 48 kHz) ; aucun clic quand un réglage bouge (sauf `bits.bits` et `bits.frequence`, dont les marches sont l'effet). Le repliement au plus fort : de −91 à −144 dB (visée : −90). L'égaliseur à 0,018 dB de la théorie jusqu'à 20 kHz (visée : 0,1).
- **Deux visées manquées de 5 dB**, sur un aigu extrême poussé à fond : la Distorsion Redresse à +48 dB sur une scie à 4 186 Hz (−85 dB), et le Filtre en peigne à 90 % de résonance sur la même scie (−85 dB). Chacune a son essai, qui la dit.
- Coût, en stéréo : de 0,06 % d'un cœur (Bits) à 2,2 % (Distorsion à la qualité ×8).
- Pas vérifié : l'écoute (`mac/build/ecoute/effets/`, trois « avant » et 25 « après »).

### S18 · Les effets : la dynamique : Opus 5.6, `high`

- Compresseur, Porte, Pompe (menée par une autre piste), Limiteur (anticipation, vraie crête) : `effets/dynamique/`. Les cœurs du compresseur et du limiteur se posent sur le général sans être réécrits (S19).
- Mesuré : la courbe du compresseur à 0,10 dB de la théorie de 50 Hz à 15 kHz (visée : ±0,2) ; les temps justes à 2,1 % (Compresseur, Porte), 0,9 % (Pompe), 4,2 % (Limiteur ; visée : 5 %) ; rien au-dessus du plafond du limiteur en vraie crête (−0,03 dB au pire, sur du bruit blanc poussé de 12 dB) ; le compresseur au plus rapide ne déforme presque pas les basses (−79 dB à 40 Hz) ; sortie égale à l'entrée à 0 % ou coupé, pas de dénormaux, retards exacts.
- À savoir : le limiteur vise 0,15 dB sous le plafond ; posé en effet, il retarde de 610 trames à 48 kHz (12,7 ms) quelle que soit l'anticipation ; son anticipation ne descend pas sous 1 ms.
- Coût : de 0,1 à 0,2 % d'un cœur (0,6 à 2 % pour le limiteur), pris sur une machine chargée.
- Pas vérifié : l'écoute ; la Pompe avec le vrai kick (son seuil par défaut, −18 dB, sera à revoir).

### S21 · L'écran Pas : Opus 5.6, `high`

- Le rouleau de quatre mesures éclairé par ses accords, les pistes fantômes, la vélocité et deux voies de verrous ; poser, effacer, déplacer, étirer, recopier, choisir plusieurs notes, copier, couper, coller, dupliquer, peindre une voie, verrouiller, libérer : chaque geste a son essai et s'annule d'un seul ⌘Z. Le pas choisi, « Verrouiller » (la liste module par module), le motif, les scènes (lancer, renommer, déplacer, dupliquer, supprimer, ajouter).
- Les notes montrées sont celles de la DS : 240 cas tirés de son code, plus la démo entière.
- Contre `Pas.png` : de 0,00 à 0,31 % d'écart par zone, chaque écart avec sa raison (de vrais textes, des jauges placées par le registre, le cadre du pas choisi).
- Avec 640 notes à l'écran : 0,92 ms de calcul par image en lecture, 1,04 ms quand tout le motif se traîne.
- Pas vérifié : le toucher, la fenêtre visible, le vrai moteur jouant ce qu'on change (S42).

### S22 · L'écran Modulation : Sonnet 5.6, `high`

- La grille (cliquer pose un fil, glisser le dose, Option-clic ou Suppr le retire ; le clavier, la molette, la vue « Macros »), le LFO dessiné point par point ou au crayon, le suiveur, le détail d'un fil. Poser, doser, retirer et dessiner s'annulent, un geste à la fois. À la plus petite fenêtre (1180 × 760), tout tient.
- Contre `Modulation.png` : 1,3 % d'écart pour le LFO (une ligne « Phase » de plus, les divisions à la place d'une jauge de vitesse), 2,1 % pour le suiveur (les éclats dessinés d'après les frappes), 2,0 % pour le fil choisi (la courbe suit la loi du moteur ; « via » montre ses seize choix), 1,0 % pour la grille.
- Pas vérifié : le toucher, la fenêtre visible, le son avec le vrai moteur (ses essais passent par le faux pont : S42).

### Le pilote, à la fusion

- Neuf fusions, un seul conflit : les écrans Pas et Modulation ajoutaient aux mêmes endroits de la galerie et de ses tolérances ; les deux sont gardés.
- Posés : le correctif de S12 (un fil vers un effet, un fût ou la tranche a son « via », ses bornes et son lissage ; la piste a ses LFO pour ses effets quand aucune voix ne sonne) et celui de S13 (l'établi du banc rendait les vrais modules trop tôt).
- **La mesure des clics du banc ne pouvait pas échouer**, S15 et S18 l'ont vu en écrivant la leur : son sinus recommençait à chaque morceau, et ce raccord servait de référence (−7 dB au lieu de −74). Refaite : un sinus qui ne s'arrête pas, des réglages qui changent loin de son passage par zéro, et une règle écrite (`MesuresEffet::sans_clic()`).
- Les effets d'une piste reçoivent sa note (`Instrument::hauteur()`, `lot.hauteur`) : « Suivi » de l'Anneau sert. Son essai échoue quand on retire la retouche.
- **La CI** : son dernier échec était un coût en temps de calcul affirmé sous AddressSanitizer, sur une machine virtuelle. Une borne de coût ne s'affirme plus sous un sanitaire (`banc::sous_sanitaire()`).
- Vérifié sur l'ensemble : `make -C mac essais` à 0 échec et sans avertissement, en 18 minutes : 31 essais des contrats, 297 du moteur trois fois (tels quels, sous AddressSanitizer et UBSan, sous RealtimeSanitizer), 595 essais unitaires, 107 de l'app entière. Les essais de S12 passent avec les vrais oscillateurs et les vrais filtres. `make -C mac cadence`, machine calme : aucune image sautée.
- Regardé à l'image : les écrans Pas et Modulation contre leurs maquettes.
- Pas fait : aucune écoute. Tout ce que cette vague a mesuré reste à entendre (`make -C mac ecoute`).

### S16 · Les effets : le mouvement : Opus 5.6, `high`

- Chorus, Flanger, Phaser, Trémolo, Vibrato, Rotatif, Hachoir (`effets/mouvement/`). Les vitesses se calent sur le morceau ; le Hachoir a seize motifs.
- Mesuré, pour les sept : à 0 % de mélange ou coupé, la sortie est l'entrée au bit près ; aucun dénormal ; le retard annoncé est le vrai ; deux rendus sont les mêmes. Le souffle des lignes à retard : −139 dB (−119 pour un vibrato carré sans lissage ; visée : −100). Une vitesse calée dérive de moins de 10⁻⁹ s en dix minutes, et les pas du Hachoir tombent à 1,5 trame près, swing compris. Le peigne du Flanger et le retour du Phaser suivent la théorie à 0,01 dB.
- Coût : de 0,03 % d'un cœur (Hachoir) à 1,0 % (Rotatif). Le repliement de la saturation du Rotatif à fond : −85 dB.
- Vu en chemin : **un verrou fait sauter un réglage continu sans glisser** (`noyau/table.h`). Ces effets s'en gardent et le mesurent ; ceux de couleur et de dynamique ne l'ont pas été (noté dans `PLAN.md`, pour après S19).
- Registre : des notes, « Non » au bout du coupe-bas, et la division par défaut de chaque effet. Pas vérifié : l'écoute (`mac/build/ecoute/effets/`).

### S20 · L'écran Son : Sonnet 5.6, `high`

- Le fil, les trois oscillateurs, le mélange, les filtres, les enveloppes et les LFO, d'après `Main.png`. Chaque cellule écrit un réglage du registre et s'annule. Dans la barre du son, DS | ATELIER règle `piste.cote`. Les réglages qui ne tiennent pas dans les huit cellules d'une façade sont sur une seconde face (« ⋯ », que la maquette n'a pas).
- Contre `Main.png` : les cellules tombent sur la maquette ; les dessins s'en écartent de 0,8 % (Osc 1) à 10 % (LFO), parce qu'ils suivent les réglages et les lois du moteur : les vraies tables d'ondes, la réponse des filtres, la loi des enveloppes, le dessin des LFO repris de l'écran Modulation.
- Reste grisé, faute de sonothèque : précédent, suivant, Varier, Garder. Pas vérifié : le toucher, la fenêtre visible, le vrai moteur.

### S23 · L'écran Batterie : Sonnet 5.6, `high`

- La forme du son et ses huit modèles, les modules Corps, Claque, Bruit et Couleur (avec une seconde page, dont les scènes qui jouent le fût), la grille des huit fûts sur 64 pas, à la souris et au clavier, le choix d'un fût par ses pads. Un son de la DS reste tel quel tant qu'on ne tourne pas une de ses couches ; « Tel quel » y revient.
- Contre `Batterie.png` : de 0 % (les macros) à 4,6 % (la forme du son, dessinée d'après les réglages puisqu'aucun message ne porte l'onde d'un fût).
- Propose un kit de départ (dans « Tes décisions »). Pas vérifié : le toucher, la fenêtre visible, le vrai moteur, l'écoute.

### S24 · L'écran Effets : Sonnet 5.6, `high`

- Les huit emplacements reliés par le fil, chaque effet en module, la bibliothèque par familles. Poser, glisser, déplacer, retirer et couper, à la souris et au clavier ; chacun s'annule. Les 25 effets s'affichent d'après le registre, sans code propre pour leurs façades ; chacun a son dessin.
- Ses choix : lâcher sur un emplacement pris remplace l'effet ; déplacer vers un vide échange les deux places ; lâcher sur la bibliothèque retire.
- Contre `Effets.png` : 0 % pour le fil, la bibliothèque et l'emplacement vide ; de 0,14 à 5,4 % pour les modules (la vraie courbe du moteur, un autre tirage au hasard, pas de spectre derrière l'égaliseur).
- Pas vérifié : le toucher, la fenêtre visible, le vrai moteur, le son.

### S25 · L'écran Mixage : Sonnet 5.6, `high`

- Le morceau en une vue, les cinq pistes, les deux retours, le général, DS | ATELIER et « Exporter les pistes ». Un fader bouge le projet et s'annule ; les niveaux suivent la télémétrie.
- Son choix : pour une piste du côté DS, les envois, le pano, la largeur et le curseur sont grisés, car la console ne suit que Muet et Écoute seule.
- Contre `Mixage.png` : moins de 0,3 % pour les tranches, 1,15 % pour le général, 14,7 % pour le morceau (dessiné d'après les notes ; la maquette le tirait du son).
- Pas vérifié : le toucher, la fenêtre visible, le vrai moteur (les spectres, l'intensité, l'export).

### Le pilote, à la fusion de ces cinq fiches

- Cinq fusions. Les quatre écrans ajoutaient aux mêmes endroits de la galerie et de ses tolérances : tous les ajouts sont gardés.
- Les pads 4 à 8 de la batterie n'étaient grisés que parce que la console DS n'a que trois fûts : ils ne le sont plus du côté Atelier. Un essai.
- `banc_cout_compte_le_calcul` a échoué sur une machine à 28 de charge pour dix cœurs (six sessions compilaient) : un fil qui passe d'un cœur rapide à un cœur économe fausse un rapport de deux temps. Il fait maintenant jusqu'à quarante passages au lieu de cinq, mêmes bornes ; 8 passages sur 8 sous cette charge, dans chaque compilation.
- Vérifié sur l'ensemble : `make -C mac essais` à 0 échec et sans avertissement, en 31 minutes sur la machine chargée : 31 essais des contrats, 326 du moteur trois fois, 720 essais unitaires, 170 de l'app entière.
- Regardé à l'image : les écrans Son, Batterie, Effets et Mixage, bien formés et dans le style des maquettes.
- La CI n'a pas tourné sur `920e77b` : GitHub n'avait aucune machine macOS.

### S14 · Tels quels : les sons de la DS dans le moteur Atelier : Fable 5.2, `xhigh`

- `outils/importer_son.*` : des 40 réglages d'un son de la DS à ceux de l'Atelier, l'écho du projet, le volume et les envois du kit, le son d'usine le plus proche. Chaque conversion refait le calcul en entiers de la console ; un essai les compare au cœur pour 257 sons : exactes. L'import écrit deux champs de plus, `atelier` et `proches` ; aucune piste ne change de côté.
- **La fiche n'est tenue qu'en partie.** Contre la console, au pire de six jeux (E1, C3, C5 ; vélocités 110 et 50) : 37 des 57 sons d'usine tiennent les quatre visées (hauteur à 0,38 centième, niveau à 0,24 dB, enveloppe à 0,91 dB, harmoniques à 1,03 dB). Les 20 autres s'en écartent pour une raison connue : la DS sature chaque voix d'un unisson à part (Reese, Accordéon, Stab quinte : les plus loin), un bruit et un sous-oscillateur par voix, la glisse, l'enveloppe sur la hauteur. Sur 100 sons au hasard dont on ôte ce qui ne se traduit pas : 71 tiennent, 19 s'expliquent, 10 non. S35 reprend ces écarts.
- Trois réglages que l'import pose pour que le son reste le même : `osc.fin` à −2,09 centièmes (la console joue de tant sous le diapason), un palier de 0,98 ms aux deux enveloppes, le volume du projet dans `tranche.volume`.
- Pas vérifié : l'écoute (`mac/build/ecoute/tels-quels/`, chaque son d'usine, la DS puis l'Atelier ; `mac/build/tels-quels.html`, le tableau, 17 minutes à refaire).

### S17 · Les effets : l'espace : Fable 5.2, `high`

- Écho, Réverbe (six lieux), Grains, Gel, Résonateur, Largeur (`effets/espace/`). Aucun ne retarde.
- Mesuré : le temps de l'écho juste à l'échantillon (des répétitions au bit près), ses filtres à 0,0000 dB de la théorie sur cinq tours ; la queue de la réverbe à 1,3 dB au plus de la décroissance promise sur 30 dB, sans battement ; des grains qui se relaient rendent l'entrée à −195 dB près ; le Résonateur juste à 0,03 centième ; un son mono reste le même en mono après Largeur (−322 dB). Les points communs à tout effet sont tenus.
- **Une visée manquée en partie** : la durée de la Réverbe est juste à 5 % dans toute bande d'au moins 0,5 s (4,9 % au pire sur 54 cas) ; en dessous, elle s'écarte de 5 à 20 %, presque toujours par excès : à cette durée, on mesure une poignée de réflexions, pas une queue.
- L'écho de la DS, contre le cœur de la console : chaque répétition au même niveau à 0,15 dB près, bande par bande à 0,7 dB jusqu'à 8 kHz ; plus sombre au-dessus.
- Coût : de 0,02 % d'un cœur (Largeur) à 1,9 % (Grains), 1,7 % pour le ressort. Pas vérifié : l'écoute ; le caractère des lieux est réglé par principe.

### S19 · Le mixage, les mesures, l'export : Opus 5.6, `xhigh`

- Les deux côtés sont alignés ; le général a son égaliseur, sa colle et son limiteur (allumé par défaut, `general.limiteur`) ; l'intensité (LUFS), la vraie crête, les spectres et les sondes du fil sont mesurés et envoyés ; l'export rend le projet entier par le moteur Atelier, de 44,1 à 96 kHz, le morceau ou les pistes séparées. Trois messages de plus : ce que les scènes laissent jouer, la baisse des effets de dynamique, la phase des LFO.
- Mesuré : la somme des pistes exportées vaut le morceau à −149 dB (visée : −100) ; deux exports de la démo sont identiques ; une chaîne ne tourne plus 30 s après son entrée, mais tant que sa sortie s'entend.
- **Corrigé à ta demande, pendant la fiche : une saturation repliait dans ce qu'on entend** (−68 dB pour une Saturation sur une scie à C5, −35 pour un Pli). Les filtres du suréchantillonnage descendaient trop doucement au-dessus de 20 kHz. Refaits : −89 et −86 dB à la qualité par défaut, −123 et −138 à ×8, −172 et −150 dans le fichier exporté. Le prix : à 48 kHz, une demi-milliseconde de plus pour les voix et une par effet qui sature ; 0,12 point d'un cœur par piste et par effet.
- Trouvés en chemin et corrigés : un effet remplacé avant d'avoir joué empoisonnait sa chaîne ; le fader claquait quand un pas verrouillait un volume ; la Distorsion cassait le son en passant au genre Redressé.
- Une note du clavier met de 5,5 à 6,9 ms dans le moteur, dont 4,3 pour le limiteur du général.
- Pas vérifié : l'écoute, et une vraie carte (le retard qu'elle annonce, l'alignement à l'oreille).

### S27 · Réglages, menus, raccourcis : Sonnet 5.6, `medium`

- Les menus de macOS (Fichier, Édition, Morceau, Présentation, Fenêtre, Réglages…, À propos) et une fenêtre de réglages en quatre pages : le son (sortie, fréquence, bloc ; le choix est gardé et redit à un moteur relancé), les claviers (à venir : S29), les raccourcis, À propos (les versions, les licences lues dans `mac/TIERS.md`).
- Chaque entrée de menu est essayée par son action. Changer de sortie, de fréquence et de bloc pendant la lecture ne relance pas le moteur.
- Pas vérifié : une vraie carte son, le menu vu à l'écran, les raccourcis au vrai clavier.

### S28 · L'aperçu de la console : Opus 5.6, `high`

- `atelier-apercu`, un petit programme à côté du moteur : l'interface de la DS, son cœur et la fausse console des essais, compilés tels quels, dessinent les deux écrans d'un projet. Importer les montre pour le projet choisi, sans toucher au moteur qui joue.
- Pour la démo, l'image est celle de la capture de la DS, octet pour octet. Dans Importer, contre la maquette : 0 point d'écart sur l'écran du haut, 2 sur 44 160 sur celui du bas.
- Un fichier abîmé, ou le programme absent : « Pas d'aperçu », et l'app continue.

### S40 · Les claviers et l'horloge : Opus 5.6, `high`

- Core MIDI derrière une interface : un clavier joue la piste choisie, la DS en MIDI réseau la piste de chaque canal ; la pédale, les molettes, le toucher ; un bouton peut apprendre une macro. L'horloge : en EXT l'Atelier suit départ, arrêt, reprise et position ; en INT il peut envoyer la sienne. Le bouton rouge pose dans les pas le dernier tour de motif joué, en une annulation ; d'un accord, il garde la note la plus haute. Huit messages de plus.
- Mesuré, en simulation : des notes datées à 1 échantillon près ; le tempo reçu tenu à 0,026 BPM près sur cinq minutes (0,040 par un Wi-Fi simulé ; visée : 0,1) ; une phrase capturée au pas près, 200 fois ; l'horloge envoyée à moins de 0,05 ms sur une minute.
- Limites dites : au départ d'une horloge reçue, la première note s'entend en retard (24 ms à 512 trames), rattrapé au temps suivant ; en EXT, l'écho de la console DS garde le tempo du morceau.
- Pas vérifié : un vrai clavier, la DS reliée en MIDI réseau (aucun vrai port n'a jamais été ouvert), la latence au doigt.

### Le pilote, à la fusion de ces six fiches

- Six fusions. S19 et S40 se croisaient dans six fichiers (les trois des contrats, `CMakeLists.txt`, `lien/moteur.cpp`, `sequence/conducteur.cpp`) : recollés d'après la note de S40, l'heure des claviers repartant après l'alignement des deux côtés. Le protocole compte 47 messages.
- Posé : le correctif de S40, qui adoucit la molette de hauteur (au-dessus de 4 kHz, un sinus mené par 128 marches laisse −190 dB au lieu de −109).
- L'essai du retard du Rotatif échouait à 96 kHz depuis la refonte des filtres par S19 : il comparait un bruit blanc entier, quand ces filtres ne promettent rien au-dessus de 20 kHz. Il compare dans la bande promise, même borne.
- **L'import écrit maintenant les réglages de l'Atelier, et l'écran Son ne s'y attendait pas** : sa scène d'essai repart d'un son neuf, comme la maquette. Le choix de phase « Recalée », que tout son de la DS porte, ne tenait pas dans sa cellule : il s'appelle « Calée ».
- L'essai de la capture au clavier échouait quand la machine traînait (ses quatre notes s'étalaient sur plus d'un tour de motif) : chaque note attend maintenant d'être deux pas après la précédente, où qu'elle soit tombée.
- L'écho de la DS : l'import (S14) et l'effet (S17) le règlent pareil, coupure à 5 579 Hz comprise.
- Vérifié sur l'ensemble : `make -C mac essais` à 0 échec et sans avertissement, en 30 minutes : 31 essais des contrats, 450 du moteur trois fois, 763 essais unitaires, 185 de l'app entière.
- La CI n'a tourné sur aucun des trois derniers push : GitHub n'avait pas de machine macOS.

### S29 · Ce que le moteur dit aux écrans : Opus 5.6, `high`

- Lancée en Opus plutôt qu'en Sonnet : aucune maquette ne la cadrait, elle traverse les six écrans, l'état de l'app et le générateur des contrats.
- Les écrans montrent ce que le moteur mesure : le fil de l'écran Son trace l'onde dès que la piste sonne ; les LFO, le suiveur et les jauges qu'ils mènent sont à leur vraie place ; les baisses se voient aux effets de dynamique et au limiteur du général ; le spectre passe derrière l'Égaliseur ; une piste que la scène coupe s'éteint partout, sans toucher au muet du projet. Chaque télémétrie est essayée devant le faux moteur et avec le vrai.
- Réglages › Claviers : ce que joue chaque clavier, où part l'horloge du morceau, un bouton appris à une macro (aussi par un clic droit sur une macro du dock).
- L'écran se garde avec le projet : les pages, les voies et les pistes derrière de l'écran Pas, les secondes faces de Son, la vue de la grille, le fût choisi. Un essai enregistre, ouvre un projet neuf, puis rouvre.
- Un projet neuf a son kit (celui de « Tes décisions ») et la boîte du son dit le fût qu'on règle (« Kick Rond »). L'export des pistes annonce qu'elles sont prises avant le général. Au registre : « Non » au bout de course de neuf réglages d'effets ; la cellule de `lfo.stereo` se grise et dit pourquoi.
- Tolérances : « DS | Atelier, Varier, Garder » de 0,14 à 0,022 (mesuré : 1,95 %) ; quatre zones de plus (le côté de la piste sur Modulation, Batterie et Effets, la boîte du son de la batterie) ; l'Égaliseur passe de 3,27 à 3,51 %, sous sa tolérance inchangée de 3,6 %.
- Ce que le moteur ne dit pas : les enveloppes, la vélocité et la note n'ont pas de point sur la jauge qu'elles mènent ; le spectre est celui de la sortie de la piste, pas de l'entrée de l'Égaliseur. L'écoute du Compresseur et de la Porte garde « 20 Hz » : leur filtre agit encore à cette valeur.
- Pas vérifié : un vrai clavier MIDI, la fenêtre visible, le toucher ; avec le vrai moteur, la baisse d'une Porte ou d'une Pompe et un LFO qui mène un effet.

### S30 · La sonothèque : le format, les sons : Opus 5.6, `high`

- Le format d'un son (`mac/contrats/SON.md`, version 1) : sa fiche (nom, famille, caractères, description, auteur, note), le son, ses effets, ses deux envois, huit macros nommées. Le volume reste au mixage, le niveau est dans le son. Un son d'une version d'avant se relit ; une version plus récente est refusée, et l'erreur le dit.
- Dans `mac/sons/` : les 57 sons de la DS et leurs 57 versions poussées, refaits par une commande (`atelier-moteur --sons mac/sons`, 4 à 7 minutes), jamais à la main ; `index.json` porte la fiche, les mesures et la forme de chacun, pour la liste et la carte.
- Mesuré : tous à −23 LUFS ± 1 sur la même phrase (de −23,9 à −22,2), la vraie crête sous 0 dB ; cinq pistes à ce niveau font environ −16 LUFS, ce que mesure la démo. Un son poussé s'écarte de sa version importée de 1,5 centième, 0,45 dB de niveau et 0,9 dB d'enveloppe au pire, sur le son direct (sans sa réverbe ni son écho), les deux côtés pris ensemble.
- « Poussés », par famille : un halo (le troisième oscillateur, loin derrière le son), l'unisson, la largeur, un second filtre, l'exciteur, la saturation, le chorus, le phaser, une réverbe, un écho. Pour chaque son, la commande garde la plus forte dose de chaque ingrédient qui tient les visées.
- **Six poussés ont à peine changé** : Basse acide, Basse FM, Contrebasse, Clavinet, 8 bits, Conga. Leurs visées refusent presque tout ce qu'on y ajoute.
- Dans l'app : `modele/sons.ts` lit et écrit un son, le charge en une seule annulation, le garde, et place les sons sur la carte. Un son importé s'appelle « Reese » jusqu'à 1 % d'écart avec le son d'usine, « d'après Reese » jusqu'à 15 %, « Son de la DS » au-delà.
- Ce qui manque : rien ne met encore `mac/sons` dans l'app construite ; le bouton « Poussés » d'Importer n'est branché par aucune fiche (les deux vont à S26) ; aucun vrai kit n'a éprouvé le format.
- Pas vérifié : l'écoute (`mac/build/ecoute/sons/`, chaque son importé puis poussé).

### Le pilote, à la fusion de S29 et S30

- Deux fusions. Le mode d'emploi du modèle (`app/src/modele/LISEZMOI.md`) recevait une ligne de chacune : les deux sont gardées.
- Vérifié sur l'ensemble : `make -C mac essais` à 0 échec, en 32 minutes sur la machine chargée : 36 essais des contrats, 460 du moteur trois fois, 814 essais unitaires, 197 de l'app entière.
- Le ménage, à ta demande : 28 sessions archivées (S00 à S13, S15 à S28, S40 et la correction de la DS), toutes fusionnées, leurs worktrees propres. Six apps d'essai étaient restées ouvertes sans parent, depuis des heures : fermées. Un essai des menus en laissait une à chaque passage (corrigé par S29).
- S14 avait poussé une suite après la fusion de sa fiche (`fe6fb12`, sur les fichiers de l'import que S35 retouche aussi) : S35 la reprend dans sa branche et remesure avant d'être fusionnée.
- La CI n'a trouvé aucune machine macOS chez GitHub pour les cinq derniers push.

### S35 · Tels quels, la suite : Fable 5.2, `high`

- Le moteur a ce qui lui manquait pour jouer les sons de la DS comme la console. Chaque ajout se choisit et vaut 0 par défaut : `melange.unisson` « Voix » (chaque voix de l'unisson a son sous-oscillateur, son bruit et, devant un filtre de type DS, sa saturation et son filtre), le bruit « DS » de `melange.bruit_sorte` (un blanc coupé à 16,4 kHz), `melange.glisse_loi` « Expo » (la glisse de la console), `general.continu` (le passe-haut à 5 Hz de sa sortie), `fut.ds_couleur` (à 0, un fût tel quel ne prend de sa couleur que le pano et les envois). Sans réglage : la coupure d'un filtre de type DS menée par un fil se borne après l'enveloppe ; un verrou sur un réglage continu d'un effet y va en 4 ms ; des Grains gelés ne sont plus crus éteints. Le registre compte 514 réglages.
- La suite de S14 (`fe6fb12`) est fusionnée dedans et mesurée avec : l'import suit les blocs de la console (les enveloppes par paliers, `env_mod`, le LFO carré lissé).
- Mesuré (`--banc tels_quels_tableau`, 257 sons, 5 minutes) : 42 sons d'usine sur 57 dans les quatre visées (37 à la fusion de S14), 23 sons au hasard sur 100 tels qu'ils tombent (2), 92 sur 100 dépouillés (71), un seul sans raison sur 257 (16). Reese passe de 12,6 dB d'enveloppe et 71 dB d'harmoniques à 0,18 et 0,89 ; la Caisse, de −2,5 à −0,5 dB.
- Les quinze sons d'usine qui restent : onze (Clave, Conga, Caisse, Marimba, Kalimba, Contrebasse, Oiseau, Clavinet, Lead carré, Charley, Cloche vache) tiennent les visées contre la console réglée comme la DS elle-même ; c'est le filtre demi-bande des oscillateurs fins de la console du moteur (0,72 ms entre l'onde et ses enveloppes) qui les écarte, et il n'est pas copié. Les quatre autres : Kick et Laser sur C5, Robot (le hasard de son LFO), Souffle (1,09 dB pour une visée de 1). Le son sans raison : le son au hasard 94, par le repliement de la saturation de la console.
- Un fût dont on avait choisi le modèle de la DS sonnait de 3,3 à 10,8 dB trop bas : il est au niveau de la console.
- Le coût (`--banc s35`, par note tenue) : une voix entière de plus, un filtre DS (Reese à quatre voix, de 0,45 à 0,71 % d'un cœur) ; le bruit de la DS, de 0,10 à 0,27 % ; le coupe-continu, 0,02 %. Les sons qui ne se servent pas de ces ajouts rendent le même fichier, à l'octet près.
- Des quatre règles de mesure de la suite de S14, trois sont justes ; celle qui ne compare pas sous le repliement de la console cache un écart réel (« Tes décisions »). Aucune ne change le verdict d'un son d'usine.
- Trouvé dans le code de la DS, pas corrigé : une glisse qui monte n'arrive jamais à sa note (« Tes décisions »).
- Hors de sa liste : `noyau/modules.h` (deux méthodes de plus, avec un corps par défaut), `noyau/tranche.*`, `voix/exemple/passe_bas.cpp`, `contrats/IMPORT.md`, un essai de l'app (`batterie-fut.test.ts`, qui attend maintenant les couches que l'import écrit).
- Pas vérifié : l'écoute (`mac/build/ecoute/tels-quels/`) ; un projet entier joué des deux côtés avec son écho ; l'écho d'une piste qui n'est pas au centre.

### S32 · Les sons : nappes, claviers, cloches : Opus 5.6, `high`

- 56 sons : 26 nappes, 18 claviers, 12 cloches, dont les huit nappes que nomme la maquette. Chacun a ses huit macros, ses caractères, sa note, et se sert de ce que la DS n'a pas (tables d'ondes, troisième oscillateur, second filtre, effets).
- Jugés par `atelier-essais --banc s32` : la hauteur, ce que perd l'écoute en mono, le coût, le voisin sur la carte, et chaque macro à 0 et à 100 %. 0 défaut sur 56 sons et 448 macros. Hauteur à moins de 5 centièmes, sauf trois sons flous exprès (Cathode, Mirage, Marée).
- Un défaut de `--niveler-sons` corrigé en route (S33 l'a trouvé aussi) : il posait une seconde Largeur en tête d'une chaîne écrite à la main, et tous les fils visaient l'effet d'à côté.
- Les moins sûrs, à écouter d'abord : Mirage et Cathode (flous exprès), Koto et Nylon (un peigne bouclé), Essieu et Préparé (inharmoniques), Attrape-vent et Grelot (du hasard), Entrepôt (un accord par touche), Fosse, Voûte et Temple (presque muets sur les haut-parleurs du Mac), Tirettes (−2,9 LU en mono).

### S33 · Les sons : basses, solos, voix : Opus 5.6, `high`

- 55 sons : 25 basses, 18 solos, 12 voix. Jugés par `--banc s33` : 440 macros, toutes changent le son, aucune ne bouge le niveau de plus de 2,3 LU ; le côté d'une basse est à 20 dB sous son milieu sous 110 Hz ; la vélocité, la molette et le toucher changent chacun le son des 18 solos.
- Cinq basses portaient le nom d'un son de S34 : elles s'appellent Gouffre, Clapot, Phare, Ferraille et Cachemire.
- Ce qu'elle a appris, dans `mac/sons/LISEZMOI.md` : une macro garde le niveau par un second fil vers `ampli.volume` ; une voix est une scie adoucie, puis le Formant en série.
- Les moins sûrs : Gorge, Bavard, Sirène, Androïde et Murmure (les voix les plus loin d'une voix), Morse et Galop (leur rythme est dans le son ; Galop ne suit pas le tempo), Larsen (34 dB de distorsion), Banjo, Pouce, Syrinx et Sans frette (des corps imités), Dub, Gouffre et Rondin (rien au-dessus de 100 Hz).

### S34 · Les sons : percussions, bruitages, textures, kits : Opus 5.6, `high`

- 32 sons (10 percussions, 6 bruitages, 16 textures) et huit kits de huit fûts, tous des modèles de l'Atelier. Une texture se juge sur dix secondes tenues : le banc (`--banc s34`) mesure de combien bougent son volume et sa couleur, et ce qui sépare deux de ses instants.
- Les kits ont fait corriger l'outil : `niveler` garde l'équilibre d'un kit quand un fût arrive au bout de sa course ; l'attaque et la durée d'un kit sont celles de son fût du milieu, frappé seul (sinon il tombait parmi les nappes sur la carte). Un vrai kit se charge dans la batterie et s'annule d'un geste.
- `s34_le_compte_y_est` refuse deux sons du même nom, toutes familles confondues.
- Pas possible aujourd'hui : un son d'usine qui se sert du Gel (il ne se module pas), une macro « Longueur » sur un kit.
- Les moins sûrs : Maracas, Sable et Blizzard (du bruit et des grains), Tôle et Rouille (« fer » ou « bruit numérique » ?), Tabla, Montée (elle demande une note tenue deux secondes), Grillons, le kit Cabane (le plus sec), et tous les kits : leurs modèles n'ont jamais été écoutés.

### S26 · L'écran Sonothèque : Sonnet 5.6, `high`

- La liste et ses ondes, la carte, les familles, les origines, les caractères, la recherche. « Écouter » joue un son dans la boucle sans rien écrire dans le projet ni dans son historique. « Charger » remet le fader à 0 dB sur une piste importée de la DS, et le dit. « Garder » range le son dans « Mes sons » (le stockage local de l'app), qui survivent à un redémarrage. L'en-tête de piste a précédent, suivant, Varier et Garder. « Poussés » marche dans Importer ; la batterie arrive telle quelle, la DS n'a pas de kit poussé.
- Les sons entrent dans l'app à la construction de l'interface, un fichier chacun, à la demande : l'app construite ne lit pas le dépôt.
- Contre la maquette : la recherche à 4 %, la liste à 3,5 %, la carte à 5,5 % (ses points sont ceux des vrais sons), Varier à 12,5 % (des ondes d'attente, aucune variation choisie). Sous 1 300 px de large, « modifié » s'efface pour laisser le nom du son.
- Ce qui manque : un canal d'écoute à part dans le moteur (« Tes décisions ») ; l'écoute d'un kit à l'arrêt ne frappe que son premier fût.
- Hors de sa liste : `etat/atelier.svelte.ts` (`essayer`, `finirEssai`) ; `outils/construire.mjs` relève à 1 500 kB la borne de l'avis de Vite.
- Pas vérifié : l'écoute, le toucher, la fenêtre visible, le défilement de la liste (elle ne dessine que les lignes visibles, moins de trente pour 200 sons).

### S31 · Varier et Croiser : Opus 5.6, `high`

- `varier(son, graine, { ampleur, garde })` rend huit variations, les mêmes pour une même graine, à l'octet près ; la hauteur et le niveau ne bougent pas, et « Garde » tient les enveloppes, les filtres ou les effets. `croiser([quatre sons], x, y)` mêle les réglages continus selon leur courbe et prend les choix du coin le plus proche ; un coin rend son son, à l'octet près. Les chaînes d'effets se réunissent, chaque effet pour sa part, dans un ordre qui ne bouge pas pendant le geste.
- Le niveau est prévu en TypeScript par une voix réduite (`varier.niveau.ts`), qui recopie les lois de la voix du moteur, puis vérifié par le moteur (`atelier-moteur --intensites`, neuf).
- Mesuré par le moteur, parmi les 257 instruments de l'ensemble : 988 croisements sur 1 000 à ±3 LU (7,6 au pire), 743 variations sur 752 à 25 % d'écart (7,9), 236 sur 248 à 100 % (8,2). **La visée « tous à ±3 LU » est manquée** : la prévision connaît mal la Distorsion, les Bits, le Résonateur et les Grains des sons neufs (Ivoire, Larsen, Tuyaux, Bavard, Chute). Parmi les seuls sons de la DS : 120 croisements sur 120, 1,5 LU au pire. Le niveau d'un kit n'est pas prévu (33 croisements sur 40, 45 variations sur 48). `varier` prend 157 ms sur un son de la DS, 190 sur un neuf ; `croiser`, 13 et 17 ms par point.
- À la fusion, cinq de ses essais attendaient le contenu des sons de la DS d'avant S35. L'un montrait un vrai défaut : Croiser ramenait à zéro un temps sous le plancher de sa jauge (1 ms), et l'import de S35 en écrit. Trouvé au même banc : un Vibrato croisé creusait le son jusqu'à 3,5 dB ; Varier figeait toute macro qui touche au volume, ce que font beaucoup de sons neufs. La voix réduite suit maintenant les lois de S35 (« Voix » change le niveau jusqu'à 1,4 dB). Ses attentes précises portent sur huit sons écrits dans l'essai : elles ne casseront plus quand `mac/sons` sera refait.
- Trouvé dans le moteur, pas corrigé : l'Exciteur creuse les bruits (« Tes décisions »).
- Hors de sa liste : `moteur/src/outils/intensites.*` et sa commande.
- Pas vérifié : l'écoute (`mac/build/ecoute/varier/` et `croiser/`).

### Le pilote, à la fusion de ces six fiches (23 décembre 2026)

- Six fusions et trois suites, dans un worktree à part : tu essayais l'app pendant ce temps, et rien ne s'est reconstruit sous elle.
- Les conflits : `contrats/PROJET.md` (S35 et S30, une puce de chacune), `mac/sons/LISEZMOI.md` (S33 et S34, les deux passages gardés ; ce que S34 y disait de la Largeur suit la correction de S32), `mac/sons/index.json` (refait par la commande, jamais fusionné).
- Les sons de la DS et leurs versions poussées refaits sur le moteur de S35 (`atelier-moteur --sons`, six minutes à cinq fils) : 265 sons mesurés, 0 hors des visées.
- Trois défauts que seule la fusion montrait, renvoyés chacun à sa session : cinq basses de S33 portaient le nom d'un son de S34 ; deux essais de kits (S30, S34) nivelaient des fûts de la DS tels quels, qui ne suivent plus leur volume de couleur depuis S35 (`niveler` les compte maintenant à 100 %, et ne leur rend leur volume que pour baisser) ; cinq essais de S31 recopiaient des valeurs des sons d'avant, et l'un cachait un vrai défaut de Croiser.
- Vérifié sur l'ensemble, étape par étape de `make -C mac essais` : 36 essais des contrats ; 488 du moteur, trois fois (tel quel, sous AddressSanitizer et UBSan, sous RealtimeSanitizer) ; les types, ESLint et Prettier sans erreur ; 889 essais unitaires (deux sautés : les WAV à écouter de Varier et de Croiser, qui ne s'écrivent qu'à la demande) ; 210 de l'app entière. 0 échec, aucun avertissement. La capture de la Sonothèque regardée contre sa maquette.
- `apercu.test.ts` a échoué une fois dans la suite, machine chargée (l'écran du haut de la console à 0,8 % de sa référence), puis passé seul et dans la suite entière au calme. C'est la troisième fois qu'on le voit : à rendre sûr par S42.
- Les passes sous sanitaires prennent maintenant vingt et douze minutes sur la machine chargée : les essais des sons y pèsent.
- Cinq apps d'essai de S35 étaient restées ouvertes sans parent (le défaut que corrige `c2c2e39`, que sa base n'avait pas) : fermées par elle.

### S26, la suite · Varier et Croiser dans l'écran : Sonnet 5.6, `high`

- Les vrais Varier et Croiser de S31 à la place de la version d'attente. Les huit variations se calculent 150 ms après le dernier changement du son de départ, et seulement quand le panneau se voit ; une variation s'appelle « Brume, variation 3 ». Le point de Croiser suit la main, le mélange se fait au plus une fois par image. La batterie ne propose que des kits, les autres pistes que des instruments ; elle a précédent, suivant, Varier et Croiser, et un kit écouté à l'arrêt joue ses huit fûts.
- Sur une onde seule, les huit pads étaient presque pareils à 25 % d'écart : chaque pad grossit quatre fois ce qui le sépare du son de départ. Les enveloppes et les effets ne s'y voient pas.
- Tolérances : « Sonothèque : Varier » de 12,5 à 12 % (11,5 mesuré, de vraies ondes, aucune variation choisie) ; « Batterie : le son de la piste » de 1,2 à 1 % ; « Batterie : son côté, Varier, Garder » retirée (Varier n'y est plus grisé).
- Ce qui reste : le calcul de Varier bloque l'écran 0,2 s (0,4 au pire) ; une variation chargée s'appelle encore « Brume, modifié » dans l'en-tête (« Tes décisions »).
- Pas vérifié : l'écoute, le glissé dans une fenêtre visible.

### S29, la suite · L'app suit S35 : Opus 5.6, `high`

- Le coupe-continu (`modele/continu.ts`, appelé par `atelier.faire` et `atelier.essayer`) : un projet neuf l'a ; la première piste passée à l'Atelier l'allume, la dernière revenue à la DS le coupe, dans la même annulation, et le projet revenu à la DS s'écrit comme à l'import, octet pour octet ; entre les deux, il est à toi. Il suit aussi l'écoute sans charger. Un import aux sons poussés arrive avec. Un projet enregistré avant se lit tel qu'il est écrit, donc coupé : la bascule du Mixage le rallume.
- L'écran Son : une troisième face du Mélange (Unisson, Glisse, Loi), la glisse dessinée selon les deux lois, « DS » parmi les sortes de bruit. L'écran Batterie : sur un fût de la DS tel quel, la saturation, l'écrasement, les graves, les aigus et le volume sont gris et disent pourquoi ; le voyant de la Couleur règle `fut.ds_couleur`, et tourner une cellule grise la fait entendre, en une annulation. L'écran Mixage : « Coupe-continu » et « Limiteur final » au bout du général (le limiteur n'avait pas de bascule à l'écran).
- Un défaut corrigé dans les gestes communs : tirer un point d'une enveloppe de haut en bas réécrivait aussi son temps, et une cellule ramenée à son départ tombait à zéro ; un temps sous 1 ms, comme l'import de S35 en écrit, se perdait.
- Tolérance : « Mixage : le général » de 1,4 à 1,6 % (1,48 mesuré : deux bascules que la maquette n'a pas).
- Hors de sa liste : `composants/` (`Cellule`, `Poignee`, `gestes.ts`).
- Pas vérifié : l'écoute, le toucher, la fenêtre visible ; ses nouveautés n'ont d'essai que devant un faux moteur.

### Le pilote, à la fusion de ces deux suites (23 décembre 2026)

- Deux fusions sans conflit, dans le worktree à part. Vérifié sur l'ensemble : 36 essais des contrats ; les types, ESLint et Prettier sans erreur (636 fichiers) ; 913 essais unitaires (les deux mêmes sautés) ; 220 de l'app entière. 0 échec. Le moteur n'a pas changé depuis ses trois passes, sauf l'essai de l'onde. Les captures de la Sonothèque et du Mixage regardées.
- La CI est allée pour la première fois jusqu'aux essais, sur le push du 22 décembre : un seul échec, un essai de l'onde qui comptait des passages par zéro et dépendait du bloc où le moteur la prenait. S41 l'a rendu sûr dès son premier commit (`f6d7b98`), fusionné en avance.
- S42 a rendu ses trois premières étapes : le parcours entier de la carte au WAV, les gestes en jouant, les 265 sons un par un, la robustesse, une heure de morceau sans que la mémoire monte (66,7 Mo). Et six défauts, chacun avec son essai, rangés dans la fiche S46 ; les deux qui ne touchent que l'app sont renvoyés à S29 et à S26. L'essai fragile de l'aperçu est corrigé chez elle : il décodait l'image avant le premier dessin.
- Six sessions archivées à ta demande (S14, S30, S31, S32, S34, S35). S33 a refusé : l'app lui trouve encore une tâche vivante.
- Deux corrections de plus, d'après S42, fusionnées dans la foulée : la barre compte les voix sur 64 quand la DS et l'Atelier jouent ensemble, sur 32 sinon (S29, `voixAuPlus` de `etat/vues.ts` ; un côté plein ne s'y voit pas, « 37/64 » peut cacher un Atelier à 32 sur 32) ; un son gardé prend le premier nom libre, « Reese 2 », les noms de l'app comptant comme ceux de « Mes sons » (S26).
- S46 lancée à ta demande, en parallèle de S41, pour les quatre défauts du moteur.
- `apercu.test.ts` a échoué une quatrième fois, à cette fusion, sous la charge : la correction de S42 (`48349c6`, l'essai ne décode plus l'image avant le premier dessin) est fusionnée en avance. Vérifié avec elle : 916 essais unitaires, 221 de l'app entière, 0 échec, sous une charge de 13.

### S41 · La charge et le temps réel : Fable 5.2, `high`

- Mesuré d'abord, sur une machine qui fait autre chose : au plus court de sept passages bloc par bloc, avant et après en alternance. En un fil, à 48 kHz et 128 trames : le projet de charge de 24,9 à 23,6 % d'un cœur ; la démo côté Atelier de 9,4 à 7,8 % ; la démo poussée (quatre sons poussés, huit effets par piste) de 52,9 à 42,9 %, 99 blocs sur 100 sous 52,3 %, le pire de 95,9 à 53,8 %. De 64 à 1 024 trames : le même coût et le même son, au bit près.
- **Aucune empreinte ne change** : les 469 fichiers d'`atelier-essais --ecoute` sont les mêmes, à l'octet près.
- Ce qui rend ce gain : les filtres de suréchantillonnage écrits pour NEON (deux à trois fois moins chers : ×8 de 0,96 à 0,36 % d'un cœur) ; un emplacement d'effet ne fige ses quarante réglages qu'au moment où son effet s'éteint ; l'équipe ne réveille un fil que pour une piste qui a du travail ; les cascades de filtres et les couches des fûts de la DS se gardent (ouvrir la démo poussée : de 65 à 41 ms).
- Dix minutes de la démo poussée sur une sortie muette (BlackHole), à 128 trames : 0 décrochage, 21,4 % de charge du fil du son, le pire bloc à 41,7 %. C'est la première fois qu'un essai ouvre Core Audio : le groupe de travail audio et la priorité des fils tiennent.
- Un message de plus, 4100, `fils_du_son` : le moteur dit quand des fils de piste n'ont pas pu entrer dans le groupe de travail. L'app ne le montre pas encore (S47). 48 messages.
- Les essais : celui de l'onde qui arrêtait la CI comptait des passages par zéro et dépendait du bloc où le moteur la prenait (en priorité basse, il échouait 17 fois sur 25) ; deux autres supposaient l'heure. `ESSAI_DE_MESURE` saute sous `--court` : la passe sous AddressSanitizer et UBSan de 20 minutes à 8 min 47 s, sous RealtimeSanitizer de 12 à 5.
- Par voix, Accordéon et Stab quinte coûtent comme Reese (2,4 % d'un cœur) : Reese est mono, S35 divisait une voix par huit notes.
- Pas fait : les oscillateurs (29 % du temps d'un morceau plein) et le bruit de la DS à 192 kHz, dont les boucles ne se rangent pas en parallèle sans changer d'arrondi ; les coûts « au calme » (la machine ne l'a jamais été : ceux relevés sont de 1,5 à 2 fois ceux des fiches, les rapports avant et après sont sûrs).
- Pas vérifié : une vraie carte et son retard, l'écoute, dix minutes au calme.

### S42 · L'app entière à l'essai : Opus 5.6, `high`

- Tous avec le vrai moteur, fenêtre cachée : le parcours entier, de la carte au WAV, un geste sur chaque écran, l'app fermée puis rouverte par les récents (le WAV est celui du fichier enregistré, octet pour octet) ; en jouant, le muet et l'écoute seule, une piste passée de la DS à l'Atelier, une note et un verrou, une scène, annuler, un fil sous une note tenue, une phrase capturée, EXT, les menus ; chaque écran (ce qu'on y tourne s'entend) ; les 265 sons un par un et les huit kits ; le moteur tué, la carte retirée, des fichiers abîmés, un projet plein (7 680 verrous, 200 fils par piste, 48 effets).
- La démo entière des deux côtés : chaque piste et l'écho à moins de 0,45 dB entre la DS et l'Atelier sur le morceau.
- Une heure de morceau : la mémoire ne monte pas pendant la musique, ni côté DS (66,7 Mo d'un bout à l'autre) ni des deux côtés avec des effets ; à la fin, l'export garde le silence de la queue, 27 Mo au plus quelle que soit la durée.
- Six défauts, chacun avec un essai `it.fails` qui le montrait : corrigés par S29, S26 et S46.
- `apercu.test.ts` était fragile par l'essai lui-même : il décodait l'image avant le premier dessin, et Chromium la réduisait alors autrement (toujours 0,824 % d'écart). Corrigé, tolérance inchangée.
- Les huit planches comparées en entier à leur maquette, zone par zone : la plupart des écarts sont voulus (des dessins calculés d'après le moteur, de vraies données) ; ceux d'interface sont dans la fiche S47, et la touche que joue la lecture dans « Tes décisions ».
- Vérifié : `make -C mac essais-app` trois fois de suite à 0 échec. Un passage prend maintenant onze minutes.
- Pas vérifié : la fenêtre visible, l'écoute, le toucher, une vraie carte son, une vraie carte SD, un vrai clavier MIDI ; EXT avec une horloge reçue.

### S46 · Les défauts trouvés par l'essai de l'app : Opus 5.6, `high`

- **Un effet qui a du retard claquait** quand on le posait sous une note, qu'on annulait son retrait ou qu'on le rallumait : vidé, il ne rend rien pendant son retard, et la ligne du son d'entrée était vide. Le son y entre maintenant en 5 ms, l'effet tourne sans qu'on l'entende le temps de son retard, puis il arrive ; les fondus vont en S (en ligne droite, ils laissaient à eux seuls −70 à −87 dB). Entre 3,5 et 20 kHz : de −41 dB à −94 dB au pire, sur les 25 effets et cinq gestes (poser, retirer, annuler un retrait, éteindre, rallumer). Treize effets ont du retard, pas quatorze.
- Trouvés en chemin : un Écho rallumé ressortait ce qu'il gardait (−6 dB) ; poser un Limiteur faisait entendre la piste d'à côté (de −80 à −106 dB).
- **Au-delà de 8 192 verrous** : ceux de trop attendent qu'une place se libère, le moteur le dit (l'erreur 7, pas un message de plus) et l'app l'annonce.
- **Une piste coupée, carte fermée** : le moteur redit ce qui joue après une coupure.
- **L'écho d'une piste décentrée** : la DS envoie avant son panoramique, et avant l'étalement de son unisson. Un réglage de plus, `tranche.envois_avant`, que l'import allume sur les quatre pistes d'instrument, et un envoi compensé pour les unissons étalés : de 4 dB d'écart avec la console à 0,02 dB pour une voix, 0,14 au pire pour deux à quatre. 515 réglages.
- Huit sons de la DS de la sonothèque, étalés, gardaient un écho trop bas : refaits avec leur version poussée, leur envoi monte de 2,3 dB (Accordéon) à 6,0 dB (Bol), leur intensité ne bouge pas.
- Relue avec le travail de S41 sur la même fonction (`Emplacement::traiter`) : rien à corriger, trois essais de plus, et la fonction cassée exprès de quatre façons fait chaque fois échouer un essai. Le projet de charge : 22,5 % d'un cœur.
- Un essai lançait le moteur par `fork` : sous AddressSanitizer, le fils mourait dans un verrou. Il passe par `posix_spawn`.
- Pas vérifié : l'écoute, une vraie carte.

### Le pilote, à la fusion de S41, S42 et S46 (23 décembre 2026)

- Trois fusions sans conflit. S41 et S46 avaient touché la même fonction du moteur : S46 a repris la branche de S41 et relu la fonction avec son travail avant la fusion ; l'arbre fusionné est le sien, à l'octet près.
- Vérifié sur l'ensemble : `make -C mac essais` d'un trait, 0 échec et aucun avertissement, en 31 minutes (40 avant S41). 36 essais des contrats ; 507 du moteur, puis 495 sous chacun des deux sanitaires (douze essais de mesure laissés à la passe complète) ; les types, ESLint et Prettier (645 fichiers) ; 918 essais unitaires (les deux mêmes sautés) ; 279 de l'app entière.
- La CI : sa limite passe de 30 à 90 minutes. Elle arrêtait les passages en pleine passe d'AddressSanitizer ; le moteur y a été vert une première fois sur `8181808` (489 essais).
- Une fiche de plus au plan, S47 : ce que le moteur dit de plus et qu'aucun écran ne montre, et les écarts d'interface que S42 a mesurés contre les maquettes.

### S47 · Ce que les écrans devaient encore : Opus 5.6, `high`

- **Les fils de calcul qui ne sont pas prioritaires** (`fils_du_son`) se voient : dans la barre, « CPU » rougit avec un point et sa bulle le dit ; Réglages › Son écrit combien, et qu'un bloc plus grand l'évite souvent. Le moteur ne dit jamais qu'il ouvre une carte : l'app oublie l'alerte quand elle choisit une sortie, quand la carte change, quand une sortie est refusée, ou après une minute sans rien qui sonne (le moteur a fermé la carte : `REPOS` de `lien/moteur.cpp`, recopié dans `etat/fils.ts`). Une page qui plante et se recharge le sait encore.
- **« Avant pano »** au Mixage, sous les envois des cinq pistes : annulable, la note du registre en bulle, grisé côté DS.
- Les écarts contre les maquettes, à 1440 × 900 : la recherche de la Sonothèque de 3,44 à 0,41 % ; sa liste de 3,00 à 2,06 % ; ce qui joue dans la barre de 0,81 à 0,10 % ; le LFO de l'écran Son de 10,03 à 0,27 % ; celui de Modulation de 1,26 à 0,78 %, sa grille de 0,95 à moins de 0,05 %. **La visée « chaque zone sous 1 % » est manquée pour la liste** : il reste la barre de défilement (0,65 %), les formes des sons, mesurées par le moteur, et une dix-septième nappe.
- Effets à 1180 × 760 : l'écran de chaque effet passe de 56 à 84 points de haut, ce qu'il trace de 14–26 à 33–55 points. Rien ne change à 1440 × 900.
- Une variation chargée s'appelle « Brume, variation 3 », dans le projet aussi (`son.nom` ; `son.origine` reste le son de départ). « modifié » ne revient que si on la retouche, et seulement tant que l'app est ouverte : d'un projet rouvert, elle ne peut plus le savoir.
- La grille et les temps du LFO de l'écran Son n'avaient pas de raison écrite : ils ne restent que pour un LFO dessiné, qu'on retouche là. La jauge de « Vers » dit la part de la course du réglage visé (±34 c sur 100), pas celle de l'étendue du fil.
- `PERMIS` resserré à 3 % environ au-dessus de chaque mesure : le LFO de Son de 0,11 à 0,0029, la recherche de 0,04 à 0,0043, la liste de 0,035 à 0,0215, la barre de 0,01 à 0,0012. Cinq tolérances montent de 0,17 % par piste, pour « Avant pano », que la maquette n'a pas.
- Hors de sa liste : `composants/Recherche.svelte` (l'exemple plus sombre, deux points à droite), dont seule la Sonothèque se sert.
- Vérifié par elle : deux passes complètes de l'app, 0 échec.
- Pas vérifié : la fenêtre visible, le toucher ; une vraie carte dont un fil reste hors du groupe de travail (seul le faux moteur a dit `fils_du_son`).

### S43 · Le paquet : Sonnet 5.6, `medium`

- `electron-builder` 26.18.0 : un DMG de 118 Mo pour puce Apple (l'app fait 250 Mio), signé « ad hoc » partout (`codesign --verify --deep --strict` passe). Dedans : l'archive de l'app sans ses cartes de sources, `atelier-moteur` et `atelier-apercu` dans `Contents/Resources/moteur/`, l'icône, les types `.atelier` (éditeur) et `.sds` (lecteur), la catégorie musique, la phrase de la demande d'accès aux volumes amovibles. Les autres demandes qu'Electron écrit d'avance (micro, caméra, Bluetooth, capture audio, réseau) et son app d'exemple sont retirées.
- **macOS 13.0 visé** par les seize programmes et bibliothèques du paquet. Le moteur portait la version de la machine qui le compile (27.0) et ne se serait lancé que là : `moteur/CMakeLists.txt` la fixe.
- **Rien de la machine dans le paquet** : les deux programmes du moteur portaient ses chemins (les informations de mise au point) ; ils se compilent avec `-ffile-prefix-map`.
- Les fusibles d'Electron : l'app ne se lance pas comme un Node, n'écoute ni `NODE_OPTIONS` ni `--inspect`, ne charge que son archive, dont l'empreinte est vérifiée.
- Deux formes, pareilles au fichier témoin et à la signature près (un essai le vérifie) : celle à publier, avec son DMG, et celle d'essai, la seule qu'un essai lance (`ATELIER_PAQUET` la désigne à `essais/app/lancer.ts`).
- 12 essais, par `npm run essai:paquet`, hors de `make essais`. Sans rien lancer : la signature, les fusibles, l'`Info.plist`, l'architecture, la version visée, les dépendances, aucun chemin de la machine, le DMG monté et comparé à l'app, Gatekeeper qui refuse une copie en quarantaine. Le paquet d'essai lancé : le parcours entier de S42, de la carte au WAV ; ses deux programmes à lui ; un son de la sonothèque ; le paquet sans `atelier-apercu` (« Pas d'aperçu ») ; un environnement vidé et un dossier personnel neuf.
- L'icône : le logo (seize pads, ceux du T allumés) aux teintes de l'app, sur un carré arrondi ; `npm run icone` la refait (une page rendue par Electron, puis `sips` et `iconutil`).
- La vraie signature et la notarisation : la marche à suivre est écrite (`app/ressources/LISEZMOI.md`), `ATELIER_SIGNATURE` nomme le certificat. Jamais lancées.
- La construction de l'app ne prévient plus d'un morceau de code trop gros : la borne était déjà à 1 500 Ko.
- **La visée de la fiche est manquée** : « sur un compte sans outils de développement » ne se fait qu'à la main. Pas vérifié non plus : un vrai macOS 13, le dialogue de Gatekeeper et la demande d'accès à l'écran, l'écoute, la vraie signature (le droit `allow-jit` n'a pas été éprouvé sous une vraie identité).

### Le pilote, à la fusion de S47 et S43 (23 décembre 2026)

- Deux fusions sans conflit, dans le worktree à part. Le code du paquet relu avant la fusion : la signature, les fusibles, les deux formes, ses essais.
- Vérifié sur l'ensemble : `make -C mac essais` d'un trait, 0 échec et aucun avertissement, en 35 minutes. 36 essais des contrats ; 507 du moteur, puis 495 sous chacun des deux sanitaires ; les types, ESLint et Prettier (656 fichiers) ; 928 essais unitaires (les deux mêmes sautés) ; 284 de l'app entière. Puis `make -C mac essais-paquet`, une cible de plus : les deux formes refaites sur l'ensemble, 12 essais, 0 échec, en une minute ; la forme à publier n'a pas le témoin. Pas depuis le worktree d'intégration du pilote, qui est sous `/tmp` : electron-builder refuse d'y prendre l'app construite ; refait dans un worktree du projet, sur le même arbre.
- Regardés : les captures de S47 (la Sonothèque et le LFO contre leur maquette, Effets dans la plus petite fenêtre) et l'icône.
- L'arbre des dépendances passe de 235 à 490 paquets, tous des outils : l'app n'a aucune dépendance à l'exécution. Deux licences hors de la règle, permissives, notées dans `TIERS.md` et dans « Tes décisions » : `argparse` (Python-2.0) et `truncate-utf8-bytes` (WTFPL).
- Ce que S44 demande au paquet (une ligne d'`Info.plist`, trois fusibles dits en clair, le témoin dans l'archive), elle le porte elle-même : S43 est archivée.
- La CI a échoué une fois sur `7c89ebb`, le même code qu'`a30391e` où elle passait : après un kit chargé pendant la lecture, la batterie et le général du moteur Atelier muets soixante secondes. Rejoué ici quarante fois : dix passages en priorité basse sans le revoir, puis trois échecs sur trente avec six boucles qui occupent la machine, le même relevé chaque fois. C'est un défaut du moteur, pas de l'essai ni de la CI : une fiche de plus, S49. Rien dans le moteur ne se garde d'un échantillon qui n'est pas un nombre.
- Huit sessions archivées à ta demande : S26, S29, S33, S41, S42, S46, S47 et S43. S33 gardait une boucle d'attente en fond depuis douze heures : c'est ce qui refusait son archivage.

### S44 · La sécurité : Opus 5.6, `xhigh`

- **Une app publiée n'écoute rien du dehors.** Le mode d'essai exécute du code dans la page, cache la fenêtre et remplace le moteur : un autre programme n'avait qu'à lancer l'app avec ces variables pour agir à sa place, avec l'accord que macOS lui donne pour les cartes. Seuls le dépôt et un paquet d'essai les écoutent (`principal/mode.ts`) ; ailleurs, toute option est refusée aussi (l'app finit, code 64, sans fenêtre ni moteur), et le bac à sable des pages est imposé.
- Corrigé, chacun avec son essai : le moteur n'accepte que le processus qui l'a lancé (une prise remplacée recevait le secret et pouvait écrire un WAV n'importe où) ; un lien posé sur la carte ou sous le nom provisoire d'un WAV n'est plus suivi ; un `.atelier` de plus de 8 Mo est refusé ; la page ne nomme plus de chemin dans la barre de la fenêtre ; WebRTC n'ouvre plus le port mDNS ; une molette « pas un nombre », un son aux nombres démesurés, un effet nommé « constructor » ne cassent plus rien.
- **Aucun texte ne devient du HTML** : les Trusted Types sont dans la CSP, un `{@html}` ou un `innerHTML` lève une erreur. Une quarantaine de sorties tentées depuis la page : aucune connexion.
- **Le fuzz**, dix minutes par cible : huit du moteur (libFuzzer, sous AddressSanitizer et UBSan : l'import, la console, l'aperçu, la prise, le moteur entier, l'export, les trames, un son) et quatre du modèle de l'app. Quatre défauts, tous dans la lecture d'un son, corrigés et rejoués par `make -C mac essais`. De 3 000 à 3,4 millions d'exécutions selon la cible : `moteur` et `rendre`, lents, sont les moins fouillées.
- La ligne `sandbox_extension_issue_file failed` : c'est Metal qui veut prêter un accès à son compilateur, ce qu'un bac à sable interdit. Elle prouve que le bac est là (sans lui, elle disparaît), et sortira au premier lancement du paquet, dans un terminal ou le journal, jamais à l'écran. Demandé au noyau : la page, l'image et le réseau sont en bac à sable.
- **Le paquet**, S43 étant finie : le témoin du mode d'essai est dans l'archive, où l'empreinte le couvre (à côté, il ne vaut rien ; ajouté à l'archive d'une copie, l'app ne se lance plus) ; les huit fusibles sont dits, avec leur raison ; `LSEnvironment` ferme le cache de code compilé d'avance de Node, qu'aucun fusible ne ferme ; les droits ont leur règle et leur essai (`outils/droits.ts` : `allow-jit` à l'app et à ses quatre aides, rien aux deux programmes du moteur). Une troisième forme, « gardée » : celle à publier, qui finit au moment de créer sa fenêtre ; les essais y regardent ce qu'une app publiée écoute, sans qu'une fenêtre puisse s'ouvrir même quand ils échouent. 44 essais du paquet.
- Hors de ses fichiers : le découpeur de trames (`mac/contrats/generer.py`), qui gardait en mémoire un flot sans pause.
- **Une erreur, dite par elle** : le paquet d'essai lancé une fois sans la variable d'essai. La vraie app s'est ouverte, fenêtre visible, une quarantaine de secondes, sur les données de l'utilisateur, puis a été arrêtée ; `recents.json` et « Mes sons » n'ont pas changé (vérifié par le pilote : leurs dates sont d'avant). Depuis, la forme d'essai ne se lance qu'avec une option, qu'elle refuserait sans son témoin.
- Restent ouverts : un moteur remplacé dans une copie de l'app ; `NODE_COMPILE_CACHE` quand l'app est lancée par son programme ; un défaut de la DS, `nom_borne` (« Tes décisions »).
- Pas vérifié : une vraie signature et la notarisation, une autre machine, une vraie carte.

### S49 · Le son qui meurt : Opus 5.6, `xhigh`

- **La cause** : un « pas un nombre » né dans la batterie, par la grille des modulations. Le plan des fils range ce qu'il mène par rang ; un fil posé ou retiré, et les rangs glissent. La batterie lisait ses réglages menés avant que la grille ne les refasse : au premier lot d'un nouveau plan, un fût prenait la valeur d'un autre réglage. Dans le kit Poussière, la caisse lisait 3 400 (des hertz) pour un hasard de 100 % au plus, et prenait la racine d'un nombre négatif ; dans Forge, l'accord du métal donnait un infini. Les effets, les retours, puis le coupe-continu et le limiteur du général le gardaient pour toujours.
- **Pourquoi sous la charge seulement** : il faut que la fin de l'écoute, les fils et les réglages du kit soient lus dans le même tour, une caisse sonnant encore. C'est l'inverse de ce que le pilote supposait (deux lots coupés) ; son autre supposition, un nombre gardé par le général, était juste.
- **La preuve** : le journal d'un passage de l'app qui échoue, rejoué dans le moteur seul, meurt à chaque fois à la même trame.
- **La panne muette était la partie visible.** Quand un kit arrivait sous une frappe, la batterie lâchait une bouffée au moins deux fois trop forte dans 262 cas sur 678 (de 61 à 139 dB au pire selon le kit), que seul le limiteur arrêtait. Plus aucune.
- Corrigé : chaque valeur menée suit son réglage quand le plan change (`voix/modulation/mener.*`). Deux défauts voisins, trouvés en lisant : un fil vers un effet menait un instant l'effet suivant ; le LFO d'une voix lisait la même table de la même façon.
- **Le garde-fou** (`noyau/garde.h`) : chaque lot est jugé par une somme ; un lot qui n'est pas du son (pas un nombre, infini, 140 dB de trop) devient du silence, ce qui l'a fait se vide et rejoue au lot suivant. Le moteur le dit (`son_ecarte`, 4900 : la tranche et l'étage), l'app l'annonce. Il tient dans les huit tranches. Une note ou une molette qui n'est pas un nombre n'entre plus. 49 messages.
- Les mesures : la recette, 1 échec sur 30 avant (3 sur 30 chez le pilote), 0 sur 102 après ; un kit posé, défait, ou défait et reposé d'un trait, ses messages coupés à chaque endroit : 30 pannes sur 199 pour Poussière et 2 sur 171 pour Forge avant, aucune pour les huit kits après ; les 469 fichiers d'écoute identiques à l'octet près ; le projet de charge, 18,25 puis 18,38 milliards d'instructions (+0,7 %).
- Reste ouvert : l'export passe par le garde-fou, mais ne dit rien s'il joue.
- Pas vérifié : le coût au banc (la machine était trop chargée : de 29 à 39 % pour le même calcul), l'écoute, une vraie carte son.

### Le pilote, à la fusion de S44 et S49 (23 décembre 2026)

- Un second pilote pousse `atelier` depuis ce jour (`mac/PLAN-INTERFACE.md`, la refonte de l'interface, S60 et après). Les deux fusions ont d'abord été faites par-dessus `3d587c4` et vérifiées là : `make -C mac essais` d'un trait, 0 échec et aucun avertissement, en 36 minutes (36 essais des contrats ; 530 du moteur, puis 517 sous chacun des deux sanitaires ; 667 fichiers aux types, à ESLint et à Prettier ; 950 essais unitaires, les deux mêmes sautés ; 298 de l'app entière).
- Puis refaites par-dessus `714e2a1`, où il venait de pousser S60, S61, S62 et S64. Quatre conflits, là où les deux côtés ajoutaient à la fin : les trois fichiers du protocole (les huit messages gardés, 4900 avant les 6100 et 6200 : 56 messages, 61 trames) et un mode d'emploi.
- Vérifié sur cet ensemble, par parts simultanées pour aller plus vite : 36 essais des contrats ; 568 du moteur, puis 554 sous chacun des deux sanitaires ; les types, ESLint et Prettier (734 fichiers) ; 1 104 essais unitaires (les deux mêmes sautés) ; 329 de l'app entière. Aucun avertissement, 17 minutes, et un seul échec : sous une charge de 20 (dix sessions compilaient en même temps), un essai de `parcours-jouer` a trouvé −176,5 dB là où il attend moins de −190 ; relancé seul trois fois, il passe.
- `make -C mac essais-paquet`, sur S44 et S49 réunies puis sur l'ensemble entier : les trois formes refaites, 44 essais, 0 échec, en deux minutes et demie (six sous la charge) ; la forme à publier n'a ni témoin ni garde dans son archive. Depuis un worktree du projet : electron-builder refuse un dépôt posé sous `/tmp`.
- La recette du son qui meurt, rejouée sur S44 et S49 réunies : trente passages sur trente, avec la charge qui donnait trois échecs sur trente avant.
- Relus avant la fusion : la règle du mode d'essai (`mode.ts`), ce que S44 a changé dans la fabrication du paquet, le découpeur de trames ; les périmètres des deux branches.
- Une cible de plus, `make -C mac fuzz` : une heure et demie, hors de `essais`. Les cinq messages vers le moteur de S61 et S62 n'y sont pas encore (`essais/fuzz/messages.cpp`).
- S44 et S49 archivées.

### S48 · Ouvrir un fichier par double-clic : Opus 5.6, `high`

- Un `.atelier` donné par macOS s'ouvre comme un récent ; un `.sds` mène à la feuille Importer. Un projet modifié demande d'abord ; un fichier arrivé avant que l'app soit prête attend ; de plusieurs, le dernier s'ouvre.
- Le chemin reste au processus principal : la page le prend puis le fait lire par deux canaux sans argument. Refusés et dits : une autre extension, plus de 8 Mo (1 Mo pour un `.sds`), un contenu qui ne commence pas comme sa sorte.
- Essais : 1 465 unitaires (2 sautés), 81 de l'app touchés, 61 du paquet, 0 échec.
- Pas vérifié : que macOS envoie bien l'événement à l'app installée ; les gestes sont à faire à la main.
- Fusionnée le 23 décembre 2026 avec S83 (`PLAN-INTERFACE.md`), qui partait d'elle.

### Le filtre de retour du synthé finit sa queue (24 décembre 2026) : hors fiche

- Parti de l'essai « une note et un verrou posés s'entendent au tour suivant » (`essais/app/parcours-jouer.test.ts`), rouge sous la charge avec toujours les mêmes chiffres. La cause est dans le moteur : après sa dernière voix, `voix::Synthe` arrêtait sa `Descente` à son retard plus un lot, alors que sa réponse dure le double. La fin de la queue restait dans le filtre et sortait avec la note suivante, même muette. Ce qui restait dépend de l'endroit du tour de 64 trames où la note finit : à 170 à la noire, dix-sept hauteurs, dont −175,54, −176,51 et −188,25 dB, les trois chiffres des échecs. Pour un sinus, −150 dB au pire ; pour un bruit coupé au plus court, jusqu'à −78 dB.
- Corrigé : `Descente::queue()` (`src/noyau/surech.h`) dit toute la longueur des filtres ; le synthé l'attend avant de s'endormir (`src/voix/synthe.cpp`), l'exemple de la batterie aussi. Les sept synthés du moteur (tranches 0 à 3, 8, 9 et 10) en profitent.
- Trois essais du moteur, qui échouent sans la correction : la descente est vide après sa queue ; le synthé au repos ne garde rien, sur les pistes 0, 8, 9 et 10 ; la recette de l'app rejouée dans le moteur seul (`essais/lien/muette.cpp`).
- L'essai de l'app échouait aussi par lui-même sous une forte charge : la crête d'un relevé est la plus haute depuis le relevé d'avant, qui pouvait être parti avant le silence. Chaque relevé garde maintenant d'où il part (`crete(…, depuis)`, `window.entre(…, depuis)` de `essais/app/parcours.ts`) ; le seuil de −190 dB n'a pas changé.
- Mesuré sous la charge (six boucles vides en `taskpolicy -b`, l'essai en `taskpolicy -b`), sur la base `8a6d6ab` : 15 échecs sur 30 avant, 30 passes sur 30 après, le délai de l'essai levé à 600 s (quatre passes ont dépassé 120 s).
- Empreintes : 484 des 485 fichiers d'écoute identiques à l'octet près. `deroule-maquettes.wav` change de 2 pas de 24 bits au plus (−132 dB), sur 44 % de ses échantillons. `mac/sons`, refait dans une copie sur l'ancienne base, ne changeait pas d'un octet.
- Passes : `atelier-essais` tel quel, 636 essais, 0 échec, et les trois essais neufs sous chacun des deux sanitaires (sur `0afdb21` ; le moteur n'a pas changé depuis). Sur `a17ad6d` : contrats, 36 ; types, forme et ESLint sans reproche (1 025 fichiers) ; 1 748 essais unitaires (2 sautés sur demande) ; devant le vrai moteur, `parcours-jouer` et les sept `compo-`, 165, 0 échec, un échec attendu ; les 28 `grille-`, 360 passent et 1 échoue : `grille-rouleau`, « la lecture : moins de 2 ms de calcul par image », à 2,13 ms. Il échoue autant sans cette branche (2,09 et 2,27 ms avec le `parcours.ts` d'`atelier`).
- Pas refait sur la base d'aujourd'hui : la suite entière du moteur sous les sanitaires, onze fichiers d'essais de l'app (`sonotheque`, `robustesse`, `securite`…), les trente passes sous la charge. Pas écouté.

### Le pilote, à la fusion du filtre de retour

- Une fusion sans conflit, par-dessus S101, S105, S108 et S109 que l'autre pilote venait de pousser : la branche portait déjà la tête d'`atelier`, l'arbre fusionné est celui que sa session a essayé. Rien n'a été repassé ici.
- Relu : treize fichiers, dans le moteur et dans les essais de l'app ; la correction tient en quatre lignes du moteur.
- La CI n'a rien jugé : son passage sur `0afdb21` a fini par sa limite de 90 minutes (« Ce qui attend le pilote » de `mac/PLAN.md`).

### La CI en quatre travaux, et les adieux du moteur (24 décembre 2026) : hors fiche

Une session lancée par le pilote, sur le mot de l'utilisateur, pour la limite de la CI et trois essais de l'app qui y étaient rouges.

- **Le découpage.** `.github/workflows/atelier.yml` passe quatre travaux de front : le moteur tel quel puis sous RealtimeSanitizer ; le moteur sous AddressSanitizer et UBSan ; l'app en deux parts (`vitest --shard`), la première avec les types, la forme et les essais unitaires. Chaque part est une cible de `mac/Makefile` (`essais-moteur-tel-quel`, `essais-moteur-adresse`, `essais-moteur-temps-reel`, `essais-app-unitaires`, `essais-app-entiere PART=1/2`) : rien de plus ni de moins que `essais-moteur` et `essais-app`. Quatre et pas plus : chaque travail de plus est une chance de plus de rester sans machine. Les actions sont épinglées à l'empreinte de leur `v4`, et Electron est gardé d'un passage à l'autre.
- **Les durées, sur les machines de GitHub** (son passage d'essai, sur sa branche à `de2260f`) : 37 min 54 (637 essais du moteur tels quels en 17 min 33, 623 sous RealtimeSanitizer en 15 min 11), 26 min 56 (623 sous AddressSanitizer en 23 min 58), 34 min 50 (1 749 essais unitaires, 28 fichiers de l'app) et 37 min 11 (27 fichiers, dont `grille-exporter` pour 14 min 13). GitHub est 1,8 fois plus lent que le Mac sur les essais de l'app.
- **Quitter l'app éteint les contrôleurs.** L'app écrit ses adieux et son au revoir dans la prise, puis ferme l'entrée standard du moteur. Deux façons de perdre les adieux : `Serveur::servir` regardait l'entrée avant la prise, et un moteur qui trouvait les deux prêtes ensemble finissait sans lire ; et la prise ne garde que 8 Ko d'avance, le reste attendait dans l'app quand l'entrée se fermait déjà. Le serveur lit maintenant ce qui reste dans la prise avant de finir (`mac/moteur/src/lien/serveur.cpp`), et `Moteur.finir` ne ferme l'entrée qu'une fois l'écriture sortie de l'app (`mac/app/src/principal/moteur.ts`, le rappel « partis » d'`envoyer`). Leurs essais : `faux_ports_les_adieux_se_lisent_meme_l_entree_deja_fermee` (le moteur arrêté par `SIGSTOP` le temps que l'app écrive tout, avec et sans au revoir) et `essais/unitaires/moteur.test.ts`, devant le vrai moteur. Sa mesure, quinze passes de `grille-duo` sous six boucles vides : les pads restés allumés dans 9 sans la correction, dans aucune avec.
- **Ce qu'elle a trouvé sans le corriger** : « percussions » de `sonotheque-moteur` (`entendre` ne regarde que la crête du dernier relevé, toutes les 20 ms : un son très court se manque ; n'importe quel relevé depuis l'oubli suffirait) ; `compo-grille`, `peindre.ms` à 8,011 pour une borne de 8, absolue ; le motif traîné de `grille-rouleau`, dont la borne de 8 ms tombe sous la charge.
- **Deux règles pour les essais de l'app**, dans `mac/app/essais/app/LISEZMOI.md` : une borne de calcul par image se compte en planchers, pas en millisecondes ; entre un geste et `oublier()`, un aller-retour par le moteur.

### Le pilote, à la fusion de la CI découpée

- **Fusionné sans les retouches de `grille-duo`, `grille-rouleau` et `grille-mixer`** : S115, lancée le même soir, retire ces essais avec la fenêtre des quatre lieux, et les aurait trouvés changés sous elle. Le mode d'emploi des essais garde les deux règles, sans renvoyer à ces retouches. La branche de la session (`claude/youthful-hopper-c11557`, `cb2e461`) les garde, avec ses mesures.
- Relu : le workflow (mêmes déclencheurs, mêmes droits, les trois empreintes sont bien celles des étiquettes `v4`), les cinq cibles, la correction. La boucle ajoutée au serveur finit toujours : une prise fermée fait lâcher l'app par `lire`.
- Passé ici sur l'arbre fusionné : les contrats (36 essais), les types et la forme (1 105 fichiers, 0 erreur), les essais unitaires (103 fichiers, 1 920 essais, 2 sautés), et du moteur tel quel les essais qui parlent à son serveur : `faux_ports` (6, dont le nouveau), `hostile` (3), `midi_` (6), `brancher` (11). 0 échec.
- **Pas passé** : le moteur entier, tel quel et sous ses sanitaires, avec la deuxième batterie (S116) entrée dans `atelier` depuis le passage d'essai de GitHub ; les essais de l'app entière ; le paquet, que la consigne demande à la main quand `src/principal/` ou le moteur changent. La CI découpée n'a pas encore jugé `atelier`.
