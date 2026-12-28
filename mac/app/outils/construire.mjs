// TakoTakt Atelier : compile l'app dans mac/build/app/ (« npm run construire »).
//
//   principal/principal.js   le processus principal d'Electron
//   pont/pont.cjs            le pont, chargé dans la fenêtre en bac à sable (CommonJS, un seul fichier)
//   interface/               la fenêtre : Svelte, ses feuilles de style, sa police
//   aquarium/                la page de l'iPad, que l'app sert sur le Wi-Fi (outils/aquarium.mjs)
//   coque/                   ce qu'une coque embarque (l'iPhone, la coque d'essai) : la page, pont-coque et l'interface,
//                            sans rien d'Electron ni de Node (src/pont-coque/). index.html est l'établi
//                            (src/interface/etabli/) ; fenetre.html, la fenêtre du Mac, pour les essais du pont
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

// La page d'une coque : l'interface et son pont dans la même page (pont-coque/page/). Elle vise le WebKit d'iOS 17, pas
// le Chromium d'Electron : la cible ne règle que la syntaxe (JavaScript et CSS), pas ce que le code appelle
// (pont-coque/LISEZMOI.md, « WebKit »). Deux pages : index.html, l'établi, que montre une coque ; fenetre.html, la
// fenêtre du Mac, que seuls les essais du pont ouvrent. Ce qu'elles partagent n'est écrit qu'une fois.
const paquet = JSON.parse(await readFile(join(APP, 'package.json'), 'utf8'));
await build({
  ...commun,
  root: join(APP, 'src', 'pont-coque', 'page'),
  base: './',
  plugins: [svelte({ configFile: join(APP, 'svelte.config.js') })],
  define: { VERSION_DE_L_APP: JSON.stringify(paquet.version) },
  build: {
    outDir: join(SORTIE, 'coque'),
    emptyOutDir: true,
    target: ['safari17', 'ios17'],
    // Sans cartes des sources : la coque embarque ce dossier tel quel, et elles doubleraient son poids.
    sourcemap: false,
    chunkSizeWarningLimit: 1500,
    rolldownOptions: {
      input: ['index.html', 'fenetre.html'].map((page) => join(APP, 'src', 'pont-coque', 'page', page)),
    },
  },
});

// La page que l'app sert à l'iPad (principal/aquarium.ts).
await mkdir(join(SORTIE, 'aquarium'), { recursive: true });
await writeFile(join(SORTIE, 'aquarium', 'aquarium.html'), await aquarium());
await copyFile(join(APP, 'ressources', 'aquarium', 'icone.png'), join(SORTIE, 'aquarium', 'icone.png'));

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
