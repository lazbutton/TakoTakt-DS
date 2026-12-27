// La liste des fichiers de la page : ceux qu'elle charge, de proche en proche (les `import`, et les dessins de `pages.js`).
//   node publier.mjs          → la liste, avec le poids de chacun
//   node publier.mjs --json   → la même, pour l'outil qui publie
import { readFileSync, statSync } from 'node:fs';
import { dirname, join, normalize } from 'node:path';
const ICI = new URL('.', import.meta.url).pathname, vus = new Set(), aVoir = ['index.html', 'style.css', 'maquette.js'];
const pages = readFileSync(`${ICI}pages.js`, 'utf8'), liste = pages.match(/const DESSINS = (\[\[.*?\]\]);/s)[1];
for (const [n, d = 'dessins'] of eval(liste)) aVoir.push(`${d}/${n}.js`);
while (aVoir.length) {
  const f = normalize(aVoir.pop()); if (vus.has(f)) continue; vus.add(f); if (!f.endsWith('.js')) continue;
  for (const m of readFileSync(ICI + f, 'utf8').matchAll(/(?:from|import)\s*\(?\s*['"](\.[^'"`$]+)['"]/g)) aVoir.push(join(dirname(f), m[1]));
}
const F = [...vus].sort();
if (process.argv.includes('--json')) console.log(JSON.stringify(F.map((f) => ({ as: f, path: ICI + f }))));
else { let total = 0; for (const f of F) { const o = statSync(ICI + f).size; total += o; console.log(String(o).padStart(7), f); } console.log(String(total).padStart(7), `en tout, ${F.length} fichiers`); }
