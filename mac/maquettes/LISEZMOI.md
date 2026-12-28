# maquettes : les photos de référence

Les neuf planches des maquettes, à 1440 de large : huit écrans de 1440 × 900 (`Main`, `Modulation`, `Effets`, `Sonotheque`, `Batterie`, `Pas`, `Mixage`, `Importer`) et la planche de style (`Style`, 1440 × 1672). L'interface se compare à elles : `comparerAMaquette` de `mac/app/essais/captures/comparer.ts`.

Elles sont photographiées par la fenêtre cachée d'Electron (`mac/app/outils/photographier.mjs`), à une image par pixel, avec la police Inter que l'app embarque : le même moteur de rendu que l'app. `make -C mac maquettes` les refait d'après `outils/maquettes_mac.py` ; une maquette retouchée se rephotographie, puis se committe.

`Main.png` est l'écran Son. Les mesures et les teintes exactes sont dans `outils/maquettes_mac_base.py`.

## grille : la nouvelle interface

`grille/` : les 29 planches de la nouvelle interface (`mac/PLAN-INTERFACE.md`), photographiées de la même façon : 28 écrans de 1440 × 900 (le mode simple, les contrôleurs, le mode complet) et la planche du système (`Systeme`, 1440 × 1300). `make -C mac maquettes-grille` les refait d'après `outils/maquettes_grille.py`, et recopie `grille/donnees.json` : le morceau que ces planches montrent (ses accords, ses notes, ses scènes, ses volumes), dont l'app se fait un projet pour se comparer à elles.

`grille/Main.png` est Composer, en mode simple, sur la batterie. Les mesures et les teintes exactes : `outils/maquettes_grille_base.py`.

## compo : Compo, repensé

`compo/` : les 17 planches de `mac/PLAN-COMPO.md`, photographiées de la même façon, chacune à sa taille : douze écrans de 1440 × 900, trois de 2560 × 1440 (`CompoGrand`, `CompoGrandMelodie`, `CompoGrandQuatre`), un de 1920 × 1080 (`CompoMoyen`) et la planche des tailles. `make -C mac maquettes-compo` les refait d'après `outils/maquettes_compo.py`, et recopie `compo/donnees.json` : le morceau que ces planches montrent (celui de la grille, avec une sixième piste), ce que montre chacune, et la mise en page à six tailles de fenêtre.

`compo/Compo.png` est Compo sur la batterie. La règle des tailles est `regler()` du générateur.

## batterie : la batterie, repensée

`batterie/` : les 12 planches de `mac/PLAN-BATTERIE.md`, onze écrans de 1440 × 900 et un de 2560 × 1440 (`DrumsGrand`). Elles viennent d'`outils/maquettes_batterie/`, une maquette jouable faite des lois du moteur : `node outils/maquettes_batterie/construire.js` écrit la page à ouvrir (`build/maquettes-batterie/index.html`) ; `toile.js --photos` refait les photos, avec le Chrome du Mac ; `donnees.js` les recopie ici et refait `batterie/donnees.json` : le morceau qu'elles montrent, et leur mise en page à six tailles de fenêtre.

`batterie/Drums.png` est l'écran d'un kit : ses huit lignes, le fût choisi en grand, son panneau.

## etabli : l'établi, pour Mac, iPad et iPhone

`etabli/` : les 47 planches de `mac/PLAN-IPHONE.md`, la nouvelle interface (une planche se nomme `etabli/Compose`). Les cinq sections (`Song`, `Compose`, `Sound`, `Mix`, `Live`) à cinq tailles : le Mac (1440 × 900, sans suffixe), `Iphone` (844 × 390 : l'iPhone se tient à l'horizontal, et seulement ainsi), `Ipad` (1180 × 820), `Debout` (820 × 1180) et `Grand` (2560 × 1175, avec son étagère) ; puis les états qui comptent, au Mac (`SoundPick`, `SoundNames`, `SoundEffects`, `Kit`, `KitHit`, `KitSample`, `ComposeNote`, `ComposePattern`, `ComposeIdea`, `SongNew`, `LiveTracks`, `Tracks`, `Eight`, `Plan`) et à l'iPhone (`SoundPickIphone`, `KitIphone`, `ComposePartsIphone`, `ComposePatternIphone`, `TracksIphone`, `EightIphone`, `PlanIphone`).

Elles viennent d'`outils/maquettes_etabli/`, une maquette qu'on touche, muette, faite des dessins de l'app : `node outils/maquettes_etabli/planches.mjs` les photographie avec le Chrome du Mac, à une image par point (deux pour l'iPhone), et refait `etabli/donnees.json` : le morceau qu'elles montrent, et pour chacune ce qu'elle montre, l'état qui la pose, ses mesures et la place de chaque écran. Les règles de l'écran, les gestes et ce qui manque : `outils/maquettes_etabli/LISEZMOI.md`.

`etabli/Compose.png` est COMPOSE sur la piste CHORDS : le gué, l'arc, la grille, ASK TAKO.

## bureau : la nouvelle fenêtre du Mac

`bureau/` : les planches de `mac/PLAN-MAC.md`, à 1440 × 900 (une planche se nomme `bureau/compo`). Les quatre lieux (`compo`, `sound`, `mix`, `live`), leurs tiroirs et leurs états (`kit`, `accords`, `motif`, `type`, `banque`, `kits`, `vst`, `effets`, `synthes`) et les feuilles (`chansons`, `neuf`, `export`, `reglages`, `horloge`, `greffons`). `node outils/maquettes_bureau/photos.mjs` les refait, avec le Chrome du Mac ; la maquette, ses règles et son mode d'emploi : `outils/maquettes_bureau/LISEZMOI.md`. Les plugins qu'elles montrent sont inventés.
