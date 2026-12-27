// Un écran de DS : 256 × 192 vrais pixels. Tout s'y dessine avec la toile en trait fin des dessins (`dessins/toile-hd.js`) :
// une `Vue` est cette toile posée quelque part sur l'écran, à `z` pixels par point. Les dessins de la pieuvre et l'interface
// passent par le même trait ; c'est ce qui les rend de la même main.
import { Fine, lumiere } from './dessins/toile-hd.js';
import { borne } from './dessins/toile.js';

export const LARGEUR = 256, HAUTEUR = 192;

export class Ecran {
  constructor(l = LARGEUR, h = HAUTEUR) { this.l = l; this.h = h; this.q = new Float32Array(l * h * 3); }   // rouge, vert, bleu : de 0 à 1
  /** Une toile posée sur l'écran : `z` pixels par point, (ox, oy) le pixel où tombe le coin du point (0, 0) ; `coupe` : [x0, y0, x1, y1] en pixels. */
  vue(z = 2, ox = 0, oy = 0, coupe = null, gras = null) { return new Vue(this, z, ox, oy, coupe, gras); }
  /** Ses pixels (rouge, vert, bleu, un octet chacun), sur la grille de la DS : 5 bits par couleur. Le blanc à peine bleuté des dessins. */
  rvb() { const o = new Uint8Array(this.q.length), B = [0.975, 0.985, 1]; for (let i = 0; i < o.length; i++) o[i] = Math.round((Math.round(Math.min(1, this.q[i]) * B[i % 3] * 31) * 255) / 31); return o; }
  /** La part de lumière allumée (0 à 1). */
  lumiere() { let s = 0; for (let i = 0; i < this.q.length; i += 3) s += Math.min(1, Math.max(this.q[i], this.q[i + 1], this.q[i + 2])); return (s * 3) / this.q.length; }
}

export class Vue extends Fine {
  constructor(ecran, z, ox, oy, coupe, gras) {
    super(); this.E = ecran; this.z = z; this.ox = ox; this.oy = oy; this.coupe = coupe ?? [0, 0, ecran.l, ecran.h]; this.r = null; this.teinte = [1, 1, 1];   // la couleur du crayon : le blanc, ou une teinte du jeu
    // l'épaisseur du trait, comme `ToileImage` : un peu plus gras quand les points sont petits
    this.gras = gras ?? 1.12 - 0.32 * borne((z - 2) / 12);
  }
  _effacer() { this.r = null; }
  _fenetre(r) { this.r = r; }
  _zone(x0, y0, x1, y1) {
    const { z, ox, oy, coupe: c } = this, r = this.r;
    let a = Math.max(c[0], Math.floor(x0 * z + ox)), b = Math.max(c[1], Math.floor(y0 * z + oy)), d = Math.min(c[2], Math.ceil(x1 * z + ox)), e = Math.min(c[3], Math.ceil(y1 * z + oy));
    if (r) { a = Math.max(a, Math.round(r[0] * z + ox)); b = Math.max(b, Math.round(r[1] * z + oy)); d = Math.min(d, Math.round(r[2] * z + ox)); e = Math.min(e, Math.round(r[3] * z + oy)); }
    return [a, b, d, e];
  }
  _peindre([a, b, c, d], v, couvre) {
    const { z, ox, oy } = this, g = lumiere(v), q = this.E.q, l = this.E.l, [tr, tv, tb] = this.teinte;
    for (let y = b; y < d; y++) for (let x = a; x < c; x++) { const k = couvre((x + 0.5 - ox) / z, (y + 0.5 - oy) / z); if (k <= 0) continue; const i = (y * l + x) * 3, n = g * Math.min(1, k); if (n * tr > q[i]) q[i] = n * tr; if (n * tv > q[i + 1]) q[i + 1] = n * tv; if (n * tb > q[i + 2]) q[i + 2] = n * tb; }
  }
  _ligne(P, v, w, tirets) {
    const z = this.z, m = w / 2; let s = 0;
    for (let i = Math.min(1, P.length - 1); i < P.length; i++) {
      const [x0, y0] = P[Math.max(0, i - 1)], [x1, y1] = P[i], dx = x1 - x0, dy = y1 - y0, d2 = dx * dx + dy * dy, d = Math.sqrt(d2), s0 = s;
      this._peindre(this._zone(Math.min(x0, x1) - m - 0.6, Math.min(y0, y1) - m - 0.6, Math.max(x0, x1) + m + 0.6, Math.max(y0, y1) + m + 0.6), v, (x, y) => {
        const u = d2 ? borne(((x - x0) * dx + (y - y0) * dy) / d2) : 0; let k = (m - Math.hypot(x - x0 - u * dx, y - y0 - u * dy)) * z + 0.5;
        if (tirets) { const T = tirets[0] + tirets[1], q = (((s0 + u * d - (tirets[2] ?? 0)) % T) + T) % T; k = Math.min(k, Math.min(q, tirets[0] - q) * z + 0.5); }
        return k;
      });
      s += d;
    }
  }
  _grain(x, y, r, v) { r *= this.gras; this._peindre(this._zone(x - r - 0.6, y - r - 0.6, x + r + 0.6, y + r + 0.6), v, (u, w) => (r - Math.hypot(u - x, w - y)) * this.z + 0.5); }
  _pave(x, y, l, h, r, v) { r = Math.min(r, l / 2, h / 2); const cx = x + l / 2, cy = y + h / 2; this._peindre(this._zone(x - 0.6, y - 0.6, x + l + 0.6, y + h + 0.6), v, (u, w) => { const a = Math.max(0, Math.abs(u - cx) - l / 2 + r), b = Math.max(0, Math.abs(w - cy) - h / 2 + r); return (r - Math.hypot(a, b)) * this.z + 0.5; }); }
  _cache(P) {
    const { z, ox, oy } = this, Y = P.map((p) => p[1]), [a, b, c, d] = this._zone(-1e6, Math.min(...Y), 1e6, Math.max(...Y)), q = this.E.q, l = this.E.l;
    for (let y = b; y < d; y++) { const Q = (y + 0.5 - oy) / z, X = []; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if (P[i][1] > Q !== P[j][1] > Q) X.push(((P[j][0] - P[i][0]) * (Q - P[i][1])) / (P[j][1] - P[i][1]) + P[i][0]); X.sort((p, r) => p - r); for (let i = 0; i + 1 < X.length; i += 2) { const u = Math.min(c, Math.max(a, Math.round(X[i] * z + ox))), w = Math.min(c, Math.max(a, Math.round(X[i + 1] * z + ox))); if (w > u) q.fill(0, (y * l + u) * 3, (y * l + w) * 3); } }
  }
  _voile(k) { const [a, b, c, d] = this._zone(-1e6, -1e6, 1e6, 1e6), q = this.E.q, l = this.E.l; for (let y = b; y < d; y++) for (let i = (y * l + a) * 3; i < (y * l + c) * 3; i++) q[i] *= k; }
  /** Vider un rectangle, en points. */
  vider(x0, y0, x1, y1) { this._vider(); const [a, b, c, d] = this._zone(x0, y0, x1, y1), q = this.E.q, l = this.E.l; for (let y = b; y < d; y++) q.fill(0, (y * l + a) * 3, (y * l + c) * 3); return this; }
}
