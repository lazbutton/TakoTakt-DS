// Tous les écrans contrôlés d'un coup, sans écrire d'image : node controle.mjs [part/sur]. Ce que `rendre.mjs` vérifie, sur moins d'instants.
// Le poids : on vise 3000 octets ; un message MIDI de 4096 en porte 3573.
import { existsSync } from 'node:fs';
import { Toile, L, H } from './toile.js';
import { MODES, HORS_PAGES } from './pages.js';
import { secondes, TEMPO } from './musique.js';
const [k, sur] = (process.argv[2] ?? '0/1').split('/').map(Number), tous = [...new Set([...MODES.flatMap((m) => [...m.pages, ...(m.kit ?? [])].map((p) => p.f)), ...HORS_PAGES])], manque = tous.filter((n) => !existsSync(`./${n}.js`)), noms = tous.filter((n) => !manque.includes(n)).filter((_, i) => i % sur === k);
const suites = (g) => { let n = 0; for (let i = 0; i < g.length;) { let j = i; const max = g[i] ? 8 : 2048; while (j < g.length && g[j] === g[i] && j - i < max) j++; n += !g[i] && j - i > 7 ? 2 : 1; i = j; } return n; };
const soucis = new Map(), lourds = [], clairs = []; let cachees = 0;
for (const n of noms) {
  const dire = (s) => soucis.set(`${n} : ${s}`, (soucis.get(`${n} : ${s}`) ?? 0) + 1);
  try {
    const { FICHE: F, dessiner, cachette } = await import(`./${n}.js`), M = F.molettes, r = { actif: -1, ...F.repos }, t0 = r.t ?? 0, B = secondes(F.boucle ?? 32, r.tempo ?? TEMPO), v = (q) => ({ ...r, v: M.map(q) });
    if (cachette) cachees++; if (M.length !== 4) dire('il faut quatre molettes');
    const etats = [r, v((m) => m.de ?? 0), v((m) => m.a ?? (m.choix ? m.choix.length - 1 : 100)), { ...r, ...F.tourne }], T = new Toile(), f = new Toile(); let poids = 0, lumiere = 0;
    for (const [i, e] of etats.entries()) for (let q = 0; q < (i ? 5 : 16); q++) {
      const t = (i === 3 ? e.t ?? t0 : t0) + (q / (i ? 5 : 16)) * B; T.effacer(); T.sansTexte = false; dessiner(T, e, t); f.effacer(); f.sansTexte = true; dessiner(f, e, t); let g = T.gris(); const sans = g, fond = f.gris(), textes = [...T.textes];
      if (T.p.some((x) => !Number.isFinite(x))) dire('un point n’est pas un nombre');
      textes.forEach((a, j) => { if (a.x < 0 || a.y < 0 || a.x + a.l > L || a.y + a.h > H) dire(`« ${a.s} » sort`); for (const b of textes.slice(j + 1)) if (a.x < b.x + b.l && b.x < a.x + a.l && a.y < b.y + b.h && b.y < a.y + a.h) dire(`« ${a.s} » touche « ${b.s} »`); let s = 0; for (let y = Math.max(0, a.y); y < Math.min(H, a.y + a.h); y++) for (let x = Math.max(0, a.x); x < Math.min(L, a.x + a.l); x++) if (fond[y * L + x] > 2) s++; if (s > 1) dire(`un dessin sous « ${a.s} »`); });
      if (cachette && e.actif < 0) { const avant = g, zero = Float32Array.from(T.p); cachette(T, e, t, 0); if (T.p.some((x, j) => x !== zero[j])) dire('la pieuvre cachée se voit à `vie` 0'); cachette(T, e, t, 1); g = T.gris(); for (const a of textes) { let s = 0; for (let y = Math.max(0, a.y); y < Math.min(H, a.y + a.h); y++) for (let x = Math.max(0, a.x); x < Math.min(L, a.x + a.l); x++) if (Math.abs(g[y * L + x] - avant[y * L + x]) > 1) s++; if (s) dire(`la pieuvre cachée touche « ${a.s} »`); } }
      if (cachette && e.actif < 0 && suites(g) > 3500) dire(`avec la pieuvre cachée, ${suites(g)} octets : plus que ce qui passe`);
      poids = Math.max(poids, suites(cachette && e.actif < 0 ? sans : g)); lumiere = Math.max(lumiere, g.reduce((s, x) => s + x, 0) / 15 / 8192);
    }
    if (poids > 3500) dire(`une image pèse ${poids} octets : plus que ce qui passe (3573)`); if (lumiere > 0.2) dire(`${(lumiere * 100).toFixed(0)} % de lumière`); lourds.push([poids, n]); clairs.push([lumiere, n]);
  } catch (x) { dire(`s'arrête : ${x.message}`); }
}
lourds.sort((a, b) => b[0] - a[0]); clairs.sort((a, b) => b[0] - a[0]);
console.log(`${noms.length} écrans, ${cachees} pieuvres cachées, ${soucis.size} soucis${manque.length ? ` ; manquent ${manque.join(' ')}` : ''} ; les plus lourds : ${lourds.slice(0, 3).map(([p, n]) => `${n} ${p}`).join(', ')} ; le plus lumineux : ${clairs[0][1]} ${(clairs[0][0] * 100).toFixed(1)} %`);
for (const [s, n] of soucis) console.log(' ', s, `(${n})`);
