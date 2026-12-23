# app : l'app entière, fenêtre cachée, sans carte son (`npm run essai:app`)

- `lancer.ts` : `lancerApp(nom, env)`. Sans rien de plus, l'app écrit son résultat et sa capture, puis se ferme. Avec `ATELIER_RESTE: '1'`, elle obéit : `app.page(code)` exécute dans la page, `app.quand(expression)` attend, `app.demander({ faire: 'dialogues', chemins })` répond d'avance aux boîtes de dialogue (un chemin, ou « enregistrer », « abandonner » ; sans réponse, c'est « annuler »), `{ faire: 'capture', chemin }` photographie. Si l'essai s'arrête, l'app se ferme.
- `faux-moteur.ts` : un vrai processus qui se lance et parle comme `atelier-moteur`, et rejoue `src/interface/etat/telemetrie-essai.json`. `ATELIER_MOTEUR: FAUX_MOTEUR` ; ses pannes (`FAUX_PANNE`) et son journal (`FAUX_JOURNAL`) : son en-tête.
- `processus.ts` : la famille d'un processus, ses prises réseau.
- `socle.test.ts` : elle affiche la version du moteur et ne laisse aucun moteur derrière elle. `coque.test.ts` : le moteur tué, figé, qui tombe toujours ; l'app fermée ou tuée ; le pont et ses refus ; les fichiers ; la carte retirée.
- `atelier.test.ts` : le jalon, avec le vrai moteur : la démo importée d'un faux volume, jouée, coupée, isolée, enregistrée, rouverte, exportée (le WAV de `--rendre`, octet pour octet) ; la fermeture sur un projet non enregistré. `cadre.test.ts` : le cadre et Importer contre leurs maquettes, et dans de petites fenêtres.

`sonotheque.test.ts` : la Sonothèque dans l'app construite (écouter sans écrire, charger, « Mes sons » après un redémarrage, « Poussés », Varier, Croiser, la batterie avec ses kits) et, avec deux cents sons inventés, dans la galerie. Après un changement de l'interface, `node outils/construire.mjs` avant de relancer ces essais seuls (`npm run essai:app` le fait).

Un faux volume va dans `ATELIER_VOLUMES`, sous `mac/build/`. Le journal d'un essai (ce que l'app et le moteur ont écrit) : `mac/build/essais-app/<nom>-<pid>/journal.txt`.

- `galerie.test.ts` : la galerie des composants photographiée, comparée zone par zone aux maquettes ; les gestes de la cellule avec de vrais événements ; 30 dessins animés : le temps de calcul par image partout ; les images sautées, qui se comptent à l'heure de l'écran, seulement sur demande et sur une machine calme (`make -C mac cadence`).
- `telemetrie.test.ts` : ce que le moteur dit de plus (scène, baisses, LFO, suiveur, ondes, spectres), devant le faux moteur puis avec le vrai ; et que rien ne se calcule quand personne ne regarde.
- `ecran-garde.test.ts` : un projet rouvert retrouve ses pages et ses voies.
- `reglages-claviers.test.ts` : la page Claviers devant un faux moteur qui a trois claviers.
- `claviers.test.ts` : jouer au clavier du Mac pendant la lecture, capturer, annuler, passer en EXT, avec le vrai moteur (sans port MIDI).
- `apercu.test.ts` : les deux écrans de la DS dans Importer, contre la maquette, pour un autre projet, et pour un fichier abîmé (S28).
- `pas.test.ts` : l'écran Pas, chaque geste avec de vrais événements et son annulation ; le calcul par image avec 640 notes.
- `menus.test.ts` : chaque entrée du menu de macOS choisie par son action (`{ faire: 'menu', id }`), et ce que la fenêtre en fait. `reglages.test.ts` : la fenêtre des réglages, la sortie changée pendant la lecture, redite à un moteur relancé.
