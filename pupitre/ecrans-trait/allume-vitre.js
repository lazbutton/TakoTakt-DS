// L'ALLUMAGE, d'une autre façon : elle arrive de loin, trop vite, et se cogne à la vitre de l'écran. Un peu de buée ; elle
// l'essuie, nous voit, et va se ranger à sa place. Gravé dans la carte : moins de deux secondes.
import { borne, hasard, lisse, mel } from './toile.js';
import { adoucir, regard, souple, tete, yeux } from './poulpe.js';
import { DUREE, LOGO, moment, nom, versLogo } from './allume-encre.js';
import { secondes } from './musique.js';

const RIEN = { nom: '' }, CHOC = 4.2, PART = 11.2;
export const FICHE = {
  titre: 'À L’ALLUMAGE · GLASS', figure: 'elle se cogne à la vitre, l’essuie, nous voit',
  molettes: [RIEN, RIEN, RIEN, RIEN], donnees: [],
  repos: { v: [0, 0, 0, 0], t: secondes(5.6) }, tourne: { t: secondes(9) }, boucle: DUREE,
};
export function dessiner(T, _, t) {
  const p = moment(t), age = p - CHOC;
  if (age < 0) { // elle nage vers nous : de plus en plus grande, de plus en plus vite
    const u = p / CHOC, r = 2.6 + 19 * u ** 2.6, k = r / 11, C = { x: 64 + 10 * Math.sin(p * 1.4) * (1 - u), y: 30 + 15 * k, r, rot: 0.03 * Math.sin(p * 1.4) }, w = Math.sin(p * 3.2);
    const bras = (c) => { const o = [[C.x + c * 3 * k, C.y], [C.x + c * (6 + w) * k, C.y + 12 * k], [C.x + c * 11 * k, C.y + 6 * k], [C.x + c * (15 + 2 * w) * k, C.y + 11 * k], [C.x + c * (20 + 2 * w) * k, C.y + 4 * k]]; return k > 0.45 ? souple(o) : souple([o[0], o[1], o[2]]); };
    T.trait(versLogo(C, bras(-1), bras(1), 0)[1], 15); if (r > 4.5) regard(T, C, 'ouverts'); else for (const s of [-1, 1]) T.pt(C.x + s * 1.4, C.y - 14.5 * k, 15); return;
  }
  // collée à la vitre : elle s'écrase, tremble, glisse un peu ; ses deux mains à plat
  const mou = Math.exp(-age * 0.9), saute = Math.exp(-age * 1.6) * Math.sin(age * 9) * 2, k = p < PART ? 0 : lisse((p - PART) / 3.2), glisse = 5 * lisse((age - 0.6) / 3);
  const essuie = lisse((p - 7.2) / 1.6) + lisse((p - 9) / 1.4), va = essuie <= 1 ? essuie : 2 - essuie; // aller, retour
  const C = { x: 64 + saute, y: 57 + glisse, r: 21, ex: 1 + 0.22 * mou, ey: 1 - 0.14 * mou }, hy = 27 + glisse * 0.8;
  const main = (c, x, y) => { const e = c * 11; return [[C.x + c * 5.7 * C.ex, C.y], [C.x + c * 11, 72], [C.x + c * 24, 66], [mel(C.x + c * 40, x, 0.5), 58], [x + c * 5, y + 13], [x + c * 2, y + 2], [x - e * 0.35, y - 1], [x - e * 0.55, y + 4]]; };
  const mx = mel(111, 40, va), my = hy + 3 - 13 * Math.sin(va * Math.PI);
  const [D, P] = versLogo(C, souple(main(-1, 17, hy)), souple(main(1, mx, my)), k);
  // la buée, là où elle a soufflé ; le bras l'emporte en passant
  const buee = lisse(age / 1.2) * (1 - lisse((p - 9) / 2)); const jusque = essuie >= 1 ? 40 : mx;
  if (buee > 0) for (let i = 0; i < 230; i++) { const x = 8 + hasard(i, 1) * 112, y = 3 + hasard(i, 2) * 56; if (x < jusque - 3 || p < 7.2) { if (T.hd) T.trait([[x, y]], 6 * buee, { e: 0.7 + 1.1 * hasard(i, 3) }); else T.pt(x, y, 6 * buee); } }
  if (T.hd) T.cacher([[D.x - 3 * D.r / 11, D.y - 1], [D.x + 3 * D.r / 11, D.y - 1], [D.x + 4 * D.r / 11, 70], [D.x - 4 * D.r / 11, 70]]);
  T.cacher(tete(D)); T.trait(P, 15);
  // le bras qui essuie passe devant elle
  const devant = va > 0.02 && k <= 0 ? (T.hd ? adoucir(souple(main(1, mx, my))) : souple(main(1, mx, my))) : null, G = T.hd ? 1.9 : 2.4;
  // le choc
  if (age < 1.6) for (const [a, d] of [[-0.42, 0], [-0.3, 3], [-0.18, 0], [0.18, 0], [0.3, 3], [0.42, 0]]) { const c = Math.sin(a * 3), s = -Math.cos(a * 3), q = 30 + d + age * 5; T.trait([[64 + c * q * 1.15, 30 + s * q], [64 + c * (q + 6) * 1.15, 30 + s * (q + 6)]], 15 * (1 - age / 1.7)); }
  if (k >= 1) yeux(T, LOGO, p > 16.4 && p < 17.1 ? { og: 0, od: 0 } : {});
  else regard(T, D, p < 6.8 ? 'effort' : p < 8.6 ? 'ouverts' : p > 10 && p < 10.6 ? 'clos' : p < PART ? 'surpris' : 'ouverts', { du: p < 6.8 || p > 8.6 ? 0 : (mx - 64) * 0.05 });
  if (devant) { const Q = devant.map(([x, y], i) => { const a = devant[Math.max(0, i - 1)], b = devant[Math.min(devant.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [[x - (G * (b[1] - a[1])) / l, y + (G * (b[0] - a[0])) / l], [x + (G * (b[1] - a[1])) / l, y - (G * (b[0] - a[0])) / l]]; }); for (let i = 1; i < Q.length; i++) T.cacher([Q[i - 1][0], Q[i][0], Q[i][1], Q[i - 1][1]]); T.trait(devant, 15); }
  nom(T, (i) => (p > 17.6 ? 1 : (p - 13.9 - i * 0.38) / 0.8));
}
