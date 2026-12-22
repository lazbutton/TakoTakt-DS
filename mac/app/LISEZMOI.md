# app : l'app de TakoTakt Atelier

Electron, TypeScript strict, Svelte 5, Vite. Pour l'instant une coque : une fenêtre vide aux teintes des maquettes, qui tient le moteur (lancé, relancé, arrêté) et dit où il en est, lit et écrit les fichiers, trouve la carte de la DS. Le processus principal : `src/principal/` ; ce que la fenêtre voit : `src/pont/api.ts` ; le magasin : `src/interface/etat/`.

- `npm ci` : les dépendances, telles que `package-lock.json` les fige (`make -C mac` le fait).
- `npm start` : compile dans `mac/build/app/` et ouvre l'app (il faut le moteur : `make -C mac moteur`).
- `npm run verifier` : `svelte-check` (les types, en TypeScript 7), ESLint, Prettier. `npm run forme` remet en forme.
- `npm test` : les essais unitaires (`essais/unitaires/`, et tout `src/**/*.test.ts`).
- `npm run essai:app` : l'app entière, fenêtre cachée, sans carte son (`essais/app/`).
- `npm run maquettes` : rephotographie les maquettes (voir `mac/maquettes/`). `npm run comparer -- capture.png Main` : une capture contre sa maquette.

`src/gen/` est fabriqué depuis `mac/contrats/` (`npm run contrats`), non suivi par git.

## Le mode d'essai

`ATELIER_ESSAI=1` : fenêtre cachée, moteur lancé avec `--sans-son`, pas d'icône dans le Dock. `ATELIER_DONNEES` (les données de l'app), `ATELIER_CAPTURE` (un PNG de la fenêtre par `capturePage`), `ATELIER_RESULTAT` (ce que l'essai a vu, en JSON), `ATELIER_VOLUMES` (le faux `/Volumes`), `ATELIER_RESTE=1` (reste ouverte et obéit aux ordres de l'essai), `ATELIER_MOTEUR` (un autre `atelier-moteur`). `essais/app/lancer.ts` fait tout cela, et lance Electron avec `--force-device-scale-factor=1` : une capture fait 1440 × 900 quel que soit l'écran.

## TypeScript 7 et ESLint

Le compilateur est TypeScript 7 ; `svelte-check` s'en sert par `@sveltejs/ts-content-mapper` (`contentMappers` de `tsconfig.json`). `typescript-eslint` ne lit pas encore TypeScript 7 : `eslint.config.js` lui donne TypeScript 6 (`typescript-6`), pour l'analyse seulement.
