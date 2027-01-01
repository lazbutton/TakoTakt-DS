// LE LIVE EN IMAGES : elle est derrière ses platines, vue de la foule. Au kick, la salle entière saute et les enceintes
// poussent ; à la caisse, les bras se lèvent et les projecteurs s'ouvrent ; les charleys sont la guirlande du haut. Sur le
// devant de la table, une lampe par piste. Au calme, la foule se balance, un briquet ici et là.
import { arc, borne, cadre, grille, hasard, lisse, mel, TOUR } from './toile.js';
import { corps, onde, place, regard, souple, tete } from './poulpe.js';
import { DONNEES, morceau } from './vue-danse.js';
import { secondes } from './musique.js';

const RIEN = { nom: '' }, TABLE = 40;
export const FICHE = {
  titre: 'LIVE · VIEW', figure: 'la pieuvre aux platines, vue de la foule',
  molettes: [RIEN, RIEN, RIEN, RIEN], donnees: DONNEES,
  repos: { v: [0, 0, 0, 0], nb: 5, scenes: ['BREAK', 'DROP'], t: secondes(9.6) },
  tourne: { t: secondes(28.8) },
  boucle: 32,
};
// la foule : deux rangs, le second contre nous
const FOULE = [[57, 3.2, 9, 5.5], [65, 5.5, 6, 11]].flatMap(([y, r, n, g], k) => Array.from({ length: n }, (_, i) => ({ k, x: ((i + 0.5 + (hasard(i, k) - 0.5) * 0.3) * 128) / n, y: y + hasard(k, i) * 1.5, r: r * mel(0.9, 1.1, hasard(i, k + 5)), g, d: hasard(i + 3, k), i })));

// en haute définition, la salle va plus loin : un rang de plus, tout au fond ; et quelques-unes se retournent vers nous
const FOND = Array.from({ length: 17 }, (_, i) => ({ x: ((i + 0.5 + (hasard(i, 61) - 0.5) * 0.5) * 128) / 17, y: 52.6 + hasard(i, 62) * 1.2, r: 1.9 * mel(0.9, 1.15, hasard(i, 63)), d: hasard(i, 64), i }));

/** Un petit rond vraiment rond, en haute définition. */
const cercle = (x, y, r) => Array.from({ length: 25 }, (_, i) => [x + r * Math.sin((i / 24) * TOUR), y - r * Math.cos((i / 24) * TOUR)]);

export function dessiner(T, etat, t) {
  const { nb = 5 } = etat, { p, u, K, bat, pistes } = morceau(etat, t), kick = bat(0, 0.8), caisse = Math.max(bat(1, 0.45), bat(4, 0.45)), fete = Math.max(0, ...pistes.filter((q) => q.kit).map((q) => q.eveil)), basse = pistes[1] ? pistes[1].e : 0;
  // les projecteurs : la caisse les ouvre ; au calme, deux filets
  for (const [i, x] of [[0, 34], [1, 94]]) { const c = i ? 1 : -1, a = 0.5 + c * (0.02 + 0.03 * Math.sin((u * 2 + i * 0.4) * TOUR)), g = mel(3, 5, fete) + 9 * caisse; for (const d of caisse > 0.15 ? [-0.055, 0.055] : [0]) { const w = a + d * (0.6 + 0.8 * caisse), L = 44; T.trait([[x, 2], [x + Math.sin(w * TOUR) * L, 2 - Math.cos(w * TOUR) * L]], T.hd ? (s) => Math.round((g * (1 - s) ** 0.8) / 1.5) * 1.5 : (s) => g * (1 - s) ** 0.8); } if (T.hd) { const P = [[x - 1.6, 0], [x - 1.6, 1.4], [x, 2.4], [x + 1.6, 1.4], [x + 1.6, 0]]; T.cacher(P); T.trait(P, 6); if (caisse > 0.15) for (const d of [-0.03, 0, 0.03]) { const w = a + d * (0.6 + 0.8 * caisse), z = [Math.sin(w * TOUR), -Math.cos(w * TOUR)]; T.trait([[x + z[0] * 3, 2 + z[1] * 3], [x + z[0] * 38, 2 + z[1] * 38]], (s) => Math.round((g * 0.45 * (1 - s)) / 1.5) * 1.5, { e: 0.7 }); } } }
  // la guirlande : une ampoule par temps faible, les charleys l'allument
  { const G = (x) => 1 + 3.2 * Math.abs(Math.sin((x / 64) * Math.PI)); if (T.hd) T.trait(Array.from({ length: 131 }, (_, i) => [i - 1, G(i - 1) - 0.9]), 3.5, { e: 0.7 }); for (let j = 0; j < 16; j++) { const x = 4 + j * 8; let g = 3; for (const f of [2, 3, 7]) for (const c of K[f]) if (f === 3 || (j % 4) === (f === 2 ? 2 : 0)) g = Math.max(g, 15 * c.q * Math.exp(-c.a * (f === 3 ? 0.4 : 0.8))); if (T.hd) { T.trait(cercle(x, G(x) + 0.4, 0.95), Math.max(4, g), { e: 0.75 }); if (g > 5) { T.trait([[x, G(x) + 0.4]], g, { e: 1.6 }); for (const s of [-1, 0, 1]) T.trait([[x + s * 1.5, G(x) + 2.3 - Math.abs(s) * 0.5], [x + s * 2.2, G(x) + 3.3 - Math.abs(s) * 0.8]], g * 0.6, { e: 0.7 }); } continue; } T.pt(x, G(x), g); if (g > 8) { T.pt(x, G(x) + 1, g * 0.6); } } }
  // les enceintes : la basse et le kick poussent les membranes
  for (const x of [9, 118]) { const q = Math.max(kick, basse * 0.6), R = cadre(x - 8, 13, 17, 36, T.hd ? 1.5 : 0); T.cacher(R); T.trait(R, 6); if (T.hd) { T.rond(x, 20, 1 + 0.7 * basse, 5 + 5 * basse, { e: 0.8 }); T.rond(x, 36, 4.6 + 0.6 * q, 4 + 5 * q, { e: 0.75 }); for (const [a, b] of [[-6, 15], [6, 15], [-6, 47], [6, 47]]) T.trait([[x + a, b]], 5, { e: 1 }); T.trait([[x - 3, 45], [x + 3, 45]], 4, { e: 0.8 }); for (let j = 0; j < 2; j++) for (const c of K[0]) { const k = (c.a - j * 0.5) / 2.4; if (k > 0 && k < 1) { const s = x < 64 ? 1 : -1; T.trait(arc(x, 36, 10 + 6 * k, 10 + 6 * k, s > 0 ? 0.18 : 0.68, s > 0 ? 0.32 : 0.82), 9 * (1 - k), { e: 0.75 }); } } } T.rond(x, 20, 3, 6 + 4 * basse); T.rond(x, 36, 6, 6 + 7 * q); T.rond(x, 36, 1.4 + 3 * q, 6 + 9 * q); }

  // elle : la tête bat le kick ; deux bras sur les disques, les autres en l'air quand ça joue
  const C = { x: 64 + 1.5 * Math.sin((p / 8) * TOUR), y: 34 + 2.5 * kick, r: 10, ey: 1 - 0.1 * kick, ex: 1 + 0.08 * kick };
  const gratte = (c) => 3 * Math.sin((p / 4 + (c > 0 ? 0.3 : 0)) * TOUR) * (0.3 + 0.7 * fete), sur = (c) => [64 + c * 25 + gratte(c), TABLE - 1];
  const cote = (c) => { const a = place(C, c * 3, 0), l = c < 0 ? fete * lisse(caisse * 2.2) : 0, m = sur(c); const F = T.hd ? 24 : 8; if (l > 0.02) return onde([a, [a[0] + c * 5, TABLE + 1], [a[0] + c * 11, mel(TABLE - 8, TABLE - 5, l)]], F).concat(souple([[a[0] + c * 11, mel(TABLE - 8, TABLE - 5, l)], [mel(m[0], 45, l), mel(TABLE - 5, 26, l)], [mel(m[0], 40 + 2 * Math.sin((p / 2) * TOUR), l), mel(m[1], 8, l)]], F).slice(1)); return onde([a, [a[0] + c * 5, TABLE + 1], [a[0] + c * 11, TABLE - 8], m], F); };
  const H = tete(C); T.cacher(H); T.trait(corps(C, cote(-1), cote(1)), 15); regard(T, C, fete > 0.5 ? 'lunettes' : 'clos', { ecart: 4.6 });

  // la table : deux disques en perspective, qui tournent ; devant, une lampe par piste
  const face = [[24, TABLE], [104, TABLE], [104, 64], [24, 64]]; T.cacher([[24, TABLE + 1], [104, TABLE + 1], [104, 64], [24, 64]]);
  T.trait([...face, face[0]], 8);
  if (T.hd) for (const c of [-1, 1]) { // chaque disque sur son plateau, son étiquette qui tourne, son bras de lecture
    const x = 64 + c * 26; T.trait([[x - 13, TABLE + 0.2], [x - 13, TABLE + 3], [x + 13, TABLE + 3], [x + 13, TABLE + 0.2]], 5, { e: 0.8 }); T.trait(arc(x, TABLE - 0.6, 11.5, 1.1, -0.25, 0.25), 7, { e: 0.8 }); T.trait(cercle(x + 12.2, TABLE - 1.6, 0.8), 7, { e: 0.8 }); T.trait([[x + 11.4, TABLE - 1.9], [x + 7, TABLE - 2.6], [x + 5.4, TABLE - 1.9]], 7, { e: 0.8 });
    for (let j = 0; j < 4; j++) { const a = (p / 8 + j / 4 + (c > 0 ? 0.4 : 0)) * TOUR; if (Math.cos(a) > 0) T.trait([[x + Math.sin(a) * 10, TABLE + 1.6]], 4 + 5 * Math.cos(a), { e: 1.1 }); }
  } else
  for (const c of [-1, 1]) { const x = 64 + c * 26; T.trait(arc(x, TABLE - 1, 11, 2, 0.25, 0.75), 4); const a = (p / 8 + (c > 0 ? 0.4 : 0)) * TOUR; T.trait([[x + Math.sin(a) * 4, TABLE + 1], [x + Math.sin(a) * 9, TABLE + 1]], 5); }
  for (let i = 0; i < nb; i++) { const q = pistes[i], x = Math.round(64 + (i - (nb - 1) / 2) * (72 / 8)), h = Math.round(5 * q.e * q.eveil); T.trait([[x - 2, 48], [x + 2, 48]], mel(3.5, 8, q.eveil) + 7 * q.e * q.eveil); for (let j = 1; j <= h; j++) if (j % 2 === 0) T.trait([[x - 2, 48 - j], [x + 2, 48 - j]], 15); }

  // la foule : elle saute au kick, chacun un rien en retard ; à la caisse, les bras au ciel
  if (T.hd) for (const q of FOND) { let s = 0, m = 0; for (const c of K[0]) { const a = c.a - q.d * 0.6; if (a > 0 && a < 3.2) s = Math.max(s, Math.sin((a / 3.2) * Math.PI) * 2.6); } for (const c of [...K[1], ...K[4]]) { const a = c.a - q.d * 0.5; if (a > 0) m = Math.max(m, lisse(a / 0.7) * Math.exp(-a * 0.35)); } const y = q.y - s, C = { x: q.x, y: y + (16 * q.r) / 11, r: q.r }, P = tete(C); T.cacher([...P, P[0]]); T.trait(P, 4 + 1.5 * m, { e: 0.75 }); if (m > 0.3) for (const c of [-1, 1]) T.trait(souple([[q.x + c * 1, y + 3], [q.x + c * (q.r + 1), y + 1.4], [q.x + c * (q.r + 0.6 + 0.8 * Math.sin((p / 4 + q.d) * TOUR)), y + 1 - 6 * m]], 6), 4 + 1.5 * m, { e: 0.75 }); }
  for (const q of FOULE) {
    let saut = 0, haut = 0; for (const c of K[0]) { const a = c.a - q.d * 0.5; if (a > 0 && a < 3.4) saut = Math.max(saut, Math.sin((a / 3.4) * Math.PI) * (4 + 2.5 * q.d)); } for (const c of [...K[1], ...K[4], ...K[3]]) { const a = c.a - q.d * 0.4; if (a > 0) haut = Math.max(haut, lisse(a / 0.7) * Math.exp(-a * 0.28)); }
    const x = q.x + (1 - fete) * Math.sin((p / 8 + q.x / 90) * TOUR) * 1.2, y = q.y - saut, r = q.r, g = q.g + saut * 0.5;
    if (T.hd) { const C = { x, y: y + (16 * r) / 11, r, rot: 0.02 * Math.sin((p / 8 + q.d) * TOUR) }, P = tete(C); T.cacher([...P, P[0]]); T.trait(P, g); if (!q.k && q.i % 3 === 0) regard(T, C, haut > 0.35 ? 'rire' : fete > 0.5 ? 'ouverts' : 'clos', { n: g + 2, du: 1.5 * (hasard(q.i, 8) - 0.5) }); } else { T.cacher([[x - r, 70], ...arc(x, y, r, r, -0.25, 0.25), [x + r, 70]]); T.trait(arc(x, y, r, r, -0.33, 0.33), g); }
    // ses deux bras, un de chaque côté, ondulent ; au calme, ils ne dépassent pas
    const leve = Math.max(fete * mel(0.3, 0.6, q.d), haut) * mel(0.8, 1.15, hasard(q.i, 9));
    if (leve > (T.hd ? 0.3 : 0.08)) for (const c of q.k ? [-1, 1] : [q.i % 2 ? 1 : -1]) { const w = Math.sin((p / 4 + q.d + c * 0.1) * TOUR), b = [x + c * (r + 1.5), y + r], h = (q.k ? 21 : 14) * leve; T.trait(souple([b, [b[0] + c * 1.5, b[1] - h * 0.45], [b[0] + c * 0.4 + w * 0.8, b[1] - h * 0.8], [b[0] + c * 1.5 + w * 2, b[1] - h]], T.hd ? 14 : 5), g); }
    if (fete < 1 && q.i % 4 === 2) { const f = 1 - fete, bx = grille(x + r + 2), by = grille(y - r - 2); if (T.hd) { const v = 0.5 * Math.sin((u * 10 + q.d) * TOUR), F = souple([[bx, by + 2], [bx - 0.65, by + 1.1], [bx + v * 0.7, by - 0.6], [bx + 0.65, by + 1.1], [bx, by + 2]], 8); T.trait(F, 15 * f, { e: 0.8 }); T.trait([[bx, by + 2.9], [bx, by + 3.6], [bx + 0.3 * (q.i % 2 ? 1 : -1), by + 9]], g * f); continue; } T.trait([[bx, by + 3], [bx, by + 7]], g * f); T.pt(bx, by, 15 * f); T.pt(bx, by + 1, (8 + 6 * Math.abs(Math.sin((u * 5 + q.d) * TOUR))) * f); }
  }
}
