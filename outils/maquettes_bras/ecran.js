// Un écran de la DS posé sur un écran d'iPhone : mêmes places, en pixels de la DS (256 de large), mais tracé en vecteurs à la
// définition du téléphone. Les pages et les dessins ne savent pas la différence. `rangs` écarte les rangées d'une page : chaque
// chose garde sa taille et suit sa rangée (iphone.js, `ranger`).
import { Fine, lumiere } from './ds/dessins/toile-hd.js';
import { borne } from './ds/dessins/toile.js';

const plume = (px) => 1.12 - 0.32 * borne((px - 2) / 12);   // la même que ToileCanvas : un peu plus fine quand l'écran est plus fin

export class Ecran {
  /** `c` : la toile ; (x, y) : où tombe son coin, en unités ; `s` : points par unité ; `d` : pixels par point. */
  constructor(c, { x = 0, y = 0, s = 1, d = 1, l = 256, h = 192, rangs = null } = {}) { Object.assign(this, { c, x, y, s, d, l, h, rangs, k: s * d }); this.cadres = 0; }
  vue(z = 2, ox = 0, oy = 0, coupe = null, gras = null) { return new Vue(this, z, ox, oy, coupe, gras); }
  vider(x, y, l, h) { const { c, k } = this; let dy = 0; if (this.rangs) { const Q = this.rangs.placer([[x, y], [x + l, y + h]]); if (h > 16) h = Q[1][1] - Q[0][1]; dy = Q[0][1] - y; } c.setTransform(k, 0, 0, k, this.x * k, this.y * k); c.globalCompositeOperation = 'source-over'; c.fillStyle = '#000'; c.fillRect(x, y + dy, l, h); }
}

class Vue extends Fine {
  constructor(E, z, ox, oy, coupe, gras) {
    super(); this.E = E; this.z = z; this.ox = ox; this.oy = oy; this.coupe = coupe; this.r = null; this.teinte = [1, 1, 1];
    this.gras = gras === null || gras === undefined ? plume(z * E.k) : (gras * plume(2 * E.k)) / 1.12;
    this.libre = z === 1 && ox === 0 && oy === 0;                                     // un trait de l'interface : ses points sont ses places
    this.dy = !E.rangs || this.libre ? 0 : E.rangs.dy(ox + 4, oy + 5);
  }
  _effacer() { this.r = null; }
  _fenetre(r) { this.r = r; }
  _couleur(v) { const l = lumiere(v) * 255, [r, g, b] = this.teinte; return `rgb(${Math.round(l * 0.975 * r)},${Math.round(l * 0.985 * g)},${Math.round(l * b)})`; }
  /** Pose la toile, coupe ce qu'il faut, dessine, et la rend. */
  _avec(dy, faire) {
    const { c, k, x, y } = this.E, { z, ox, oy } = this, r = this.r, q = this.coupe; c.save();
    if (q) { c.setTransform(k, 0, 0, k, x * k, y * k); c.beginPath(); c.rect(q[0], q[1] + this.dy, q[2] - q[0], q[3] - q[1]); c.clip(); }
    c.setTransform(k * z, 0, 0, k * z, (x + ox) * k, (y + oy + this.dy + dy) * k);
    if (r) { c.beginPath(); c.rect(r[0], r[1], r[2] - r[0], r[3] - r[1]); c.clip(); }
    faire(c); c.restore();
  }
  /** Les points d'un trait de l'interface, là où va sa rangée. */
  _placer(P) { const g = this.E.rangs; return g && this.libre ? g.placer(P) : P; }
  _ligne(P, v, w, tirets) {
    P = this._placer(P); this._avec(0, (c) => {
      c.globalCompositeOperation = 'lighten'; c.strokeStyle = this._couleur(v); c.lineWidth = w; c.lineJoin = 'round'; c.lineCap = tirets ? 'butt' : 'round';
      if (tirets) { c.setLineDash([Math.max(0.01, tirets[0]), tirets[1]]); c.lineDashOffset = tirets[2] ? -tirets[2] : 0; }
      c.beginPath(); c.moveTo(P[0][0], P[0][1]); const N = P.length - 1; if (!N) c.lineTo(P[0][0] + 0.001, P[0][1]);
      for (let i = 1; i < N; i++) { const [a, b] = P[i - 1], [x, y] = P[i], [u, q] = P[i + 1], d1 = Math.hypot(x - a, y - b), d2 = Math.hypot(u - x, q - y), cos = d1 && d2 ? ((x - a) * (u - x) + (y - b) * (q - y)) / (d1 * d2) : 1; if (cos > 0.72 && d1 * this.z < 9 && d2 * this.z < 9) c.quadraticCurveTo(x, y, (x + u) / 2, (y + q) / 2); else c.lineTo(x, y); }
      if (N) c.lineTo(P[N][0], P[N][1]); c.stroke();
    });
  }
  _grain(x, y, r, v) { const [[a, b]] = this._placer([[x, y]]); this._avec(0, (c) => { c.globalCompositeOperation = 'lighten'; c.fillStyle = this._couleur(v); c.beginPath(); c.arc(a, b, r * this.gras, 0, 2 * Math.PI); c.fill(); }); }
  _pave(x, y, l, h, r, v) { this._avec(0, (c) => { c.globalCompositeOperation = 'lighten'; c.fillStyle = this._couleur(v); c.beginPath(); c.roundRect(x, y, l, h, Math.min(r, l / 2, h / 2)); c.fill(); }); }
  _cache(P) { this._avec(0, (c) => { c.globalCompositeOperation = 'source-over'; c.fillStyle = '#000'; c.beginPath(); P.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); c.fill('evenodd'); }); }
  _voile(k) { this._avec(0, (c) => { c.globalCompositeOperation = 'source-over'; c.fillStyle = `rgba(0,0,0,${1 - k})`; c.fillRect(-1, -1, 130, 66); }); }
}
