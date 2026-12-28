// UNE SECONDE OU DEUX, quand on lance et quand on arrête : un chat. À l'arrêt il dort en boule et respire ; quand ça part,
// il ouvre l'œil, s'étire, se lève et marche, une patte par croche. Quand ça s'arrête, il se recouche.
// Il a un squelette : ses poses sont des articulations, et son contour se trace d'un seul trait autour d'elles.
import { bezier, borne, lisse, mel, TOUR } from './toile.js';
import { fin, largeurPetit, petit } from './lettres.js';
import { pas, secondes } from './musique.js';

const RIEN = { nom: '' }, BOUCLE = 80, ARRET = 52;
export const FICHE = {
  titre: 'MOMENT · PLAY, STOP', figure: 'un chat',
  molettes: [RIEN, RIEN, RIEN, RIEN],
  donnees: [
    { cle: 'joue', quoi: '1 : le morceau joue ; 0 : il est arrêté', quand: 'quand cela change' },
    { cle: 'depuis', quoi: 'l’instant où cela a changé, en secondes', quand: 'avec lui' },
    { cle: 'ou', quoi: 'la scène qui part, ou la mesure où l’on s’est arrêté', quand: 'avec lui' },
  ],
  // `film` : l'aperçu animé, où l'on lance puis on arrête ; l'app ne s'en sert pas
  repos: { v: [0, 0, 0, 0], joue: 1, ou: 'DROP', film: 'BAR 24', t: secondes(22.2) },
  tourne: { joue: 0, ou: 'BAR 24', film: '', depuis: -9, t: secondes(8) },
  boucle: BOUCLE,
};

// --- Le squelette ---------------------------------------------------------------------------------------------------
// le sol est à 0, on monte vers le négatif ; chaque os : [x, y, rayon]
const DEBOUT = { hanche: [0, -18, 6.5], dos: [14, -19, 5.2], epaule: [27, -18.5, 6], tete: [38, -28.5, 6.8], nez: [43, -26.2, 3], oreilles: 0, queue: [[-5, -21], [-14, -22], [-4, -38], [-12, -43]], av: [28, 0], ar: [-1, 0], colle: 0, cuisse: 0.5, oeil: 1 };
const DORT = { hanche: [6, -11, 11], dos: [12, -12.8, 10.4], epaule: [18.5, -8.2, 8.2], tete: [32, -7, 6.8], nez: [36.8, -4, 3], oreilles: 0.02, queue: [[-3.5, -6], [2, -8.5], [12, -7], [21, -3.5]], av: [23, -4], ar: [8, -4], colle: 1, cuisse: 0, oeil: 0 };
const ETIRE = { hanche: [1, -21, 6.5], dos: [12, -14, 5.4], epaule: [22, -8.5, 5.5], tete: [33, -13, 6.8], nez: [37.6, -10.2, 3], oreilles: -0.05, queue: [[-4, -25], [-12, -30], [-7, -40], [-2, -44]], av: [39, 0], ar: [-1, 0], colle: 0.3, cuisse: 0.5, oeil: 0 };
const EVEILLE = { ...DORT, hanche: [5, -13, 9.5], dos: [13, -14, 8.8], epaule: [23, -12, 7], tete: [33, -16, 6.8], nez: [38, -13.8, 3], oreilles: 0, colle: 0.5, oeil: 1 };
const entre = (A, B, k) => { const m = (a, b) => (Array.isArray(a) ? a.map((q, i) => m(q, b[i])) : mel(a, b, k)); return Object.fromEntries(Object.keys(A).map((c) => [c, m(A[c], B[c])])); };

/** La place d'une patte dans sa marche, `u` en tours : au sol elle recule, puis elle se lève et repart. */
const FOULEE = 13, POSE = 0.64;
const patte = (u) => { u -= Math.floor(u); if (u < POSE) return [FOULEE * (0.5 - u / POSE), 0]; const k = (u - POSE) / (1 - POSE); return [FOULEE * (lisse(k) - 0.5), -4.5 * Math.sin(k * Math.PI)]; };
/** Le coude : deux os de longueur a et b, de p à q, pliés du côté `s`. */
function coude([x, y], [X, Y], a, b, s) { const dx = X - x, dy = Y - y, d = Math.max(0.1, Math.min(a + b - 0.05, Math.hypot(dx, dy))), g = Math.hypot(dx, dy) || 1, u = (a * a - b * b + d * d) / (2 * d), h = Math.sqrt(Math.max(0, a * a - u * u)) * s; return [x + (dx / g) * u - (dy / g) * h, y + (dy / g) * u + (dx / g) * h]; }

// --- Le contour : la distance au bord d'un os, d'un triangle, et leur union, arrondie ------------------------------
export const os = (x, y, [ax, ay, ar], [bx, by, br]) => { const dx = bx - ax, dy = by - ay, u = x - ax, v = y - ay, k = borne((u * dx + v * dy) / (dx * dx + dy * dy || 1)); return Math.hypot(u - dx * k, v - dy * k) - (ar + (br - ar) * k); };
export const souder = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
export function pointe(x, y, P) { // un triangle
  let d = 1e9, dedans = false;
  for (let i = 0, j = 2; i < 3; j = i++) { const [ax, ay] = P[i], [bx, by] = P[j]; d = Math.min(d, os(x, y, [ax, ay, 0], [bx, by, 0])); if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) dedans = !dedans; }
  return dedans ? -d : d;
}

/** Une ligne brisée qu'on assouplit en rognant ses angles ; elle garde ses deux bouts. Pour la haute définition. */
export function fluide(P, fois = 4) { for (let k = 0; k < fois; k++) { const R = [P[0]]; for (let i = 0; i + 1 < P.length; i++) { const a = P[i], b = P[i + 1], q = (u) => a.map((v, j) => mel(v, b[j], u)); if (i) R.push(q(0.25)); if (i + 2 < P.length) R.push(q(0.75)); } R.push(P[P.length - 1]); P = R; } return P; }
/** Une distance qu'on lit ligne par ligne : loin du bord, on ne la recalcule pas, elle ne peut changer plus vite qu'on avance. On part de ce qu'on savait à gauche, ou juste au-dessus. */
export const vite = (f, pas) => {
  let X = 0, Y = NaN, D = 0, i = 0; const H = [];
  return (x, y) => {
    if (y === Y) i++; else i = 0; const haut = H[i] ?? 0, a = y === Y ? Math.abs(D) - (x - X) : 0, b = Math.abs(haut) - pas, q = Math.max(a, b);
    if (q > pas * 2.2) { Y = y; if (b >= a) { D = haut > 0 ? q : -q; X = x; } return (H[i] = (b >= a ? haut : D) > 0 ? q : -q); }
    D = f(x, y); X = x; Y = y; return (H[i] = D);
  };
};
/** Suivre un bord et le lisser : la grille où on le cherche n'y laisse plus de facettes. `flou` : sur combien de points d'écran. */
export function bordLisse(T, f, n, zone, flou = 1.2, pas = 0.7) {
  const B = []; T.contour.call({ cacher() {}, trait: (P) => B.push(P) }, vite(f, pas), n, zone, pas);
  for (const P of B) {
    // des points à distance égale, puis chacun prend la moyenne de ses voisins
    let l = 0; const S = P.map((p, i) => (l += i ? Math.hypot(p[0] - P[i - 1][0], p[1] - P[i - 1][1]) : 0)), N = Math.max(8, Math.round(l / 0.6)), R = [], Q = []; if (l < 3) continue;
    for (let i = 0, k = 1; i < N; i++) { const q = (i / N) * l; while (k < P.length - 1 && S[k] < q) k++; const u = (q - S[k - 1]) / (S[k] - S[k - 1] || 1); R.push([mel(P[k - 1][0], P[k][0], u), mel(P[k - 1][1], P[k][1], u)]); }
    const m = Math.ceil(flou / 0.6) * 2, W = Array.from({ length: m + 1 }, (_, i) => Math.exp(-(((i * 0.6) / flou) ** 2))), somme = W[0] + 2 * W.slice(1).reduce((a, b) => a + b, 0);
    for (let i = 0; i < N; i++) { let x = W[0] * R[i][0], y = W[0] * R[i][1]; for (let d = 1; d <= m; d++) { const p = R[(i + d) % N], q = R[(i - d + d * N) % N]; x += W[d] * (p[0] + q[0]); y += W[d] * (p[1] + q[1]); } Q.push([x / somme, y / somme]); } Q.push(Q[0]);
    T.cacher(Q); T.trait(Q, n);
  }
}
export const chaine = (x, y, O) => { let d = 1e9; for (let i = 1; i < O.length; i++) d = Math.min(d, os(x, y, O[i - 1], O[i])); return d; };
/** La distance à une chaîne d'os, à lire des milliers de fois : ses nombres à plat, et le rond qui l'entoure. Plus loin que `limite`, elle ne compte pas : on n'en dit pas plus. */
function membre(O) {
  const N = O.length - 1, F = new Float64Array(7 * N); let cx = 0, cy = 0, R = 0; for (const [x, y] of O) { cx += x / (N + 1); cy += y / (N + 1); } for (const [x, y, r] of O) R = Math.max(R, Math.hypot(x - cx, y - cy) + r);
  for (let i = 0; i < N; i++) { const [ax, ay, ar] = O[i], [bx, by, br] = O[i + 1], dx = bx - ax, dy = by - ay; F.set([ax, ay, ar, dx, dy, br - ar, dx * dx + dy * dy || 1], 7 * i); }
  return (x, y, limite = 1e9) => {
    const X = x - cx, Y = y - cy, loin = Math.sqrt(X * X + Y * Y) - R; if (loin >= limite) return loin; let d = 1e9;
    for (let i = 0; i < F.length; i += 7) { const u = x - F[i], v = y - F[i + 1], dx = F[i + 3], dy = F[i + 4]; let k = (u * dx + v * dy) / F[i + 6]; k = k > 1 ? 1 : k > 0 ? k : 0; const p = u - dx * k, q = v - dy * k, e = Math.sqrt(p * p + q * q) - (F[i + 2] + F[i + 5] * k); if (e < d) d = e; }
    return d;
  };
}

/** La part d'une zone où se trouvent ces os, à `large` près, sur la même grille : ailleurs, il n'y a rien à suivre. */
function serrer([x0, y0, x1, y1], os, large, pas = 0.7) {
  let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const [x, y, r] of os) { a = Math.min(a, x - r); b = Math.min(b, y - r); c = Math.max(c, x + r); d = Math.max(d, y + r); }
  const pose = (v, o, f) => o + f((v - o) / pas) * pas; return [Math.max(x0, pose(a - large, x0, Math.floor)), Math.max(y0, pose(b - large, y0, Math.floor)), Math.min(x1, pose(c + large, x0, Math.ceil)), Math.min(y1, pose(d + large, y0, Math.ceil))];
}

/** Le chat en haute définition : le même squelette, une échine courbe, les oreilles et la joue tracées à part. */
function chatFin(T, X, Y, P, { H, D, E, C, N, O, loin, pres, queue, tour, n }) {
  const zone = [X - 14, Y - 40, X + 52, Y + 1.5], sol = (f) => (x, y) => -souder(-f(x, y), Y - y, 1.4), suivre = (f, g, l) => bordLisse(T, sol(f), g, serrer(zone, l, 4));
  const echine = Array.from({ length: 11 }, (_, i) => { const u = i / 10; return [0, 1, 2].map((j) => H[j] * (1 - u) * (1 - 2 * u) + D[j] * 4 * u * (1 - u) + E[j] * u * (2 * u - 1)); });
  const L = loin.map((q) => fluide(q, 2)), A = pres.map((q) => fluide(q, 2)), [patteA, patteB] = A.map(membre), dos = membre(echine), cou = membre([[E[0] + 1, E[1] - 1, 4.6], [C[0] - 1, C[1] + 1, 4.4]]);
  const tete = (x, y) => souder(os(x, y, C, C), os(x, y, N, N), 4), tronc = (x, y) => { let d = dos(x, y); d = souder(d, patteA(x, y, d + 4), 4); d = souder(d, patteB(x, y, d + 4), 4); return souder(d, cou(x, y, d + 7), 7); };
  if (P.colle < 0.9) for (const q of L) { const patte = membre(q); suivre((x, y) => patte(x, y), n * 0.45 * borne((1 - P.colle) * 1.4), q); }
  if (P.colle < 0.5) T.trait(queue, n, { e: 1.2 });
  const tout = (x, y) => souder(tronc(x, y), tete(x, y), 3), bute = P.colle > 0.2 ? tete : tout; suivre(tout, n, [...echine, ...A[0], ...A[1], C, N]);
  // la joue, là où la tête passe devant le corps
  if (P.colle > 0.2) { let R = []; for (let i = 0; i <= 90; i++) { const a = (i / 90) * TOUR, c = Math.sin(a), s = Math.cos(a); let q = 4; for (let k = 0; k < 9; k++) q -= tete(C[0] + c * q, C[1] + s * q); const p = [C[0] + c * q, C[1] + s * q]; if (i < 90 && tronc(...p) < -0.3 && p[1] < Y - 0.4) R.push(p); else { if (R.length > 2) T.trait(R, (u) => n * borne(P.colle * 1.3) * borne((1 - u) * 5)); R = []; } } }
  for (const [a, b, c] of O) { // une oreille : deux bords un peu bombés, de la tête jusqu'à la pointe
    const g = bezier(b, [mel(b[0], a[0], 0.3) - 0.5, mel(b[1], a[1], 0.35)], [mel(b[0], a[0], 0.7) - 0.4, mel(b[1], a[1], 0.7)], a, 24), d = bezier(b, [mel(b[0], c[0], 0.3) + 0.4, mel(b[1], c[1], 0.3) - 0.2], [mel(b[0], c[0], 0.7) + 0.3, mel(b[1], c[1], 0.7) - 0.2], c, 24), bord = (l) => { const i = l.findIndex(([x, y]) => bute(x, y) < 0); return i < 0 ? l : l.slice(0, i + 1); }, G = bord(g).reverse(), Q = bord(d), F = [...G, ...Q];
    const v = ([x, y], k) => [mel(x, C[0], k), mel(y, C[1], k)]; T.cacher([v(G[0], 0.14), ...F, v(Q[Q.length - 1], 0.14)]); T.trait(F, n);
  }
  if (P.colle >= 0.5) T.trait(queue.filter(([x, y]) => tronc(x, y) < 0.1), n, { e: 1.2 });
  const [ex, ey] = tour([2.6, -0.8]);
  if (P.oeil > 0.5) T.trait([[ex, ey]], n, { e: 1.7 }); else T.trait(bezier([ex - 1.7, ey - 0.3], [ex - 0.8, ey + 1], [ex + 0.8, ey + 1], [ex + 1.7, ey - 0.3]), n * 0.85);
}

function chat(T, X, Y, P, marche, cycle, n = 15) {
  const at = ([x, y, r]) => [X + x, Y + y, r], H = at(P.hanche), D = at(P.dos), E = at(P.epaule), C = at(P.tete), N = at(P.nez), R = 2.1;
  // une patte : deux ou trois os, du corps jusqu'au bout du pied
  const pied = ([x, y], u) => { const [a, b] = patte(u); return [X + x + a * marche, Y + y - R + b * marche]; };
  const avant = (u, dx) => { const q = pied([P.av[0] + dx, 0], u), s = [E[0] + 0.5, E[1] + 1], c = coude(s, q, 9, 9.2, 1); return [[...s, 4], [...c, 2.7], [...q, R], [q[0] + 1.6, q[1] + 0.2, R - 0.2]]; };
  const arriere = (u, dx) => { const q = pied([P.ar[0] + dx, 0], u), leve = Math.max(0, Y - R - q[1]), j = [q[0] - 3.4 + leve * 0.3, q[1] - 5.6 - leve * 0.15], g = coude([H[0], H[1]], j, 8, 8, -1); return [[H[0], H[1], Math.min(H[2], 6)], [...g, 4], [...j, 2.4], [...q, R], [q[0] + 1.6 - leve * 0.3, q[1] + 0.2 + leve * 0.2, R - 0.2]]; };
  const chaine = (x, y, O) => { let d = 1e9; for (let i = 1; i < O.length; i++) d = souder(d, os(x, y, O[i - 1], O[i]), 1.5); return d; };
  const loin = [avant(cycle + 0.25, 3), arriere(cycle, 3)], pres = [avant(cycle + 0.75, 0), arriere(cycle + 0.5, 0)];
  // les oreilles, tournées avec la tête
  const a = P.oreilles * TOUR, tour = ([x, y]) => [C[0] + x * Math.cos(a) - y * Math.sin(a), C[1] + x * Math.sin(a) + y * Math.cos(a)];
  const O = [[[-5.6, 0], [-5.4, -11], [1.4, -3]], [[-0.4, -3], [4.8, -11], [5.6, 0]]].map((o) => o.map(tour));
  const queue = bezier(...P.queue.map(([x, y]) => [X + x, Y + y]));

  if (T.hd) return chatFin(T, X, Y, P, { H, D, E, C, N, O, loin, pres, queue, tour, n });
  // le ventre s'aplatit sur le sol ; et au loin d'un bord, on saute : la distance dit de combien
  const poser = (f, g) => {
    for (let y = Math.max(0, Y - 46); y <= Math.min(63, Y + 1); y++) for (let x = Math.max(0, X - 12); x <= Math.min(127, X + 50); x++) {
      const d = f(x, y), i = y * 128 + x; if (d >= 1.1) { x += Math.max(0, Math.floor(d - 2)); continue; }
      if (d < 0.5) T.p[i] *= borne(0.5 + d); const c = borne(1.1 - Math.abs(d)); if (c) T.p[i] = Math.max(T.p[i], g * c ** 0.8);
      if (d < -3) for (let k = Math.floor(-d - 2); k > 0 && x < 127; k--) T.p[y * 128 + ++x] = 0;
    }
  };
  const jambes = 1 - P.colle;
  if (P.colle < 0.9) for (const q of loin) poser((x, y) => chaine(x, y, q), n * 0.45 * borne(jambes * 1.4));
  if (P.colle < 0.5) T.trait(queue, n, { e: 1.3 });
  const tete = (x, y) => Math.min(souder(os(x, y, C, C), os(x, y, N, N), 3), pointe(x, y, O[0]), pointe(x, y, O[1]));
  const tronc = (x, y) => { let d = souder(os(x, y, H, D), os(x, y, D, E), 3); for (const q of pres) d = souder(d, chaine(x, y, q), 3); return souder(d, os(x, y, [E[0] + 1, E[1] - 1, 4.6], [C[0] - 1, C[1] + 1, 4]), 5); };
  poser((x, y) => Math.max(souder(tronc(x, y), tete(x, y), 2.5), y - Y), n);
  if (P.colle > 0.2) { const avant = T.p.slice(); poser(tete, n); for (let i = 0; i < avant.length; i++) T.p[i] = mel(avant[i], T.p[i], borne(P.colle * 1.3)); }
  if (P.colle >= 0.5) T.trait(queue, n, { e: 1.3 });
  // l'œil : un point, ou un cil fermé
  const [ex, ey] = tour([2.6, -0.8]);
  if (P.oeil > 0.5) T.pt(ex, ey, n); else { const x = Math.round(ex), y = Math.round(ey); T.pt(x - 1, y, n * 0.7); T.pt(x, y + 1, n * 0.7); T.pt(x + 1, y, n * 0.7); }
}

const SOL = 55, GAUCHE = 21;
export function dessiner(T, { joue, ou, depuis = 0, film }, t) {
  let p = pas(t - depuis);
  if (film) { p = ((p % BOUCLE) + BOUCLE) % BOUCLE; if (p >= ARRET) { joue = 0; p -= ARRET; ou = film; } }
  // ce qu'il fait, d'après le temps passé
  const souffle = Math.sin((pas(t) / 40 - 0.25) * TOUR), dort = { ...DORT, hanche: [6, -11 - 0.4 * souffle, 11 + 0.4 * souffle], dos: [12, -12.8 - 0.7 * souffle, 10.4 + 0.7 * souffle] };
  let P, marche = 0, cycle = 0;
  if (joue) {
    const etapes = [[0.4, dort], [2, EVEILLE], [4.6, ETIRE], [6, ETIRE], [8.5, DEBOUT]]; P = DEBOUT;
    for (let i = 0; i < etapes.length; i++) if (p < etapes[i][0]) { P = i ? entre(etapes[i - 1][1], etapes[i][1], lisse((p - etapes[i - 1][0]) / (etapes[i][0] - etapes[i - 1][0]))) : dort; break; }
    marche = lisse((p - 7.5) / 3); cycle = p / 8;
  } else { const k = lisse(p / 7); P = entre(DEBOUT, dort, k); marche = lisse(1 - p / 2.5); cycle = Math.min(p, 3) / 8 + ARRET / 8; }
  if (marche) { // le corps ondule, la tête balance, la queue suit
    const b = (x, r) => [x[0], x[1] + r * marche, x[2]], o = Math.sin(cycle * 2 * TOUR), q = Math.sin(cycle * TOUR);
    P = { ...P, hanche: b(P.hanche, 0.7 * o), dos: b(P.dos, 0.3 * o), epaule: b(P.epaule, -0.7 * o), tete: b(P.tete, -0.5 * o), nez: b(P.nez, -0.5 * o), queue: P.queue.map(([x, y], i) => [x + q * marche * [0, 1, 3, 5][i], y]) };
  }
  T.trait([[4, SOL + 1], [71, SOL + 1]], 5);
  // le sol défile à la vitesse de ses pattes
  const v = FOULEE / POSE / 8, d = joue ? Math.max(0, p - 9) * v : 0;
  if (marche) for (const [x0, l] of [[0, 6], [20, 2], [38, 9], [58, 3]]) { const x = 4 + ((((x0 - d) % 74) + 74) % 74) , a = Math.max(4, x), z = Math.min(70, x + l); if (z > a) T.trait([[a, SOL + 4], [z, SOL + 4]], 7 * marche); }
  chat(T, GAUCHE, SOL, P, marche, cycle);
  fin(T, 78, 21, joue ? 'PLAY' : 'STOP', 4, 15); petit(T, Math.min(79, 127 - largeurPetit(ou)), 46, ou, 8);
}
