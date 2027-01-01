// LE LIVE EN IMAGES : elle saute à la corde, tenue par deux petites. La corde claque au sol sur le kick, et elle est en
// l'air juste là. Au calme, la corde se balance à ses pieds, elle attend son tour. À la caisse, les petites crient et elle
// lève les bras ; les charleys font voler la poussière. Par terre, une marelle : une case par piste.
import { borne, hasard, lisse, mel, TOUR } from './toile.js';
import { mini, pieuvre, souple } from './poulpe.js';
import { DONNEES, morceau } from './vue-danse.js';
import { secondes } from './musique.js';

const RIEN = { nom: '' }, SOL = 56;
export const FICHE = {
  titre: 'LIVE · VIEW', figure: 'la pieuvre saute à la corde',
  molettes: [RIEN, RIEN, RIEN, RIEN], donnees: DONNEES,
  repos: { v: [0, 0, 0, 0], nb: 5, scenes: ['BREAK', 'DROP'], t: secondes(9.6) },
  tourne: { t: secondes(28.45) },
  boucle: 32,
};
const signe = (a) => (a > 18 ? a - 32 : a);

export function dessiner(T, etat, t) {
  const { nb = 5 } = etat, { p, K, bat, pistes } = morceau(etat, t), kit = pistes.find((q) => q.kit), oui = kit && kit.eveil > 0 && ((p % 32) + 32) % 32 >= 16, fete = kit ? kit.eveil : 0, caisse = Math.max(bat(1, 0.35), bat(4, 0.35)), kick = bat(0, 0.9);
  // où en est la corde, en tours : 0 au sol ; un tour par temps quand la batterie joue
  const tour = (q) => { const m = ((q % 32) + 32) % 32; return m >= 16 && kit ? m / 4 : 0.14 * Math.sin((m / 8) * TOUR); }, mains = [[25, 38], [103, 38]];
  const corde = (f) => { const c = Math.cos(f * TOUR), z = Math.sin(f * TOUR), P = []; const N = T.hd ? 80 : 32; for (let i = 0; i <= N; i++) { const s = i / N; P.push([mel(mains[0][0], mains[1][0], s) + 0, 38 + 2 * Math.sin(f * TOUR) + (c > 0 ? 18 : 36) * c * Math.sin(s * Math.PI) ** (T.hd ? 0.85 : 0.75) + 0 * z]); } return P; };
  const f0 = tour(p), devant = Math.sin(f0 * TOUR) >= 0;
  // le sol, la marelle, la poussière
  if (T.hd) for (let i = 0; i < 16; i++) T.trait([[hasard(i, 91) * 127, hasard(i, 92) * 26]], 2.5 + 3 * hasard(i, 93), { e: 0.7 });
  T.trait(T.hd ? [[-1, SOL + 1], [128, SOL + 1]] : [[0, SOL + 1], [127, SOL + 1]], 7);
  for (let i = 0; i < nb; i++) { const q = pistes[i], x = Math.round(64 + (i - (nb - 1) / 2) * 14), e = q.e * q.eveil; T.trait([[x - 5, SOL + 4], [x + 5, SOL + 4], [x + 5, SOL + 7], [x - 5, SOL + 7], [x - 5, SOL + 4]], mel(3, 6, q.eveil) + 9 * e); }
  for (const [f, n] of [[2, 4], [3, 9], [7, 2]]) for (const c of K[f]) if (c.a < 3) for (let j = 0; j < n; j++) { const k = c.a / 3, x = 34 + ((j + hasard(j, c.s)) / n) * 60; T.pt(x + 4 * k * (x > 64 ? 1 : -1), SOL - 1 - 14 * k * (0.5 + hasard(c.s, j)) + 10 * k * k, 13 * (1 - k)); }
  // la corde : ses traces, puis elle
  const trace = (quoi) => { if (oui) for (let j = 7; j >= 1; j--) { const f = tour(p - j * 0.13); if (p % 32 - j * 0.13 < 16) continue; if (Math.sin(f * TOUR) >= 0 === quoi) T.trait(corde(f), 7 * (1 - j / 8)); } if (devant === quoi) T.trait(corde(f0), 13); };
  trace(false);
  // les deux petites : elles tournent la main, et crient à la caisse
  for (const c of [1, -1]) {
    const x = 64 - c * 51, saut = 1.6 * kick, k = 5.2 / 3.6, y = SOL - saut, C = mini(T, x, y, { r: 5.2, humeur: fete < 0.5 ? 'clos' : 'ouverts', du: c * 0.4, temps: p / 4 }), m = mains[c > 0 ? 0 : 1];
    T.trait(souple([[C.x + c * 4.8 * k, C.y + (T.hd ? 3 : 2.5) * k], [C.x + c * 7 * k, C.y - 1], [m[0], m[1] + 2 * Math.sin(f0 * TOUR)]], T.hd ? 16 : 6), 15);
    if (caisse > 0.12) for (let j = -1; j <= 1; j++) { const a = j * 0.09 * TOUR, d = 10 + 2.5 * (1 - caisse); T.trait([[C.x + Math.sin(a) * d, C.y - 7 - Math.cos(a) * d], [C.x + Math.sin(a) * (d + 3), C.y - 7 - Math.cos(a) * (d + 3)]], 15 * caisse); }
  }
  // elle : en l'air quand la corde passe ; elle se ramasse avant
  let saut = 0, plie = 0; for (const c of K[0]) { const a = signe(c.a); if (Math.abs(a) < 1.5) saut = Math.max(saut, 1 - (a / 1.5) ** 2); if (a < -1.4 && a > -2.6) plie = Math.max(plie, Math.sin(((a + 2.6) / 1.2) * Math.PI)); if (a > 1.4 && a < 2.4) plie = Math.max(plie, 0.8 * Math.sin(((a - 1.4) / 1) * Math.PI)); }
  const h = 13 * saut, bal = Math.sin((p / 8) * TOUR), C = { x: 64, y: SOL - 14 - h + 3 * plie, r: 10, ex: 1 + 0.1 * plie, ey: 1 - 0.12 * plie + 0.04 * saut, rot: 0.02 * bal * (1 - saut) }, l = Math.max(caisse, saut * 0.45);
  const cote = (c) => ({ main: [64 + c * mel(25, 22, l), mel(C.y + 1 + c * bal, C.y - 15, l)], coude: 5 });
  pieuvre(T, C, { sol: SOL - h * 1.15 + (saut > 0 ? 1.5 * saut : 0), g: cote(-1), d: cote(1), cache: true, humeur: fete < 0.5 ? 'ouverts' : caisse > 0.45 ? 'rire' : 'ouverts', dv: -2 * (1 - fete), du: (1 - fete) * bal * 1.2 });
  trace(true);
  // le claquement de la corde
  for (const c of K[0]) if (c.a < 1.6) { const k = c.a / 1.6; for (const s of [-1, 1]) T.trait([[64 + s * (16 + 22 * k), SOL - 1], [64 + s * (20 + 24 * k), SOL - 3 - 3 * k]], 15 * c.q * (1 - k)); }
}
