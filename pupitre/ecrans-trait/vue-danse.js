// LE LIVE EN IMAGES : elle danse, et remplit l'écran. Un bras par piste : il se lève avec son niveau, et chaque note y court
// comme une bosse, de l'épaule jusqu'au bout. Le kick lui enfonce la tête et fait un rond au sol, la caisse la fait
// rayonner, les charleys piquent des étincelles au-dessus d'elle. Une piste qui se tait laisse son bras par terre.
import { arc, borne, grille, hasard, lisse, mel, TOUR } from './toile.js';
import { place, regard, tete } from './poulpe.js';
import { NOTES, pas, RYTHME, SCENES, secondes } from './musique.js';

const RIEN = { nom: '' }, SOL = 60;
/** Ce que toutes les vues avec elle demandent à l'app ; les autres vues s'en servent aussi. */
export const DONNEES = [
  { cle: 'nb', quoi: 'le nombre de pistes, de 1 à 8 (la démonstration : 5)', quand: 'quand il change' },
  { cle: 'jouent', quoi: 'celles qui jouent dans la scène (celle qui se tait s’endort)', quand: 'quand la scène change, ou un mute' },
  { cle: 'notes', quoi: 'chaque note jouée : sa piste, sa hauteur, sa durée, sa force ; sur une piste de batterie, chaque coup', quand: 'à la note' },
  { cle: 'coups', quoi: 'chaque coup de batterie : son fût, sa force', quand: 'au coup' },
  { cle: 't', quoi: 'la position du morceau', quand: 'message position' },
];
export const FICHE = {
  titre: 'LIVE · VIEW', figure: 'la pieuvre danse, un bras par piste',
  molettes: [RIEN, RIEN, RIEN, RIEN], donnees: DONNEES,
  repos: { v: [0, 0, 0, 0], nb: 5, scenes: ['BREAK', 'DROP'], t: secondes(9.6) },
  tourne: { t: secondes(28.6) },
  boucle: 32,
};
const mod = (a, b) => ((a % b) + b) % b;
/** La démonstration, à l'instant t : une mesure par scène. `K` : les coups de chaque fût (a : leur âge en pas, q : leur force) ;
 *  `bat(f, d)` : l'éclat d'un fût ; `pistes` : l'éveil de chacune, son niveau, la hauteur de sa note (0 à 1), ses notes. */
export function morceau({ scenes, nb = 5 }, t) {
  const p = pas(t), N = scenes.length * 16, S = scenes.map((s) => SCENES.find((q) => q.nom === s)), m = Math.floor(mod(p, N) / 16), f = mod(p, 16), av = mod(m - 1, S.length);
  const K = RYTHME.map((r) => S.flatMap((s, k) => (s.jouent[4] ? [...r].flatMap((c, i) => (c === '.' ? [] : [{ s: i, q: +c / 9, a: mod(p - i - k * 16, N) }])) : [])));
  const bat = (i, d = 0.7) => Math.max(0, ...K[i].map((c) => c.q * lisse(c.a / 0.3) * Math.exp(-c.a * d)));
  const pistes = Array.from({ length: nb }, (_, i) => {
    const src = i < 5 ? i : [2, 0, 3][i - 5], retard = i < 5 ? 0 : 2, kit = src === 4, nom = Object.keys(NOTES)[src], oui = S.map((s) => s.jouent[src]);
    const notes = kit ? [...K[0], ...K[1], ...K[3]].map((c) => ({ ...c, l: 0.6, h: 0.5 })) : S.flatMap((_, k) => (oui[k] ? NOTES[nom].map((n) => ({ s: n.p, l: n.l, q: n.f, h: borne((n.n - [66, 40, 66, 69][src]) / [7, 9, 12, 9][src]), a: mod(p - n.p - retard - k * 16, N) })) : []));
    notes.sort((a, b) => a.a - b.a); const [ici, avant] = notes;
    const e = Math.max(0, ...notes.map((n) => n.q * lisse(n.a / 0.6) * (n.a < n.l ? 1 - (0.25 * n.a) / n.l : 0.75 * Math.exp((n.l - n.a) * 0.45))));
    return { i, kit, notes, e, eveil: oui[m] ? (oui[av] ? 1 : lisse(f / 1.2)) : oui[av] ? 1 - lisse((f - 0.3) / 3) : 0, h: ici ? mel((avant ?? ici).h, ici.h, lisse(ici.a / 1.2)) : 0 };
  });
  return { p, u: p / 32, K, bat, pistes };
}
/** Quel bras pour quelle piste, de gauche à droite : ceux qui n'en ont pas restent au milieu, et la portent. */
export const brasDe = (i, nb) => (i < Math.ceil(nb / 2) ? i : 8 - nb + i);

export function dessiner(T, etat, t) {
  const { nb = 5 } = etat, { p, u, K, bat, pistes } = morceau(etat, t), kick = bat(0, 0.75), caisse = Math.max(bat(1), bat(4)), fete = Math.max(0, ...pistes.filter((q) => q.kit).map((q) => q.eveil));
  const C = { x: 64 + 2.2 * Math.sin((p / 8) * TOUR) * (0.5 + fete), y: 39 + 4 * kick, r: 13, rot: 0.02 * Math.sin((p / 8) * TOUR) * (0.6 + fete), ex: 1 + 0.13 * kick, ey: 1 - 0.13 * kick };
  // le sol, et les ronds du kick
  T.trait(T.hd ? [[-1, SOL + 1], [128, SOL + 1]] : [[0, SOL + 1], [127, SOL + 1]], 4);
  if (T.hd) { for (const c of K[0]) if (c.a < 4) { const k = c.a / 4, r = 10 + 58 * k ** 0.7; T.trait(arc(64, SOL + 1.2, r, r * 0.055 + 0.5), 14 * (1 - k)); T.trait(arc(64, SOL + 1.2, r * 0.72, r * 0.04 + 0.3), 7 * (1 - k), { e: 0.8 }); } } else
  for (const c of K[0]) if (c.a < 4) { const k = c.a / 4, r = 12 + 60 * k ** 0.7; for (const s of [-1, 1]) T.trait([[64 + s * r, SOL + 3], [64 + s * (r - 12 * (1 - k) - 3), SOL + 3]], (w) => 14 * (1 - k) * (1 - 0.7 * w)); }
  // les charleys : des étincelles en arc au-dessus d'elle, toujours aux mêmes places
  for (const [f, n, d] of [[2, 6, 0.7], [3, 10, 0.4], [7, 3, 1.1]]) for (const c of K[f]) { const g = 15 * c.q * Math.exp(-c.a * d); if (g > 1.5) for (let j = 0; j < n; j++) { if (T.hd) { const a = mel(-0.2, 0.2, (j + 0.5) / n) + (f === 7 ? 0.02 : 0), r = 1 + (f === 3 ? 0.12 : 0) + 0.05 * c.a, x = 64 + 74 * r * Math.sin(a * TOUR), y = 44 - 40 * r * Math.cos(a * TOUR), l = (f === 3 ? 2.6 : f === 7 ? 1 : 1.7) * Math.exp(-c.a * 0.3); for (const [q, w] of [[0, 1], [0.25, 1], [0.125, 0.45], [0.375, 0.45]]) { const X = Math.sin(q * TOUR) * l * w, Y = Math.cos(q * TOUR) * l * w; T.trait([[x - X, y - Y], [x + X, y + Y]], g, { e: 0.75 }); } continue; } const a = mel(-0.2, 0.2, (j + 0.5) / n) + (f === 7 ? 0.02 : 0), r = 1 + (f === 3 ? 0.12 : 0) + 0.05 * c.a, x = grille(64 + 74 * r * Math.sin(a * TOUR)), y = grille(44 - 40 * r * Math.cos(a * TOUR)); T.pt(x, y, g); if (f === 3) { T.pt(x + 1, y, g * 0.6); T.pt(x - 1, y, g * 0.6); T.pt(x, y + 1, g * 0.6); T.pt(x, y - 1, g * 0.6); } } }
  // ses bras : on suit un cap, qui tourne ; l'éveil les lève, la note les tord
  for (let b = 0; b < 8; b++) {
    const i = [...Array(nb).keys()].find((k) => brasDe(k, nb) === b), q = pistes[i], c = b < 4 ? -1 : 1, z = b < 4 ? b : 7 - b, ev = q ? q.eveil : 0, e = q ? q.e * ev : 0;
    const repos = [-38, -52, -68, -86][z], leve = mel(repos, [52, 24, -6, -46][z] + 16 * (e - 0.4) + 18 * (q ? q.h - 0.5 : 0), ev) * (TOUR / 360), long = [64, 60, 52, 30][z] * (q ? 0.86 + 0.2 * e : [0.7, 0.62, 0.6, 0.9][z]), n = T.hd ? 110 : 34, P = [];
    let [x, y] = place(C, c * (3 - z * 0.75), 0);
    for (let k = 0; k <= n; k++) {
      const s = k / n; let cap = mel((repos * TOUR) / 360 - 0.25, leve, lisse(s * 4)) + mel(0.12, 0.62, e) * Math.sin((s * 1.3 - p / 8 + b * 0.17) * TOUR) * lisse(s * 2.5) + (1 - ev) * 0.9 * s ** 3 * (1 + 0.25 * Math.sin((u * 2 + b / 8) * TOUR));
      if (T.hd) cap = mel(-1.5, cap, lisse(0.25 + s * 9)); let bosse = 0; if (q) for (const w of q.notes) if (w.a < 6) bosse += 5 * w.q * ev * Math.exp(-(((s - 0.08 - w.a / 5) / 0.075) ** 2)) * lisse(s * 4);
      P.push([x + Math.sin(cap) * bosse * c * -1, Math.min(SOL - (z % 2) * 0.01, y - Math.cos(cap) * bosse)]);
      if (T.hd) { const d = SOL - P[k][1]; P[k][1] = SOL - (d + Math.sqrt(d * d + 3)) / 2; }
      x += (c * Math.cos(cap) * long) / n; y = Math.min(SOL, y - (Math.sin(cap) * long) / n);
    }
    T.trait(P, T.hd ? (s) => Math.round(mel(z ? 3 : 15, q ? mel(6.5, 9.5, ev) + 5.5 * e : 5.5, borne(s * 6))) : (s) => mel(z ? 3 : 15, q ? mel(6.5, 9.5, ev) + 5.5 * e : 5.5, borne(s * 6)));
  }
  // elle, devant
  const H = tete(C); T.cacher(H); T.trait(H, 15);
  regard(T, C, fete < 0.5 ? 'clos' : caisse > 0.35 ? 'effort' : 'ouverts', { ecart: 4.5, du: fete * 1.2 * Math.sin((p / 8) * TOUR) });
  if (caisse > 0.12) for (let j = 0; j < 5; j++) { const a = mel(-0.1, 0.1, j / 4) * TOUR, r = 20 + 5 * (1 - caisse), o = place(C, 0, 15), v = (d) => [o[0] + Math.sin(a) * d, o[1] - Math.cos(a) * d]; T.trait([v(r), v(r + 2 + 3 * caisse)], 15 * caisse); }
}
