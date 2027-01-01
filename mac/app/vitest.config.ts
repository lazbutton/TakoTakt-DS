import { fileURLToPath } from 'node:url';

import { svelte } from '@sveltejs/vite-plugin-svelte';
import { defineConfig } from 'vitest/config';

import { AuFil } from './essais/au-fil.ts';

// Les essais unitaires : « npm test ». Ceux de l'app entière (essais/app/) se lancent à part, par
// « npm run essai:app » : ils ouvrent Electron, fenêtre cachée, l'un après l'autre.
const app = process.env.ATELIER_ESSAIS === 'app';
// « npm run essai:paquet » : l'app empaquetée (essais/paquet/), le paquet d'essai seulement. Lui seul ouvre une app :
// celui à publier n'est jamais lancé.
const paquet = process.env.ATELIER_ESSAIS === 'paquet';
const github = process.env.GITHUB_ACTIONS === 'true';
// Cette limite n'arrête qu'un essai figé. Ceux qui ne font que calculer (mille tirages, un morceau rendu) prennent deux
// fois plus longtemps sur les machines de GitHub qu'ici : quatre y frôlaient les dix secondes le 1er janvier 2027, et un
// de l'app entière, à 101 secondes, les deux minutes.
const LIMITE = app || paquet ? (github ? 240_000 : 120_000) : github ? 60_000 : 10_000;
const PAQUET_D_ESSAI = fileURLToPath(new URL('../build/paquet/essai/mac-arm64/TakoTakt Atelier.app', import.meta.url));

export default defineConfig({
  // Pour les modules « .svelte.ts » (le magasin d'etat/) : leurs $state se compilent.
  plugins: [svelte()],
  test: {
    include: paquet
      ? ['essais/paquet/**/*.test.ts']
      : app
        ? ['essais/app/**/*.test.ts']
        : ['essais/unitaires/**/*.test.ts', 'src/**/*.test.ts'],
    env: paquet ? { ATELIER_PAQUET: PAQUET_D_ESSAI } : {},
    // En partant, faire oublier à macOS les formes d'essai : il les ouvrirait à la place de l'app installée.
    globalSetup: paquet ? ['essais/paquet/oublier.ts'] : [],
    // Sur GitHub, ses rapports de toujours, et la raison d'un échec dès qu'il arrive.
    ...(github ? { reporters: ['default', 'github-actions', new AuFil()] } : {}),
    environment: 'node',
    fileParallelism: !app && !paquet,
    testTimeout: LIMITE,
    hookTimeout: LIMITE,
  },
});
