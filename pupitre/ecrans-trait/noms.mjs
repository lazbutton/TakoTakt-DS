// Les vrais noms dans tous les écrans, et ce qui déborde, se touche ou passe sur un dessin : node noms.mjs
import { existsSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
const d = import.meta.dirname, lire = (f) => import(pathToFileURL(`${d}/${f}.js`)), p = await lire('pages'), { Toile, L, H } = await lire('toile'), { court } = await lire('lettres');
const REELS = ['Rëd Blue', 'cool', '2412', 'See You Soon', 'Moon (And It Went Like)', 'Piano élec.', 'Lead carré', 'Percussions', 'Wobble mammouth', 'Basse ronde', 'Kick 2', 'Breakdown'];
console.log(REELS.map((q) => court(q)).join(' | '));
const noms = [...new Set([...p.MODES.flatMap((m) => [...m.pages, ...(m.kit ?? [])].map((q) => q.f)), ...p.HORS_PAGES])].filter((n) => existsSync(`${d}/${n}.js`)), cles = {}, soucis = [];
const juger = (T, fond) => { const o = []; T.textes.forEach((q) => { let s = 0; for (let y = Math.max(0, q.y); y < Math.min(H, q.y + q.h); y++) for (let x = Math.max(0, q.x); x < Math.min(L, q.x + q.l); x++) if (fond[y * L + x] > 2) s++; if (s > 1) o.push(`un dessin sous « ${q.s} »`); }); T.textes.forEach((q, i) => { if (q.x < 0 || q.y < 0 || q.x + q.l > L || q.y + q.h > H) o.push(`« ${q.s} » sort`); for (const r of T.textes.slice(i + 1)) if (q.x < r.x + r.l && r.x < q.x + q.l && q.y < r.y + r.h && r.y < q.y + q.h) o.push(`« ${q.s} » touche « ${r.s} »`); }); return o; };
for (const n of noms) {
  const { FICHE: F, dessiner } = await lire(n), r = { actif: -1, ...F.repos }, chaines = Object.entries(r).filter(([k, v]) => typeof v === 'string' || (Array.isArray(v) && v.length && v.every((x) => typeof x === 'string')));
  if (!chaines.length) continue; cles[n] = chaines.map(([k, v]) => `${k}=${JSON.stringify(v)}`).join(' ');
  for (const [k, v] of chaines) if (['scenes', 'mot', 'motif', 'film', 'ton', 'gamme', 'heure'].includes(k) || (n === 'bocal' && k === 'quoi')) continue; else for (const nom of REELS.map((q) => court(q))) { const e = { ...r, [k]: Array.isArray(v) ? v.map(() => nom) : nom }; try { for (const t of [0, 0.7, 1.9]) { const faire = (x) => { const T = new Toile(), f = new Toile(); f.sansTexte = true; dessiner(T, x, (r.t ?? 0) + t); dessiner(f, x, (r.t ?? 0) + t); return juger(T, f.gris()); }; const avant = new Set(faire(r)); const q = faire(e).filter((x) => !avant.has(x)); if (q.length) { soucis.push(`${n}.${k} avec « ${nom} » : ${[...new Set(q)].slice(0, 2).join(' ; ')}`); break; } } } catch (x) { soucis.push(`${n}.${k} avec « ${nom} » : ${x.message}`); } }
}
console.log(Object.entries(cles).map(([a, b]) => `${a} : ${b}`).join('\n')); console.log('\n' + soucis.length, 'soucis'); console.log(soucis.join('\n'));
