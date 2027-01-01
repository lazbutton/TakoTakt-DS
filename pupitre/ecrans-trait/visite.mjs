// Tous les écrans vivants d'un coup, sur une seule image animée : node visite.mjs sortie.gif [points] [colonnes] [images par seconde]
import { existsSync, writeFileSync } from 'node:fs';
import { Toile, L, H } from './toile.js';
import { lzw } from './gif.mjs';
import { MODES, HORS_PAGES } from './pages.js';
import { secondes } from './musique.js';
const [, , sortie, pk = '2', pc = '4', pf = '12.5'] = process.argv, k = +pk, C = +pc, ips = +pf, m = 8;
const noms = [...new Set([...MODES.flatMap((q) => [...q.pages, ...(q.kit ?? [])].map((p) => p.f)), ...HORS_PAGES])].filter((n) => existsSync(`./${n}.js`)), E = [];
for (const n of noms) { const { FICHE: F, dessiner } = await import(`./${n}.js`), e = { actif: -1, ...F.repos }; E.push((t) => { const T = new Toile(); dessiner(T, e, (e.t ?? 0) + t); return T.gris(); }); }
const R = Math.ceil(E.length / C), l = C * (L * k + m) + m, h = R * (H * k + m) + m, N = Math.round(secondes(32) * ips), u = (v) => [v & 255, v >> 8];
const P = Array.from({ length: 64 }, (_, i) => (i < 16 ? [i * 17 * 0.965, i * 17 * 0.985, i * 17] : [34, 34, 38]).map((q) => Math.round(q))).flat(), blocs = [Buffer.from([...Buffer.from('GIF89a'), ...u(l), ...u(h), 0xf5, 0, 0, ...P, 0x21, 0xff, 11, ...Buffer.from('NETSCAPE2.0'), 3, 1, 0, 0, 0])];
for (let f = 0; f < N; f++) {
  const px = new Uint8Array(l * h).fill(16);
  E.forEach((d, i) => { const g = d(f / ips), x0 = m + (i % C) * (L * k + m), y0 = m + Math.floor(i / C) * (H * k + m); for (let y = 0; y < H * k; y++) for (let x = 0; x < L * k; x++) px[(y0 + y) * l + x0 + x] = g[Math.floor(y / k) * L + Math.floor(x / k)]; });
  blocs.push(Buffer.from([0x21, 0xf9, 4, 4, ...u(Math.round(100 / ips)), 0, 0, 0x2c, 0, 0, 0, 0, ...u(l), ...u(h), 0]), Buffer.from(lzw(px)));
}
writeFileSync(sortie, Buffer.concat([...blocs, Buffer.from([0x3b])])); console.log(noms.length, 'écrans,', N, 'images,', l, '×', h);
