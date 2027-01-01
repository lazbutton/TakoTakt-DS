// LE LIVE EN IMAGES : une ville la nuit. Un immeuble par piste : il grandit avec son niveau. Une fenêtre s'allume à chaque
// note, une à chaque coup : son étage est la note (ou le fût), sa colonne le temps de la mesure. Elle s'éteint lentement :
// la façade garde le rythme écrit. Le kick est au rez-de-chaussée, et toute la rue le sent.
import { arc, borne, grille, hasard, lisse, mel } from './toile.js';
import { NOTES, pas, RYTHME, SCENES, secondes } from './musique.js';

const RIEN = { nom: '' }, SOL = 59;
export const FICHE = {
  titre: 'LIVE · VIEW', figure: 'une ville la nuit',
  molettes: [RIEN, RIEN, RIEN, RIEN],
  donnees: [
    { cle: 'nb', quoi: 'le nombre de pistes, de 1 à 8 (un immeuble chacune, la batterie au milieu ; 5 dans la démonstration)', quand: 'quand il change' },
    { cle: 'niveaux', quoi: 'le niveau de chaque piste, de 0 à 1', quand: '25 fois par seconde' },
    { cle: 'notes', quoi: 'chaque note jouée : sa piste, sa hauteur, sa force', quand: 'à la note' },
    { cle: 'coups', quoi: 'chaque coup de batterie : son fût, sa force', quand: 'au coup' },
    { cle: 't', quoi: 'la position du morceau', quand: 'message position' },
  ],
  repos: { v: [0, 0, 0, 0], nb: 5, scenes: ['BREAK', 'DROP'], t: secondes(12.8) },
  tourne: { t: secondes(28.5) },
  boucle: 32,
};
// la démonstration : une mesure par scène, et ce qui y joue ; un coup a un âge en pas
const mod = (a, b) => ((a % b) + b) % b;
const joue = (scenes, i) => scenes.map((s) => SCENES.find((q) => q.nom === s).jouent[i]);
const coups = (scenes, f, t) => joue(scenes, 4).flatMap((oui, m) => (oui ? [...RYTHME[f]].flatMap((c, s) => (c === '.' ? [] : [{ s, q: +c / 9, a: mod(pas(t) - s - m * 16, scenes.length * 16) }])) : []));
// au-delà de cinq pistes, la démonstration reprend une des premières, deux pas plus tard
const source = (i) => (i < 5 ? i : [2, 0, 3][i - 5]);
const notes = (scenes, i, t) => joue(scenes, source(i)).flatMap((oui, m) => (oui ? NOTES[Object.keys(NOTES)[source(i)]].map((n) => ({ s: n.p, n: n.n, l: n.l, q: n.f, a: mod(pas(t) - n.p - (i < 5 ? 0 : 2) - m * 16, scenes.length * 16) })) : []));

// les immeubles, de gauche à droite (ceux des pistes qui existent) : la piste, la hauteur au calme, ce qu'elle gagne au plus fort, le toit ; ses notes, une par étage
const VILLE = [
  { i: 7, h: 17, plus: 14, toit: 'cheminee', gamme: [69, 73, 76, 78] },
  { i: 5, h: 26, plus: 12, toit: 'dome', gamme: [66, 69, 73, 78] },
  { i: 1, h: 14, plus: 13, toit: 'plat', gamme: [40, 42, 45, 49] },
  { i: 0, h: 23, pas: 7, plus: 14, toit: 'citerne', gamme: [66, 69, 73] },
  { i: 4, h: 38, plus: 12, toit: 'antenne' },
  { i: 2, h: 20, plus: 14, toit: 'marches', gamme: [66, 69, 73, 78] },
  { i: 3, h: 27, pas: 6, plus: 15, toit: 'fleche', gamme: [69, 73, 76, 78] },
  { i: 6, h: 18, plus: 12, toit: 'plat', gamme: [66, 69, 73] },
];
const FUTS = [0, 1, 4, 5, 6, 2, 3, 7]; // du bas en haut : du grave à l'aigu

export function dessiner(T, { scenes, nb = 5 }, t) {
  // à cinq, vingt-deux points de large ; au-delà, ils se serrent
  const V = VILLE.filter((q) => q.i < nb), PAS = nb > 5 ? Math.floor(126 / nb) : 25, LARGE = nb > 5 ? PAS - (nb > 6 ? 1 : 3) : 22, col = LARGE > 18 ? 4 : 3, x0 = Math.floor((128 - (V.length - 1) * PAS - LARGE) / 2), marge = LARGE > 18 ? 3 : Math.floor((LARGE - 11) / 2);
  const P = V.map((q) => (q.i === 4 ? null : notes(scenes, q.i, t))), K = FUTS.map((f) => coups(scenes, f, t));
  const tient = (n) => lisse(n.a / 0.5) * n.q * (n.a < n.l ? 1 - (0.3 * n.a) / n.l : 0.7 * Math.exp((n.l - n.a) * 0.4));
  const kick = Math.max(0, ...K[0].map((c) => lisse(c.a / 0.3) * Math.exp(-c.a * 0.8)));
  // la ville derrière, et la rue ; en haute définition, quelques étoiles
  if (T.hd) for (let i = 0; i < 16; i++) T.trait([[hasard(i, 31) * 127, 1 + hasard(i, 32) * 22]], 2.5 + 3 * hasard(i, 33), { e: 0.7 });
  for (let x = -2, i = 0; x < 128; i++) { const l = 5 + Math.floor(hasard(i, 4) * 6), h = 20 + Math.floor(hasard(i, 7) * 22), g = 3; T.trait([[x, SOL], [x, SOL - h], [x + l, SOL - h], [x + l, SOL]], g); x += l + 3; }
  V.forEach((b, r) => {
    const L = b.i === 4 ? Math.max(0, ...K.flatMap((k, e) => k.map((c) => c.q * [1, 0.8, 0.7, 0.6, 0.4, 0.4, 0.4, 0.3][e] * lisse(c.a / 0.4) * Math.exp(-c.a * 0.5)))) : Math.max(0, ...P[r].map(tient));
    const x = x0 + r * PAS, X = x + LARGE - 1, y = grille(SOL - b.h - b.plus * L), g = mel(5, 12, L), m = x + Math.floor(LARGE / 2) - 1, serre = LARGE < 20, z = T.hd ? 0.8 : serre ? 1 : 4;
    T.cacher(T.hd ? [[x - z, SOL], [x - z, y - z], [X + z, y - z], [X + z, SOL]] : [[x - z, SOL], [x - z, y - 2], [X + z, y - 2], [X + z, SOL]]);
    T.trait([[x, SOL], [x, y], [X, y], [X, SOL]], g);
    if (b.toit === 'citerne') { T.cacher(T.hd ? [[m - 6.5, y - 0.6], [m - 6.5, y - 10], [m + 4.5, y - 10], [m + 4.5, y - 0.6]] : [[m - 6, y - 1], [m - 6, y - 8], [m + 4, y - 8], [m + 4, y - 1]]); if (T.hd) for (const d of [-3, -1, 1]) T.trait([[m + d, y - 6.4 - (d === -1 ? 0.6 : 0)], [m + d, y - 3]], g * 0.45, { e: 0.7 }); T.trait([[m - 4, y - (T.hd ? 0 : 1)], [m - 4, y - 3]], g); T.trait([[m + 2, y - (T.hd ? 0 : 1)], [m + 2, y - 3]], g); T.trait([[m - 5, y - 3], [m - 5, y - 6], [m - 1, y - 8], [m + 3, y - 6], [m + 3, y - 3], [m - 5, y - 3]], g); }
    if (b.toit === 'antenne') { T.trait([[m, y], [m, y - 8]], g); T.trait([[m - 2, y - 3], [m + 2, y - 3]], g); if (T.hd) { T.trait([[m - 1.3, y - 5], [m + 1.3, y - 5]], g); T.trait([[m - 3.5, y], [m, y - 5]], g * 0.5, { e: 0.7 }); T.trait([[m + 3.5, y], [m, y - 5]], g * 0.5, { e: 0.7 }); } T.pt(m, y - 9, 4 + 11 * Math.exp(-mod(pas(t), 4) * 0.8)); }
    if (b.toit === 'marches') { T.cacher(T.hd ? [[x + 3, y - 0.6], [x + 3, y - 4], [m - 3 + 2 * serre, y - 4], [m - 3 + 2 * serre, y - 7], [X - (m - 3 + 2 * serre - x), y - 7], [X - (m - 3 + 2 * serre - x), y - 4], [X - 3, y - 4], [X - 3, y - 0.6]] : [[x + 3, y - 1], [x + 3, y - 5], [X - 3, y - 5], [X - 3, y - 1]]); T.trait([[x + 4, y], [x + 4, y - 3], [X - 4, y - 3], [X - 4, y]], g); T.trait([[m - 2 + 2 * serre, y - 3], [m - 2 + 2 * serre, y - 6], [X - (m - 2 + 2 * serre - x), y - 6], [X - (m - 2 + 2 * serre - x), y - 3]], g); }
    if (b.toit === 'fleche') { T.cacher([[x, y - 1], [m, y - 9], [X, y - 1]]); T.trait([[x, y], [(x + X) / 2, y - 8], [X, y]], g); }
    if (b.toit === 'dome') { const D = arc((x + X) / 2, y, LARGE / 2 - 3, 6, -0.25, 0.25); T.cacher(D); T.trait(D, g); T.trait([[Math.round((x + X) / 2), y - 6], [Math.round((x + X) / 2), y - 9]], g); }
    if (b.toit === 'cheminee') for (const [a, h] of [[3, 5], [LARGE - 6, 3]]) T.trait([[x + a, y], [x + a, y - h], [x + a + 2, y - h], [x + a + 2, y]], g);
    // les fenêtres : quatre par étage, une par temps
    const etages = b.i === 4 ? K.slice(1) : b.gamme.map((n) => P[r].filter((q) => q.n === n)), bas = b.i === 4 ? 9 : 4;
    etages.forEach((E, e) => { for (let c = 0; c < 4; c++) {
      const wy = SOL - bas - e * (b.pas ?? 5), wx = x + marge + c * col + (c > 1 && col > 3 ? 1 : 0); if (wy - 2 <= y + 1) continue;
      const a = Math.min(99, ...E.filter((q) => Math.floor(q.s / 4) === c).map((q) => q.a)), v = Math.max(3.2, 15 * lisse(a / 0.25) * Math.exp(-Math.max(0, a - 1) * 0.13));
      if (T.hd) { // une vraie fenêtre : son cadre éteint, sa lumière, et parfois quelqu'un
        const F = [[wx - 0.4, wy + 0.4], [wx - 0.4, wy - 2.4], [wx + 1.4, wy - 2.4], [wx + 1.4, wy + 0.4], [wx - 0.4, wy + 0.4]]; if (v < 3.3) { T.trait(F, 3, { e: 0.6 }); continue; }
        T.carre(wx + 0.5, wy - 1, 2.2, v, 3.2); if (v > 5 && hasard(wx, wy) > 0.62) { const q = wx + 0.5 + (hasard(wy, wx) - 0.5) * 0.6; T.cacher(arc(q, wy - 1.1, 0.42)); T.cacher([[q - 0.7, wy + 0.7], [q - 0.6, wy - 0.3], [q, wy - 0.65], [q + 0.6, wy - 0.3], [q + 0.7, wy + 0.7]]); }
        continue;
      }
      for (const [i, j] of [[0, 0], [1, 0], [0, -1], [1, -1], [0, -2], [1, -2]]) if (v > 3.3 || j === 0) T.pt(wx + i, wy + j, v);
    } });
    if (b.i === 4) { const n = Math.max(4, 15 * kick); T.trait([[x + 4, SOL], [x + 4, SOL - 5], [X - 4, SOL - 5], [X - 4, SOL]], n); }
  });
  // la rue : le kick y court, des deux côtés
  T.trait(T.hd ? [[-1, SOL], [128, SOL]] : [[0, SOL], [127, SOL]], 7);
  for (const c of K[0]) if (c.a < 5) { const d = 10 + c.a * 13, n = 14 * lisse(c.a / 0.2) * (1 - c.a / 5); for (const s of [-1, 1]) T.trait([[64 + s * d, SOL + 3], [64 + s * (d + 12), SOL + 3]], (u) => n * u); }
}
