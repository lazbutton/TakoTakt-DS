# outils : ce que le moteur fait sans l'app

- `atelier-moteur --rendre <x.sds> <x.wav>` : rend le projet hors ligne. Options : `--frequence` (48000), `--format 24|32` (24 bits, ou 32 bits flottants), `--mesures n` (sinon un tour : quand accords, pistes et batterie se retrouvent à leur début), `--pistes` (un fichier par piste qui s'entend, dans le dossier `x.wav` ; ils partent ensemble, et chacun dure jusqu'à son silence), `--avance` (une ligne par centième fait). `-` : le projet vient de l'entrée standard. Le même projet donne le même fichier, octet pour octet. Après la dernière mesure, tout s'éteint (30 s au plus, puis un fondu).
- `atelier-moteur --importer <x.sds>` : le projet en JSON, tel que le dit `mac/contrats/IMPORT.md`.
- `atelier-moteur --demo <x.sds>` : écrit la démo de la DS.

- `atelier-apercu <x.sds> <x.png>` : **un autre programme**, à côté du moteur. Les deux écrans de la DS pour ce projet, à l'arrêt, page Pas : 512 × 780, l'écran du haut, 12 lignes noires, l'écran du bas. 0 : écrit ; 1 : projet illisible ou image pas écrite ; 2 : mal appelé.

`commandes.*` (la ligne de commande), `rendre.*`, `importer.*`, `wav.*` (écrit à côté, ne prend son nom qu'une fois complet). `importer_son` : S14.

`apercu.c` compile l'interface de la DS (`source/ds/ui.c`, `dessin.c`, `images.c`), son cœur et la fausse DS de ses essais (`essais/faux_ds.c`, `png.c`, `hote/`), tels quels, sans `NB_VOIX_MAX` : l'aperçu est celui d'une DS, pas d'un iPhone. Un programme à part, parce que le cœur a ses variables globales et que celui du moteur est compilé pour 32 voix. Il refait les gestes de l'essai d'interface : pour la démo, son image est `essais/captures/pas.png`, octet pour octet (`contrats/vecteurs/apercu/`, qui dit comment refaire la référence). « CPU 62 % » vient de la fausse DS : ce n'est pas la charge du projet. Une fonction ajoutée à `plateforme.h` ou à `nds.h` s'y retrouve par `faux_ds.c` ; un nouveau fichier de `source/ds/` dont `ui.c` a besoin s'ajoute à `CMakeLists.txt`.

Un champ ajouté à `projet_t` s'ajoute à `importer.cpp` : un essai lit les en-têtes de la DS et le réclame.
