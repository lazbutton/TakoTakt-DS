// LE LIVE EN IMAGES : une géante sort de la mer derrière un petit port. Au kick, un de ses bras s'abat sur la jetée : tout
// le port saute. Ses autres bras montent de l'eau, un par piste, et ondulent à la hauteur de leurs notes. À la caisse, les
// maisons allument toutes leurs fenêtres ; aux charleys, les gens courent. Au calme, elle dort, les yeux au ras de l'eau.
import { bezier, borne, grille, hasard, lisse, mel, TOUR } from './toile.js';
import { place, regard, souple, tete } from './poulpe.js';
import { DONNEES, morceau } from './vue-danse.js';
import { secondes } from './musique.js';

const RIEN = { nom: '' }, MER = 47, QUAI = 57;
export const FICHE = {
  titre: 'LIVE · VIEW', figure: 'une pieuvre géante derrière un petit port',
  molettes: [RIEN, RIEN, RIEN, RIEN], donnees: DONNEES,
  repos: { v: [0, 0, 0, 0], nb: 5, scenes: ['BREAK', 'DROP'], t: secondes(9.6) },
  tourne: { t: secondes(28.7) },
  boucle: 32,
};
// le port : x, largeur, hauteur du mur, hauteur du toit
const PORT = [[4, 8, 5, 4], [14, 6, 7, 3], [22, 9, 5, 4], [69, 7, 6, 4], [78, 9, 5, 4], [89, 6, 8, 3], [97, 8, 5, 4], [108, 7, 7, 3], [117, 8, 5, 4]];
/** Où montent les bras, de part et d'autre d'elle : du plus proche au plus loin. */
const EAUX = [97, 110, 122, 7, 104, 116, 15];

/** Sa tête, si grande qu'il lui faut plus de points. */
const crane = (C) => { const q = 11 * 0.5523, P = [...bezier([-3, 0], [-3, 4.5], [-11, 8], [-11, 16], 40), ...bezier([-11, 16], [-11, 16 + q], [-q, 27], [0, 27], 40)]; return [...P, ...P.slice(0, -1).reverse().map(([u, v]) => [-u, v])].map(([u, v]) => place(C, u, v)); };

export function dessiner(T, etat, t) {
  const { nb = 5 } = etat, { p, u, K, bat, pistes } = morceau(etat, t), kick = bat(0, 0.6), caisse = Math.max(bat(1, 0.35), bat(4, 0.35)), kit = pistes.find((q) => q.kit), fete = kit ? kit.eveil : 0;
  // elle : au calme, le haut du crâne ; quand ça joue, elle se dresse
  const C = { x: 67 + 1.5 * Math.sin((p / 16) * TOUR), y: mel(76, 62, lisse(fete)) + 1.2 * Math.sin((p / 8) * TOUR) + 2 * kick, r: 23, rot: 0.012 * fete * Math.sin((p / 16) * TOUR) }, H = (T.hd ? crane : tete)(C);
  if (T.hd) for (let i = 0; i < 18; i++) T.trait([[hasard(i, 71) * 127, hasard(i, 72) * 30]], 2.5 + 3 * hasard(i, 73), { e: 0.7 });
  // les bras des pistes, derrière et devant elle
  const autres = pistes.filter((q) => !q.kit);
  autres.forEach((q, j) => {
    const x0 = EAUX[j], c = x0 > 62 ? 1 : -1, ev = q.eveil, h = mel(-4, 24 + 18 * q.h * (j % 2 ? 0.8 : 1), ev * (0.45 + 0.55 * q.e)), P = []; if (h < 3) { if (T.hd) { if (ev < 0.5) T.trait(Array.from({ length: 13 }, (_, k) => [x0 - 4 + (k * 8) / 12, MER - 1.6 - 0.7 * Math.sin((k / 12) * Math.PI)]), 4, { e: 0.8 }); return; } if (ev < 0.5) for (const d of [-3, 3]) T.trait([[x0 + d - 2, MER - 1], [x0 + d + 1, MER - 1]], 4); return; }
    const n = T.hd ? 60 : 24, bord = (z) => Array.from({ length: n + 1 }, (_, k) => { const s = k / n; let b = 0; for (const w of q.notes) if (w.a < 5) b += 2.5 * w.q * Math.exp(-(((s - w.a / 5) / 0.12) ** 2)); const w = 2.6 * (1 - s) ** 0.6 * z; return [x0 + w + b * c + (2 + 3 * q.e) * s * Math.sin((s * 0.9 - p / 8 + j * 0.23) * TOUR) - c * 26 * Math.max(0, s - 0.55) ** 2, MER + 2 - s * h + 5 * Math.max(0, s - 0.8)]; });
    P.push(...bord(-1), ...bord(1).reverse()); T.cacher(P); T.trait(P, mel(6, 9, ev) + 5 * q.e);
  });
  T.cacher(H); T.trait(H, 15); regard(T, C, fete < 0.5 ? 'clos' : caisse > 0.6 ? 'effort' : 'ouverts', { dv: fete < 0.5 ? 1.5 : 0 });
  // la mer, devant elle
  const mer = (x) => MER + (0.6 + 1.3 * kick) * Math.sin((x / 32 + u * 2) * TOUR), M = []; for (let x = T.hd ? -1 : 0; x < (T.hd ? 130 : 128); x++) M.push([x, mer(x)]); T.cacher([...M, [127, 64], [0, 64]]); T.trait(M, 8);
  for (const [y, d] of [[MER + 4, 0]]) for (let j = 0; j < 7; j++) { const x = ((j * 21 + d + u * 42) % 147) - 10; if (T.hd) { T.trait(Array.from({ length: 9 }, (_, i) => [x + i, y + 0.5 * Math.sin((i / 8 + u * 8) * TOUR)]), 4, { e: 0.8 }); T.trait(Array.from({ length: 6 }, (_, i) => [x + 9 + i, y + 3 + 0.4 * Math.sin((i / 5 + u * 8) * TOUR)]), 3.5, { e: 0.7 }); } else T.trait([[x, y], [x + 7, y]], 4); }

  // le bras du kick : il se lève avant, s'abat sur le coup, et le quai tremble
  let leve = 0, tremble = 0; for (const c of K[0]) { const avant = 32 - c.a; if (avant < 2.6) leve = Math.max(leve, 1 - (1 - lisse((2.6 - avant) / 1.7)) - lisse((0.5 - avant) / 0.5)); if (c.a < 0.01) leve = 0; if (c.a < 3) tremble = Math.max(tremble, c.q * Math.sin(Math.min(1, c.a / 1.2) * Math.PI) * Math.exp(-c.a * 0.3)); }
  const saut = (x) => tremble * 3.4 * (0.5 + 0.5 * hasard(x, 1)) * mel(1, 0.45, borne(Math.abs(x - 46) / 70));
  T.fenetre(0, 0, 127, QUAI);
  if (kit && fete > 0.02) {
    const k = borne(leve), M2 = [[24, 48, 24, 48], [23, 36, 20, 33], [32, 27, 22, 19], [42, 36, 28, 8], [45, 57, 37, 5]].map(([a, b, c, d]) => [mel(a, c, k), mel(b, d, k) + (1 - lisse(fete * 1.5)) * 50]), F = souple(M2, T.hd ? 26 : 8), L = F.length - 1;
    const bord = (z) => F.map(([x, y], j) => { const [a, b] = F[Math.max(0, j - 1)], [c, d] = F[Math.min(L, j + 1)], l = Math.hypot(c - a, d - b) || 1, w = 3.6 * (1 - j / L) ** 0.6 * z; return [x - ((d - b) / l) * w, y + ((c - a) / l) * w]; }), B = [...bord(-1), ...bord(1).reverse()];
    T.cacher(B); T.trait(B, 15);
  }
  T.fenetre();
  // le quai, ses maisons, ses gens
  T.cacher([[0, QUAI + 1], [127, QUAI + 1], [127, 64], [0, 64]]); T.trait(T.hd ? [[-1, QUAI], [128, QUAI]] : [[0, QUAI], [127, QUAI]], 9); if (T.hd) { T.trait([[-1, QUAI + 3.4], [128, QUAI + 3.4]], 3.5, { e: 0.75 }); for (let x = 0; x < 134; x += 12) { T.trait([[x + 6, QUAI + 0.8], [x + 6, QUAI + 3.4]], 4, { e: 0.75 }); T.trait([[x, QUAI + 3.4], [x, 64]], 4, { e: 0.75 }); } } else for (let x = 6; x < 128; x += 12) T.trait([[x, QUAI + 2], [x, 63]], 4);
  PORT.forEach(([x, l, m, o], i) => {
    const s = grille(saut(x)), y = QUAI - s, X = x + l - 1, F = [[x, y], [x, y - m], [x + (l - 1) / 2, y - m - o], [X, y - m], [X, y]]; T.cacher(F); T.trait([...F, F[0]], 9);
    if (T.hd) { // une porte, des fenêtres à croisée, une cheminée qui fume
      const mx = (x + X) / 2, a = Math.max(i % 4 === 1 ? 0.55 * (1 - fete) + 0.1 : 0, caisse), v = mel(3.5, 15, a), W = [[mx - 1.8, y - 3.4], ...(l > 7 ? [[mx + 1.8, y - 3.4]] : [])], fen = ([p, q]) => { if (a > 0.15) T.carre(p, q, 1.7, v); else T.trait([[p - 0.8, q - 0.8], [p + 0.8, q - 0.8], [p + 0.8, q + 0.8], [p - 0.8, q + 0.8], [p - 0.8, q - 0.8]], 4, { e: 0.65 }); };
      if (l > 7) { fen(W[0]); fen(W[1]); T.trait([[mx - 0.7, y], [mx - 0.7, y - 1.5], [mx + 0.7, y - 1.5], [mx + 0.7, y]], 6, { e: 0.7 }); } else { fen([mx, y - 3.6]); if (m > 6) fen([mx, y - 6.2]); T.trait([[mx - 0.7, y], [mx - 0.7, y - 1.6], [mx + 0.7, y - 1.6], [mx + 0.7, y]], 6, { e: 0.7 }); }
      const cx = X - (l - 1) * 0.22, cy = y - m - o * 0.44; T.trait([[cx - 0.5, cy + 0.4], [cx - 0.5, cy - 2], [cx + 0.7, cy - 2], [cx + 0.7, cy + 1.2]], 9, { e: 0.75 }); if ((i === 0 || i === 5 || i === 8) && fete < 1) T.trait(Array.from({ length: 16 }, (_, k) => [cx + 0.1 + 0.9 * (k / 15) * Math.sin((k / 9 - u * 4) * TOUR) + k * 0.08, cy - 2.6 - k * 0.42]), 5 * (1 - fete), { e: 0.7 });
      return;
    }
    const allume = Math.max(i % 4 === 1 ? 0.55 * (1 - fete) + 0.1 : 0, caisse); T.trait([[x + 3, y - 3], [x + l - 4, y - 3]], mel(3, 15, allume)); if (m > 5) T.trait([[x + 3, y - 5], [x + l - 4, y - 5]], mel(3, 15, allume));
  });
  if (fete > 0.02) for (let j = 0; j < 7; j++) { let pasF = 0, bond = 0; for (const f of [2, 3, 7]) for (const c of K[f]) { pasF += lisse(c.a / 1.2) * (c.a < 16 ? 1 : 0); if (c.a < 1.2) bond = Math.max(bond, Math.sin((c.a / 1.2) * Math.PI)); } const c = j % 2 ? 1 : -1, x = grille(48 + c * (5 + j * 2) + c * pasF * 1.8), y = Math.round(QUAI - 1 - 2 * bond - saut(x)); if (x < 1 || x > 126) continue; if (T.hd) { const w = 0.9 * Math.sin((pasF * 0.9 + j * 0.3) * TOUR), y1 = QUAI - 0.6 - 2 * bond - saut(x), g = 14 * fete, n = { e: 0.75 }; T.cacher([[x - 1.1, y1], [x - 0.9, y1 - 3.8], [x + 0.9, y1 - 3.8], [x + 1.1, y1]]); T.trait([[x + c * 0.35, y1 - 3.1]], g, { e: 1.35 }); T.trait([[x + c * 0.2, y1 - 2.3], [x, y1 - 1.2]], g, n); T.trait([[x - w * 0.8, y1], [x, y1 - 1.2], [x + w * 0.8, y1]], g, n); T.trait([[x - c * 0.9, y1 - 2.4 - 0.4 * w], [x + c * 0.15, y1 - 2], [x + c * 1, y1 - 2.4 + 0.4 * w]], g, n); continue; } T.trait([[x, y - 2], [x, y]], 13 * fete); }
  // l'éclat du coup, sur la jetée
  for (const c of K[0]) if (c.a < 1.8) { const z = c.a / 1.8; for (let j = 0; j < 6; j++) { const a = mel(-0.21, 0.21, j / 5) * TOUR, d = 4 + 11 * z ** 0.6, v = (d) => [45 + Math.sin(a) * d * 1.3, QUAI - 1 - Math.cos(a) * d * 0.8]; T.trait([v(d), v(d + 3)], 15 * c.q * (1 - z)); } }
}
