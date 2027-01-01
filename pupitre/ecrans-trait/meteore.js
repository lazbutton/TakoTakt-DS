// LA SCÈNE DROP : une météorite traverse tout le ciel et tombe au deuxième kick. Le sol encaisse : une vague en part des
// deux côtés, et les lettres, posées dessus, sautent quand elle passe. Puis elle fume dans son cratère, et le sol bat.
import { arc, borne, grille, hasard, lisse, mel, sur } from './toile.js';
import { court, fin, largeurFin } from './lettres.js';
import { pas, secondes } from './musique.js';

const RIEN = { nom: '' };
export const FICHE = {
  titre: 'SCENE · DROP', figure: 'une météorite',
  molettes: [RIEN, RIEN, RIEN, RIEN],
  donnees: [
    { cle: 'nom', quoi: 'le nom de la scène qui commence, neuf lettres au plus', quand: 'quand elle change' },
    { cle: 't', quoi: 'la position, 0 au premier temps de la scène (la chute, puis les kicks)', quand: 'message position' },
  ],
  repos: { v: [0, 0, 0, 0], nom: 'DROP', t: secondes(7.4) }, tourne: { t: secondes(2.5) }, boucle: 32,
};
const SOL = 55, CX = 101, COUP = 4, DE = [44, -4], A = [CX, 53];
const ROC = [[0, 8.4], [0.14, 6.6], [0.28, 8], [0.41, 6.8], [0.54, 8.8], [0.7, 6.2], [0.85, 8]];

/** De combien le sol monte (négatif : vers le haut) en x : la vague du choc, puis un frisson à chaque kick. */
function sol(x, p, fin = false) {
  const d = Math.abs(x - CX); let y = 0;
  for (let k = COUP; k <= p && k < 32; k += 4) { const age = p - k, r = 7 + age * 13, f = k === COUP ? 11 * lisse(age / 0.9) : 2.6; if (age < 9) y -= f * Math.exp(-age * 0.17) * Math.exp(-(((d - r) / 7) ** 2)); }
  if (p >= COUP) { const o = lisse((p - COUP) / 0.5), c = fin ? 5.4 * Math.exp(-((d / 8.2) ** 2.6)) - 2.7 * Math.exp(-(((d - 13) / 3.4) ** 2)) : d < 11 ? 5 * Math.cos((d / 11) * Math.PI / 2) : -2.6 * Math.exp(-(((d - 13) / 2.6) ** 2)); y += o * c; }
  return SOL + y;
}
export function dessiner(T, { nom }, t) {
  nom = court(nom, 9);
  const p = ((pas(t) % 32) + 32) % 32, chute = p < COUP, k = borne(p / COUP) ** 1.25, age = p - COUP, x = grille(mel(DE[0], A[0], k)), y = grille(mel(DE[1], A[1], k));
  // les étoiles
  for (let i = 0; i < 15; i++) { const sx = grille(hasard(i, 1) * 124) + 2, sy = grille(hasard(i, 2) * 30) + 1; if (!T.hd || Math.abs(sx - sy - 48) > 14) T.pt(sx, sy, 4 + 4 * hasard(i, Math.floor(p / 2))); }
  // la traînée : cinq traits, dans l'axe de la chute ; après le choc ils s'éteignent dans le ciel
  [-6, -3, 0, 3, 6].forEach((e, i) => {
    const fin = [40, 62, 84, 58, 36][i], debut = [12, 9, 10, 9, 12][i] + (chute ? 0 : 3 + age * 9), n = [7, 10, 15, 10, 7][i];
    if (debut < fin - (T.hd ? 3 : 0)) T.trait([[x + e - debut * 0.71, y - e - debut * 0.71].map((q) => grille(q)), [x + e - fin * 0.71, y - e - fin * 0.71].map((q) => grille(q))], (u) => mel(n, 3, u));
  });
  // le sol
  const S = []; for (let q = T.hd ? -1 : 0; q <= (T.hd ? 129 : 127); q += 0.5) S.push([q, sol(q, p, T.hd)]); T.trait(S, 15);
  // le roc : il tourne en tombant, puis reste planté ; le sol passe devant lui
  const r = ROC.map(([a, d]) => sur(x, y, d, a + (chute ? k * 0.5 : 0.5))); r.push(r[0]);
  if (T.hd) {
    // le roc entier, et trois creux ; planté, c'est la terre qui le cache
    const a0 = chute ? k * 0.5 : 0.5, yr = chute ? y : y - 0.6, Q = (a, d) => sur(x, yr, d, a + a0), P = ROC.map(([a, d]) => Q(a, d)); P.push(P[0]); T.cacher(P); T.trait(P, 15);
    for (const [a, d, z] of [[0.52, 3.4, 1.7], [0.16, 4, 1.1], [0.84, 4.3, 0.75]]) T.trait(arc(...Q(a, d), z, z, 0.05, 0.8), 8, { e: 0.9 });
    if (!chute) { T.cacher([...S, [129, 70], [-1, 70]]); T.trait(S, 15); }
  } else {
  T.cacher(r.map(([a, b]) => [a, chute ? b : Math.min(b, sol(a, p) - 1)]));
  if (chute) T.trait(r, 15); else for (let i = 1; i < r.length; i++) { const M = []; for (let j = 0; j <= 8; j++) { const q = [mel(r[i - 1][0], r[i][0], j / 8), mel(r[i - 1][1], r[i][1], j / 8)]; if (q[1] < sol(q[0], p) - 1.6) M.push(q); } if (M.length) T.trait(M, 15); }
  }
  if (!chute) {
    // l'éclat du choc, les pierres qui sautent, puis la fumée
    if (age < 2.4) for (let i = 0; i < 9; i++) { const a = mel(-0.16, 0.16, i / 8), d = 11 + age * 11; if (!T.hd || a > -0.06) T.trait([sur(CX, SOL, d, a), sur(CX, SOL, d + 9 * (1 - age / 2.4) + 1, a)], 15 * (1 - age / 2.6)); }
    for (let i = 0; i < 11; i++) { const vx = (hasard(i, 7) - 0.5) * 9, vy = 9 + hasard(i, 8) * 8, X = CX + vx * age * 0.9 + Math.sign(vx) * 9, Y = SOL - 3 - vy * age + 2.6 * age * age; if (Y < SOL - 3 && T.hd) { const z = i % 3 ? 0.55 : 1.05, P = [0, 0.3, 0.66, 1].map((q) => sur(X, Y, z * (q === 0.3 ? 1.35 : 1), q + age * 0.25 + i)); T.trait(P, 13, { e: 0.85 }); } else if (Y < SOL - 3) { T.pt(X, Y, 13); if (i % 3 === 0) T.pt(X + 1, Y, 13); } }
    const f = lisse((age - 5) / 5); if (f > 0) for (const [dx, h, n] of [[-4, 17, 9], [3, 29, 11]]) T.trait(Array.from({ length: 24 }, (_, i) => { const w = i / 23; return [CX + dx + Math.sin(w * 7 - p * 0.55 + dx) * 2.4 * w, SOL - 13 - w * h * f]; }), (u) => mel(n, 3, u));
  }
  // le nom, debout sur le sol : chaque lettre suit la vague
  const R = [5, 4, 3, 2].find((q) => largeurFin(nom, q) <= (nom.length > 4 ? 60 : 66)) ?? 2; let X = 3;
  for (const c of nom) { const L = largeurFin(c, R), m = X + L / 2; let h = 0; if (p >= COUP) { const ici = COUP + (Math.abs(m - CX) - 7) / 13, w = p - ici; h = w > 0 && w < 3.4 ? 4.4 * w * (3.4 - w) * 0.9 : 0; for (let q = X - 2; q <= X + L + 1; q += 2) h = Math.max(h, SOL - sol(q, p, T.hd)); } fin(T, X, grille(SOL - 3 - 4 * R - h), c, R, 15); X += L + (R <= 2 ? 2 : R <= 5 ? 3 : 4); }
}
