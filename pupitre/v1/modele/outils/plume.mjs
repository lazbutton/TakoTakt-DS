// Une toile qui garde les traits au lieu de les peindre : les dessins du Pupitre, tels quels, en lignes pour la scène 3D.
import { arc, borne } from '../../../ecrans-trait/toile.js';
const dans = (q, P) => { let d = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [a, b] = P[i], [c, e] = P[j]; if (b > q[1] !== e > q[1] && q[0] < ((c - a) * (q[1] - b)) / (e - b) + a) d = !d; } return d; };
/** Des morceaux d'une ligne, là où `garde` le veut ; coupée tous les 0,4 point. */
function couper(P, garde) {
  const R = []; let m = []; const pose = (q) => { if (garde(q)) m.push(q); else { if (m.length > 1) R.push(m); m = []; } };
  pose(P[0]); for (let i = 1; i < P.length; i++) { const [a, b] = P[i - 1], [c, d] = P[i], n = Math.max(1, Math.ceil(Math.hypot(c - a, d - b) / 0.4)); for (let k = 1; k <= n; k++) pose([a + ((c - a) * k) / n, b + ((d - b) * k) / n]); }
  if (m.length > 1) R.push(m); return R;
}
/** Moins de points, la même ligne à `e` près. */
export function simplifier(P, e = 0.16) {
  if (P.length < 3) return P; const [a, b] = P[0], [c, d] = P.at(-1), l = Math.hypot(c - a, d - b); let m = 0, k = 0;
  for (let i = 1; i < P.length - 1; i++) { const [x, y] = P[i], q = l < 1e-6 ? Math.hypot(x - a, y - b) : Math.abs((c - a) * (b - y) - (a - x) * (d - b)) / l; if (q > m) m = q, k = i; }
  return m <= e ? [P[0], P.at(-1)] : [...simplifier(P.slice(0, k + 1), e).slice(0, -1), ...simplifier(P.slice(k), e)];
}
export class Plume {
  constructor() { Object.assign(this, { L: [], textes: [], sansTexte: true, hd: true, k: 1 }); this.fenetre(); }
  effacer() { this.L = []; this.textes = []; return this; }
  fenetre(x0 = 0, y0 = 0, x1 = 127, y1 = 63) { return Object.assign(this, { x0, y0, x1, y1 }); }
  dedans([x, y]) { return x >= this.x0 - 0.01 && y >= this.y0 - 0.01 && x <= this.x1 + 0.01 && y <= this.y1 + 0.01; }
  pt(x, y, n = 15, a = 1) { if (n * a * this.k >= 1 && this.dedans([x, y])) this.L.push({ P: [[x, y]], n: n * a * this.k }); }
  trait(pts, n = 15, { e = 1, a = 1, tirets = null } = {}) {
    if (!pts.length) return this; const g = (typeof n === 'function' ? n(0.5, ...pts[pts.length >> 1]) : n) * a * this.k; if (!(g >= 1)) return this;
    if (pts.length === 1) { this.pt(...pts[0], g); return this; }
    let M = [pts]; if (tirets) { const T = tirets[0] + tirets[1]; let s = -(tirets[2] ?? 0), avant = pts[0]; M = couper(pts, (q) => { s += Math.hypot(q[0] - avant[0], q[1] - avant[1]); avant = q; return ((s % T) + T) % T < tirets[0]; }); }
    for (const m of M) for (const P of couper(m, (q) => this.dedans(q))) this.L.push({ P, n: g, e }); return this;
  }
  rond(cx, cy, r, n = 15, o = {}) { return this.trait(arc(cx, cy, r), n, o); }
  cacher(pts) { this.L = this.L.flatMap((t) => (t.P.length === 1 ? (dans(t.P[0], pts) ? [] : [t]) : couper(t.P, (q) => !dans(q, pts)).map((P) => ({ ...t, P })))); return this; }
  voile(k) { for (const t of this.L) t.n *= k; return this; }
}
export const gris = (n) => { n = Math.round(borne(n, 0, 15)); const h = (v) => Math.min(255, Math.round(v)).toString(16).padStart(2, '0'); return `#${h(n * 16.4)}${h(n * 16.75)}${h(n * 17)}`; };
