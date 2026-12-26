// LA PIEUVRE : un seul trait, du bout d'un bras au bout de l'autre, et deux yeux carrés. Jamais de bouche : elle dit tout
// avec ses yeux, ses bras et sa façon de se pencher. Tous ses écrans la prennent ici, pour qu'elle soit partout la même.
// Ses mesures sont celles du logo, où sa tête a un rayon de 11 ; `r` la grandit ou la rapetisse, de 3 (minuscule) à 60.
import { arc, bezier, borne, grille, lisse, mel } from './toile.js';

/** Une courbe souple qui passe par des points. */
export function souple(P, n = 8) {
  const R = [P[0]];
  for (let i = 0; i + 1 < P.length; i++) {
    const a = P[i], b = P[i + 1], p = P[i - 1] ?? a, q = P[i + 2] ?? b;
    R.push(...bezier(a, [a[0] + (b[0] - p[0]) / 6, a[1] + (b[1] - p[1]) / 6], [b[0] - (q[0] - a[0]) / 6, b[1] - (q[1] - a[1]) / 6], b, n).slice(1));
  }
  return R;
}
/** L'onde du logo : elle passe par ses sommets, couchée à chacun ; elle part droit du premier point. */
export function onde(P, n = 8) {
  const R = [P[0]];
  for (let i = 0; i + 1 < P.length; i++) { const [a, b] = P[i], [c, d] = P[i + 1], w = (c - a) * 0.6; R.push(...bezier([a, b], i ? [a + w, b] : [a, mel(b, d, 0.6)], [c - w, d], [c, d], n).slice(1)); }
  return R;
}
/** Un point de la tête : `u` de côté, `v` au-dessus du cou, à la taille du logo ; (x, y) : le cou ; `rot` : elle se penche, en tours. */
export function place({ x, y, r = 11, rot = 0, ex = 1, ey = 1 }, u, v) {
  const k = r / 11, U = u * k * ex, V = -v * k * ey, c = Math.cos(rot * 2 * Math.PI), s = Math.sin(rot * 2 * Math.PI);
  return [x + U * c - V * s, y + U * s + V * c];
}
/** La tête, d'un côté du cou à l'autre. */
export function tete(C, n = 12) {
  const q = 11 * 0.5523, P = [...bezier([-3, 0], [-3, 4.5], [-11, 8], [-11, 16], n), ...bezier([-11, 16], [-11, 16 + q], [-q, 27], [0, 27], n)];
  return [...P, ...P.slice(0, -1).reverse().map(([u, v]) => [-u, v])].map(([u, v]) => place(C, u, v));
}
/** En haute définition : une ligne sans facettes ni cassures. On la redécoupe serré en suivant ses courbes, puis on adoucit ;
 *  `fort(s, long)` : de combien, en points, à la distance `s` de son début (un nombre : partout pareil). Ses deux bouts ne bougent pas. */
export function adoucir(P, fort = 0.45, pas = 0.45) {
  P = P.filter(([x, y], i) => !i || Math.hypot(x - P[i - 1][0], y - P[i - 1][1]) > 1e-3); const N = P.length; if (N < 3) return P;
  const V = P.slice(1).map(([x, y], i) => { const dx = x - P[i][0], dy = y - P[i][1], l = Math.hypot(dx, dy); return [dx / l, dy / l, l]; }), Q = [P[0]];
  // la direction à chaque point : entre ses deux voisines, sauf à un vrai angle, qu'on garde
  const sens = (i, cote) => { const a = V[i - 1], b = V[i]; if (!a || !b || a[0] * b[0] + a[1] * b[1] < 0.6) return V[cote]; const x = a[0] / a[2] + b[0] / b[2], y = a[1] / a[2] + b[1] / b[2], l = Math.hypot(x, y); return [x / l, y / l]; };
  for (let i = 0; i + 1 < N; i++) { const [a, b, l] = [P[i], P[i + 1], V[i][2]], u = sens(i, i), v = sens(i + 1, i), m = Math.ceil(l / pas); if (m < 2) Q.push(b); else Q.push(...bezier(a, [a[0] + (u[0] * l) / 3, a[1] + (u[1] * l) / 3], [b[0] - (v[0] * l) / 3, b[1] - (v[1] * l) / 3], b, m).slice(1)); }
  const S = [0]; for (let i = 1; i < Q.length; i++) S.push(S[i - 1] + Math.hypot(Q[i][0] - Q[i - 1][0], Q[i][1] - Q[i - 1][1])); const long = S.at(-1);
  return Q.map((q, i) => {
    const e = Math.min(typeof fort === 'function' ? fort(S[i], long) : fort, Math.min(S[i], long - S[i]) / 2.5); if (e < 0.05) return q; let x = 0, y = 0, w = 0;
    for (const d of [-1, 1]) for (let j = d < 0 ? i : i + 1; j >= 0 && j < Q.length; j += d) { const z = (S[j] - S[i]) / e; if (Math.abs(z) > 2.5) break; const g = Math.exp(-z * z / 2) * ((S[Math.min(Q.length - 1, j + 1)] - S[Math.max(0, j - 1)]) / 2); x += Q[j][0] * g; y += Q[j][1] * g; w += g; }
    return [x / w, y / w];
  });
}
/** Un bras, une tête, un bras, mis bout à bout : `g` et `d` partent du cou. En haute définition, le cou se fond dans les bras. */
export function joindre(g, t, d, { k = 1, fort = 0.45 } = {}) {
  if (!grille.fine) return [...[...g].reverse(), ...t, ...d];
  // un bras qui part un peu à côté du cou y est ramené, de moins en moins loin de lui
  const mener = (B, [x, y]) => { if (!B.length) return B; const u = x - B[0][0], v = y - B[0][1]; let s = 0; return B.map(([a, b], i) => { s += i ? Math.hypot(a - B[i - 1][0], b - B[i - 1][1]) : 0; const q = 1 - lisse(s / (7 * k)); return [a + u * q, b + v * q]; }); };
  const G = mener(g, t[0]), D = mener(d, t.at(-1)), l = (A) => A.reduce((s, [x, y], i) => s + (i ? Math.hypot(x - A[i - 1][0], y - A[i - 1][1]) : 0), 0), a = l(G), b = l(D);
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
