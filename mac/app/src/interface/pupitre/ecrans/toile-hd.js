// La toile en haute définition : les mêmes gestes que `toile.js` (trait, pt, rond, cacher, fenetre, voile), en courbes lisses, à
// n'importe quelle taille. Les écrans ne savent pas sur laquelle ils dessinent ; seules les lettres et les yeux de la pieuvre
// regardent `T.hd`. L'unité reste le point de la dalle : 128 × 64. `ToileCanvas` dessine dans une page, `ToileImage` dans node.
import { arc, borne, grille, H, L, mel } from './toile.js';

/** Un gris de 0 à 15 en lumière : un trait fin paraît plus sombre qu'un point plein, on le relève un peu. */
export const lumiere = (v) => borne(v / 15) ** 0.82;

export class Fine {
  constructor() { this.hd = true; this.p = new Float32Array(L * H); this.gras = 1; this.points = []; this.effacer(); }
  effacer() { grille.fine = true; this.x0 = this.y0 = 0; this.x1 = L - 1; this.y1 = H - 1; this.points.length = 0; this.sansTexte = false; this.textes = []; this.k = 1; this._effacer?.(); return this; }
  finir() { this._vider(); return this; }
  fenetre(x0 = 0, y0 = 0, x1 = L - 1, y1 = H - 1) { this._vider(); Object.assign(this, { x0, y0, x1, y1 }); this._fenetre(x0 <= 0 && y0 <= 0 && x1 >= L - 1 && y1 >= H - 1 ? null : [x0, y0, x1 + 1, y1 + 1]); return this; }
  /** Ce qui est clair est un peu plus épais : l'œil va d'abord là. */
  epaisseur(v, e = 1) { return e * mel(0.56, 0.84, borne(v / 15)) * this.gras; }
  pt(x, y, n = 15, a = 1) { const v = n * a * this.k; if (v > 0.6 && Number.isFinite(x + y)) this.points.push([x + 0.5, y + 0.5, v]); }
  /** Les points posés à la suite : seuls, des grains ; côte à côte, un petit carré (ses yeux) ou une tache. */
  _vider() {
    const Q = this.points; if (!Q.length) return; this.points = []; const pris = new Uint8Array(Q.length);
    for (let i = 0; i < Q.length; i++) {
      if (pris[i]) continue; const G = [Q[i]]; pris[i] = 1; for (let g = 0; g < G.length; g++) for (let j = i + 1; j < Q.length; j++) if (!pris[j] && Math.abs(Q[j][0] - G[g][0]) + Math.abs(Q[j][1] - G[g][1]) < 1.02 && Math.abs(Q[j][2] - G[g][2]) < 1) { pris[j] = 1; G.push(Q[j]); }
      if (G.length === 1) { this._grain(G[0][0], G[0][1], 0.52, G[0][2]); continue; }
      const X = G.map((q) => q[0]), Y = G.map((q) => q[1]), x0 = Math.min(...X), x1 = Math.max(...X), y0 = Math.min(...Y), y1 = Math.max(...Y);
      if (Math.abs((x1 - x0 + 1) * (y1 - y0 + 1) - G.length) < 0.2) this._pave(x0 - 0.5, y0 - 0.5, x1 - x0 + 1, y1 - y0 + 1, 0.3, G[0][2]); else for (const [x, y, v] of G) this._pave(x - 0.52, y - 0.52, 1.04, 1.04, 0.2, v);
    }
  }
  /** Un carré plein aux coins adoucis, à sa vraie place : (x, y), son milieu. */
  carre(x, y, l, n = 15, h = l) { this._vider(); this._pave(x + 0.5 - l / 2, y + 0.5 - h / 2, l, h, Math.min(l, h) * 0.16, n * this.k); }
  trait(pts, n = 15, { e = 1, a = 1, tirets = null } = {}) {
    this._vider(); const P = []; for (const [x, y] of pts) if (Number.isFinite(x + y)) P.push([x + 0.5, y + 0.5]); if (!P.length) return this;
    if (typeof n !== 'function') { const v = n * a * this.k; if (v > 0.5) this._ligne(P, v, this.epaisseur(v, e), tirets); return this; }
    // un gris qui change le long du trait : des morceaux courts, réunis tant qu'ils se ressemblent
    let long = 0; for (let i = 1; i < P.length; i++) long += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); const pas = tirets ? 0.25 : 0.9; let s = 0, suite = null, niveau = -1;
    const poser = () => { if (suite && niveau > 0.5) this._ligne(suite, niveau, this.epaisseur(niveau, e), null); suite = null; };
    if (P.length === 1) { const v = n(0, P[0][0] - 0.5, P[0][1] - 0.5) * a * this.k; if (v > 0.5) this._ligne(P, v, this.epaisseur(v, e), null); return this; }
    for (let i = 1; i < P.length; i++) {
      const [x0, y0] = P[i - 1], [x1, y1] = P[i], d = Math.hypot(x1 - x0, y1 - y0), m = Math.max(1, Math.ceil(d / pas));
      for (let j = 0; j < m; j++) {
        const u = (j + 0.5) / m, q0 = [mel(x0, x1, j / m), mel(y0, y1, j / m)], q1 = [mel(x0, x1, (j + 1) / m), mel(y0, y1, (j + 1) / m)], z = s + u * d; let v = n(long ? z / long : 0, mel(x0, x1, u) - 0.5, mel(y0, y1, u) - 0.5) * a * this.k;
        if (tirets) { const T = tirets[0] + tirets[1]; if ((((z - (tirets[2] ?? 0)) % T) + T) % T > tirets[0]) v = 0; } if (!Number.isFinite(v)) v = 0;
        const r = Math.round(v * 2) / 2; if (r !== niveau || !suite) { poser(); niveau = r; suite = [q0]; } suite.push(q1);
      }
      s += d;
    }
    poser(); return this;
  }
  rond(cx, cy, r, n = 15, o = {}) { return this.trait(arc(cx, cy, r), n, o); }
  cacher(pts) { this._vider(); const P = pts.filter(([x, y]) => Number.isFinite(x + y)).map(([x, y]) => [x + 0.5, y + 0.5]); if (P.length > 2) this._cache(P); return this; }
  /** Du noir de part et d'autre d'une ligne, sur `w` points de chaque côté : là où deux pages se rejoignent, aucune n'arrive en escalier. */
  ourler(P, w = 1.3) { for (let i = 1; i < P.length; i++) { const [a, b] = P[i - 1], [c, d] = P[i], l = Math.hypot(c - a, d - b); if (l < 1e-6) continue; const u = (-(d - b) / l) * w, v = ((c - a) / l) * w, x = ((c - a) / l) * 0.4, y = ((d - b) / l) * 0.4; this.cacher([[a + u - x, b + v - y], [c + u + x, d + v + y], [c - u + x, d - v + y], [a - u - x, b - v - y]]); } return this; }
  voile(k) { this._vider(); this._voile(k); return this; }
  /** Le tour d'une forme donnée par sa distance au bord (négative dedans) : elle cache ce qui est derrière, puis on suit son bord. */
  contour(d, n, [x0, y0, x1, y1] = [0, 0, L - 1, H - 1], pas = 0.5) {
    const nx = Math.ceil((x1 - x0) / pas) + 1, ny = Math.ceil((y1 - y0) / pas) + 1, D = new Float32Array(nx * ny); for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) D[j * nx + i] = d(x0 + i * pas, y0 + j * pas);
    // les bords, case par case, puis mis bout à bout
    const S = new Map(), cle = (x, y) => Math.round(x * 512) * 1048576 + Math.round(y * 512), bord = (i, j, u, v) => { const a = D[j * nx + i], b = D[v * nx + u], k = a / (a - b); return [x0 + (i + (u - i) * k) * pas, y0 + (j + (v - j) * k) * pas]; }, lier = (a, b) => { const c = cle(...a); if (!S.has(c)) S.set(c, []); S.get(c).push([a, b]); };
    for (let j = 0; j + 1 < ny; j++) for (let i = 0; i + 1 < nx; i++) {
      const o = j * nx + i, dans = D[o] < 0; if (dans === D[o + 1] < 0 && dans === D[o + nx] < 0 && dans === D[o + nx + 1] < 0) continue; // presque toutes : aucun bord n'y passe
      const c = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]], dedans = c.map(([u, v]) => D[v * nx + u] < 0), m = dedans.reduce((q, x, k) => q | (x << k), 0); if (!m || m === 15) continue;
      const B = [0, 1, 2, 3].map((k) => (dedans[k] !== dedans[(k + 1) % 4] ? bord(...c[k], ...c[(k + 1) % 4]) : null)), e = [0, 1, 2, 3].filter((k) => B[k]); for (let q = 0; q < e.length; q += 2) { const a = e[q], b = e[q + 1], entre = dedans[(a + 1) % 4]; lier(...(entre ? [B[a], B[b]] : [B[b], B[a]])); }
    }
    const boucles = []; for (const [, l] of S) while (l.length) { const [a, b] = l.pop(), P = [a, b]; for (let x = b, g = 0; g < 4000; g++) { const q = S.get(cle(...x)); if (!q?.length) break; x = q.pop()[1]; P.push(x); if (cle(...x) === cle(...a)) break; } if (P.length > 4) boucles.push(P); }
    for (const P of boucles) this.cacher(P); for (const P of boucles) this.trait(P, n); return this;
  }
}

/** Dans une page. `largeur` : en points de l'appareil ; la hauteur est la moitié. */
export class ToileCanvas extends Fine {
  constructor(canvas) { super(); this.canvas = canvas; this.c = canvas.getContext('2d', { alpha: false }); this.effacer(); }
  tailler(largeur) { const l = Math.max(64, Math.round(largeur / 2) * 2); if (this.canvas.width !== l) { this.canvas.width = l; this.canvas.height = l / 2; } this.gras = mel(1.12, 0.8, borne((l / L - 2) / 12)); return this; }
  _effacer() { const c = this.c; if (!c) return; if (this.coupe) { c.restore(); this.coupe = false; } const s = this.canvas.width / L; c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'source-over'; c.fillStyle = '#000'; c.fillRect(0, 0, this.canvas.width, this.canvas.height); c.setTransform(s, 0, 0, s, 0, 0); c.lineJoin = 'round'; }
  _fenetre(r) { const c = this.c; if (this.coupe) { c.restore(); this.coupe = false; } if (!r) return; c.save(); this.coupe = true; c.beginPath(); c.rect(r[0], r[1], r[2] - r[0], r[3] - r[1]); c.clip(); }
  _teinte(v) { const l = lumiere(v) * 255; return `rgb(${Math.round(l * 0.975)},${Math.round(l * 0.985)},${Math.round(l)})`; }
  /** Une suite de points en courbe : on garde les vrais angles, on arrondit le reste. */
  _chemin(P) {
    const c = this.c; c.moveTo(P[0][0], P[0][1]); if (P.length === 1) { c.lineTo(P[0][0] + 0.001, P[0][1]); return; }
    const N = P.length - 1, ferme = N > 2 && Math.abs(P[0][0] - P[N][0]) + Math.abs(P[0][1] - P[N][1]) < 0.01;
    for (let i = 1; i < N; i++) { const [a, b] = P[i - 1], [x, y] = P[i], [u, v] = P[i + 1], d1 = Math.hypot(x - a, y - b), d2 = Math.hypot(u - x, v - y), cos = d1 && d2 ? ((x - a) * (u - x) + (y - b) * (v - y)) / (d1 * d2) : 1; if (cos > 0.72 && d1 < 9 && d2 < 9) c.quadraticCurveTo(x, y, (x + u) / 2, (y + v) / 2); else c.lineTo(x, y); }
    c.lineTo(P[N][0], P[N][1]); if (ferme) c.closePath();
  }
  _ligne(P, v, w, tirets) { const c = this.c; c.globalCompositeOperation = 'lighten'; c.strokeStyle = this._teinte(v); c.lineWidth = w; c.lineCap = tirets ? 'butt' : 'round'; if (tirets) { c.setLineDash([Math.max(0.01, tirets[0]), tirets[1]]); c.lineDashOffset = -(tirets[2] ?? 0); } c.beginPath(); this._chemin(P); c.stroke(); if (tirets) c.setLineDash([]); }
  _grain(x, y, r, v) { const c = this.c; c.globalCompositeOperation = 'lighten'; c.fillStyle = this._teinte(v); c.beginPath(); c.arc(x, y, r * this.gras, 0, 2 * Math.PI); c.fill(); }
  _pave(x, y, l, h, r, v) { const c = this.c; c.globalCompositeOperation = 'lighten'; c.fillStyle = this._teinte(v); c.beginPath(); if (c.roundRect) c.roundRect(x, y, l, h, Math.min(r, l / 2, h / 2)); else c.rect(x, y, l, h); c.fill(); }
  _cache(P) { const c = this.c; c.globalCompositeOperation = 'source-over'; c.fillStyle = '#000'; c.beginPath(); P.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); c.fill('evenodd'); }
  _voile(k) { const c = this.c; c.globalCompositeOperation = 'source-over'; c.fillStyle = `rgba(0,0,0,${borne(1 - k)})`; c.fillRect(0, 0, L, H); }
  /** Garder l'image telle qu'elle est. */
  photo() { this.finir(); const n = document.createElement('canvas'); n.width = this.canvas.width; n.height = this.canvas.height; n.getContext('2d').drawImage(this.canvas, 0, 0); return n; }
  neuve() { return new ToileCanvas(document.createElement('canvas')).tailler(this.canvas.width); }
  /** Poser une photo retournée comme une feuille, sur du noir : `m` dit d'où vient chaque point, `F` la feuille, `k` sa force. */
  refleter(image, m, F, k) {
    this.cacher(F); const c = this.c, s = this.canvas.width / L, o = m(-0.5, -0.5), a = m(0.5, -0.5), b = m(-0.5, 0.5); c.save(); c.setTransform(s, 0, 0, s, 0, 0); c.beginPath(); F.forEach(([x, y], i) => (i ? c.lineTo(x + 0.5, y + 0.5) : c.moveTo(x + 0.5, y + 0.5))); c.closePath(); c.clip();
    c.setTransform(a[0] - o[0], a[1] - o[1], b[0] - o[0], b[1] - o[1], (o[0] + 0.5) * s, (o[1] + 0.5) * s); c.globalCompositeOperation = 'lighten'; c.globalAlpha = lumiere(k * 15); c.drawImage(image, 0, 0); c.restore();
  }
  /** Poser une photo ; `garde(x, y)` : ce qu'on en garde, de 0 à 1. */
  coller(image, garde, dx = 0, dy = 0) {
    this._vider(); const m = (this.masque ??= Object.assign(document.createElement('canvas'), { width: L, height: H })), x = m.getContext('2d'), d = x.createImageData(L, H); let plein = true; for (let j = 0; j < H; j++) for (let i = 0; i < L; i++) { const g = garde ? borne(garde(i, j) || 0) : 1; if (g < 1) plein = false; d.data[(j * L + i) * 4 + 3] = g * 255; }
    const c = this.c, w = this.canvas.width, h = this.canvas.height, s = w / L; c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'source-over'; if (plein) c.drawImage(image, dx * s, dy * s, w, h); else { x.putImageData(d, 0, 0); const t = (this.tampon ??= document.createElement('canvas')); t.width = w; t.height = h; const u = t.getContext('2d'); u.imageSmoothingQuality = 'high'; u.drawImage(m, 0, 0, w, h); u.globalCompositeOperation = 'source-in'; u.fillStyle = '#000'; u.fillRect(0, 0, w, h); u.globalCompositeOperation = 'source-atop'; u.drawImage(image, dx * s, dy * s, w, h); c.drawImage(t, 0, 0); } c.restore();
  }
}

/** Dans node, pour regarder : `z` points d'image par point. Le même trait, calculé à la main. */
export class ToileImage extends Fine {
  constructor(z = 8) { super(); this.z = z; this.l = L * z; this.h = H * z; this.q = new Float32Array(this.l * this.h); this.gras = mel(1.12, 0.8, borne((z - 2) / 12)); this.r = null; }
  _effacer() { this.q?.fill(0); this.r = null; }
  _fenetre(r) { this.r = r; }
  _zone(x0, y0, x1, y1) { const z = this.z, r = this.r ?? [0, 0, L, H]; return [Math.max(Math.round(r[0] * z), Math.floor(x0 * z)), Math.max(Math.round(r[1] * z), Math.floor(y0 * z)), Math.min(Math.round(r[2] * z), this.l, Math.ceil(x1 * z)), Math.min(Math.round(r[3] * z), this.h, Math.ceil(y1 * z))]; }
  _peindre(zone, v, couvre) { const z = this.z, g = lumiere(v), [a, b, c, d] = zone; for (let y = b; y < d; y++) for (let x = a; x < c; x++) { const k = couvre((x + 0.5) / z, (y + 0.5) / z); if (k <= 0) continue; const i = y * this.l + x, n = g * Math.min(1, k); if (n > this.q[i]) this.q[i] = n; } }
  _ligne(P, v, w, tirets) { const z = this.z, m = w / 2; let s = 0; for (let i = Math.min(1, P.length - 1); i < P.length; i++) { const [x0, y0] = P[Math.max(0, i - 1)], [x1, y1] = P[i], dx = x1 - x0, dy = y1 - y0, d2 = dx * dx + dy * dy, d = Math.sqrt(d2), s0 = s; this._peindre(this._zone(Math.min(x0, x1) - m - 0.2, Math.min(y0, y1) - m - 0.2, Math.max(x0, x1) + m + 0.2, Math.max(y0, y1) + m + 0.2), v, (x, y) => { const u = d2 ? borne(((x - x0) * dx + (y - y0) * dy) / d2) : 0; let k = (m - Math.hypot(x - x0 - u * dx, y - y0 - u * dy)) * z + 0.5; if (tirets) { const T = tirets[0] + tirets[1], q = (((s0 + u * d - (tirets[2] ?? 0)) % T) + T) % T; k = Math.min(k, Math.min(q, tirets[0] - q) * z + 0.5); } return k; }); s += d; } }
  _grain(x, y, r, v) { r *= this.gras; this._peindre(this._zone(x - r - 0.2, y - r - 0.2, x + r + 0.2, y + r + 0.2), v, (u, w) => (r - Math.hypot(u - x, w - y)) * this.z + 0.5); }
  _pave(x, y, l, h, r, v) { r = Math.min(r, l / 2, h / 2); const cx = x + l / 2, cy = y + h / 2; this._peindre(this._zone(x - 0.2, y - 0.2, x + l + 0.2, y + h + 0.2), v, (u, w) => { const a = Math.max(0, Math.abs(u - cx) - l / 2 + r), b = Math.max(0, Math.abs(w - cy) - h / 2 + r); return (r - Math.hypot(a, b)) * this.z + 0.5; }); }
  _cache(P) { const z = this.z, Y = P.map((p) => p[1]), [a, b, c, d] = this._zone(0, Math.min(...Y), L, Math.max(...Y)); for (let y = b; y < d; y++) { const Q = (y + 0.5) / z, X = []; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if (P[i][1] > Q !== P[j][1] > Q) X.push(((P[j][0] - P[i][0]) * (Q - P[i][1])) / (P[j][1] - P[i][1]) + P[i][0]); X.sort((p, q) => p - q); for (let i = 0; i + 1 < X.length; i += 2) this.q.fill(0, y * this.l + Math.min(c, Math.max(a, Math.round(X[i] * z))), y * this.l + Math.min(c, Math.max(a, Math.round(X[i + 1] * z)))); } }
  _voile(k) { for (let i = 0; i < this.q.length; i++) this.q[i] *= k; }
  photo() { this.finir(); return Float32Array.from(this.q); }
  neuve() { return new ToileImage(this.z); }
  refleter(image, m, F, k) { this.cacher(F); const z = this.z, f = lumiere(k * 15), dans = (x, y) => { let d = false; for (let i = 0, j = F.length - 1; i < F.length; j = i++) if (F[i][1] > y !== F[j][1] > y && x < ((F[j][0] - F[i][0]) * (y - F[i][1])) / (F[j][1] - F[i][1]) + F[i][0]) d = !d; return d; }; for (let y = 0; y < this.h; y++) for (let x = 0; x < this.l; x++) { const u = (x + 0.5) / z - 0.5, w = (y + 0.5) / z - 0.5; if (!dans(u, w)) continue; const q = m(u, w), a = Math.floor((q[0] + 0.5) * z), b = Math.floor((q[1] + 0.5) * z); if (a >= 0 && b >= 0 && a < this.l && b < this.h) { const i = y * this.l + x, n = image[b * this.l + a] * f; if (n > this.q[i]) this.q[i] = n; } } }
  coller(image, garde, dx = 0, dy = 0) { this._vider(); const z = this.z; for (let y = 0; y < this.h; y++) for (let x = 0; x < this.l; x++) { const u = Math.round(x - dx * z), w = Math.round(y - dy * z), g = garde ? borne(garde(Math.min(L - 1, Math.floor(x / z)), Math.min(H - 1, Math.floor(y / z))) || 0) : 1; if (g <= 0) continue; const i = y * this.l + x, n = u >= 0 && w >= 0 && u < this.l && w < this.h ? image[w * this.l + u] : 0; this.q[i] = this.q[i] * (1 - g) + n * g; } }
}
