import { svelte } from '@sveltejs/vite-plugin-svelte';
import { defineConfig } from 'vitest/config';

// Les essais unitaires : « npm test ». Ceux de l'app entière (essais/app/) se lancent à part, par
// « npm run essai:app » : ils ouvrent Electron, fenêtre cachée, l'un après l'autre.
const app = process.env.ATELIER_ESSAIS === 'app';

export default defineConfig({
  // Pour les modules « .svelte.ts » (le magasin d'etat/) : leurs $state se compilent.
  plugins: [svelte()],
  test: {
    include: app ? ['essais/app/**/*.test.ts'] : ['essais/unitaires/**/*.test.ts', 'src/**/*.test.ts'],
    environment: 'node',
    fileParallelism: !app,
    testTimeout: app ? 120_000 : 10_000,
    hookTimeout: app ? 120_000 : 10_000,
  },
});
