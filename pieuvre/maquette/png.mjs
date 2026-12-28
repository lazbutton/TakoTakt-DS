// Lire et écrire des PNG (RVB ou RVBA, 8 bits), sans rien installer.
import { deflateSync, inflateSync } from 'node:zlib';
import { readFileSync, writeFileSync } from 'node:fs';

const crcT = Int32Array.from({ length: 256 }, (_, n) => { let c = n; for (let q = 0; q < 8; q++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c; });
const crc = (b) => { let c = -1; for (const x of b) c = crcT[(c ^ x) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; };
const bloc = (s, d) => { const o = Buffer.alloc(12 + d.length); o.writeUInt32BE(d.length, 0); o.write(s, 4); d.copy(o, 8); o.writeUInt32BE(crc(o.subarray(4, 8 + d.length)), 8 + d.length); return o; };

/** Une image RVB : `o`, trois octets par point. */
export class Image {
  constructor(l, h, fond = [0, 0, 0]) { this.l = l; this.h = h; this.o = Buffer.alloc(l * h * 3); if (fond.some((v) => v)) for (let i = 0; i < l * h; i++) { this.o[i * 3] = fond[0]; this.o[i * 3 + 1] = fond[1]; this.o[i * 3 + 2] = fond[2]; } }
  lire(x, y) { const i = (y * this.l + x) * 3; return [this.o[i], this.o[i + 1], this.o[i + 2]]; }
  point(x, y, [r, v, b]) { if (x < 0 || y < 0 || x >= this.l || y >= this.h) return; const i = (y * this.l + x) * 3; this.o[i] = r; this.o[i + 1] = v; this.o[i + 2] = b; }
  rect(x, y, l, h, c) { for (let j = y; j < y + h; j++) for (let i = x; i < x + l; i++) this.point(i, j, c); return this; }
  /** Un morceau de l'image. */
  morceau(x, y, l, h) { const m = new Image(l, h); for (let j = 0; j < h; j++) this.o.copy(m.o, j * l * 3, ((y + j) * this.l + x) * 3, ((y + j) * this.l + x + l) * 3); return m; }
  /** Réduite d'un facteur entier, en prenant un point sur `k` (une capture agrandie sans lissage revient à ses vrais pixels). */
  reduite(k) { const m = new Image(this.l / k, this.h / k); for (let y = 0; y < m.h; y++) for (let x = 0; x < m.l; x++) m.point(x, y, this.lire(x * k, y * k)); return m; }
  /** Poser une autre image, agrandie `k` fois sans lissage. */
  poser(img, x0, y0, k = 1) { for (let y = 0; y < img.h; y++) for (let x = 0; x < img.l; x++) { const c = img.lire(x, y); for (let j = 0; j < k; j++) for (let i = 0; i < k; i++) this.point(x0 + x * k + i, y0 + y * k + j, c); } return this; }
  ecrire(f) {
    const { l, h, o } = this, img = Buffer.alloc((l * 3 + 1) * h);
    for (let y = 0; y < h; y++) o.copy(img, y * (l * 3 + 1) + 1, y * l * 3, (y + 1) * l * 3);
    const t = Buffer.alloc(13); t.writeUInt32BE(l, 0); t.writeUInt32BE(h, 4); t[8] = 8; t[9] = 2;
    writeFileSync(f, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), bloc('IHDR', t), bloc('IDAT', deflateSync(img, { level: 9 })), bloc('IEND', Buffer.alloc(0))]));
    return this;
  }
}

/** L'image d'un écran de la maquette (`ecran.js`). */
export const imageDe = (E) => { const I = new Image(E.l, E.h); Buffer.from(E.rvb()).copy(I.o); return I; };

/** Lire un PNG de 8 bits par couleur (gris, RVB, palette, avec ou sans alpha), non entrelacé. */
export function lirePNG(f) {
  const b = readFileSync(f); let p = 8, l = 0, h = 0, sorte = 2, prof = 8, pal = null; const idat = [];
  while (p < b.length) { const n = b.readUInt32BE(p), s = b.toString('latin1', p + 4, p + 8), d = b.subarray(p + 8, p + 8 + n); if (s === 'IHDR') { l = d.readUInt32BE(0); h = d.readUInt32BE(4); prof = d[8]; sorte = d[9]; if (d[12]) throw new Error('PNG entrelacé'); } else if (s === 'PLTE') pal = d; else if (s === 'IDAT') idat.push(d); p += 12 + n; }
  if (prof !== 8) throw new Error(`PNG de ${prof} bits`);
  const n = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 }[sorte], q = inflateSync(Buffer.concat(idat)), L = l * n, img = new Image(l, h), cur = Buffer.alloc(L), av = Buffer.alloc(L);
  for (let y = 0; y < h; y++) {
    const t = q[y * (L + 1)]; q.copy(cur, 0, y * (L + 1) + 1, (y + 1) * (L + 1));
    for (let i = 0; i < L; i++) { const a = i >= n ? cur[i - n] : 0, u = av[i], c = i >= n ? av[i - n] : 0; let v = cur[i]; if (t === 1) v += a; else if (t === 2) v += u; else if (t === 3) v += (a + u) >> 1; else if (t === 4) { const pp = a + u - c, pa = Math.abs(pp - a), pb = Math.abs(pp - u), pc = Math.abs(pp - c); v += pa <= pb && pa <= pc ? a : pb <= pc ? u : c; } cur[i] = v & 255; }
    for (let x = 0; x < l; x++) { const i = x * n; img.point(x, y, sorte === 0 || sorte === 4 ? [cur[i], cur[i], cur[i]] : sorte === 3 ? [pal[cur[i] * 3], pal[cur[i] * 3 + 1], pal[cur[i] * 3 + 2]] : [cur[i], cur[i + 1], cur[i + 2]]); }
    cur.copy(av);
  }
  return img;
}
