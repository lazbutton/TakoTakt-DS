// Écrire un PNG, et y poser des écrans comme sur la vraie dalle : des points de 0,45 mm au pas de 0,48.
import { deflateSync } from 'node:zlib';
import { writeFileSync } from 'node:fs';
import { L, H } from './toile.js';
const crcT = Int32Array.from({ length: 256 }, (_, n) => { let c = n; for (let q = 0; q < 8; q++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c; });
const crc = (b) => { let c = -1; for (const x of b) c = crcT[(c ^ x) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; };
const bloc = (s, d) => { const o = Buffer.alloc(12 + d.length); o.writeUInt32BE(d.length, 0); o.write(s, 4); d.copy(o, 8); o.writeUInt32BE(crc(o.subarray(4, 8 + d.length)), 8 + d.length); return o; };

export class Image {
  constructor(l, h, fond = [27, 27, 29]) { this.l = l; this.h = h; this.o = Buffer.alloc(l * h * 3); for (let i = 0; i < l * h; i++) { this.o[i * 3] = fond[0]; this.o[i * 3 + 1] = fond[1]; this.o[i * 3 + 2] = fond[2]; } }
  /** Un écran à `k` points d'image par point ; le filet : 0,03 mm noirs sur 0,48. */
  poser(gris, x0, y0, k) {
    for (let y = 0; y < H * k; y++) for (let x = 0; x < L * k; x++) {
      const v = gris[Math.floor(y / k) * L + Math.floor(x / k)] * 17, bord = k >= 4 && (x % k === k - 1 || y % k === k - 1) ? 0.74 : 1, i = ((y0 + y) * this.l + x0 + x) * 3;
      this.o[i] = v * bord * 0.965; this.o[i + 1] = v * bord * 0.985; this.o[i + 2] = v * bord;
    }
    return this;
  }
  ecrire(f) {
    const { l, h, o } = this, img = Buffer.alloc((l * 3 + 1) * h);
    for (let y = 0; y < h; y++) o.copy(img, y * (l * 3 + 1) + 1, y * l * 3, (y + 1) * l * 3);
    const t = Buffer.alloc(13); t.writeUInt32BE(l, 0); t.writeUInt32BE(h, 4); t[8] = 8; t[9] = 2;
    writeFileSync(f, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), bloc('IHDR', t), bloc('IDAT', deflateSync(img)), bloc('IEND', Buffer.alloc(0))]));
  }
}
/** Plusieurs écrans sur une planche, pour travailler. */
export function planche(f, ecrans, k = 6, col = 2, m = 12) {
  const R = Math.ceil(ecrans.length / col), I = new Image(col * (L * k + m) + m, R * (H * k + m) + m, [60, 60, 66]);
  ecrans.forEach((g, i) => I.poser(g, m + (i % col) * (L * k + m), m + Math.floor(i / col) * (H * k + m), k));
  I.ecrire(f);
}
