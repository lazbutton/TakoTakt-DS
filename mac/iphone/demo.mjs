// La démo de la DS, reprise par l'Atelier comme le ferait la feuille Importer, et écrite en « .atelier » : le morceau
// que l'app pose dans son dossier la première fois.
//
//   node mac/iphone/demo.mjs <fichier.atelier>
//
// Rien n'est recopié : le vidage de la démo est celui des contrats, la reprise et l'écriture celles de l'app (modele/),
// que Vite charge sans les construire.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const MAC = join(dirname(fileURLToPath(import.meta.url)), '..');
const APP = join(MAC, 'app');
const DEMO = join(MAC, 'contrats', 'vecteurs', 'import');

const sortie = process.argv[2];
if (sortie === undefined) {
  console.error('node mac/iphone/demo.mjs <fichier.atelier>');
  process.exit(2);
}
const { createServer } = await import(pathToFileURL(createRequire(join(APP, 'package.json')).resolve('vite')).href);
const vite = await createServer({
  root: APP,
  configFile: false,
  logLevel: 'error',
  appType: 'custom',
  server: { middlewareMode: true, watch: null, ws: false },
  optimizeDeps: { noDiscovery: true },
});
try {
  const { importerProjet } = await vite.ssrLoadModule('/src/modele/importer.ts');
  const { ecrireProjet } = await vite.ssrLoadModule('/src/modele/ecrire.ts');
  const sds = new Uint8Array(readFileSync(join(DEMO, 'demo.sds')));
  const texte = ecrireProjet(importerProjet(JSON.parse(readFileSync(join(DEMO, 'demo.json'), 'utf8')), sds));
  mkdirSync(dirname(resolve(sortie)), { recursive: true });
  writeFileSync(sortie, texte);
} finally {
  await vite.close();
}
