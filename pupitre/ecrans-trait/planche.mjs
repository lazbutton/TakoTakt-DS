// Plusieurs écrans sur une planche : node planche.mjs sortie.png <points> <colonnes> nom[:tourne|:cachette] nom…  Sans nom : tous, dans l'ordre du plan.
import { existsSync } from 'node:fs';
import { Toile, L, H } from './toile.js';
import { Image } from './image.mjs';
import { MODES, HORS_PAGES } from './pages.js';
const [, , sortie, k = '4', col = '4', ...voulus] = process.argv;
const tous = [...new Set([...MODES.flatMap((m) => [...m.pages, ...(m.kit ?? [])].map((p) => p.f)), ...HORS_PAGES])].filter((n) => existsSync(`./${n}.js`));
const E = [];
for (const q of voulus.length ? voulus : tous) {
  const [nom, quoi] = q.split(':'), { FICHE: F, dessiner, cachette } = await import(`./${nom}.js`), e = { actif: -1, ...F.repos, ...(quoi === 'tourne' ? F.tourne : quoi === 'cachette' ? F.calme : {}) }, T = new Toile();
  dessiner(T, e, e.t ?? 0); if (quoi === 'cachette') cachette?.(T, e, e.t ?? 0, 1); E.push(T.gris());
}
const K = +k, C = +col, m = Math.max(8, K * 3), R = Math.ceil(E.length / C), I = new Image(C * (L * K + m) + m, R * (H * K + m) + m, [34, 34, 38]);
E.forEach((g, i) => I.poser(g, m + (i % C) * (L * K + m), m + Math.floor(i / C) * (H * K + m), K)); I.ecrire(sortie); console.log(E.length, 'écrans');
