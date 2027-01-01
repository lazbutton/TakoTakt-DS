// LA PIEUVRE : un seul trait, du bout d'un bras au bout de l'autre, et deux yeux carrés. Jamais de bouche : elle dit tout
// avec ses yeux, ses bras et sa façon de se pencher. Tous ses écrans la prennent ici, pour qu'elle soit partout la même.
// Ses mesures sont celles du logo, où sa tête a un rayon de 11 ; `r` la grandit ou la rapetisse, de 3 (minuscule) à 60.
import { arc, bezier, borne, courber, grille, H, L, lisse, mel, poids } from './toile.js';

/** Une courbe souple qui passe par des points. */
export function souple(P, n = 8) {
  const R = [P[0]];
  for (let i = 0; i + 1 < P.length; i++) {
    const a = P[i], b = P[i + 1], p = P[i - 1] ?? a, q = P[i + 2] ?? b;
    courber(R, a[0], a[1], a[0] + (b[0] - p[0]) / 6, a[1] + (b[1] - p[1]) / 6, b[0] - (q[0] - a[0]) / 6, b[1] - (q[1] - a[1]) / 6, b[0], b[1], n);
  }
  return R;
}
/** L'onde du logo : elle passe par ses sommets, couchée à chacun ; elle part droit du premier point. */
export function onde(P, n = 8) {
  const R = [P[0]];
  for (let i = 0; i + 1 < P.length; i++) { const a = P[i][0], b = P[i][1], c = P[i + 1][0], d = P[i + 1][1], w = (c - a) * 0.6; courber(R, a, b, i ? a + w : a, i ? b : mel(b, d, 0.6), c - w, d, c, d, n); }
  return R;
}
/** Un point de la tête : `u` de côté, `v` au-dessus du cou, à la taille du logo ; (x, y) : le cou ; `rot` : elle se penche, en tours. */
export function place({ x, y, r = 11, rot = 0, ex = 1, ey = 1 }, u, v) {
  const k = r / 11, U = u * k * ex, V = -v * k * ey, c = Math.cos(rot * 2 * Math.PI), s = Math.sin(rot * 2 * Math.PI);
  return [x + U * c - V * s, y + U * s + V * c];
}
/** La tête, d'un côté du cou à l'autre. Son contour ne change pas : on ne le cherche qu'une fois, puis on le met à sa place. */
const TETES = new Map();
function contourDeTete(n) {
  let P = TETES.get(n); if (P) return P; const q = 11 * 0.5523; P = [...bezier([-3, 0], [-3, 4.5], [-11, 8], [-11, 16], n), ...bezier([-11, 16], [-11, 16 + q], [-q, 27], [0, 27], n)]; P = [...P, ...P.slice(0, -1).reverse().map(([u, v]) => [-u, v])];
  TETES.set(n, P); return P;
}
export function tete({ x, y, r = 11, rot = 0, ex = 1, ey = 1 }, n = 12) {
  const P = contourDeTete(n), R = [], k = r / 11, c = Math.cos(rot * 2 * Math.PI), s = Math.sin(rot * 2 * Math.PI);
  for (let i = 0; i < P.length; i++) { const p = P[i], U = p[0] * k * ex, V = -p[1] * k * ey; R.push([x + U * c - V * s, y + U * s + V * c]); }
  return R;
}
/** Un bout de ligne loin hors de la dalle, tout entier du même côté : personne n'y verrait une cassure, on n'y adoucit rien. */
const LOIN = 40;
const dehors = (ax, ay, bx, by) => (ax < -LOIN && bx < -LOIN) || (ax > L + LOIN && bx > L + LOIN) || (ay < -LOIN && by < -LOIN) || (ay > H + LOIN && by > H + LOIN);
/** Une cloche, exp(−z² / 2), rangée par z² : `adoucir` la lit des milliers de fois par image. */
const CLOCHE = Float64Array.from({ length: 514 }, (_, i) => Math.exp(-i / 160));
/** De quoi travailler sans rien demander à la mémoire : les points (x, y), et ce qu'on en sait. */
let place0 = 0, AX, AY, VX, VY, VL, QX, QY, QS;
const agrandir = (n) => { if (n <= place0) return; place0 = 2 * n; const plus = (T) => { const N = new Float64Array(place0); if (T) N.set(T); return N; }; [AX, AY, VX, VY, VL, QX, QY, QS] = [AX, AY, VX, VY, VL, QX, QY, QS].map(plus); };
/** En haute définition : une ligne sans facettes ni cassures. On la redécoupe serré en suivant ses courbes, puis on adoucit ;
 *  `fort(s, long)` : de combien, en points, à la distance `s` de son début (un nombre : partout pareil). Ses deux bouts ne bougent pas. */
export function adoucir(P, fort = 0.45, pas = 0.45) {
  // sans les points posés l'un sur l'autre
  let N = 0; agrandir(P.length);
  for (let i = 0; i < P.length; i++) { const x = P[i][0], y = P[i][1]; if (i) { const u = x - P[i - 1][0], v = y - P[i - 1][1]; if (!(Math.sqrt(u * u + v * v) > 1e-3)) continue; } AX[N] = x; AY[N++] = y; }
  if (N < 3) return Array.from({ length: N }, (_, i) => [AX[i], AY[i]]);
  for (let i = 0; i + 1 < N; i++) { const x = AX[i + 1] - AX[i], y = AY[i + 1] - AY[i], l = Math.sqrt(x * x + y * y); VX[i] = x / l; VY[i] = y / l; VL[i] = l; }
  // la direction à chaque point : entre ses deux voisines, sauf à un vrai angle, qu'on garde
  let M = 1, ux = VX[0], uy = VY[0], nx = ux, ny = uy; QX[0] = AX[0]; QY[0] = AY[0];
  for (let i = 0; i + 1 < N; i++) {
    const l = VL[i], ax = AX[i], ay = AY[i], bx = AX[i + 1], by = AY[i + 1]; let vx = VX[i], vy = VY[i]; nx = VX[i + 1]; ny = VY[i + 1];
    if (i + 2 < N && !(vx * nx + vy * ny < 0.6)) { const x = vx / l + nx / VL[i + 1], y = vy / l + ny / VL[i + 1], q = Math.sqrt(x * x + y * y); vx = nx = x / q; vy = ny = y / q; }
    const m = dehors(ax, ay, bx, by) ? 1 : Math.ceil(l / pas); agrandir(M + Math.max(m, 1) + 1);
    if (m < 2 || Number.isNaN(m)) { QX[M] = bx; QY[M++] = by; }
    else { const W = poids(m), cx = ax + (ux * l) / 3, cy = ay + (uy * l) / 3, dx = bx - (vx * l) / 3, dy = by - (vy * l) / 3; for (let j = 4; j < W.length; j += 4) { const p = W[j], q = W[j + 1], r = W[j + 2], s = W[j + 3]; QX[M] = p * ax + q * cx + r * dx + s * bx; QY[M++] = p * ay + q * cy + r * dy + s * by; } }
    ux = nx; uy = ny;
  }
  QS[0] = 0; for (let i = 1; i < M; i++) { const u = QX[i] - QX[i - 1], v = QY[i] - QY[i - 1]; QS[i] = QS[i - 1] + Math.sqrt(u * u + v * v); }
  const long = QS[M - 1], varie = typeof fort === 'function', R = [];
  for (let i = 0; i < M; i++) {
    const X = QX[i], Y = QY[i]; if (dehors(X, Y, X, Y)) { R.push([X, Y]); continue; }
    const s = QS[i], e = Math.min(varie ? fort(s, long) : fort, Math.min(s, long - s) / 2.5); if (e < 0.05) { R.push([X, Y]); continue; }
    // chacun compte selon sa distance (la cloche) et la longueur qu'il tient ; au-delà de 2,5 fois `e`, plus rien
    let x = 0, y = 0, w = 0; const f = 80 / (e * e), loin = 2.5 * e + 1e-9;
    for (let j = i; j >= 0; j--) { const d = s - QS[j]; if (d > loin) break; const z = d * d * f, q = z | 0, c = CLOCHE[q], g = ((c + (CLOCHE[q + 1] - c) * (z - q)) * (QS[j + 1 < M ? j + 1 : j] - QS[j ? j - 1 : 0])) / 2; x += QX[j] * g; y += QY[j] * g; w += g; }
    for (let j = i + 1; j < M; j++) { const d = QS[j] - s; if (d > loin) break; const z = d * d * f, q = z | 0, c = CLOCHE[q], g = ((c + (CLOCHE[q + 1] - c) * (z - q)) * (QS[j + 1 < M ? j + 1 : j] - QS[j - 1])) / 2; x += QX[j] * g; y += QY[j] * g; w += g; }
    R.push([x / w, y / w]);
  }
  return R;
}
/** Un bras, une tête, un bras, mis bout à bout : `g` et `d` partent du cou. En haute définition, le cou se fond dans les bras. */
export function joindre(g, t, d, { k = 1, fort = 0.45 } = {}) {
  if (!grille.fine) return [...[...g].reverse(), ...t, ...d];
  // un bras qui part un peu à côté du cou y est ramené, de moins en moins loin de lui
  const mener = (B, p) => { if (!B.length) return B; const R = [], u = p[0] - B[0][0], v = p[1] - B[0][1]; let s = 0; for (let i = 0; i < B.length; i++) { const x = B[i][0], y = B[i][1]; if (i) { const e = x - B[i - 1][0], f = y - B[i - 1][1]; s += Math.sqrt(e * e + f * f); } const q = 1 - lisse(s / (7 * k)); R.push([x + u * q, y + v * q]); } return R; };
  const l = (A) => { let s = 0; for (let i = 1; i < A.length; i++) { const e = A[i][0] - A[i - 1][0], f = A[i][1] - A[i - 1][1]; s += Math.sqrt(e * e + f * f); } return s; }, G = mener(g, t[0]), D = mener(d, t[t.length - 1]), a = l(G), b = l(D);
  return adoucir([...G.reverse(), ...t, ...D], (s, L) => k * mel(1.5, fort, lisse(Math.min(a ? Math.abs(s - a) : 99, b ? Math.abs(L - s - b) : 99) / (4.5 * k))));
}
/** Le trait entier : `g` et `d`, les bras de gauche et de droite, partent du cou. */
export const corps = (C, g, d) => joindre(g, tete(C, grille.fine ? 30 : 12), d, { k: borne((C.r ?? 11) / 11, 0.3, 1.6) });
/** Un œil en haute définition, à sa vraie place : (x, y) son milieu, `l` son côté ; il se penche avec elle. */
function oeilFin(T, x, y, l, humeur, s, n, rot = 0) {
  const u = l * 0.5, a = rot * 2 * Math.PI, f = (P, e = 1) => T.trait(P.map(([p, q]) => [x + (p * Math.cos(a) - q * Math.sin(a)) * u, y + (p * Math.sin(a) + q * Math.cos(a)) * u]), n, { e }), g = Math.min(1.15, 0.72 + l * 0.14);
  if (humeur === 'clos' || (humeur === 'clin' && s > 0)) f(bezier([-1.5, 0.1], [-0.7, 0.75], [0.7, 0.75], [1.5, 0.1], 10), g); else if (humeur === 'rire') f([[-1.35, 0.65], [0, -0.75], [1.35, 0.65]], g);
  else if (humeur === 'effort') f([[-s * -1.1, -1.15], [-s * 1.1, 0], [-s * -1.1, 1.15]], g); else if (humeur === 'etourdi') { f([[-1.05, -1.05], [1.05, 1.05]], g); f([[1.05, -1.05], [-1.05, 1.05]], g); }
  else if (humeur === 'surpris') f(arc(0, 0, 1.45, 1.55), g); else if (humeur === 'mefiant') T.carre(x, y, l, n, l * 0.45);
  else if (humeur === 'amour') f([[0, 1.7], ...bezier([0, 1.7], [-2.1, 0.3], [-1.9, -1.6], [0, -0.5], 12), ...bezier([0, -0.5], [1.9, -1.6], [2.1, 0.3], [0, 1.7], 12)], g * 0.9); else T.carre(x, y, l, n);
}
/** Ses yeux : `o`, ouverts (0 : clos, un petit trait) ; `du`, `dv` : où elle regarde ; `l` : leur côté, en points. */
export function yeux(T, C, { og = 1, od = 1, du = 0, dv = 0, l = 2, n = 15, ecart = 4.5 } = {}) {
  if (T.hd) { for (const [s, o] of [[-1, og], [1, od]]) { const [x, y] = place(C, s * ecart + du, 14.5 + dv); oeilFin(T, x, y, l, o > 0.5 ? 'ouverts' : 'clos', s, n, C.rot ?? 0); } return; }
  for (const [s, o] of [[-1, og], [1, od]]) {
    const [x, y] = place(C, s * ecart + du, 14.5 + dv), X = Math.round(x - (l - 1) / 2), Y = Math.round(y - (l - 1) / 2);
    if (o > 0.5) for (let i = 0; i < l; i++) for (let j = 0; j < l; j++) T.pt(X + i, Y + j, n);
    else T.trait([[X - 1, Y + l - 1], [X + l, Y + l - 1]], n);
  }
}

// --- Des poses toutes faites --------------------------------------------------------------------------------------------
/** Un côté (`c` : −1 à gauche, 1 à droite) : une jambe jusqu'à `sol`, la hanche, puis le bras. Avec `main` ([x, y]), il va la
 *  chercher ; `coude` : de combien il se plie, en points, vers le bas (négatif : vers le haut). Sans `main`, il retombe en vague. */
export function bras(C, c, { sol, main, coude = 5, hanche = 5, pied = 0 } = {}) {
  const k = (C.r ?? 11) / 11, X = (u) => C.x + c * u * k, y = C.y, s = sol ?? y + 16 * k, h = y + hanche * k, D = [C.x + c * 3 * k * (C.ex ?? 1), y];
  if (!main) return onde([D, [X(6) + pied, s], [X(10), h], [X(14), s - (s - h) * 0.12], [X(18), mel(s, h, 0.55)]]);
  const a = [X(10), h], b = [X(13.5), h + 3 * k], [mx, my] = main, dx = mx - b[0], dy = my - b[1], l = Math.hypot(dx, dy) || 1, q = coude * Math.min(1, l / 14);
  return [...onde([D, [X(6) + pied, s], a]), ...souple([a, b, [b[0] + dx * 0.5 - (dy / l) * q * c * Math.sign(c * dx || 1) * 0.4, b[1] + dy * 0.45 + q], [mx - dx * 0.12, my - dy * 0.16 + q * 0.35], main]).slice(1)];
}
/** Ses yeux selon l'humeur : ouverts, clos, rire, effort, etourdi, surpris, mefiant, amour, clin, lunettes ; `vide` : on la voit de dos. */
const YEUX = { rire: ['.#.', '#.#'], effort: ['#..', '.#.', '#..'], etourdi: ['#.#', '.#.', '#.#'], surpris: ['###', '#.#', '###'], mefiant: ['##'], amour: ['#.#', '###', '.#.'] };
export function regard(T, C, humeur = 'ouverts', { du = 0, dv = 0, n = 15, ecart = 4.5 } = {}) {
  const k = (C.r ?? 11) / 11, l = Math.max(1, Math.round(2 * Math.min(1.6, k))); if (humeur === 'vide') return;
  if (T.hd) {
    const z = Math.max(1.15, Math.min(k, 2.6) * 2), m = k < 0.6 ? 1.1 : 1, P = [-1, 1].map((s) => place(C, s * ecart * m + du, 14.5 + dv));
    if (humeur === 'lunettes') { const w = Math.max(1.9, 6.6 * k), h = Math.max(1.5, 3.6 * k); for (const [x, y] of P) T.carre(x, y, w, n, h); T.trait([P[0], P[1]].map(([x, y]) => [x, y - h * 0.3]), n); return; }
    P.forEach(([x, y], i) => oeilFin(T, x, y, z, humeur, i ? 1 : -1, n, C.rot ?? 0)); return;
  }
  if (humeur === 'ouverts' || humeur === 'clos' || humeur === 'clin' || (k < 0.6 && humeur !== 'lunettes')) { const f = humeur === 'clos' || humeur === 'rire' ? 0 : 1; if (k < 0.6) { for (const s of [-1, 1]) { const [x, y] = place(C, s * ecart * 1.1 + du, 14.5 + dv); if (f) T.pt(Math.round(x), Math.round(y), n); else T.trait([[Math.round(x) - 0.4, Math.round(y)], [Math.round(x) + 0.4, Math.round(y)]], n * 0.6); } return; } yeux(T, C, { og: f, od: humeur === 'clin' ? 0 : f, du, dv, l, n, ecart }); return; }
  if (humeur === 'lunettes') { const w = Math.max(1, Math.round(ecart * k) - 1), h = Math.max(2, Math.round(3 * k)); for (const s of [-1, 1]) { const [x, y] = place(C, s * ecart + du, 15 + dv), X = Math.round(x), Y = Math.round(y); for (let j = 0; j < h; j++) T.trait([[X - w + (j === h - 1), Y + j - 1], [X + w - (j === h - 1), Y + j - 1]], n); } T.trait([place(C, -ecart, 15 + dv + 1 / k), place(C, ecart, 15 + dv + 1 / k)].map(([x, y]) => [Math.round(x), Math.round(y)]), n); return; }
  const M = YEUX[humeur], z = Math.max(1, Math.round(k));
  for (const s of [-1, 1]) { const [x, y] = place(C, s * ecart + du, 14.5 + dv), w = M[0].length; M.forEach((q, j) => [...q].forEach((ch, i) => { if (ch !== '#') return; const I = humeur === 'effort' && s > 0 ? w - 1 - i : i; for (let u = 0; u < z; u++) for (let v = 0; v < z; v++) T.pt(Math.round(x - (w * z - 1) / 2) + I * z + u, Math.round(y - (M.length * z - 1) / 2) + j * z + v, n); })); }
}
/** Elle, debout : C = { x, y (le cou), r, rot, ex, ey } ; `g`, `d` : ses côtés (voir `bras`) ; `cache` : elle passe devant ce qui est dessiné. */
export function pieuvre(T, C, { g = {}, d = {}, sol, humeur, du, dv, n = 15, cache = false, ecart } = {}) {
  const P = corps(C, bras(C, -1, { sol, ...g }), bras(C, 1, { sol, ...d })); if (cache) T.cacher(tete(C));
  T.trait(P, n); regard(T, C, humeur, { du, dv, n, ecart }); return P;
}
/** Elle nage, vole ou flotte : quatre bras qui traînent derrière elle. `rot` la tourne (0.25 : la tête vers la droite) ; `elan` : 1 bras ouverts, 0 bras joints ; `phase` : l'ondulation, en tours. */
export function nageuse(T, C, { elan = 0.5, phase = 0, long = 26, humeur, du, dv, n = 15, cache = false } = {}) {
  const un = (u0, sens, ecarte, q) => Array.from({ length: 13 }, (_, i) => { const s = i / 12; return place(C, u0 + sens * (ecarte * lisse(s * 1.4) * mel(0.35, 1.6, elan)) + 1.8 * Math.sin((s * 1.1 - phase + q) * 2 * Math.PI) * s, -s * long * mel(1.1, 0.8, elan)); });
  if (cache) T.cacher(tete(C)); T.trait(corps(C, un(-3, -1, 7, 0), un(3, 1, 7, 0.1)), n);
  T.trait(un(-1.2, -1, 1.6, 0.35), n * 0.75); T.trait(un(1.2, 1, 1.6, 0.6), n * 0.75); regard(T, C, humeur, { du, dv, n });
}
/** Ses huit bras, de gauche à droite, chacun jusqu'à sa main : pour les huit pistes, les huit fûts. Rend les huit tracés ; à toi de les poser, chacun à son gris. */
export function huitBras(C, mains, { coude = 7 } = {}) {
  const k = (C.r ?? 11) / 11;
  return mains.map(([x, y], i) => { const c = i < 4 ? -1 : 1, q = i < 4 ? 3 - i : i - 4, a = place(C, c * (3 - q * 0.0), 0), b = [C.x + c * (4 + q * 4.2) * k, C.y + (9 - q * 1.6) * k], dx = x - b[0], dy = y - b[1]; return souple([a, b, [b[0] + dx * 0.5, b[1] + dy * 0.4 + coude * k * mel(0.4, 1, borne(-dy / 30))], [x, y]]); });
}
/** Minuscule, pour se cacher dans un écran : douze points de haut environ, un seul bras de chaque côté. (x, y) : ses pieds. `pose` :
 *  debout, marche, saute, assise (jambes pendantes, au bord de quelque chose), dort, pend (accrochée par un bras à [x, y]),
 *  guette (sa tête seule, qui dépasse de la ligne `y`), monte (elle grimpe, collée à un trait vertical). `temps` : son moment, en temps du morceau. */
export function mini(T, x, y, { pose = 'debout', r = 3.6, c = 1, du = 0, dv = 0, n = 15, humeur, temps = 0, cache = true, rot = 0 } = {}) {
  const k = r / 3.6, w = Math.sin(temps * Math.PI), saut = pose === 'saute' ? Math.abs(w) * 5 * k : 0, L4 = (C, P) => souple(P.map(([u, v]) => [C.x + u * k, C.y + v * k]), 5);
  const poser = (C, g, d, h = humeur) => { const t = tete(C); if (cache) T.cacher(t); T.trait(T.hd ? corps(C, L4(C, g), L4(C, d)) : [...L4(C, g).reverse(), ...t, ...L4(C, d)], n); regard(T, C, h, { du: du * 3, dv: dv * 3, n }); };
  const cote = (q, ouvre = 0, leve = 0) => [[q * 1, 0], [q * 1.2, 2.2], [q * (2.8 + ouvre), 3.9], [q * (4.8 + ouvre), 3 - leve]];
  if (pose === 'guette') { const C = { x, y: y + (9 * r) / 11, r }, h = tete(C).filter(([, v]) => v <= y); if (cache) T.cacher([...h, h[0]]); T.trait(h, n); regard(T, C, humeur, { du: du * 3, dv: dv * 3, n }); return C; }
  if (pose === 'pend') { const C = { x: x - c * 4 * k + w * 1.6, y: y + 15 * k, r, rot: -w * 0.03 * c }; poser(C, c > 0 ? cote(-1, 0.4 * w) : [[-1, 0], [-3.4, 0.6]], c > 0 ? [[1, 0], [3.4, 0.6]] : cote(1, 0.4 * w)); T.trait(souple([[C.x + c * 3.4 * k, C.y + 0.6 * k], [C.x + c * 6 * k, C.y - 2.5 * k], [C.x + c * 5.6 * k, C.y - 8 * k], [x, y]]), n); return C; }
  if (pose === 'monte') { const C = { x: x - c * 6.5 * k, y: y - 4 * k + w * 1.5, r, rot: 0.02 * c }; poser(C, c > 0 ? cote(-1) : [[-1, 0], [-2.6, 1.6], [-4.4, 0.6 + w], [-6.5, -1 + w]], c > 0 ? [[1, 0], [2.6, 1.6], [4.4, 0.6 + w], [6.5, -1 + w]] : cote(1)); return C; }
  const dort = pose === 'dort', C = { x, y: y - saut - (dort ? 2.4 : pose === 'assise' ? 0.5 : 3.9) * k, r, ey: dort ? 0.74 + 0.05 * w : 1, ex: dort ? 1.2 : 1, rot: rot + (pose === 'marche' ? 0.025 * w : 0) };
  if (pose === 'assise') poser(C, [[-1, 0], [-1.6, 2], [-2.2 + w * 0.5, 5]], [[1, 0], [1.6, 2], [2.2 + w * 0.5, 5]]);
  else if (dort) poser(C, [[-1, 0], [-1.6, 1.6], [-3.4, 2.4], [-6, 2.4]], [[1, 0], [1.6, 1.6], [3.4, 2.4], [6, 2.4]], 'clos');
  else if (pose === 'marche') poser(C, cote(-1, -0.8 * w, Math.max(0, w)), cote(1, 0.8 * w, Math.max(0, -w)));
  else poser(C, cote(-1, saut * 0.12, saut * 0.5), cote(1, saut * 0.12, saut * 0.5)); return C;
}
