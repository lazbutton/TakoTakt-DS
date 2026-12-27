// Fabriqué par adapter.mjs à partir de dessins/iris.js : ne pas modifier à la main.
// UN SON : un iris, celui d'un objectif. La coupure l'ouvre ; la résonance fait sonner son bord, en anneaux ; le mordant
// courbe ses lames ; le bruit y met de la poussière. Il respire à chaque note. Les quatre valeurs suivent sa courbe,
// chacune à l'aplomb de sa molette.
import { arc, borne, cadre, grille, hasard, mel, sur } from '../dessins/toile.js';
import { auPlusGrand, bref, finAuCentre, grisMot, grisNombre, largeurPetit, petit, petitAuCentre } from '../dessins/lettres.js';
import { note, pas, secondes } from '../dessins/musique.js';
import { regard, tete } from '../dessins/poulpe.js';

const macro = (nom, n) => ({ nom, de: 0, a: 100, app: `macro ${n} de la piste choisie`, clic: 'revient à la valeur du son' });
export const FICHE = {
  titre: 'SOUND · TONE', figure: 'l’iris d’un objectif',
  molettes: [macro('CUTOFF', 1), macro('RESO', 2), macro('DRIVE', 3), macro('NOISE', 4)],
  donnees: [
    { cle: 'nom', quoi: 'le nom du son', quand: 'quand il change' },
    { cle: 'piste', quoi: 'le nom de la piste choisie', quand: 'quand elle change' },
    { cle: 't', quoi: 'les notes de la piste (l’iris respire à chacune)', quand: 'message note_jouee' },
  ],
  repos: { v: [58, 35, 60, 25], nom: 'ACID', piste: 'BASS', t: secondes(13.95) },
  tourne: { actif: 0, v: [82, 35, 60, 25] },
  boucle: 32,
};
const LAMES = 7;

function iris(T, C, R, [coupure, reso, mordant, bruit], n, forts, graine) {
  const q = mel(2, R * 0.86, coupure), t0 = 0.012 + coupure * 0.1, S = (k, e = 0) => sur(...C, q - e, k / LAMES + t0);
  T.rond(...C, R, 9 * n);
  // une lame : son bord suit un côté de l'ouverture, puis file jusqu'à la bague
  for (let k = 0; k < LAMES; k++) {
    const a = S(k), z = S(k + 1), l = Math.hypot(z[0] - a[0], z[1] - a[1]), u = [(z[0] - a[0]) / l, (z[1] - a[1]) / l], h = [-u[1], u[0]], pts = [];
    for (let s = 0; s < 3 * R; s += 0.5) { const w = s * (s - l) * mordant * 0.6 / R, p = [a[0] + u[0] * s + h[0] * w, a[1] + u[1] * s + h[1] * w]; if (s > l * 0.6 && Math.hypot(p[0] - C[0], p[1] - C[1]) > R) break; pts.push(p); }
    T.trait(pts, (s) => mel(15, 6, s) * Math.max(n, forts[0], forts[2]));
  }
  // la résonance : le bord se répète vers le dedans, de moins en moins
  const m = reso * 4;
  for (let j = 1; j <= Math.ceil(m); j++) { const g = 12 * 0.64 ** (j - 1) * borne(m - j + 1) * Math.max(n, forts[1]); if (q - j * 3 < 1.2 || g < 3.4) break; const pts = []; for (let k = 0; k <= LAMES; k++) pts.push(S(k, j * 3)); T.trait(pts, g); }
  // le bruit : des grains bien répartis, chacun d'un point
  const N = grille(bruit * 48);
  for (let i = 0; i < N; i++) { const p = sur(...C, Math.sqrt((i + 0.3 + 0.6 * hasard(i + graine, 7)) / N) * (q - 2), i * 0.618 + 0.12 * hasard(i + graine, 3)); T.pt(p[0], p[1], mel(7, 15, hasard(i, 9)) * Math.max(n, forts[3])); }
}

export function dessiner(T, { v, actif, nom, piste, dits }, t) {
  const libre = actif < 0;
  // il respire : chaque note l'ouvre un peu, puis il retombe
  const q = note(piste, t), souffle = q.f * Math.min(1, q.age * 3) * Math.exp(-q.age * 0.55), w = v.map((x) => x / 100); w[0] = borne(w[0] + (0.05 + 0.13 * w[0]) * souffle);
  iris(T, [64, 25], 25, w, libre ? 1 : 0.62, [0, 1, 2, 3].map((i) => (actif === i ? 1 : 0)), Math.floor(pas(t) / 2) % 16);
  [[16, 24, 0], [43, 44, -7], [85, 44, 7], [112, 24, 0]].forEach(([x, y, dx], i) => {
    petitAuCentre(T, x + dx, y, FICHE.molettes[i].nom, grisMot(actif, i));
    finAuCentre(T, x, y + 7, dits?.[i] ?? String(Math.round(v[i])), 3, grisNombre(actif, i));
    if (y < 40) T.trait([[x, y + 23], [x, 63]], libre ? 5 : actif === i ? 15 : 3, { tirets: actif === i ? null : [1, 1] });
  });
  auPlusGrand(T, 1, 1, nom, 40, libre ? 15 : 8, 2);
  if (piste) { const ou = bref(piste, 36), l = largeurPetit(ou) + 6; T.trait(cadre(127 - l, 1, l, 9), 7); petit(T, 130 - l, 3, ou, 7); }
}

/** La pieuvre cachée : de l'autre côté de l'objectif. Elle monte derrière les lames, nous regarde, et ferme les yeux à chaque note. */
export function cachette(T, { v, piste }, t, vie) {
  if (vie <= 0) return;
  const q = note(piste, t), c = v[0] / 100, ouvert = mel(2, 25 * 0.86, borne(c + (0.05 + 0.13 * c) * q.f * Math.min(1, q.age * 3) * Math.exp(-q.age * 0.55))), dedans = ouvert - 1.6 - 3 * Math.floor((v[1] / 100) * 4);
  if (dedans < 3.5) { if (vie > 0.6 && q.age > 0.8) for (const x of dedans < 1.5 && ouvert < 5 ? [64] : [63, 66]) T.pt(x, 25, 15); return; }
  T.cacher(arc(64, 25, dedans)); const r = Math.min(11, dedans * 0.74), C = { x: 64, y: 25 + r * 1.5 + (1 - vie) * dedans * 2, r }, dans = ([x, y]) => Math.hypot(x - 64, y - 25) < dedans; let P = [];
  for (const m of tete(C)) { if (dans(m)) P.push(m); else { if (P.length > 1) T.trait(P, 15); P = []; } } if (P.length > 1) T.trait(P, 15);
  if (vie > 0.7) regard(T, C, q.age < 0.8 ? 'clos' : 'ouverts', { du: Math.sin((pas(t) / 16) * 2 * Math.PI) });
}
