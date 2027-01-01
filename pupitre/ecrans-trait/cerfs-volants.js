// LIVE, en images : des cerfs-volants. Un enfant sur une colline tient un fil par piste, huit au plus. Chacun monte avec son
// niveau et vire à chaque note, vers la droite si elle est plus haute ; sa queue le suit, en retard. Le kick est un coup
// sec sur les fils : l'enfant saute, une onde les remonte. La caisse fait faire un tour au cinquième, le charley éclaire les
// nœuds des queues. Une piste qui se tait n'a plus de cerf-volant.
import { bezier, borne, lisse, mel } from './toile.js';
import { souple } from './poulpe.js';
import { frappe, NOTES, pas, SCENES, secondes } from './musique.js';

const RIEN = { nom: '' };
export const FICHE = {
  titre: 'LIVE · VIEW', figure: 'des cerfs-volants',
  molettes: [RIEN, RIEN, RIEN, RIEN],
  donnees: [
    { cle: 'nb', quoi: 'le nombre de pistes, huit au plus ; cinq si rien n’est dit', quand: 'quand il change' },
    { cle: 'jouent', quoi: 'les pistes qui jouent dans la scène (vrai ou faux, une par piste)', quand: 'quand la scène change' },
    { cle: 'energie', quoi: 'l’énergie de la scène, de 0 à 1 : la hauteur du vol', quand: 'quand elle change' },
    { cle: 'notes', quoi: 'chaque note des quatre instruments : piste, hauteur, force, pas', quand: 'à chaque note' },
    { cle: 'coups', quoi: 'chaque coup de kick, de caisse, de clap et de charley, sa force', quand: 'à chaque coup' },
    { cle: 't', quoi: 'la position du morceau', quand: 'message position' },
  ],
  repos: { v: [0, 0, 0, 0], jouent: SCENES[1].jouent, energie: 0.3, t: secondes(18.6) },
  tourne: { jouent: SCENES[6].jouent, energie: 1, t: secondes(9.2) },
  boucle: 32,
};

const mod = (a, b) => ((a % b) + b) % b, TOUR = 2 * Math.PI;
/** Les pistes en plus, de la sixième à la huitième, dans la démonstration : l'app y met leurs vraies notes. */
const AUTRES = [[[0, 62], [8, 57]], [[2, 74], [6, 78], [11, 71]], [[4, 66], [7, 69], [12, 73], [15, 64]]].map((P) => P.map(([p, n]) => ({ p, n, l: 1.5, f: 0.85 })));
/** Chaque piste : sa place en plein vol, le milieu et l'étendue de ses notes, sa queue, son dessin (le nez en haut). */
const VOLS = [
  { nom: 'CHORDS', x: 103, y: 14, mi: 69.5, et: 4, queue: 17, bords: [[0, -8], [13, 5], [4, 3], [0, 6], [-4, 3], [-13, 5], [0, -8]], os: [[[0, -8], [0, 6]]] },
  { nom: 'BASS', x: 80, y: 42, mi: 44, et: 4, queue: 17, bords: [[0, -9], [7, -2], [0, 9], [-7, -2], [0, -9]], os: [[[0, -9], [0, 9]], [[-7, -2], [7, -2]]] },
  { nom: 'ARP', x: 35, y: 13, mi: 72, et: 6, queue: 14, bords: [[0, -5], [4, -1], [0, 5], [-4, -1], [0, -5]], os: [] },
  { nom: 'MELODY', x: 62, y: 16, mi: 74, et: 4, queue: 18, bords: [[0, -2], [9, -6], [5, 1], [0, 7], [-5, 1], [-9, -6], [0, -2]], os: [[[0, -2], [0, 7]]] },
  { nom: 'DRUMS', x: 113, y: 46, mi: 0, et: 1, queue: 13, bords: [[-5, -4], [0, -7], [5, -4], [5, 4], [0, 7], [-5, 4], [-5, -4]], os: [[[-5, -4], [5, -4]], [[-5, 4], [5, 4]]] },
  { notes: AUTRES[0], x: 52, y: 38, mi: 60, et: 4, queue: 10, bords: [[0, -5], [5, 4], [-5, 4], [0, -5]], os: [] },
  { notes: AUTRES[1], x: 84, y: 9, mi: 75, et: 4, queue: 11, bords: [[-3.5, -3.5], [3.5, -3.5], [3.5, 3.5], [-3.5, 3.5], [-3.5, -3.5]], os: [[[-3.5, -3.5], [3.5, 3.5]]] },
  { notes: AUTRES[2], x: 98, y: 30, mi: 68, et: 5, queue: 9, bords: [[0, -5], [3, 0], [0, 5], [-3, 0], [0, -5]], os: [[[-3, 0], [3, 0]]] },
];
/** Les notes d'une piste vues de `p` : la dernière, celle d'avant, et l'élan que laissent les dernières. */
function jeu(V, p) {
  let a = { age: 99 }, b = { age: 99 }, elan = 0, coup = 0;
  (V.notes ?? NOTES[V.nom] ?? []).forEach((q, i) => {
    const age = mod(p - q.p, 16), s = i % 2 ? 1 : -1;
    if (age < a.age) { b = a; a = { ...q, age }; } else if (age < b.age) b = { ...q, age };
    elan += q.f * lisse(age / 1.2) * Math.exp(-age * 0.22); coup += s * q.f * Math.sin(age * 1.5) * Math.exp(-age * 0.55);
  });
  if (a.n === undefined) a = { age: 99, n: V.mi }; return { a, b: b.n === undefined ? a : b, elan: borne(elan / 1.7), coup };
}
/** Où il vole au pas `p`, et de combien il penche. */
function vol(i, p, energie) {
  const V = VOLS[i], w = (p / 32) * TOUR, h = mel(0.62, 1, energie), bat = mel(0.45, 1, energie); let x = V.x + 1.5 * Math.sin(w + i * 2), y = V.y + (1 - h) * (52 - V.y) + 1.5 * Math.sin(2 * w + i), r = 0.06 * Math.sin(w + i * 1.7);
  if (V.nom === 'DRUMS') { const c = mod(p - 4, 8), n = mod(p, 4); return { x: x + 2 * Math.sin((p / 8) * TOUR), y: y - 5 * bat * lisse(n / 0.8) * Math.exp(-n * 0.5), r: r + lisse(c / 3.4) * TOUR, age: c }; }
  const { a, b, elan, coup } = jeu(V, p), cible = (q) => borne((q.n - V.mi) / V.et, -1, 1), va = mel(cible(b), cible(a), lisse(a.age / 1.6));
  return { x: x + 6 * bat * va, y: y - 9 * bat * (elan - 0.4), r: r + 0.32 * bat * va + 0.55 * bat * coup, age: a.age };
}
const MAIN = [23, 47];
/** En haute définition, une toile tendue : chaque bord se creuse un peu vers le milieu. */
function tendue(P) {
  const N = P.length - 1, cx = P.slice(0, N).reduce((s, q) => s + q[0], 0) / N, cy = P.slice(0, N).reduce((s, q) => s + q[1], 0) / N, R = [P[0]];
  for (let i = 0; i < N; i++) { const [a, b] = P[i], [c, d] = P[i + 1], mx = (a + c) / 2, my = (b + d) / 2, l = Math.hypot(cx - mx, cy - my) || 1, z = 0.13 * Math.hypot(c - a, d - b); for (let j = 1; j <= 8; j++) { const u = j / 8, k = 2 * u * (1 - u) * z; R.push([mel(a, c, u) + ((cx - mx) / l) * k, mel(b, d, u) + ((cy - my) / l) * k]); } }
  return R;
}
/** Un petit ovale bien rond, même minuscule. */
const ovale = (cx, cy, rx, ry = rx, rot = 0) => Array.from({ length: 29 }, (_, i) => { const a = (i / 28) * 2 * Math.PI, u = Math.sin(a) * rx, v = -Math.cos(a) * ry, c = Math.cos(rot * 2 * Math.PI), s = Math.sin(rot * 2 * Math.PI); return [cx + u * c - v * s, cy + u * s + v * c]; });
/** L'enfant, en haute définition : un bonnet, une écharpe au vent, un manteau, des bottes, et la bobine. (x, y) : ses pieds. */
function enfant(T, x, y, saut, main, p) {
  const n = 13, f = { e: 0.8 }, v = (u) => Math.sin(u * 5 - (p / 2) * TOUR) * u;
  T.trait(souple([[x - 0.9, y - 4], [x - 1.5 - saut * 0.12, y - 2], [x - 2.2 - saut * 0.3, y - 0.4 - saut * 0.12], [x - 0.9 - saut * 0.3, y - 0.1 - saut * 0.12]]), n, f); T.trait(souple([[x + 0.9, y - 4], [x + 1.3, y - 2], [x + 1.6, y - 0.3], [x + 3, y - 0.1]]), n, f);
  const M = [...bezier([x - 1, y - 9.4], [x - 1.8, y - 7.5], [x - 2.3, y - 6], [x - 2.7, y - 3.8], 8), [x + 2.7, y - 3.8], ...bezier([x + 2.7, y - 3.8], [x + 2.2, y - 6], [x + 1.8, y - 7.5], [x + 1, y - 9.4], 8), [x - 1, y - 9.4]]; T.cacher(M); T.trait(M, n, f);
  T.trait(Array.from({ length: 15 }, (_, i) => { const u = i / 14; return [x - 0.4 - 7.5 * u, y - 9.3 + 0.9 * v(u) - saut * 0.35 * u]; }), (u) => mel(11, 6, u), f); // l'écharpe
  T.trait(souple([[x + 0.9, y - 8.6], [mel(x, main[0], 0.45), mel(y - 8.6, main[1], 0.4) + 0.9], main]), n, f); T.trait(souple([[x - 1, y - 8.4], [x + 0.6, y - 6.2], [mel(x, main[0], 0.62), mel(y - 7.4, main[1], 0.75) + 1.2]]), n * 0.8, f);
  const t = ovale(x + 0.2, y - 11.6, 2.2); T.cacher(t); T.trait(t, n, f); T.trait([[x + 1.2, y - 11.7]], n, { e: 0.9 }); // la tête, son œil qui regarde là-haut
  const B = [...bezier([x - 2.2, y - 12.1], [x - 2.4, y - 15.6], [x + 1.6, y - 16.2], [x + 2.3, y - 12.9], 12), [x - 2.2, y - 12.1]]; T.cacher(B); T.trait(B, n, f); T.trait(ovale(x - 0.6, y - 15.6, 0.7), n, f);
  T.trait(ovale(main[0], main[1], 0.8), 15, f);
}

export function dessiner(T, { nb = 5, jouent, energie }, t) {
  const p = mod(pas(t), 32), joueKit = jouent[4], k = joueKit ? frappe(0, t) : { age: 99, force: 0 }, ch = joueKit ? frappe(2, t).age : 99;
  // la colline, dans le coin
  T.trait(bezier([-2, 57], [22, 53], [38, 59], [62, 66]), 6);
  const saut = (joueKit ? mel(1.5, 5, energie) : 0) * k.force * Math.sin(Math.PI * borne(k.age / 2.6)), pied = 55 - saut, main = [MAIN[0], MAIN[1] - saut * 1.3];
  [7, 6, 3, 0, 4, 5, 2, 1].filter((i) => i < nb).forEach((i) => {
    const V = VOLS[i]; if (!(jouent[i] ?? 1)) return;
    const q = vol(i, p, energie), c = Math.cos(q.r), s = Math.sin(q.r), g = mel(0.85, 1.2, energie), place = ([a, b]) => [q.x + (a * c - b * s) * g, q.y + (a * s + b * c) * g], clair = mel(8, 15, Math.exp(-q.age * 0.5));
    // le fil : il pend un peu ; le kick le tend, et une onde le remonte
    const att = place([0, 1]), mou = 5 * (1 - 0.8 * k.force * Math.exp(-k.age * 0.7)), fil = []; for (let j = 0; j <= 20; j++) { const u = j / 20; fil.push([mel(main[0], att[0], u), mel(main[1], att[1], u) + mou * 4 * u * (1 - u)]); }
    const onde = k.age / 2.4; T.trait(fil, (u) => 3.6 + (onde < 1.2 ? 11 * k.force * borne(1 - Math.abs(u - onde) * 7) : 0));
    // la queue passe où il est passé
    const Q = [place([0, V.bords.reduce((m, [, b]) => Math.max(m, b), 0)])], n = 9; for (let j = 1; j <= n; j++) { const u = j / n, z = vol(i, p - u * 4, energie); Q.push([Q[0][0] + (z.x - q.x) * u * 1.4 + u * V.queue * 0.62, Q[0][1] + (z.y - q.y) * u * 1.4 + u * V.queue * 0.75 + 1.3 * Math.sin(u * 7 - (p / 4) * TOUR) * u]); }
    const noeud = mel(6, 15, Math.exp(-ch * 0.8));
    if (T.hd) { const S = souple(Q, 6); T.trait(S, (u) => mel(9, 5, u), { e: 0.75 }); for (const j of [18, 36, 53]) { const [x, y] = S[j], [a, b] = S[j - 2], d = Math.hypot(x - a, y - b) || 1, u = (x - a) / d, v = (y - b) / d, l = j === 53 ? 2.4 : 2.1, h = 1.05, N = [[x, y], [x - v * l + u * h, y + u * l + v * h], [x - v * l - u * h, y + u * l - v * h], [x, y], [x + v * l + u * h, y - u * l + v * h], [x + v * l - u * h, y - u * l - v * h], [x, y]]; T.cacher(N); T.trait(N, noeud, { e: 0.75 }); } } else T.trait(Q, (u) => mel(8, 4, u));
    if (!T.hd) for (const j of [3, 6, 9]) { const [x, y] = Q[j], d = Math.hypot(x - Q[j - 1][0], y - Q[j - 1][1]) || 1, a = (1.6 * (y - Q[j - 1][1])) / d, b = (1.6 * (x - Q[j - 1][0])) / d; T.trait([[x - a, y + b], [x + a, y - b]], noeud); }
    const bords = V.bords.map(place), voile = T.hd ? tendue(bords) : bords; T.cacher(voile); for (const o of V.os) T.trait(o.map(place), clair * 0.45); T.trait(voile, clair);
  });
  // l'enfant : il tient tout d'une main
  const x = 18; if (T.hd) { for (const [u, h, w] of [[2, 1.8, -0.6], [3.4, 2.6, 0.5], [31, 2.2, 0.8], [32.6, 1.5, -0.4], [45, 1.9, 0.6]]) { const [a, b] = bezier([-2, 57], [22, 53], [38, 59], [62, 66], 64)[Math.round(u + 1)]; T.trait([[a, b], [a + w * 0.4, b - h * 0.6], [a + w + 0.4 * Math.sin((p / 8) * TOUR + u), b - h]], 6, { e: 0.8 }); } enfant(T, x, pied, saut, main, p); return; }
  T.trait([[x, pied - 9], [x, pied - 4]], 12); T.rond(x, pied - 12, 2, 12); T.trait([[x, pied - 8], main], 12);
  T.trait([[x - 2 - saut * 0.3, pied - saut * 0.1], [x, pied - 4], [x + 2, pied]], 12);
}
