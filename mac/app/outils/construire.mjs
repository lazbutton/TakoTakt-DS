// TakoTakt Atelier : compile l'app dans mac/build/app/ (« npm run construire »).
//
//   principal/principal.js   le processus principal d'Electron
//   pont/pont.cjs            le pont, chargé dans la fenêtre en bac à sable (CommonJS, un seul fichier)
//   interface/               la fenêtre : Svelte, ses feuilles de style, sa police
//   aquarium/                la page de l'iPad, que l'app sert sur le Wi-Fi (outils/aquarium.mjs)
//   package.json             ce qu'Electron lit pour se lancer
import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { svelte } from '@sveltejs/vite-plugin-svelte';
import { build } from 'vite';

import { aquarium } from './aquarium.mjs';

const APP = join(dirname(fileURLToPath(import.meta.url)), '..');
const SORTIE = join(APP, '..', 'build', 'app');
const commun = { root: APP, configFile: false, logLevel: 'warn', clearScreen: false };

await build({
  ...commun,
  root: join(APP, 'src', 'interface'),
  base: './',
  plugins: [svelte({ configFile: join(APP, 'svelte.config.js') })],
  build: {
    outDir: join(SORTIE, 'interface'),
    emptyOutDir: true,
    target: 'chrome140',
    sourcemap: true,
    // La fenêtre se charge du disque : le conseil de découper un gros programme pour le Web n'a pas lieu d'être.
    // La borne reste, pour voir s'il double. (Les sons d'usine sont déjà à part, un morceau chacun.)
    chunkSizeWarningLimit: 1500,
  },
});

await build({
  ...commun,
  build: {
    outDir: join(SORTIE, 'principal'),
    emptyOutDir: true,
    target: 'node24',
    sourcemap: true,
    minify: false,
    ssr: join(APP, 'src', 'principal', 'principal.ts'),
    rollupOptions: { external: ['electron', /^node:/], output: { format: 'es', entryFileNames: 'principal.js' } },
  },
  ssr: { noExternal: true },
});

await build({
  ...commun,
  build: {
    outDir: join(SORTIE, 'pont'),
    emptyOutDir: true,
    target: 'chrome140',
    sourcemap: false,
    minify: false,
    lib: { entry: join(APP, 'src', 'pont', 'pont.ts'), formats: ['cjs'], fileName: () => 'pont.cjs' },
    rollupOptions: { external: ['electron'] },
  },
});

// La page que l'app sert à l'iPad (principal/aquarium.ts).
await mkdir(join(SORTIE, 'aquarium'), { recursive: true });
await writeFile(join(SORTIE, 'aquarium', 'aquarium.html'), await aquarium());
await copyFile(join(APP, 'ressources', 'aquarium', 'icone.png'), join(SORTIE, 'aquarium', 'icone.png'));

const paquet = JSON.parse(await readFile(join(APP, 'package.json'), 'utf8'));
await mkdir(SORTIE, { recursive: true });
await writeFile(
  join(SORTIE, 'package.json'),
  JSON.stringify(
    {
      name: paquet.name,
      productName: paquet.productName,
      version: paquet.version,
      description: paquet.description,
      author: paquet.author,
      private: true,
      type: 'module',
      main: 'principal/principal.js',
    },
    null,
    2,
  ) + '\n',
);
