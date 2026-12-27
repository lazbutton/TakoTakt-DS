// Un aperçu animé : seize gris, plus les mêmes assombris pour le filet de la dalle. `ecrireGif(fichier, images, k, centiemes)`.
import { writeFileSync } from 'node:fs';
import { L, H } from './toile.js';

export function lzw(px) {
  const o = [], bits = 6, FIN = (1 << bits) + 1, VIDE = 1 << bits; let taille = bits + 1, suite = FIN + 1, dico = new Map(), acc = 0, nb = 0, prefixe = px[0];
  const poser = (c) => { acc |= c << nb; nb += taille; while (nb >= 8) { o.push(acc & 255); acc >>>= 8; nb -= 8; } };
  poser(VIDE);
  for (let i = 1; i < px.length; i++) {
    const cle = prefixe * 64 + px[i], c = dico.get(cle);
    if (c !== undefined) { prefixe = c; continue; }
    poser(prefixe);
    if (suite < 4096) { dico.set(cle, suite); if (suite === 1 << taille && taille < 12) taille++; suite++; } else { poser(VIDE); dico = new Map(); taille = bits + 1; suite = FIN + 1; }
    prefixe = px[i];
  }
  poser(prefixe); poser(FIN); if (nb) o.push(acc & 255);
  const s = [bits]; for (let i = 0; i < o.length; i += 255) { const b = o.slice(i, i + 255); s.push(b.length, ...b); } s.push(0); return s;
}
export function ecrireGif(fichier, images, k = 4, centiemes = 4) {
  const m = 8, l = L * k + 2 * m, h = H * k + 2 * m, u = (v) => [v & 255, v >> 8], filet = (1 - 0.0625 * k) ** (1 / 2.2), teinte = (v) => [v * 0.965, v * 0.985, v].map((q) => Math.round(q));
  const P = Array.from({ length: 64 }, (_, i) => (i < 16 ? teinte(i * 17) : i < 32 ? teinte((i - 16) * 17 * filet) : [0, 0, 0])).flat(), blocs = [Buffer.from([...Buffer.from('GIF89a'), ...u(l), ...u(h), 0xf5, 0, 0, ...P, 0x21, 0xff, 11, ...Buffer.from('NETSCAPE2.0'), 3, 1, 0, 0, 0])];
  let avant = null;
  images.forEach((g) => {
    let x0 = 0, y0 = 0, x1 = L - 1, y1 = H - 1;
    if (avant) { x0 = L; y0 = H; x1 = -1; y1 = -1; g.forEach((v, i) => { if (v !== avant[i]) { const x = i % L, y = (i / L) | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } }); if (x1 < 0) { x0 = y0 = x1 = y1 = 0; } }
    const X = avant ? m + x0 * k : 0, Y = avant ? m + y0 * k : 0, W = avant ? (x1 - x0 + 1) * k : l, G = avant ? (y1 - y0 + 1) * k : h, px = new Uint8Array(W * G);
    for (let y = 0; y < G; y++) for (let x = 0; x < W; x++) { const a = X + x - m, b = Y + y - m; px[y * W + x] = a < 0 || b < 0 || a >= L * k || b >= H * k ? 32 : g[Math.floor(b / k) * L + Math.floor(a / k)] + (a % k === k - 1 || b % k === k - 1 ? 16 : 0); }
    blocs.push(Buffer.from([0x21, 0xf9, 4, 4, ...u(centiemes), 0, 0, 0x2c, ...u(X), ...u(Y), ...u(W), ...u(G), 0]), Buffer.from(lzw(px)));
    avant = g;
  });
  writeFileSync(fichier, Buffer.concat([...blocs, Buffer.from([0x3b])]));
}
