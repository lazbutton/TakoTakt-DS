// LE LIVE EN IMAGES : elle surfe sur le morceau. La mer est la musique qui passe, de droite à gauche : chaque kick est une
// vague, qu'on voit venir et qui la soulève juste sur le temps. Au calme, il ne reste que la houle des accords. Sous la
// surface, un courant par piste, où ses notes font des bosses. La caisse lève une gerbe derrière la planche et ses bras au
// ciel, les charleys arrachent des embruns aux crêtes.
import { borne, hasard, lisse, mel, TOUR } from './toile.js';
import { bras, corps, regard, souple, tete } from './poulpe.js';
import { DONNEES, morceau } from './vue-danse.js';
import { secondes } from './musique.js';

const RIEN = { nom: '' }, ELLE = 58, V = 11; // sa place, et ce que la mer avance par pas, en points
export const FICHE = {
  titre: 'LIVE · VIEW', figure: 'la pieuvre surfe sur le morceau',
  molettes: [RIEN, RIEN, RIEN, RIEN],
  donnees: [...DONNEES.slice(0, 2), { cle: 'motifs', quoi: 'les notes et les coups à venir, sept pas d’avance : les vagues arrivent de la droite', quand: 'quand un motif ou la scène change, puis la position' }, ...DONNEES.slice(2)],
  repos: { v: [0, 0, 0, 0], nb: 5, scenes: ['BREAK', 'DROP'], t: secondes(7) },
  tourne: { t: secondes(28.8) },
  boucle: 32,
};
/** Un âge signé : négatif, c'est à venir. */
const signe = (a) => (a > 18 ? a - 32 : a);

export function dessiner(T, etat, t) {
  const { nb = 5 } = etat, { p, u, K, bat, pistes } = morceau(etat, t), kit = pistes.find((q) => q.kit), fete = kit ? kit.eveil : 0, caisse = Math.max(bat(1, 0.4), bat(4, 0.4));
  // la surface : une vague par kick, au dos plus doux que la face ; et la houle
  const vagues = K[0].map((c) => ({ x: ELLE - signe(c.a) * V, q: c.q })).filter((w) => w.x > -50 && w.x < 175), houle = pistes[0] ? pistes[0].notes.map((n) => ({ x: ELLE - signe(n.a) * V, q: n.q })).filter((w) => w.x > -50 && w.x < 175) : [];
  const Y = (x) => { let h = 0; for (const w of vagues) { const d = x - w.x; h += 12.5 * w.q * Math.exp(-((d / (d < 0 ? 11 : 15)) ** 2)); } let s = 0; for (const w of houle) s += 3.5 * w.q * Math.exp(-(((x - w.x) / 17) ** 2)); return 46 - h - s * mel(1, 0.3, borne(h / 8)); };
  const S = []; for (let x = 0; x < 128; x++) S.push([x, Y(x)]);
  /** En haute définition : les coins adoucis, deux fois. */
  const doux = (P) => { if (!T.hd) return P; for (let g = 0; g < 2; g++) P = [P[0], ...P.slice(0, -1).flatMap(([a, b], i) => { const [c, d] = P[i + 1]; return [[mel(a, c, 0.25), mel(b, d, 0.25)], [mel(a, c, 0.75), mel(b, d, 0.75)]]; }), P[P.length - 1]]; return P; };
  // au loin : l'horizon, une île et son palmier
  if (T.hd) for (let i = 0; i < 16; i++) T.trait([[hasard(i, 81) * 127, hasard(i, 82) * 20]], 2.5 + 3 * hasard(i, 83), { e: 0.7 });
  T.trait(T.hd ? [[-1, 24], [128, 24]] : [[0, 24], [127, 24]], 3.5); T.trait(souple([[101, 24], [106, 21], [113, 21], [118, 24]]), 5); T.trait(souple([[109, 21], [110, 16], [112, 12]]), 5); if (T.hd) { for (const [a, b] of [[-5.4, 2.6], [-5.2, -0.6], [-2.4, -3], [2.6, -3], [5.2, -0.8], [5.4, 2.6]]) T.trait(souple([[112, 12], [112 + a * 0.55, 12 + b * 0.55 - 1.5], [112 + a, 12 + b]], 10), 5, { e: 0.8 }); for (const [a, b] of [[-0.9, 1], [0.7, 1.2]]) T.trait([[112 + a, 12 + b]], 5, { e: 1.6 }); T.trait([[95, 26], [104, 26]], 3, { e: 0.7 }); T.trait([[111, 26.6], [122, 26.6]], 3, { e: 0.7 }); } else for (const [a, b] of [[-5, 2], [-3, -2], [4, -2], [5, 2]]) T.trait(souple([[112, 12], [112 + a * 0.6, 11 + b * 0.3 - 0.5], [112 + a, 12 + b]]), 5);
  // les courants, un par piste : la moitié devant, sous la vague, l'autre derrière elle, vers l'horizon
  const dessous = Math.ceil(nb / 2), courant = (q, i) => {
    const avant = i < dessous, P = [], y0 = avant ? 50.5 + i * (12.5 / dessous) : mel(40, 27, (i - dessous + 0.5) / (nb - dessous)), k = avant ? mel(0.6, 0.3, i / dessous) : 0, N = q.notes.map((n) => ({ x: ELLE - signe(n.a) * V, l: Math.max(5, n.l * V * 0.4), q: n.q })).filter((w) => w.x > -60 && w.x < 190);
    if (T.hd) { for (let x = -1; x < 129; x++) { let h = 0; for (const w of N) h += (w.q * Math.exp(-(((x - w.x) / w.l) ** 2))) ** 5; P.push([x, y0 + (Y(x) - 46) * k - 2.4 * h ** 0.2]); } T.trait(P, (avant ? 4.5 : 3.2) + 5 * q.e * q.eveil, { e: 0.85 }); return; }
    for (let x = 0; x < 129; x += 2) { let h = 0; for (const w of N) h = Math.max(h, w.q * Math.exp(-(((x - w.x) / w.l) ** 2))); P.push([x, y0 + (S[Math.min(127, x)][1] - 46) * k - 2.4 * h]); }
    T.trait(P, (avant ? 4.5 : 3.2) + 5 * q.e * q.eveil);
  };
  pistes.forEach((q, i) => { if (i >= dessous) courant(q, i); });
  T.cacher([...S, [127, 64], [0, 64]]);
  pistes.forEach((q, i) => { if (i < dessous) courant(q, i); });
  if (T.hd) { S.unshift([-1, Y(-1)]); S.push([128, Y(128)]); }
  T.trait(S, T.hd ? (k) => Math.round(10 + 5 * borne((46 - Y(k * 129 - 1)) / 11)) : (k) => 10 + 5 * borne((46 - Y(k * 127)) / 11));
  // l'écume des crêtes : les charleys
  for (const [f, n] of [[2, 6], [3, 12], [7, 3]]) for (const c of K[f]) if (c.a < 3) for (let j = 0; j < n; j++) { const k = c.a / 3, w = vagues[j % Math.max(1, vagues.length)]; if (!w) continue; const x = w.x - c.a * 0 - 3 - k * 9 - hasard(j, c.s) * 9, y = Y(w.x) - 2 - hasard(c.s, j) * 5 - 9 * k + 13 * k * k; T.trait([[x, y], [x + 1.6, y + 1]], 15 * (1 - k)); }

  // elle, sur sa planche, dans la pente
  const y0 = Y(ELLE), pente = Math.atan2(Y(ELLE + 8) - Y(ELLE - 8), 16), c = Math.cos(pente), s = Math.sin(pente), pl = (a, b) => [ELLE + a * c - b * s, y0 - 0.8 + a * s + b * c], haut = borne((46 - y0) / 12);
  const B = [...souple([pl(-15, -3.4), pl(0, -4), pl(11, -4.4), pl(18, -7)], 5), ...souple([pl(18, -7), pl(12, -1.6), pl(0, -0.6), pl(-12, -0.8), pl(-15, -3.4)], 5)]; T.cacher(B); T.trait(B, 10); if (T.hd) T.trait(souple([pl(-13, -2.4), pl(0, -2.5), pl(12, -3), pl(16.5, -5.6)], 12), 5, { e: 0.7 });
  // le bras de devant montre la route, celui de derrière tient l'équilibre ; à la caisse, les deux au ciel
  const C = { x: ELLE + s * 8, y: y0 - 14.5 + 2 * (1 - haut) * fete, r: 7.6, rot: pente / TOUR * 0.6 + 0.012 * Math.sin(u * 4 * TOUR), ey: mel(0.94, 1, haut) }, l = Math.max(caisse, 0.12 + 0.12 * Math.sin((p / 8) * TOUR));
  const cote = (z) => bras(C, z, { sol: y0 - 4.5 + z * 4 * Math.tan(borne(pente, -0.6, 0.6)), main: [C.x + z * mel(z > 0 ? 25 : 22, 17, l), mel(z > 0 ? C.y - 1 : C.y - 7, C.y - 17, l)], coude: 4 });
  T.cacher(tete(C)); T.trait(corps(C, doux(cote(-1)), doux(cote(1))), 15); regard(T, C, fete < 0.5 ? 'clos' : caisse > 0.5 ? 'rire' : 'ouverts', { du: 1.5 });
  // la gerbe de la caisse, derrière la planche
  for (const f of [1, 4]) for (const q of K[f]) if (q.a < 3) { const k = (q.a / 3) ** 0.65; for (let j = 0; j < 6; j++) { const v = 9 + 4 * j, pt = (z) => [ELLE - 13 - v * z * 1.1, Y(ELLE - 13) - (56 - j * 4) * z + 46 * z * z]; T.trait(souple([pt(Math.max(0, k - 0.22)), pt(Math.max(0, k - 0.1)), pt(k)], 4), T.hd ? (w) => 14 * (w > 0.6 ? 1 : w > 0.3 ? 0.65 : 0.35) * (1 - k) * q.q : (w) => 14 * w * (1 - k) * q.q); if (T.hd) T.trait([pt(k)], 14 * (1 - k) * q.q, { e: 1.3 }); } }
}
