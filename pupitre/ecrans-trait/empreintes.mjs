// La version du Pupitre a-t-elle bougé ? node empreintes.mjs [nom…] compare à empreintes.json ; --garder : l'état d'aujourd'hui devient la référence.
import { createHash } from 'node:crypto'; import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { Toile } from './toile.js'; import { MODES, HORS_PAGES } from './pages.js';
const args = process.argv.slice(2), garder = args[0] === '--garder', tous = [...new Set([...MODES.flatMap((m) => [...m.pages, ...(m.kit ?? [])].map((q) => q.f)), ...HORS_PAGES])].filter((n) => existsSync(`./${n}.js`)), ref = existsSync('empreintes.json') ? JSON.parse(readFileSync('empreintes.json', 'utf8')) : {}, o = {}, bouges = [];
for (const n of garder || !args.length ? tous : args) {
  const { FICHE: F, dessiner, cachette } = await import(`./${n}.js`), h = createHash('sha1'), r = { actif: -1, ...F.repos }, bout = (q) => ({ ...r, v: F.molettes.map(q) });
  const cas = [...Array.from({ length: 9 }, (_, i) => [r, (r.t ?? 0) + i * 0.37]), [{ ...r, ...F.tourne }, F.tourne?.t ?? r.t ?? 0], [bout((m) => m.de ?? 0), r.t ?? 0], [bout((m) => m.a ?? (m.choix ? m.choix.length - 1 : 100)), r.t ?? 0]];
  for (const [e, t] of cas) { const T = new Toile(); dessiner(T, e, t); h.update(T.gris()); if (cachette) { cachette(T, { ...e, ...F.calme }, t, 1); h.update(T.gris()); } } o[n] = h.digest('hex').slice(0, 12); if (ref[n] && ref[n] !== o[n]) bouges.push(n);
}
if (garder) { writeFileSync('empreintes.json', JSON.stringify(o, null, 1)); console.log(Object.keys(o).length, 'empreintes gardées'); } else { console.log(bouges.length ? `la version du Pupitre a bougé : ${bouges.join(' ')}` : `la version du Pupitre n'a pas bougé (${Object.keys(o).length} écrans)`); process.exitCode = bouges.length ? 1 : 0; }
