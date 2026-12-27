// La toile du Pupitre : 128 × 64 points, 16 gris. Tout y est du trait : on suit une ligne, et chaque point s'éclaire
// d'après sa distance à elle. Une coordonnée entière est le milieu d'un point : (3, 5) → (10, 5) allume juste huit points.
export const L = 128;
export const H = 64;
export const TOUR = 2 * Math.PI;
export const borne = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const mel = (a, b, k) => a + (b - a) * k;
export const lisse = (x) => { x = borne(x); return x * x * (3 - 2 * x); };
export const hasard = (a, b = 0) => { const q = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return q - Math.floor(q); };

/** Une place arrondie à la grille de la dalle ; en haute définition (`toile-hd.js`), la vraie place : rien n'y avance par sauts. */
export const grille = (x) => (grille.fine ? x : Math.round(x));
grille.fine = false;

// --- Des lignes : des suites de points -------------------------------------------------------------------------------

/** Un arc d'ellipse ; les angles en tours, 0 en haut, dans le sens de la montre ; `rot` : l'ellipse tournée. */
export function arc(cx, cy, rx, ry = rx, de = 0, a = 1, rot = 0) {
  const n = Math.max(6, Math.ceil(Math.abs(a - de) * TOUR * Math.max(rx, ry) * 1.5)), c = Math.cos(rot * TOUR), s = Math.sin(rot * TOUR), P = []; if (Number.isNaN(n)) return P;
  // d'un point au suivant, le même petit angle : on tourne, sans refaire un sinus à chaque point
  const pas = ((a - de) / n) * TOUR, cp = Math.cos(pas), sp = Math.sin(pas); let x = Math.sin(de * TOUR), y = Math.cos(de * TOUR);
  for (let i = 0; i <= n; i++) { const u = x * rx, v = -y * ry, z = x * cp + y * sp; P.push([cx + u * c - v * s, cy + u * s + v * c]); y = y * cp - x * sp; x = z; }
  return P;
}
/** Le point d'un cercle, à l'angle `t` (en tours, 0 en haut). */
export const sur = (cx, cy, r, t) => [cx + Math.sin(t * TOUR) * r, cy - Math.cos(t * TOUR) * r];
/** Ce que pèse chacun des quatre points d'une courbe de Bézier, à chacune de ses `n + 1` places : toujours pareil, on le garde. */
const POIDS = new Map();
export function poids(n) {
  let W = POIDS.get(n); if (W) return W; const N = Math.max(0, Math.floor(n + 1)) || 0; W = new Float64Array(4 * N);
  for (let i = 0; i < N; i++) { const t = i / n, u = 1 - t; W[4 * i] = u * u * u; W[4 * i + 1] = 3 * u * u * t; W[4 * i + 2] = 3 * u * t * t; W[4 * i + 3] = t * t * t; }
  if (POIDS.size < 400) POIDS.set(n, W); return W;
}
/** Une courbe de Bézier. */
export function bezier(a, b, c, d, n = 24) { return courber([], a[0], a[1], b[0], b[1], c[0], c[1], d[0], d[1], n, 0); }
/** La même, à la suite de `R` ; `de` : 1 pour sauter son premier point, quand il y est déjà. */
export function courber(R, ax, ay, bx, by, cx, cy, dx, dy, n, de = 1) {
  const W = poids(n); for (let i = 4 * de; i < W.length; i += 4) { const p = W[i], q = W[i + 1], r = W[i + 2], s = W[i + 3]; R.push([p * ax + q * bx + r * cx + s * dx, p * ay + q * by + r * cy + s * dy]); }
  return R;
}
/** Un rectangle, ses coins arrondis à `r`. */
export function cadre(x, y, l, h, r = 0) {
  const X = x + l - 1, Y = y + h - 1;
  if (!r) return [[x, y], [X, y], [X, Y], [x, Y], [x, y]];
  return [...arc(X - r, y + r, r, r, 0, 0.25), ...arc(X - r, Y - r, r, r, 0.25, 0.5), ...arc(x + r, Y - r, r, r, 0.5, 0.75), ...arc(x + r, y + r, r, r, 0.75, 1), [X - r, y]];
}

// --- La toile --------------------------------------------------------------------------------------------------------

export class Toile {
  constructor() { this.p = new Float32Array(L * H); this.sansTexte = false; this.effacer(); }
  effacer() { grille.fine = false; this.p.fill(0); this.fenetre(); this.k = 1; this.textes = []; return this; }
  fenetre(x0 = 0, y0 = 0, x1 = L - 1, y1 = H - 1) { Object.assign(this, { x0, y0, x1, y1 }); return this; }

  /** Un point, jamais assombri. */
  pt(x, y, n = 15, a = 1) {
    x = Math.round(x); y = Math.round(y);
    if (x < this.x0 || y < this.y0 || x > this.x1 || y > this.y1) return;
    const i = y * L + x;
    this.p[i] = Math.max(this.p[i], n * a * this.k);
  }
  /**
   * Suivre une ligne d'un trait. `n` : le gris, ou une fonction de la place (0 au début, 1 au bout). `e` : l'épaisseur.
   * `tirets` : [plein, vide, départ], en points.
   */
  trait(pts, n = 15, { e = 1, a = 1, tirets = null } = {}) {
    if (!pts.length) return this;
    const N = pts.length, part = typeof n === 'function', m = e / 2 + 0.5; let long = 0;
    if (part) for (let i = 1; i < N; i++) long += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    // morceau par morceau : chacun n'éclaire que son voisinage, et le plus clair l'emporte
    for (let i = Math.min(1, N - 1), s = 0; i < N; i++) {
      const [x0, y0] = pts[Math.max(0, i - 1)], [x1, y1] = pts[i], dx = x1 - x0, dy = y1 - y0, d2 = dx * dx + dy * dy, d = Math.sqrt(d2);
      const gx = Math.max(this.x0, Math.ceil(Math.min(x0, x1) - m)), dxm = Math.min(this.x1, Math.floor(Math.max(x0, x1) + m)), hy = Math.max(this.y0, Math.ceil(Math.min(y0, y1) - m)), by = Math.min(this.y1, Math.floor(Math.max(y0, y1) + m));
      for (let y = hy; y <= by; y++) for (let x = gx; x <= dxm; x++) {
        const u = x - x0, v = y - y0, t = d2 ? borne((u * dx + v * dy) / d2) : 0, p = u - t * dx, q = v - t * dy; let c = m - Math.sqrt(p * p + q * q);
        if (c <= 0) continue; if (c > 1) c = 1;
        if (tirets) { const T = tirets[0] + tirets[1], z = (((s + t * d - (tirets[2] ?? 0)) % T) + T) % T; c *= borne(Math.min(z + 0.5, tirets[0] - z + 0.5)); if (c <= 0) continue; }
        const g = (part ? n(long ? (s + t * d) / long : 0, x, y) : n) * (c === 1 ? 1 : Toile.doux(c)) * a * this.k, k = y * L + x;
        if (g > this.p[k]) this.p[k] = g;
      }
      s += d;
    }
    return this;
  }
  /** Ce que vaut un point à demi couvert : un peu plus que sa part, sinon les obliques paraissent maigres. */
  static doux(c) { return c ** 0.8; }
  rond(cx, cy, r, n = 15, o = {}) { return this.trait(arc(cx, cy, r), n, o); }
  /** Cacher ce qui est derrière une forme : elle se vide, avant qu'on en trace le bord. */
  cacher(pts) {
    let by = 1e9, cy = -1e9; for (const [, y] of pts) { by = Math.min(by, y); cy = Math.max(cy, y); }
    const c = new Float32Array(L), N = pts.length;
    for (let y = Math.max(0, Math.floor(by)); y <= Math.min(H - 1, Math.ceil(cy)); y++) {
      c.fill(0);
      for (const v of [-0.375, -0.125, 0.125, 0.375]) { // quatre lignes par point ; entre deux bords, c'est dedans
        const Y = y + v, X = [];
        for (let i = 0, j = N - 1; i < N; j = i++) { const yi = pts[i][1], yj = pts[j][1]; if (yi > Y !== yj > Y) X.push(((pts[j][0] - pts[i][0]) * (Y - yi)) / (yj - yi) + pts[i][0]); }
        X.sort((p, q) => p - q);
        for (let i = 0; i + 1 < X.length; i += 2) for (let x = Math.max(0, Math.round(X[i])); x <= Math.min(L - 1, Math.round(X[i + 1])); x++) c[x] += 0.25 * borne(Math.min(x + 0.5, X[i + 1]) - Math.max(x - 0.5, X[i]));
      }
      for (let x = 0; x < L; x++) if (c[x]) this.p[y * L + x] *= 1 - Math.min(1, c[x]);
    }
    return this;
  }
  /** Baisser tout ce qui est déjà là. */
  voile(k) { for (let i = 0; i < this.p.length; i++) this.p[i] *= k; return this; }
  gris() { return Uint8Array.from(this.p, (v) => borne(Math.round(v), 0, 15)); }
}
