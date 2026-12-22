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

## Vague 3 (22 décembre 2026, en cours)

### S12 · Ce qui fait bouger le son : Opus 5.6, `high`

- Trois enveloppes (leurs deux courbes, la boucle) ; quatre LFO (huit formes dont le dessin à la main ; départ libre, à la note ou à la mesure) ; le suiveur, la note qui suit le glissé, la molette et le toucher adoucis ; ce que fait un fil de sa source vers une voix (courbe, « via », bornes, décalage, lissage). `voix/modulation/ds.h` : l'enveloppe et le LFO d'un son de la DS, pour S14.
- Mesuré : chaque étape d'enveloppe finit à une trame près, de 1 ms à 2 s (0,75 % dans le son ; visée : 1 %) ; un réglage mené par un LFO lent ne laisse aucune raie au-dessus de −180 dB (visée : −100) ; un LFO calé dérive de 10⁻¹² cycle en dix minutes sur le morceau, de 10⁻⁷ parti de la note ; la grille pleine, 176 fils sur 32 voix : 22 % d'un cœur (55 % avec courbe, « via », bornes et lissage partout). Contre le cœur de la DS : l'enveloppe à 0,30 dB au-dessus de −40 dB, le LFO à 0,0065 près sur 2 de course.
- Ajouté au registre : `courbe_attaque` pour chaque enveloppe (499 réglages). Une place de plus dans `Voix` (`etats_`).
- Ce qui reste, noté dans `PLAN.md` : les fils vers un effet, un fût ou la tranche (un correctif de `noyau/tranche.*` à poser après S08) ; un clic en Mono à la reprise d'une note, d'avant S12 ; `lfo.stereo`, sans effet (une décision).
- Pas vérifié : l'écoute (`mac/build/ecoute/modulations/`) ; ses essais avec les vrais oscillateurs et filtres.

### Le pilote, en passant à huit sessions à la fois

- **La CI échouait encore**, pour une autre raison : le clang de la CI (LLVM 23) inclut moins d'en-têtes standard que celui de la machine, et un `<algorithm>` manquait. Le moteur se compile désormais partout sans ces inclusions de courtoisie (`_LIBCPP_REMOVE_TRANSITIVE_INCLUDES`) : la même erreur sort ici.
- **Le Makefile** : `FILS` borne les compilations à la fois (`cmake --build --parallel` sans nombre en lançait autant que de fichiers) ; `essais-moteur` et `essais-app` pour une fiche qui ne touche qu'un côté ; `cadence` pour les images sautées, qui ne se comptent plus que sur une machine calme.

