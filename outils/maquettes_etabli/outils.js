// De quoi dessiner hors des grands écrans : un mot, une icône, un clavier, au même trait que tout le reste.
import { Fine, ToileCanvas } from './dessins/toile-hd.js';
import { fin, largeurFin, largeurPetit, petit } from './dessins/lettres.js';

export const finesse = () => Math.min(3, window.devicePixelRatio || 1);
/** Un grand écran : la toile des dessins, moins les cartouches qu'on laisse vides (la piste et le son se lisent déjà sur la page). */
export class ToileEcran extends ToileCanvas {
  trait(P, n, o) { if (P.length === 5 && P[1][0] - P[0][0] < 6 && P[1][0] > P[0][0] && P[2][1] - P[1][1] === 8 && P[4][0] === P[0][0]) return this; return super.trait(P, n, o); }
}
/** Une toile de la taille qu'on veut, transparente : `k` pixels par point ; (ox, oy) : où tombe le point (0, 0), en pixels. */
export class ToileLibre extends ToileCanvas {
  constructor(canvas) { canvas.getContext('2d'); super(canvas); }
  regler(w, h, k, gras = 1, ox = 0, oy = 0, d = finesse()) { const c = this.canvas, W = Math.max(1, Math.round(w * d)), H = Math.max(1, Math.round(h * d)); if (c.width !== W || c.height !== H) { c.width = W; c.height = H; } c.style.width = `${w}px`; c.style.height = `${h}px`; Object.assign(this, { s: k * d, ox: ox * d, oy: oy * d }); this.effacer(); this.gras = gras; return this; }
  _effacer() { const c = this.c; if (!c) return; if (this.coupe) { c.restore(); this.coupe = false; } c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'source-over'; c.clearRect(0, 0, this.canvas.width, this.canvas.height); c.setTransform(this.s ?? 1, 0, 0, this.s ?? 1, this.ox ?? 0, this.oy ?? 0); c.lineJoin = 'round'; }
  _cache(P) { const c = this.c; c.globalCompositeOperation = 'destination-out'; c.fillStyle = '#000'; c.beginPath(); P.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); c.fill('evenodd'); }
  _voile(k) { const c = this.c; c.globalCompositeOperation = 'destination-out'; c.fillStyle = `rgba(0,0,0,${1 - k})`; c.fillRect(-999, -999, 3000, 3000); }
}
/** Une toile qui ne dessine rien : elle retient jusqu'où va le trait, dans la zone qu'on regarde. */
class Mesure extends Fine {
  _ligne(P) { for (const [x, y] of P) this.voir(x, y); } _grain(x, y) { this.voir(x, y); } _pave(x, y, l, h) { this.voir(x, y); this.voir(x + l, y + h); } _cache() {} _voile() {} _fenetre() {}
  voir(x, y) { const [a, b, c, d] = this.zone; if (x < a || x > c || y < b || y > d) return; const q = (this.b ??= [c, d, a, b]); q[0] = Math.min(q[0], x); q[1] = Math.min(q[1], y); q[2] = Math.max(q[2], x); q[3] = Math.max(q[3], y); }
}
/** L'objet de chaque écran, sans ses mots : où il est sur la dalle. */
const ZONES = {
  ciel: [9, 11, 118, 45], spirographe: [66, 0, 127, 44], iris: [38, 0, 91, 52], montagnes: [12, 22, 118, 62.5], bateau: [6, 8, 74, 49], lampions: [0, 14, 127, 47], verres: [5, 24, 123, 54], goutte: [78, 0, 116, 44], ciseaux: [0, 2, 127, 46], parapluie: [4, 0, 124, 42],
};
/** Un dessin réduit à son objet : il devient l'image d'un onglet, et dit déjà où en est le réglage. */
export function icone(canvas, D, etat, w, h, { zone = [0, 0, 128, 64], lueur = 1, epais = 1.5, t, kMax = 9 } = {}) {
  const e = { actif: -1, ...D.FICHE.repos, ...etat }, T0 = t ?? D.FICHE.repos.t ?? 0, m = new Mesure(); m.zone = zone; m.sansTexte = true; D.dessiner(m, e, T0); m.finir(); const [a, b, c, d] = m.b ?? zone, l = Math.max(6, c - a), H = Math.max(6, d - b), k = Math.min((w - 4) / l, (h - 4) / H, kMax), T = (canvas.toile ??= new ToileLibre(canvas));
  T.regler(w, h, k, epais / (0.8 * k), (w - l * k) / 2 - a * k, (h - H * k) / 2 - b * k); T.sansTexte = true; T.k = lueur; const C = T.c; C.save(); C.beginPath(); C.rect(zone[0], zone[1] - 0.5, zone[2] - zone[0], zone[3] - zone[1] + 1); C.clip(); try { D.dessiner(T, e, T0); T.finir(); } catch (x) { console.error(x); } C.restore();
}
export const zoneDe = (f) => ZONES[f];
/** Un mot dessiné. `r` : 0, en petites capitales ; sinon le rayon des grandes lettres. `k` : pixels par point. */
export function mot(canvas, s, { r = 0, k = 2.4, n = 15, cadre = false, tirets = false, gras, d } = {}) {
  const L = r ? largeurFin(s, r) : largeurPetit(s), H = r ? 4 * r + 1 : 5, m = cadre ? 4 : 1, v = cadre ? 3 : 1, T = (canvas.toile ??= new ToileLibre(canvas)), w = L + 2 * m, h = H + 2 * v; T.regler(w * k, h * k, k, gras ?? (r ? 1 : 0.94), 0, 0, d); if (r) fin(T, m, v, s, r, n); else petit(T, m, v, s, n);
  if (cadre) T.trait([[0.4, 0.4], [w - 1.4, 0.4], [w - 1.4, h - 1.4], [0.4, h - 1.4], [0.4, 0.4]], n * 0.85, tirets ? { tirets: [1.6, 1.6] } : {}); T.finir(); return canvas;
}
/** Un élément, ses attributs, ses enfants. */
export const el = (nom, o = {}, ...enfants) => { const e = document.createElement(nom); for (const [k, v] of Object.entries(o)) { if (k.startsWith('on')) e[k] = v; else if (k === 'class') e.className = v; else if (v !== null && v !== undefined && v !== false) e.setAttribute(k, v === true ? '' : v); } e.append(...enfants.flat().filter(Boolean)); return e; };
export const motEl = (s, o) => mot(document.createElement('canvas'), s, o);
