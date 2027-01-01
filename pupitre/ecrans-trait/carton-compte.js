// AVANT LE DROP, AVEC ELLE : son trait, toujours de la même longueur, se tord en 4, 3, 2, 1 ; ce qu'il en reste traîne par
// terre et ondule, comme ses bras. Au premier temps du drop, il redevient elle. Le fil ne s'étire jamais : on ne fait que
// tourner chacun de ses points, l'un après l'autre, d'un bout à l'autre.
import { arc, borne, mel } from './toile.js';
import { bras, corps, place, souple, yeux } from './poulpe.js';
import { pas, secondes } from './musique.js';

/** Sans les points posés deux fois de suite, pour qu'une courbe passe sans accroc. */
const net = (P) => P.filter((q, i) => !i || Math.hypot(q[0] - P[i - 1][0], q[1] - P[i - 1][1]) > 0.02);
const RIEN = { nom: '' };
export const FICHE = {
  titre: 'SCENE · COUNT', figure: 'la pieuvre se tord en chiffres',
  molettes: [RIEN, RIEN, RIEN, RIEN],
  donnees: [
    { cle: 'reste', quoi: 'les mesures avant le drop, celle qui joue comprise : 4, 3, 2, 1, puis 0 au premier temps (sans lui, compté d’après t)', quand: 'à chaque mesure' },
    { cle: 't', quoi: 'la position du morceau, 0 au début de ces quatre mesures ; deux temps de plus après le drop, pour la voir revenir', quand: 'message position' },
  ],
  repos: { v: [0, 0, 0, 0], t: secondes(37) }, tourne: { t: secondes(66) }, boucle: 72,
};
const SOL = 60, N = 300, R = 14, X = 2 * R, Y = 4 * R, HAUT = SOL - Y;
const ELLE = { x: 64, y: 40, r: 15 }, CORPS = corps(ELLE, bras(ELLE, -1, { sol: SOL }), bras(ELLE, 1, { sol: SOL }));
const longueur = (P) => P.reduce((s, [x, y], i) => s + (i ? Math.hypot(x - P[i - 1][0], y - P[i - 1][1]) : 0), 0), LONG = longueur(CORPS), D = LONG / N;
/** Un tracé en N pas égaux : sa direction à chaque pas, son milieu. */
function fil(P) {
  const Q = []; let i = 1, fait = 0;
  for (let j = 0; j <= N; j++) {
    let l = 0; while (i < P.length && (l = Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]), fait + l < j * D && i < P.length - 1)) { fait += l; i++; }
    const k = l ? (j * D - fait) / l : 0; Q.push([mel(P[i - 1][0], P[i][0], k), mel(P[i - 1][1], P[i][1], k)]);
  }
  const A = Array.from({ length: N }, (_, j) => Math.atan2(Q[j + 1][1] - Q[j][1], Q[j + 1][0] - Q[j][0]));
  for (let j = 1; j < N; j++) { while (A[j] - A[j - 1] > Math.PI) A[j] -= 2 * Math.PI; while (A[j] - A[j - 1] < -Math.PI) A[j] += 2 * Math.PI; }
  return { A, Q, c: centre(Q) };
}
const centre = (Q) => [Q.reduce((s, q) => s + q[0], 0) / Q.length, Q.reduce((s, q) => s + q[1], 0) / Q.length];
/** Ce qui reste du fil, par terre : une onde, vers la droite (`s` : 1) ou la gauche (−1). */
const queue = (x, s, ph) => Array.from({ length: 200 }, (_, i) => { const u = i * 0.4, a = 5 * borne(u / 7); return [x + s * u, SOL - a * (1 - Math.cos((u / 11) * 2 * Math.PI)) * (1 + 0.16 * Math.sin(ph + u * 0.25))]; });
/** Les quatre chiffres, d'un seul trait qui finit par terre ; `yeux` : où elle regarde, quand elle est ce chiffre. */
const s4 = Math.round(1.45 * R), quart = Math.atan2(-R, -3 * R) / (2 * Math.PI), tangente = ((quart + 1) % 1) - Math.acos(R / Math.hypot(R, 3 * R)) / (2 * Math.PI);
const CHIFFRES = {
  4: { x: 27, trait: [[X, 2 * s4], [0, 2 * s4], [s4, 0], [s4, Y]], bout: s4, sens: 1, yeux: [s4 - 6.5, 2 * s4 - 9, 3.5] },
  3: { x: 72, trait: [[0, 0], [X, 0], [R, 2 * R], ...arc(R, 3 * R, R, R, 0, 0.5)], bout: R, sens: -1, yeux: [R - 0.5, 3 * R, 4.5] },
  2: { x: 27, trait: [...arc(R, R, R, R, 0.75, 1 + tangente), [0, Y], [X, Y]], bout: X, sens: 1, yeux: [R, R + 1, 4.5] },
  1: { x: 38, trait: [[0, 13], [13, 0], [13, Y]], bout: 13, sens: 1, yeux: [21, 9, 3.5] },
};
const forme = (n, ph) => { if (!n) return { ...ELLES, yeux: [ELLE.x, place(ELLE, 0, 14.5)[1], 6.1] }; const c = CHIFFRES[n]; return { ...fil([...c.trait.map(([x, y]) => [c.x + x, HAUT + y]), ...queue(c.x + c.bout, c.sens, ph).slice(1)]), net: () => { const P = [...c.trait.map(([x, y]) => [c.x + x, HAUT + y]), ...queue(c.x + c.bout, c.sens, ph).slice(1)]; let s = 0, i = 1; while (i < P.length && s < LONG) { s += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); i++; } return P.slice(0, i); }, yeux: [c.x + c.yeux[0], HAUT + c.yeux[1], c.yeux[2]] }; };
const ELLES = fil(CORPS);

export function dessiner(T, { reste }, t) {
  const q = ((pas(t) % 72) + 72) % 72, p = reste === undefined ? q : (4 - reste) * 16 + (q % 16), ph = (p / 8) * 2 * Math.PI, m = Math.floor(p / 16), b = p % 16;
  // d'une forme à l'autre : pendant le dernier temps de la mesure, pour tomber juste sur le premier ; au début, elle devient 4
  const [de, vers, k] = p < 3.4 ? [0, 4, borne((p - 0.4) / 3)] : m < 4 && b > 12.4 ? [4 - m, 3 - m, (b - 12.4) / 3.6] : [4 - m, 4 - m, 1], E = forme(de, ph), F = de === vers ? E : forme(vers, ph);
  // chaque point tourne à son tour : la torsion court le long du fil, d'un bout à l'autre
  const un = (s) => { const u = borne((k * 1.55 - s * 0.55) / 1); return u * u * (3 - 2 * u); }, tour = Math.round((E.A[N >> 1] - F.A[N >> 1]) / (2 * Math.PI)) * 2 * Math.PI;
  const tient = de === vers || k === 1, P = tient ? (T.hd ? F.net?.() ?? souple(net(CORPS), 2) : F.Q) : [[0, 0]]; if (!tient) for (let i = 0; i < N; i++) { const a = mel(E.A[i], F.A[i] + tour, un(i / N)), [x, y] = P[i]; P.push([x + D * Math.cos(a), y + D * Math.sin(a)]); }
  // en se tordant, il reste à l'écran
  let dx = 0, dy = 0; const g = un(0.5);
  if (!tient) { const c = centre(P), dans = (d, i, bas, haut) => { const V = P.map((q) => q[i]), a = Math.min(...V) + d, b = Math.max(...V) + d; return b - a > haut - bas ? d + (i ? haut - b : (haut + bas - a - b) / 2) : a < bas ? d + bas - a : b > haut ? d + haut - b : d; }; dx = dans(mel(E.c[0], F.c[0], g) - c[0], 0, 2, 125); dy = dans(mel(E.c[1], F.c[1], g) - c[1], 1, 2, SOL); }
  // il se tasse sur chaque temps, les pieds au sol
  const choc = tient ? Math.exp(-(p % 4) * 1.1) * (b < 4 ? 1 : 0.55) * (p > 3.4) : 0, ey = 1 - 0.07 * choc, pose = ([x, y]) => [x + dx, SOL - (SOL - y - dy) * ey];
  T.trait(P.map(pose), 15);
  // ses yeux : ils se ferment pendant l'effort ; sinon ils clignent, et regardent d'un côté, de l'autre
  if (!tient && k > 0.12 && k < 0.88) return;
  const [ex, eh, ec] = (k < 0.5 ? E : F).yeux, o = p % 16 > 9.4 && p % 16 < 10.2 ? 0 : 1, du = m < 4 && tient ? [0, -1, 1, 0][Math.floor(b / 4)] : 0;
  for (const s of [-1, 1]) yeux(T, { x: ex + s * ec, y: SOL - (SOL - eh) * ey + 14.5, r: 11 }, { ecart: 0, od: o, og: o, l: 3, du });
}
