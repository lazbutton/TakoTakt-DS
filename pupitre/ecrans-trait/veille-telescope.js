// AU REPOS : minuscule sur sa colline, sous un grand ciel. Elle cherche dans sa lunette ; une étoile cligne deux fois. Elle répond
// avec sa lanterne, l'étoile aussi, une fois de plus ; elle lève tous les bras, et le ciel entier lui répond.
import { arc, borne, cadre, grille, hasard, lisse, mel } from './toile.js';
import { pieuvre } from './poulpe.js';
import { pas, secondes } from './musique.js';

const RIEN = { nom: '' }, B = 224;
export const FICHE = {
  titre: 'AU REPOS', figure: 'la pieuvre et une étoile se répondent',
  molettes: [RIEN, RIEN, RIEN, RIEN], donnees: [{ cle: 'place', quoi: 'où est sa colline, de −1 à 1, au hasard à chaque arrêt', quand: 'au début' }],
  repos: { v: [0, 0, 0, 0], place: 0, t: secondes(109.2) }, tourne: { t: secondes(166.3) }, boucle: B,
};
const cle = (u, K) => { let i = 1; while (i < K.length - 1 && u > K[i][0]) i++; const [a, p] = K[i - 1], [b, q] = K[i]; return mel(p, q, lisse((u - a) / (b - a))); };
/** Des éclats aux moments `L` : vif, puis il s'éteint en deux pas. */
const eclat = (p, L) => L.reduce((m, a) => (p >= a && p < a + 3 ? Math.max(m, 1 - (p - a) / 3) : m), 0);
/** En haute définition, la branche d'une étoile : vive au cœur, elle s'éteint et s'affine vers le bout. */
const branche = (T, [x, y], [u, v], n, e) => { for (const [k, g] of [[1, 0.32], [0.72, 0.52], [0.46, 0.76], [0.24, 1]]) T.trait([[x, y], [x + u * k, y + v * k]], n * g, { e }); };

export function dessiner(T, { place = 0 }, t) {
  const p = ((pas(t) % B) + B) % B, dx = Math.round(place * 14), X = 36 + dx, E = [104 + dx, 15];
  // le ciel ; l'étoile qui parle ; à la fin, toutes
  const tout = eclat(p, [166, 172, 178]);
  for (let i = 0; i < 34; i++) {
    const x = grille(3 + ((i * 0.618034 + 0.13) % 1) * 122), y = grille(2 + hasard(i, 5) * 40); if (Math.hypot(x - E[0], y - E[1]) < 9 || (y > 20 && Math.abs(x - X - 6) < 26)) continue;
    const n = mel(3, 7, hasard(i, 2)) * (0.8 + 0.2 * Math.sin((p / B) * 2 * Math.PI * (3 + (i % 4)) + i)), g = Math.max(n, 15 * tout * mel(0.5, 1, hasard(i, 8)));
    if (T.hd) { T.trait([[x, y]], g, { e: 1 + 0.5 * hasard(i, 8) }); if (i % 2 && tout > 0.05) for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) branche(T, [x, y], [u * 2.4 * tout, v * 2.4 * tout], g * 0.9, 0.7); continue; }
    T.pt(x, y, g); if (tout > 0.35 && i % 2) for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) T.pt(x + u, y + v, g * 0.5);
  }
  const parle = Math.max(eclat(p, [56, 61, 104, 109, 114]), tout), l = 1 + 4 * parle; T.pt(...E, Math.max(8, 15 * parle)); T.pt(...E, 9);
  if (parle > 0.05 && T.hd) { for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) branche(T, E, [u * (3 + l), v * (3 + l)], 15 * parle, 1); for (const [u, v] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) branche(T, E, [u * l * 0.45, v * l * 0.45], 10 * parle, 0.8); }
  else if (parle > 0.05) for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) T.trait([[E[0] + u * 2, E[1] + v * 2], [E[0] + u * (2 + l), E[1] + v * (2 + l)]], 14 * parle);
  // la colline, un petit arbre au loin
  T.trait(arc(X + 6, 92, 86, 36, -0.25, 0.25), 5);
  // la lunette : elle balaie le ciel, puis s'arrête sur l'étoile
  const a = cle(p, [[0, -0.62], [10, -0.62], [18, -1.05], [26, -1.05], [36, -0.25], [42, -0.25], [48, -0.42], [200, -0.42], [214, -0.62]]), P = [X + 17, 41], u = [Math.cos(a), Math.sin(a)], tube = (s, w) => [P[0] + u[0] * s - u[1] * w, P[1] + u[1] * s + u[0] * w];
  for (const x of [-4, 0, 4]) T.trait([P, [P[0] + x, 56]], 6);
  const boite = [tube(-6, -1.5), tube(3, -1.5), tube(3, -2.5), tube(12, -2.5), tube(12, 2.5), tube(3, 2.5), tube(3, 1.5), tube(-6, 1.5), tube(-6, -1.5)]; T.cacher(boite); T.trait(boite, 9);
  // elle : l'œil à la lunette, puis dehors, une lanterne au bout du bras
  const colle = cle(p, [[0, 1], [64, 1], [68, 0], [198, 0], [206, 1]]), joie = cle(p, [[160, 0], [165, 1], [184, 1], [190, 0]]), oeil = tube(-6, 0), saut = p > 164 && p < 182 ? Math.abs(Math.sin(((p - 164) / 6) * Math.PI)) * 3 : 0;
  const leve = cle(p, [[72, 0], [77, 1], [92, 1], [97, 0.4], [122, 0.4], [127, 1], [148, 1], [154, 0.4], [160, 1], [184, 1], [192, 0]]), lampe = Math.max(eclat(p, [80, 85, 130, 135, 140, 145]), tout);
  const C = { x: mel(X - 3, X + 1 + (oeil[0] - P[0] + 5) * 0.5, colle), y: 47 - saut, r: 6, rot: mel(0, 0.03, colle) }, G = [C.x - mel(9, 11, leve), mel(53, 32, leve) - saut * 0.6], D = joie > 0 ? { main: [C.x + 11, mel(53, 34, joie) - saut], coude: 2 } : {};
  const clin = [30, 70, 94, 119, 156, 194].some((q) => Math.abs(p - q) < 0.6);
  pieuvre(T, C, { sol: 56 - saut * 0.6, g: { main: G, coude: 2 }, d: D, humeur: clin ? 'clos' : 'ouverts', du: colle > 0.5 ? 2 : p > 98 ? 2 : 0.6, dv: colle > 0.5 ? 0 : 2.6, n: 12, cache: true });
  const L = [grille(G[0]), grille(G[1])]; if (leve > 0.05 && T.hd) { // la lanterne, posée au bout du bras : son anse, sa flamme, sa lumière
    const [x, y] = L, n = mel(7, 15, lampe), V = cadre(x - 1.5, y - 5, 4, 5, 0.9); T.cacher(V); T.trait(V, n); T.trait(arc(x, y - 5, 1.1, 1.3, -0.25, 0.25), 7, { e: 0.8 });
    if (lampe > 0.05) { T.trait([[x, y - 2.2], [x, y - 3.2]], 15 * lampe, { e: 1.5 }); for (let i = 0; i < 7; i++) { const w = (i / 6 - 0.5) * 0.72 * 2 * Math.PI; T.trait([[x + Math.sin(w) * 4.6, y - 3 - Math.cos(w) * 4.6], [x + Math.sin(w) * (4.8 + 2 * lampe), y - 3 - Math.cos(w) * (4.8 + 2 * lampe)]], 13 * lampe); } }
  } else if (leve > 0.05) { const c = cadre(L[0] - 1, L[1] - 5, 3, 4); T.trait(c, mel(7, 15, lampe)); T.pt(L[0], L[1] - 6, 7); if (lampe > 0.05) { T.pt(L[0], L[1] - 4, 15 * lampe); for (const [x, y] of [[-4, -4], [4, -4], [-3, -7], [3, -7], [0, -9]]) T.pt(L[0] + x, L[1] + y, 13 * lampe); } }
}
