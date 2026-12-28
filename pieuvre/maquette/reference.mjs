// Les images qui font foi : chaque état de la maquette, ses deux écrans aux vrais pixels de la DS (256 × 192), dans reference/.
// L'essai de la ROM rend les mêmes états et s'y compare. À refaire après tout changement de la maquette :
//   node reference.mjs            refait tout, et dit ce qui a changé
//   node reference.mjs --verifier ne touche à rien ; échoue si une image n'est plus celle de la maquette
import { existsSync, mkdirSync, readdirSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs';
import { imageDe } from './png.mjs';
import { preparer } from './pages.js';
import { PAGES, ecransDe } from './planche.mjs';

const ICI = new URL('.', import.meta.url).pathname, R = `${ICI}reference/`, verifier = process.argv.includes('--verifier'), T = `${R}.essai.png`;
await preparer(); mkdirSync(R, { recursive: true }); let change = 0; const vues = new Set();
for (const nom of Object.keys(PAGES)) {
  const E = ecransDe(nom);
  for (const e of ['haut', 'bas']) {
    const f = `${nom}-${e}.png`; vues.add(f); imageDe(E[e]).ecrire(T); const neuf = readFileSync(T);
    if (existsSync(R + f) && readFileSync(R + f).equals(neuf)) continue;
    change++; console.log(existsSync(R + f) ? 'changée' : 'neuve', f); if (!verifier) writeFileSync(R + f, neuf);
  }
}
unlinkSync(T); for (const f of readdirSync(R)) if (f.endsWith('.png') && !vues.has(f)) { change++; console.log('de trop', f); if (!verifier) unlinkSync(R + f); }
console.log(`${vues.size} images, ${change} changées`); process.exit(verifier && change ? 1 : 0);
