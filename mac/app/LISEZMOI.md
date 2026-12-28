# app : l'app de TakoTakt Atelier

Electron, TypeScript strict, Svelte 5, Vite. Elle lit la carte de la DS, importe ses projets et les joue avec le son exact de la DS ; coupe, isole, enregistre, rouvre, exporte un WAV. Le processus principal : `src/principal/` ; ce que la fenêtre voit : `src/pont/api.ts` ; le projet : `src/modele/` ; ce que l'interface sait et fait : `src/interface/etat/` ; la fenêtre, et comment y poser un lieu ou une feuille : `src/interface/fenetre/`.

- `npm ci` : les dépendances, telles que `package-lock.json` les fige (`make -C mac` le fait).
- `npm start` : compile dans `mac/build/app/` et ouvre l'app (il faut le moteur : `make -C mac moteur`).
- `npm run verifier` : `svelte-check` (les types, en TypeScript 7), ESLint, Prettier. `npm run forme` remet en forme.
- `npm test` : les essais unitaires (`essais/unitaires/`, et tout `src/**/*.test.ts`).
- `npm run essai:app` : l'app entière, fenêtre cachée, sans carte son (`essais/app/`).
- `npm run paquet` : le DMG et l'app, dans `mac/build/paquet/` (`ressources/LISEZMOI.md`) ; `npm run essai:paquet` l'essaie (`essais/paquet/`). `npm run icone` : l'icône.
- `npm run maquettes` : rephotographie les maquettes (voir `mac/maquettes/`). `npm run comparer -- capture.png Main` : une capture contre sa maquette.

`src/gen/` est fabriqué depuis `mac/contrats/` (`npm run contrats`), non suivi par git.

Hors du Mac (l'iPhone, l'iPad), l'interface n'a pas Electron autour d'elle : `src/pont-coque/` lui fournit le même `window.atelier` dans la page, au-dessus d'une coque. `node outils/construire.mjs` écrit aussi ce qu'une coque embarque, `mac/build/app/coque/`. Son mode d'emploi : `src/pont-coque/LISEZMOI.md`.

## Le mode d'essai

`ATELIER_ESSAI=1` : fenêtre cachée, moteur lancé avec `--sans-son`, pas d'icône dans le Dock. `ATELIER_DONNEES` (les données de l'app), `ATELIER_CAPTURE` (un PNG de la fenêtre par `capturePage`), `ATELIER_RESULTAT` (ce que l'essai a vu, en JSON), `ATELIER_VOLUMES` (le faux `/Volumes`), `ATELIER_RESTE=1` (reste ouverte et obéit aux ordres de l'essai), `ATELIER_MOTEUR` (un autre `atelier-moteur`). `essais/app/lancer.ts` fait tout cela, et lance Electron avec `--force-device-scale-factor=1` : une capture fait 1440 × 900 quel que soit l'écran.

## TypeScript 7 et ESLint

Le compilateur est TypeScript 7 ; `svelte-check` s'en sert par `@sveltejs/ts-content-mapper` (`contentMappers` de `tsconfig.json`). `typescript-eslint` ne lit pas encore TypeScript 7 : `eslint.config.js` lui donne TypeScript 6 (`typescript-6`), pour l'analyse seulement.

La fenêtre, et comment y poser un lieu, une feuille, une vue et leur essai : `src/interface/fenetre/LISEZMOI.md`.
