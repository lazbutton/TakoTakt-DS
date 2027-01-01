// LIVE, en images : le paysage par la vitre, la nuit. Il défile au tempo, de droite à gauche, et il est la partition :
// tout ce qui passe au tiers de l'écran sonne à cet instant. Un poteau par kick, et la voiture tressaute ; un sapin par
// caisse ; un piquet de clôture par charley. La mélodie et l'arpège courent sur les fils, en traits de lumière, et chaque piste en plus a le sien. Chaque
// note de basse est une colline, chaque note d'accord une montagne, plus loin, plus lente. La lune, elle, nous suit.
import { arc, bezier, borne, grille, mel } from './toile.js';
import { frappe, note, NOTES, pas, RYTHME, SCENES, secondes } from './musique.js';

const RIEN = { nom: '' };
export const FICHE = {
  titre: 'LIVE · VIEW', figure: 'le paysage par la fenêtre d’un train',
  molettes: [RIEN, RIEN, RIEN, RIEN],
  donnees: [
    { cle: 'nb', quoi: 'le nombre de pistes, huit au plus ; cinq si rien n’est dit', quand: 'quand il change' },
    { cle: 'jouent', quoi: 'les pistes qui jouent dans la scène (vrai ou faux, une par piste)', quand: 'quand la scène change' },
    { cle: 'energie', quoi: 'l’énergie de la scène, de 0 à 1 : la hauteur du relief, la secousse du kick', quand: 'quand elle change' },
    { cle: 'notes', quoi: 'les notes des quatre instruments, deux mesures autour de la position : piste, hauteur, longueur, force, pas', quand: 'à chaque mesure' },
    { cle: 'coups', quoi: 'les coups de kick, de caisse et de charley, deux mesures autour de la position', quand: 'à chaque mesure' },
    { cle: 't', quoi: 'la position du morceau, le tempo', quand: 'message position' },
  ],
  repos: { v: [0, 0, 0, 0], jouent: SCENES[1].jouent, energie: 0.25, t: secondes(9.5) },
  tourne: { jouent: SCENES[6].jouent, energie: 1, t: secondes(12.9) },
  boucle: 32,
};

const mod = (a, b) => ((a % b) + b) % b, ICI = 42;
/** Les pistes en plus, de la sixième à la huitième, dans la démonstration : l'app y met leurs vraies notes. */
const AUTRES = [[[0, 62], [8, 57]], [[2, 74], [6, 78], [11, 71]], [[4, 66], [7, 69], [12, 73], [15, 64]]].map((P) => P.map(([p, n]) => ({ p, n, l: 1.5, f: 0.85 })));
/** Les pas où un fût frappe, dans la mesure. */
const coups = (f) => [...RYTHME[f]].flatMap((c, s) => (c === '.' ? [] : [s]));

export function dessiner(T, { nb = 5, jouent, energie }, t) {
  const p = mod(pas(t), 32), kit = jouent[4], k = kit ? frappe(0, t) : { age: 99, force: 0 };
  // la secousse : tout le paysage descend d'un coup, puis revient ; plus c'est près, plus ça bouge
  const saute = mel(0.6, 2.6, energie) * k.force * Math.sin(borne(k.age / 3) * Math.PI) * Math.exp(-k.age * 0.35);
  /** Les passages d'un motif d'une mesure, à `v` points par pas : sa place à l'écran, son âge en pas. */
  const passe = (liste, v, marge, f) => { for (let m = -5; m <= 5; m++) for (const q of liste) { const s = typeof q === 'number' ? q : q.p, age = p - s - 16 * m, x = ICI - age * v; if (x > -marge && x < 128 + marge) f(x, age, q); } };
  // la lune
  const M = [101, 24], th = 0.1, d = 5, be = Math.acos(d / 14) / (2 * Math.PI), B = [M[0] + d * Math.sin(th * 2 * Math.PI), M[1] - d * Math.cos(th * 2 * Math.PI)];
  T.trait([...arc(...M, 7, 7, th + be, th + 1 - be), ...arc(...B, 7, 7, th + 0.5 + be, th + 0.5 - be)], 10);
  /** Un relief : une bosse par note, lissées ; ce qui sonne s'éclaire. */
  const relief = (piste, v, base, haut, large, pointe, gris, dy) => {
    const B = []; passe(NOTES[piste], v, 60, (x, age, q) => B.push([x + (q.l * v) / 2, haut * mel(0.45, 1, q.f) * (0.75 + 0.25 * Math.sin(q.n * 1.7)), large * (0.8 + 0.12 * q.l)]));
    const P = [], fait = (x) => Math.max(0, ...B.map(([c, a, l]) => { const u = Math.abs(x - c) / l; return pointe ? a * (1 - u) : a * Math.exp(-u * u * 1.4); })); for (let x = -1; x <= 128; x += T.hd ? 0.5 : 1) { let h = 0; for (const [c, a, l] of B) { const u = Math.abs(x - c) / l; h = Math.max(h, pointe ? a * (1 - u) : a * Math.exp(-u * u * 1.4)); } P.push([x, base - h + dy]); }
    T.cacher([...P, [129, 70], [-2, 70]]); const q = note(piste, t), n = q.tenue ? 1 : Math.exp(-(q.age - q.l) * 0.8);
    T.trait(P, (_, x) => mel(gris, 15, n * borne(1 - Math.abs(x - ICI) / (large * 1.1))));
    if (T.hd && pointe) for (const [c, a, l] of B) if (c > -8 && c < 136 && fait(c) < a + 0.05) { const q = (u, h) => [c + u * l, base - a * (1 - h) + dy]; T.trait([q(-0.3, 0.3), q(-0.17, 0.21), q(-0.06, 0.34), q(0.05, 0.2), q(0.15, 0.33), q(0.3, 0.3)], mel(gris, 15, n * borne(1 - Math.abs(c - ICI) / large)) * 0.75, { e: 0.7 }); } // la neige des sommets
  };
  const h = mel(0.7, 1.25, energie);
  if (jouent[0]) relief('CHORDS', 3, mel(47, 50, energie), mel(15, 31, energie), 14, true, 5, saute * 0.25);
  if (jouent[1]) relief('BASS', 5, 61, 13 * h, 8, false, 7, saute * 0.6); else T.trait([[0, 56], [127, 56]], 5);
  // un sapin par caisse
  if (kit) passe(coups(1), 8, 14, (x0, age) => {
    const x = grille(x0) + 22, g = age >= 0 ? mel(8, 15, Math.exp(-age * 0.5)) : 8, b = 66 + saute, H = mel(19, 33, energie), S = [[x, b - H]];
    for (let e = 1; e <= 3; e++) S.push([x + (2.5 + e * 2.4) * H / 32, b - H + (e * H) / 3.6], ...(e < 3 ? [[x + (e * 1.6 * H) / 32, b - H + (e * H) / 3.6]] : []));
    if (T.hd) { // ses branches retombent, son tronc se voit
      const w = (e) => (2.5 + e * 2.4) * H / 32, y = (e) => b - H + (e * H) / 3.6, D = []; for (const c of [1, -1]) { const Q = [[x, y(0)]]; for (let e = 1; e <= 3; e++) { const [px, py] = Q.at(-1), t = [x + c * w(e) * 1.06, y(e) + 0.7], r = e < 3 ? [x + (c * e * 1.6 * H) / 32, y(e) - 0.5] : [x + c * 0.9, y(e) - 0.3]; Q.push(...bezier([px, py], [mel(px, t[0], 0.2), mel(py, t[1], 0.5)], [mel(px, t[0], 0.6), mel(py, t[1], 0.88)], t, 10).slice(1), ...bezier(t, [mel(t[0], r[0], 0.3), t[1] - 0.9], [mel(t[0], r[0], 0.7), r[1] - 0.5], r, 6).slice(1)); } D.push(Q); }
      const F = [...D[0], ...D[1].reverse()]; T.cacher(F); T.trait([[x - 0.9, y(3)], [x - 0.9, 65]], g * 0.8); T.trait([[x + 0.9, y(3)], [x + 0.9, 65]], g * 0.8); T.trait(F, g); return;
    }
    const G = S.slice(1).reverse().map(([a, c]) => [2 * x - a, c]), F = [...S, ...G, S[0]]; T.cacher(F); T.trait(F, g);
  });
  // les fils : un par voix, ses notes en lumière
  const V = 12, pend = (x) => { const u = mod((x - ICI) / V + p, 4) / 4; return 4 * u * (1 - u); }, fils = [['MELODY', 3, 4], ['ARP', 2, 10], ...[5, 6, 7].slice(0, nb - 5).map((i) => [null, i, 16 + (i - 5) * 5])];
  for (const [nom, i, y] of fils) {
    const fil = (x) => y + 6 * pend(x) + saute, L = []; for (let x = -1; x <= 128; x += fils.length > 2 ? 3 : 1) L.push([x, fil(x)]); T.trait(L, 4);
    if (jouent[i] ?? 1) passe(nom ? NOTES[nom] : AUTRES[i - 5], V, 60, (x, age, q) => {
      const l = Math.max(4, q.l * V - 4), g = age < 0 ? 8 : age < q.l ? 15 : mel(7, 4, borne((age - q.l) / 3)); if (g < 4.5) return;
      const D = []; for (let u = 0; u <= l; u += fils.length > 2 ? 2 : 1) D.push([x + u, fil(x + u)]); T.trait(D, g); if (age > -0.05 && age < q.l) T.trait(D, 15, { e: 1.8 });
    });
  }
  // un poteau par temps, et ses isolateurs ; un piquet par charley
  for (let s = 0; s < 16; s += 4) passe([s], V, 8, (x0, age) => {
    const x = grille(x0), g = kit ? (age >= 0 ? mel(8, 15, Math.exp(-age * 0.7)) : 8) : 6; T.fenetre(x - 5, 0, x + 5, 63);
    T.trait([[x, 1 + saute], [x, 64]], g); for (const [, , y] of fils) { T.trait([[x - 3, y + saute], [x + 3, y + saute]], g); if (T.hd) { for (const c of [-1, 1]) { T.trait([[x + c * 2.7, y + saute], [x + c * 2.7, y + saute - 1.1]], g, { e: 0.9 }); T.trait([[x + c * 2.4, y + saute + 0.2], [x, y + saute + 2.6]], g * 0.7, { e: 0.7 }); } T.trait([[x, y + saute]], g, { e: 1.8 }); } } T.fenetre();
  });
  if (kit) passe(coups(2), V, 4, (x0, age) => { const x = grille(x0), g = age >= 0 ? mel(6, 15, Math.exp(-age * 0.9)) : 6; T.trait([[x, 55 + saute], [x, 64]], g); });
}
