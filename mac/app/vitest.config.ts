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
    ...(process.env.GITHUB_ACTIONS === 'true' ? { reporters: ['default', 'github-actions', new AuFil()] } : {}),
    environment: 'node',
    fileParallelism: !app && !paquet,
    testTimeout: app || paquet ? 120_000 : 10_000,
    hookTimeout: app || paquet ? 120_000 : 10_000,
  },
});
