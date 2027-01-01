// Regarder la haute définition : node rendre-hd.mjs <sortie.png> <points d'image par point> <colonnes> nom[:tourne|:cachette|@secondes] nom…  Sans nom : tous.
//   node rendre-hd.mjs --tous : chaque écran dans une dizaine d'états, sans image : ce qui s'arrête, ce qui n'est pas un nombre.
import { ToileImage } from './toile-hd.js';
import { Image } from './image.mjs';
import { L, H } from './toile.js';
import { MODES, HORS_PAGES } from './pages.js';
import { secondes, TEMPO } from './musique.js';
const tous = [...new Set([...MODES.flatMap((m) => [...m.pages, ...(m.kit ?? [])].map((p) => p.f)), ...HORS_PAGES])], [, , sortie, pz = '4', pc = '4', ...voulus] = process.argv;
if (sortie === '--tous') {
  let mal = 0; for (const n of tous) { try { const { FICHE: F, dessiner, cachette } = await import(`./${n}.js`), r = { actif: -1, ...F.repos }, B = secondes(F.boucle ?? 32, r.tempo ?? TEMPO), T = new ToileImage(1), bout = (q) => ({ ...r, v: F.molettes.map(q) }); for (const e of [r, { ...r, ...F.tourne }, bout((m) => m.de ?? 0), bout((m) => m.a ?? (m.choix ? m.choix.length - 1 : 100))]) for (let i = 0; i < 5; i++) { const t = (e.t ?? r.t ?? 0) + (i / 5) * B; T.effacer(); dessiner(T, e, t); cachette?.(T, { ...e, ...F.calme }, t, 1); T.finir(); if (T.q.some((v) => !Number.isFinite(v))) throw new Error('un point n’est pas un nombre'); if (!T.q.some((v) => v > 0.2) && i === 0 && e === r) throw new Error('rien à l’image'); } } catch (x) { mal++; console.log(n, ':', x.message.slice(0, 120), (x.stack ?? '').split('\n').find((l) => /ecrans-trait\/(?!rendre)/.test(l))?.trim().slice(-60)); } }
  console.log(tous.length, 'écrans,', mal, 'à revoir'); process.exit(mal ? 1 : 0);
}
const z = +pz, C = +pc, E = [];
for (const q of voulus.length ? voulus : tous) {
  const [, nom, quoi, ts] = q.match(/^([\w-]+)(?::(\w+))?(?:@(-?[\d.]+))?$/), { FICHE: F, dessiner, cachette } = await import(`./${nom}.js`), e = { actif: -1, ...F.repos, ...(quoi === 'tourne' ? F.tourne : quoi === 'cachette' ? F.calme : {}) }, T = new ToileImage(z), t = ts === undefined ? e.t ?? 0 : (F.repos.t ?? 0) + +ts;
  dessiner(T, e, t); if (quoi === 'cachette') cachette?.(T, e, t, 1); T.finir(); E.push(T.q);
}
const m = 12, R = Math.ceil(E.length / C), I = new Image(C * (L * z + m) + m, R * (H * z + m) + m, [34, 34, 38]);
E.forEach((g, k) => { const x0 = m + (k % C) * (L * z + m), y0 = m + Math.floor(k / C) * (H * z + m); for (let y = 0; y < H * z; y++) for (let x = 0; x < L * z; x++) { const v = Math.min(1, g[y * L * z + x]) * 255, i = ((y0 + y) * I.l + x0 + x) * 3; I.o[i] = v * 0.975; I.o[i + 1] = v * 0.985; I.o[i + 2] = v; } }); I.ecrire(sortie); console.log(E.length, 'écrans');
