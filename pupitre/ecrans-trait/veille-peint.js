// AU REPOS : elle peint son autoportrait, d'un seul trait elle aussi. Elle s'arrête, penche la tête, nous regarde, reprend ; pose
// les deux yeux en dernier. Le portrait lui fait un clin d'œil. Elle efface tout, et recommence.
import { arc, cadre, lisse, mel } from './toile.js';
import { bras, corps, pieuvre, regard } from './poulpe.js';
import { pas, secondes } from './musique.js';

const RIEN = { nom: '' }, B = 192;
export const FICHE = {
  titre: 'AU REPOS', figure: 'la pieuvre peint son autoportrait',
  molettes: [RIEN, RIEN, RIEN, RIEN], donnees: [{ cle: 'place', quoi: 'où elle s’installe, de −1 à 1, au hasard à chaque arrêt (la dalle vieillit moins)', quand: 'au début' }],
  repos: { v: [0, 0, 0, 0], place: 0, t: secondes(100) }, tourne: { t: secondes(157) }, boucle: B,
};
/** La valeur au moment `u`, entre des étapes [moment, valeur] : elle part et arrive doucement. */
const cle = (u, K) => { let i = 1; while (i < K.length - 1 && u > K[i][0]) i++; const [a, p] = K[i - 1], [b, q] = K[i]; return mel(p, q, lisse((u - a) / (b - a))); };

export function dessiner(T, { place = 0 }, t) {
  const u = ((pas(t) / B) % 1 + 1) % 1, dx = Math.round(place * 7), X = 98 + dx, P = { x: X, y: 29, r: 6 };
  // la toile sur son chevalet
  for (const [a, b] of [[[X - 9, 41], [X - 13, 62]], [[X + 9, 41], [X + 13, 62]], [[X, 1], [X, 5]]]) T.trait([a, b], 4);
  T.trait(cadre(X - 16, 5, 33, 36), 6);
  // le portrait : le trait avance par reprises, puis un œil, puis l'autre ; à la fin elle passe la main, de haut en bas
  const avance = cle(u, [[0.05, 0], [0.2, 0.3], [0.27, 0.3], [0.42, 0.68], [0.49, 0.68], [0.6, 1]]), trait = corps(P, bras(P, -1, { sol: 37 }), bras(P, 1, { sol: 37 })), n = Math.floor(avance * (trait.length - 1));
  const efface = cle(u, [[0.9, 5], [0.985, 41]]), reste = trait.slice(0, n + 1).filter(([, y]) => y > efface); if (reste.length > 1) T.trait(reste, 9);
  const oeil = [[X - 2.5, 21], [X + 2.5, 21]]; oeil.forEach(([x, y], i) => {
    if (T.hd) { if (u > [0.65, 0.7][i] && y > efface) { if (u > 0.79 && u < 0.835 && i) T.trait(arc(x, y - 0.5, 1.1, 0.9, 0.29, 0.71), 12, { e: 0.8 }); else T.carre(x, y, 1.2, 12); } return; }
    if (u > [0.65, 0.7][i] && y > efface) { const clin = u > 0.79 && u < 0.835 && i === 1; for (const k of clin ? [-1, 0, 1] : [0]) T.pt(x + k, y, 12); } });
  // elle : le pinceau est long, pour ne pas se cacher la toile
  const peint = (u > 0.05 && u < 0.2) || (u > 0.27 && u < 0.42) || (u > 0.49 && u < 0.6), but = u > 0.88 ? [X + 9 * Math.sin((u - 0.88) * 90), Math.min(40, efface + 2)] : u > 0.63 && u < 0.72 ? oeil[u > 0.68 ? 1 : 0] : trait[n];
  const leve = cle(u, [[0, 0], [0.04, 1], [0.2, 1], [0.22, 0], [0.25, 0], [0.27, 1], [0.42, 1], [0.44, 0], [0.47, 0], [0.49, 1], [0.61, 1], [0.62, 0.6], [0.64, 1], [0.71, 1], [0.74, 0], [0.86, 0], [0.89, 1], [0.985, 1], [1, 0]]);
  const recule = cle(u, [[0.7, 0], [0.75, 1], [0.86, 1], [0.9, 0]]), saute = u > 0.8 && u < 0.86 ? Math.sin(((u - 0.8) / 0.06) * Math.PI) : 0;
  const C = { x: 38 + dx - 5 * recule, y: 45 - 2 * saute, r: 11, rot: cle(u, [[0, 0], [0.03, 0.02], [0.2, 0.02], [0.23, -0.03], [0.26, 0.02], [0.42, 0.02], [0.45, 0.04], [0.48, 0.02], [0.72, 0.02], [0.76, -0.04], [0.8, 0]]) };
  const bout = [mel(C.x + 30, but[0], leve), mel(44, but[1], leve)], l = Math.hypot(bout[0] - (C.x + 22), bout[1] - 40) || 1, L = Math.min(17, l * 0.55), main = [bout[0] - ((bout[0] - C.x - 20) / l) * L, bout[1] + ((40 - bout[1]) / l) * L + 1.5];
  const nous = !peint && !(u > 0.6 && u < 0.98), cligne = [0.03, 0.235, 0.46, 0.77].some((q) => Math.abs(u - q) < 0.006);
  T.trait(arc(C.x - 25, 50, 6, 3, 0, 1, -0.03), 6); for (const [a, b] of [[-28, 50], [-25, 49], [-22, 49]]) T.pt(C.x + a, b, 9);
  pieuvre(T, C, { sol: 61, g: { main: [C.x - 20, 51], coude: 4 }, d: { main, coude: 5 }, humeur: cligne ? 'clos' : saute ? 'surpris' : 'ouverts', du: nous ? 0 : 1.8, dv: nous ? 0 : 1.6, n: 11 });
  T.trait([main, bout], 7); T.pt(bout[0], bout[1], 12);
}
