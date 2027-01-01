// LIVE, en images : des lanternes qu'on lâche au bord d'un lac, la nuit. Une par note, au moment où elle sonne : à gauche
// les graves, à droite les aigus ; les plus grosses sont à la basse, les plus petites à l'arpège ; celles des pistes en plus ont une bande. Elles montent, se
// rassemblent et s'en vont. Leur lumière tremble dans l'eau. Le kick est une onde sur le lac, et un souffle qui les
// pousse ; la caisse, une étoile filante ; le charley fait clignoter les flammes.
import { arc, bezier, borne, grille, hasard, lisse, mel } from './toile.js';
import { souple } from './poulpe.js';
import { frappe, NOTES, pas, SCENES, secondes } from './musique.js';

const RIEN = { nom: '' };
export const FICHE = {
  titre: 'LIVE · VIEW', figure: 'des lanternes qui montent dans la nuit',
  molettes: [RIEN, RIEN, RIEN, RIEN],
  donnees: [
    { cle: 'nb', quoi: 'le nombre de pistes, huit au plus ; cinq si rien n’est dit', quand: 'quand il change' },
    { cle: 'jouent', quoi: 'les pistes qui jouent dans la scène (vrai ou faux, une par piste)', quand: 'quand la scène change' },
    { cle: 'energie', quoi: 'l’énergie de la scène, de 0 à 1 : la taille des lanternes, le temps qu’elles restent, la force du souffle', quand: 'quand elle change' },
    { cle: 'notes', quoi: 'les notes des quatre instruments depuis deux mesures : piste, hauteur, longueur, force, pas', quand: 'à chaque note' },
    { cle: 'coups', quoi: 'chaque coup de kick, de caisse et de charley, sa force', quand: 'à chaque coup' },
    { cle: 't', quoi: 'la position du morceau', quand: 'message position' },
  ],
  repos: { v: [0, 0, 0, 0], jouent: SCENES[1].jouent, energie: 0.25, t: secondes(7.4) },
  tourne: { jouent: SCENES[6].jouent, energie: 1, t: secondes(7.6) },
  boucle: 32,
};

const mod = (a, b) => ((a % b) + b) % b, TOUR = 2 * Math.PI, EAU = 52;
/** Les pistes en plus, de la sixième à la huitième, dans la démonstration : l'app y met leurs vraies notes. */
const AUTRES = [[[0, 62], [8, 57]], [[2, 74], [6, 78], [11, 71]], [[4, 66], [7, 69], [12, 73], [15, 64]]].map((P) => P.map(([p, n]) => ({ p, n, l: 1.5, f: 0.85 })));
/** Chaque piste : la taille de ses lanternes, et de quelle note à quelle note elle tient l'écran, de gauche à droite. */
const LACHERS = [{ nom: 'BASS', i: 1, r: 6.5, de: 38, a: 52, x: 10, l: 34 }, { nom: 'CHORDS', i: 0, r: 5, de: 62, a: 76, x: 36, l: 44 }, { nom: 'ARP', i: 2, r: 3.2, de: 66, a: 78, x: 66, l: 50 }, { nom: 'MELODY', i: 3, r: 4.4, de: 69, a: 78, x: 72, l: 44 }, { notes: AUTRES[0], i: 5, r: 5.4, de: 55, a: 64, x: 22, l: 26, bande: 1 }, { notes: AUTRES[1], i: 6, r: 3.6, de: 70, a: 79, x: 88, l: 32, bande: 1 }, { notes: AUTRES[2], i: 7, r: 4.2, de: 63, a: 74, x: 48, l: 40, bande: 1 }];

/** Une lanterne : une cloche de papier, sa flamme ; `r` sa demi-largeur, `p` de combien elle penche. */
function lanterne(T, x, y, r, n, flamme, p, bande) {
  if (T.hd) { // du papier tendu, ses arêtes, un cercle de bambou, une vraie flamme ; la même, si loin qu'elle soit
    if (r < 0.45) { T.pt(x, y, n); return; }
    const h = r * 1.35, e = borne(0.42 + r * 0.13, 0.5, 1), q = (u, v) => [x + u * r - p * v, y + v * h], cote = (c) => [[0.6, 1], [0.8, 0.5], [0.98, -0.05], [0.95, -0.55], [0.62, -0.96], [0, -1.12]].map(([u, v]) => q(c * u, v)), O = souple([...cote(1), ...cote(-1).reverse().slice(1)], r > 3 ? 7 : 4), B = arc(x - p, y + h, r * 0.6, r * 0.13);
    T.cacher([...O, O[0]]); T.trait(O, n, { e }); if (r > 1) T.trait(B, n * 0.85, { e: e * 0.85 }); else T.trait([O[0], O.at(-1)], n, { e });
    if (r > 3.4) for (const c of [-0.42, 0.42]) T.trait(souple([[0.6, 1], [0.8, 0.5], [0.98, -0.05], [0.95, -0.55], [0.62, -0.96], [0, -1.12]].map(([u, v]) => q(c * u, v)), 5), n * 0.33, { e: 0.7 });
    if (bande && r > 1.4) T.trait([q(-0.96, -0.3), q(-0.5, -0.24), q(0, -0.22), q(0.5, -0.24), q(0.96, -0.3)], n * 0.7, { e: 0.8 * e });
    if (r > 1.6) { const [a, b] = q(0, 0.9), l = r * 0.62, w = r * 0.17, k = 0.25 * r * Math.sin(y * 3 + x) * 0.3, F = [...bezier([a, b], [a - w * 1.7, b - l * 0.1], [a - w * 0.8, b - l * 0.55], [a + k, b - l], 8), ...bezier([a + k, b - l], [a + w * 0.8, b - l * 0.55], [a + w * 1.7, b - l * 0.1], [a, b], 8)]; T.trait(F, flamme, { e: borne(r * 0.2, 0.55, 0.9) }); T.trait([[a, b - l * 0.28]], flamme, { e: borne(r * 0.2, 0.5, 1.3) }); } else T.trait([q(0, 0.55)], flamme, { e: 0.6 });
    return;
  }
  if (r < 0.9) { T.pt(x, y, n); return; }
  if (r < 1.7) { T.trait([[x, y - 0.8], [x, y + 0.8]], n, { e: 1.4 }); return; }
  const h = r * 1.35, B = [[x - r * 0.62 - p, y + h], ...[...Array(13)].map((_, k) => { const a = (k / 12) * Math.PI, u = -Math.cos(a), w = Math.sin(a); return [x + u * r + p * 0.6 * w, y - h * 0.35 - w * h * 0.75]; }), [x + r * 0.62 - p, y + h]]; B.push(B[0]);
  T.cacher(B); T.trait(B, n); if (bande && r > 2.6) T.trait([[x - r * 0.9, Math.round(y - h * 0.3)], [x + r * 0.9, Math.round(y - h * 0.3)]], n * 0.7); const X = grille(x - p * 0.8), Y = grille(y + h) - 2; if (r > 2.3) T.pt(X, Y, flamme); if (r > 3.6) T.pt(X, Y - 1, flamme); if (r > 5.5) T.pt(X, Y - 2, flamme * 0.7);
}

export function dessiner(T, { nb = 5, jouent, energie }, t) {
  const p = mod(pas(t), 32), kit = jouent[4], k = kit ? frappe(0, t) : { age: 99, force: 0 }, ch = kit ? frappe(2, t).age : 99, vie = mel(18, 32, energie);
  // le temps des lanternes avance par souffles : un par kick
  const souffle = kit ? mel(0.25, 0.75, energie) : 0, vent = (q) => { const n = Math.floor(q / 4), u = q / 4 - n; return 4 * (n + mel(u, 1 - (1 - u) ** 2.6, souffle)); };
  // le lac
  T.trait([[0, EAU], [127, EAU]], 5);
  const reflets = new Float32Array(128), miroirs = [];
  // l'étoile filante de la caisse
  const c = mod(p - 4, 8), q8 = mod(p - 4, 16) < 8; if (kit && c < 3) { const u = lisse(c / 2.2), x = q8 ? 30 + 34 * u : 122 - 34 * u, y = 3 + 9 * u, s = q8 ? -1 : 1, l = 16 * Math.sin(Math.PI * borne(c / 3)); T.trait([[x, y], [x + s * l, y - l * 0.27]], (z) => mel(14, 0, z) * borne(3 - c)); }
  // les lanternes, de la plus loin à la plus près
  const L = [];
  for (const V of LACHERS) if (V.i < nb && (jouent[V.i] ?? 1)) for (const q of V.notes ?? NOTES[V.nom]) for (let m = -2; m <= 1; m++) { const ne = q.p + 16 * m, age = p - ne; if (age < 0 || age > vie) continue; L.push({ V, q, age, fait: vent(p) - vent(ne), ne: mod(ne, 32) }); }
  L.sort((a, b) => b.age - a.age);
  for (const { V, q, age, fait, ne } of L) {
    const u = borne(fait / vie), s = 1 / (1 + 3.8 * u), h1 = hasard(ne, V.i), x0 = V.x + V.l * borne((q.n - V.de) / (V.a - V.de)) + 5 * (h1 - 0.5);
    // elle s'éloigne : tout converge vers un point du ciel
    const derive = 17 * (hasard(ne, V.i + 7) - 0.5) * u ** 0.6 * 1.6, x = mel(70, x0, 0.42 + 0.58 * s) + derive + 2.2 * Math.sin((ne / 32 + p / 16) * TOUR + V.i) * (1 - s * 0.5), y = mel(-8, EAU - 6, s ** 1.15) , r = V.r * mel(0.85, 1.25, energie) * (0.7 + 0.35 * q.f) * s * lisse(0.45 + age / 0.8), fin = borne((vie - age) / 5);
    const n = mel(6.5, 15, Math.exp(-age * 0.35)) * mel(1, 0.8, u) * fin, scint = ch < 2 ? Math.exp(-ch * 1.1) : 0;
    lanterne(T, x, y, r, n, mel(borne(n * 1.2, 0, 15), 15, scint), 0.8 * Math.cos((ne / 32 + p / 16) * TOUR + V.i) * r * 0.25, V.bande);
    // son reflet : plus elle est basse, plus il est clair
    const f = n * borne(1.25 - (EAU - y) / 44); miroirs.push([x, r, f, ne]); for (let d = -Math.ceil(r); d <= r; d++) { const i = Math.round(x) + d; if (i >= 0 && i < 128) reflets[i] = Math.max(reflets[i], f); }
  }
  // l'eau : des tirets qui tremblent sous chaque lanterne, et l'onde du kick
  if (T.hd) for (const [x, r, f, ne] of miroirs) for (let j = 0; j < 5; j++) { // une traînée de vaguelettes, qui s'éteint
    const g = f * [0.8, 0.62, 0.48, 0.36, 0.26][j]; if (g < 2) continue; const y = EAU + 1.7 + j * 2.15, l = Math.max(0.7, r * [0.85, 1.05, 0.8, 0.95, 0.6][j]) * (0.85 + 0.2 * Math.sin(ne + j * 2)), dx = (0.5 + j * 0.45) * Math.sin(j * 1.9 + ne + (p / 4) * TOUR * (j % 2 ? 1 : -1));
    T.trait(Array.from({ length: 9 }, (_, i) => { const u = (i / 8) * 2 - 1; return [x + dx + u * l, y + 0.32 * Math.sin(u * 4 + ne + (p / 4) * TOUR)]; }), g, { e: 0.85 });
  } else for (let j = 0; j < 4; j++) { const y = EAU + 2 + j * 3 - (j > 2 ? 1 : 0); for (let x = 0; x < 128; x++) { const dx = Math.round(1.6 * Math.sin(j * 2.1 + (p / 4) * TOUR * (j % 2 ? 1 : -1))), g = reflets[borne(x + dx, 0, 127)] * [0.8, 0.6, 0.42, 0.3][j]; if (g > 2.5 && mod(x + j * 2, 5) < 4) T.pt(x, y, g); } }
  if (k.force && k.age < 4) for (const o of energie > 0.6 ? [0, 0.9] : [0]) { const a = k.age - o; if (a <= 0) continue; const e = lisse(a / 5) * 1.6, rx = 8 + 78 * e, g = 13 * borne(1 - a / 3.6); if (g > 2.5) { T.fenetre(0, EAU + 1, 127, 63); T.trait(arc(64, EAU + 4, rx, rx * 0.14), g); T.fenetre(); } }
}
