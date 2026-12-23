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
