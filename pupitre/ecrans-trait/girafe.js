// EFFET · LIMITER : une girafe dans une pièce trop basse. Le gain la fait grandir ; au plafond, elle plie le cou plutôt que
// de passer au travers. Après chaque coup elle se redresse, à la vitesse du relâchement. Ses taches sont son caractère.
import { mini, souple } from './poulpe.js';
import { TOUR, arc, borne, grille, hasard, mel } from './toile.js';
import { fin, finADroite, grisMot, largeurFin, petit, petitAuCentre } from './lettres.js';
import { niveau, pas, secondes } from './musique.js';

export const FICHE = {
  titre: 'EFFECT · LIMITER', figure: 'une girafe dans une pièce trop basse',
  molettes: [
    { nom: 'GAIN', de: 0, a: 24, app: 'gain d’entrée du limiteur, en dB', clic: 'revient à 0' },
    { nom: 'CEILING', de: -12, a: 0, app: 'plafond du limiteur, en dB', clic: 'revient à −0.3' },
    { nom: 'RELEASE', de: 1, a: 2000, app: 'temps de relâchement, en ms (exponentiel)', clic: 'revient à 100' },
    { nom: 'CHAR', de: 0, a: 100, app: 'caractère du limiteur', clic: 'revient à 50' },
  ],
  donnees: [
    { cle: 'v', quoi: 'les quatre réglages', quand: 'quand ils changent' },
    { cle: 'entree', quoi: 'le niveau à l’entrée, de 0 à 1', quand: '25 fois par seconde' },
    { cle: 'retenu', quoi: 'ce que le limiteur retient, de 0 à 1 (la tête baisse)', quand: '25 fois par seconde' },
  ],
  repos: { v: [12, -3, 260, 60], t: secondes(17.2) },
  tourne: { actif: 0, v: [22, -3, 260, 60], t: secondes(17.2) },
  boucle: 16,
};
const SOL = 55, X = 27, EPAULE = 27;
const temps = (ms) => (ms < 1000 ? [String(Math.round(ms)), ''] : [(ms / 1000).toFixed(1), 'S']);

export function dessiner(T, { v, actif, entree, retenu }, t) {
  const [gain, plafond, relache, car] = v, libre = actif < 0, k = libre || actif !== 1 ? 1 : 0.45, p = pas(t);
  const C = grille(2 - plafond * 1.2), l = entree ?? Math.max(niveau(4, t), niveau(1, t) * 0.75), age = (p % 4) * secondes(1) * 1000;
  // la pièce
  T.trait([[0, C], [127, C]], (actif === 1 ? 15 : 10) * (libre || actif === 1 ? 1 : 0.5)); T.trait([[0, SOL], [127, SOL]], libre ? 6 : 3);
  // le cou : sa longueur, la place qu'il a ; ce qui dépasse se couche sous le plafond, puis pend
  const long = 17 + gain * 1.2 + 3 * l, place = EPAULE - C - 7, trop = Math.max(0, long - place), baisse = (retenu ?? Math.exp(-age / relache)) * borne(trop / 4);
  const N = [[X, EPAULE]], pas1 = 0.5; let a = 0.03, x = X, y = EPAULE;
  for (let s = 0; s < long; s += pas1) {
    // l'angle : 0 vers le haut, 0.25 à l'horizontale, plus : la tête tombe
    const reste = y - (C + 7), vise = trop ? mel(0.03, 0.25, borne(1 - reste / 8)) + (s > long - 9 ? (s - long + 9) / 9 * 0.1 * baisse : 0) : 0.04;
    a = vise; x += Math.sin(a * TOUR) * pas1; y -= Math.cos(a * TOUR) * pas1; if (!T.hd && a > 0.21 && a < 0.27 && Math.abs(y - C - 7) < 1.2) y += borne(C + 7 - y, -0.12, 0.12); N.push([x, y]);
  }
  const n = (actif === 0 ? 15 : 14) * k, bord = (c) => N.map(([x, y], i) => { const q = N[Math.min(N.length - 1, i + 1)], r = N[Math.max(0, i - 1)], d = Math.hypot(q[0] - r[0], q[1] - r[1]) || 1, e = mel(3, 2, borne(i / N.length * 1.8)) * c; return [x - (q[1] - r[1]) / d * -e, y - (q[0] - r[0]) / d * e]; });
  // les pattes, la queue, le corps, haut devant et bas derrière
  for (const [d, e, g] of [[-14, -14, 0.45], [-11, -11, 1], [-1, -1, 0.45], [2, 2, 1]]) T.trait([[X + d, 38], [X + e, SOL - 1]], n * g);
  const q = Math.sin((p / 8) * TOUR) * 1.6; if (T.hd) { const b = [X - 18.4 + q, 43]; T.trait(souple([[X - 14.6, 34.2], [X - 17, 35], [X - 18.4 + q * 0.3, 38.4], b], 12), n * 0.8); for (const u of [-0.9, 0, 0.9]) T.trait([b, [b[0] + u + q * 0.25, b[1] + 2.6 - Math.abs(u) * 0.5]], n * 0.8); } else { T.trait([[X - 15, 34], [X - 18, 37], [X - 18 + q, 43]], n * 0.8); T.pt(X - 18 + q, 44, n); }
  const dos = bord(1).slice(4), gorge = bord(-1).slice(4), corps = [[X - 15, 36], [X - 14, 33], [X - 5, EPAULE + 1], ...dos, ...gorge.reverse(), [X + 3, 32], [X + 2, 38], [X - 13, 38], [X - 15, 36]];
  // en haute définition, un seul trait souple, de la croupe à la nuque et du menton au poitrail
  const peu = (Q) => Array.from({ length: 10 }, (_, i) => Q[Math.round((i / 9) * (Q.length - 1))]), D = T.hd && [...souple([[X - 12, 38], [X - 14.6, 37.2], [X - 14.9, 34.4], [X - 11.6, 31.6], [X - 6, EPAULE + 1.8], ...peu(bord(1).slice(Math.min(9, N.length - 12)))], 12), ...souple([...peu(bord(-1).slice(Math.min(7, N.length - 12)).reverse()), [X + 3.1, 32], [X + 2.6, 35.6], [X + 2, 38]], 12), [X - 12, 38]];
  T.cacher(D || corps); T.trait(D || corps, n);
  // les taches : son caractère
  const m = Math.round((car / 100) * 12), g = (actif === 3 ? 15 : 8) * k, tache = (x, y, i) => { if (T.hd) { const h = hasard(i, 3), w = hasard(i, 5); T.trait(arc(x, y, 1.25 + h * 0.35, 0.95 + w * 0.3, 0, 1, h * 0.5), g); return; } x = grille(x - 0.5); y = grille(y - 0.5); T.trait([[x, y], [x + 1, y]], g); T.trait([[x, y + 1], [x + 1, y + 1]], g); };
  const CORPS = [[-1, 33], [-6, 32], [-10, 35], [-4, 36], [-13, 36], [-2, 28]];
  for (let i = 0; i < m; i++) if (i % 2) { const u = N[Math.floor(N.length * mel(0.16, 0.84, (i >> 1) / 5))]; tache(u[0], u[1], i); } else { const [x, y] = CORPS[i / 2]; tache(X + x, y, i); }
  // la tête : le museau devant, une oreille, deux cornes, l'œil
  const f = a + 0.21 - 0.12 * borne(trop), O = N[N.length - 1], u = [Math.sin(f * TOUR), -Math.cos(f * TOUR)], w = [-u[1], u[0]], P = (i, j) => [O[0] + (u[0] * i + w[0] * j) * 1.2, O[1] + (u[1] * i + w[1] * j) * 1.2];
  if (T.hd) {
    const t = souple([P(-1.7, -1.7), P(0.8, -2.6), P(3.4, -2), P(7.6, -0.7), P(9.2, 0.7), P(8.2, 2.2), P(5, 2), P(2.4, 2.7), P(-0.2, 2.4), P(-1.7, 1.7)], 12); T.cacher(t);
    for (const i of [-0.7, 1.7]) { const b = P(i - 0.8, -5.4); T.trait([P(i, -2.4), b], n * 0.7); T.pt(...b, 15 * k); }
    T.trait(souple([P(-1.3, -1.6), P(-3.4, -2.5), P(-5.2, -1.4), P(-3.2, -0.7), P(-1.4, -0.9)], 12), n * 0.8); T.trait(t, n);
    T.pt(...P(2.4, -0.3), 15 * k); T.carre(...P(7.7, 0.7), 0.6, 8 * k);
  } else {
  const tete = [P(-1.6, -2), P(1.5, -2.6), P(8, -0.4), P(9, 1), P(7.5, 2.2), P(1.5, 2.2), P(-1.6, 1.6), P(-1.6, -2)]; T.cacher(tete); T.trait(tete, n);
  for (const i of [-1, 1.8]) { const b = P(i - 0.8, -5.6); T.trait([P(i, -2.6), b], n * 0.7); T.pt(b[0], b[1], 15 * k); }
  T.trait([P(-2, -0.6), P(-4.6, -0.2)], n * 0.8);
  const o = P(2.2, -0.2); T.pt(o[0], o[1], 15 * k);
  }

  // le nom, sous son nez ; la valeur qu'on tourne, au-dessus
  const L = largeurFin('LIMITER', 3, 2); fin(T, 127 - L, 40, 'LIMITER', 3, libre ? 15 : 6, 2);
  if (!libre) { const [s, u] = [[(gain ? '+' : '') + gain, ''], [String(plafond), ''], temps(relache), [String(car), '']][actif]; finADroite(T, u ? 120 : 126, 19, s, 4, 15); if (u) petit(T, 123, 31, u, 15); }
  FICHE.molettes.forEach(({ nom }, i) => petitAuCentre(T, 16 + i * 32, 59, nom, grisMot(actif, i)));
}

/** Dessiner par une fenêtre : rien ne change autour, pas même ce qu'elle cache. */
function parLa(T, x0, y0, x1, y1, f) { const p = T.p.slice(); T.fenetre(x0, y0, x1, y1); f(); T.fenetre(); for (let i = 0; i < p.length; i++) { const x = i % 128, y = (i - x) / 128; if (x < x0 || x > x1 || y < y0 || y > y1) T.p[i] = p[i]; } }
/** La pieuvre cachée : elle fait la tyrolienne sous le cou, de la tête au poitrail, et retour. */
export function cachette(T, { v, entree }, t, vie) {
  if (!vie) return;
  const [gain, plafond] = v, C = grille(2 - plafond * 1.2), l = entree ?? Math.max(niveau(4, t), niveau(1, t) * 0.75), long = 17 + gain * 1.2 + 3 * l, trop = long > EPAULE - C - 7, N = []; let x = X, y = EPAULE;
  for (let s = 0; s < long; s += 0.5) { const a = trop ? mel(0.03, 0.25, borne(1 - (y - C - 7) / 8)) : 0.04; x += Math.sin(a * TOUR) * 0.5; y -= Math.cos(a * TOUR) * 0.5; N.push([x, y]); }
  const temps = (pas(t) / 4) % 4, u = 0.5 + 0.5 * Math.cos((temps / 4) * TOUR), bout = N[N.length - 1][0] - 9, vise = mel(Math.min(bout, X + 9), bout, u), P = N.reduce((a, b) => (Math.abs(b[0] - vise) < Math.abs(a[0] - vise) ? b : a)), h = grille(P[1]) + 2;
  parLa(T, 0, h, 76, SOL - 1, () => mini(T, P[0], h - (1 - vie) * 21, { pose: 'pend', c: -1, r: 3.6, temps: temps + 0.5, du: temps < 2 ? -0.4 : 0.4 }));
}
