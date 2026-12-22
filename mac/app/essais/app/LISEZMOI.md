# app : l'app entière, fenêtre cachée, sans carte son (`npm run essai:app`)

- `lancer.ts` : `lancerApp(nom, env)`. Sans rien de plus, l'app écrit son résultat et sa capture, puis se ferme. Avec `ATELIER_RESTE: '1'`, elle obéit : `app.page(code)` exécute dans la page, `app.quand(expression)` attend, `app.demander({ faire: 'dialogues', chemins })` répond d'avance aux boîtes de dialogue, `{ faire: 'capture', chemin }` photographie. Si l'essai s'arrête, l'app se ferme.
- `faux-moteur.ts` : un vrai processus qui se lance et parle comme `atelier-moteur`, et rejoue `src/interface/etat/telemetrie-essai.json`. `ATELIER_MOTEUR: FAUX_MOTEUR` ; ses pannes (`FAUX_PANNE`) et son journal (`FAUX_JOURNAL`) : son en-tête.
- `processus.ts` : la famille d'un processus, ses prises réseau.
- `socle.test.ts` : elle affiche la version du moteur et ne laisse aucun moteur derrière elle. `coque.test.ts` : le moteur tué, figé, qui tombe toujours ; l'app fermée ou tuée ; le pont et ses refus ; les fichiers ; la carte retirée.

Un faux volume va dans `ATELIER_VOLUMES`, sous `mac/build/`. Le journal d'un essai (ce que l'app et le moteur ont écrit) : `mac/build/essais-app/<nom>-<pid>/journal.txt`.

- `galerie.test.ts` : la galerie des composants photographiée, comparée zone par zone aux maquettes ; les gestes de la cellule avec de vrais événements ; 30 dessins animés sans image sautée.
