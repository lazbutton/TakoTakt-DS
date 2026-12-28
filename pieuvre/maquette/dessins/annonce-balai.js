// UNE SECONDE OU DEUX, quand on vide une mesure, une piste : elle passe le balai. Les notes roulent devant, rien ne reste derrière.
import { arc, bezier, borne, grille, hasard, lisse, mel } from './toile.js';
import { fin, petitADroite } from './lettres.js';
import { bras, corps, regard, souple } from './poulpe.js';
import { pas, secondes } from './musique.js';
import { fluide } from './chat.js';

const RIEN = { nom: '' }, BOUCLE = 24, SOL = 61;
export const FICHE = {
  titre: 'MOMENT · CLEAR', figure: 'la pieuvre balaie les notes', molettes: [RIEN, RIEN, RIEN, RIEN],
  donnees: [{ cle: 'quoi', quoi: 'ce qu’on a vidé', quand: 'quand on vide' }, { cle: 'depuis', quoi: 'l’instant où on l’a fait, en secondes', quand: 'avec lui' }],
  repos: { v: [0, 0, 0, 0], quoi: 'BAR 2', t: secondes(12.8) }, tourne: { quoi: 'DRUMS', t: secondes(3.2) }, boucle: BOUCLE,
};
/** Une note : un petit trait couché, ou sa boule et sa queue, qu'on voit rouler. */
function note(T, x, y, a, n) { const c = Math.cos(a), s = Math.sin(a), P = (l) => l.map(([u, v]) => [x + u * c - v * s, y + u * s + v * c]); if (T.hd) { const E = P(arc(0, 0, 1.35, 1, 0, 1, -0.06)); T.trait(E, n); T.trait(P([[-0.7, 0.2], [0.7, -0.2]]), n, { e: 1.9 }); T.trait(P([[1.25, -0.4], [1.25, -7.4], ...bezier([1.25, -7.4], [1.5, -5.6], [4.6, -5.4], [3.4, -2.8], 10)]), n); return; } T.trait([[x, y]], n, { e: 2.8 }); T.trait(P([[1.4, 0], [1.4, -7], [4, -5]]), n); }
export function dessiner(T, { quoi, depuis = 0 }, t) {
  const p = ((pas(t - depuis) % BOUCLE) + BOUCLE) % BOUCLE, coup = p / 2, n = Math.floor(coup), f = coup - n; // un coup de balai par croche
  const file = lisse(borne((p - 19) / 5)), avance = (n + lisse(f * 1.6)) * 7.6, x = -14 + avance + file * 30, va = mel(-5, 8, lisse(f * 1.6)) * (1 - lisse((f - 0.62) / 0.38)) - 5 * lisse((f - 0.62) / 0.38);
  T.trait([[0, SOL + 1], [127, SOL + 1]], 5);
  const bx = x + 27 + va, tete = [bx, SOL - 7];
  // les notes : posées à leur place, puis poussées dès que le balai les touche ; elles sautent à chaque coup
  for (let i = 0; i < 9; i++) {
    const x0 = 20 + i * 12 + Math.round(hasard(i, 3) * 3), tas = bx + 9 + ((8 - i) % 4) * 8, pousse = tas > x0, X = Math.max(x0, tas), saut = pousse ? Math.abs(Math.sin(borne(f * 1.4) * Math.PI)) * (2 + 7 * hasard(i, n)) : 0;
    let r = 0; if (T.hd && pousse) for (let j = i + 4; j < 9; j += 4) if (tas > 20 + j * 12 + Math.round(hasard(j, 3) * 3)) r++; // le tas : une note déjà là, on se pose dessus
    if (X < 134) note(T, grille(X) + r * 3.5, SOL - 1 - grille(saut) - r * 5, pousse ? (hasard(i, n + 3) - 0.5) * (saut ? 1.1 : 0) : 0, pousse ? 12 : 7);
  }
  // le balai : le manche, puis la paille qui traîne derrière
  const main = [x + 13, SOL - 18], haut = [x + 6, SOL - 34 + 0.3 * va], traine = va < 0 ? -3 : -4;
  const C = { x, y: SOL - 11, r: 7.6, rot: 0.025 + 0.02 * (va / 8) };
  T.trait([haut, tete], 9);
  const paille = [[bx - 3, SOL - 7], [bx + 3, SOL - 7], ...bezier([bx + 3, SOL - 7], [bx + 4, SOL - 4], [bx + 6 + traine * 0.3, SOL - 2], [bx + 6 + traine * 0.5, SOL]), [bx - 6 + traine, SOL], [bx - 3, SOL - 7]]; T.cacher(paille); T.trait(paille, 11);
  T.trait([[bx - 1, SOL - 5], [bx - 2 + traine * 0.7, SOL - 1]], 7); T.trait([[bx + 1.6, SOL - 5], [bx + 2 + traine * 0.6, SOL - 1]], 7);
  // elle, penchée dessus, deux bras au manche
  const h1 = [mel(haut[0], tete[0], 0.32), mel(haut[1], tete[1], 0.32)], h2 = [mel(haut[0], tete[0], 0.58), mel(haut[1], tete[1], 0.58)], pied = 1.5 * Math.sin(p * Math.PI / 2);
  T.trait(corps(C, bras(C, -1, { sol: SOL, pied }), [...bras(C, 1, { sol: SOL, pied: -pied, main: h2, coude: 2 })]), 15);
  T.trait(T.hd ? fluide([[C.x + 3, C.y + 0.5], [C.x + 6, C.y + 5], [C.x + 9, C.y - 2], h1]) : souple([[C.x + 7, C.y + 2], [C.x + 9, C.y - 4], h1]), 15); regard(T, C, 'ouverts', { du: 2, dv: -2 });
  // un peu de poussière derrière le coup
  if (f > 0.15 && f < 0.6) for (const [a, b] of [[-9, 0], [-12, 3], [-15, 1]]) T.pt(bx + a, SOL - 1 - b, 9);
  fin(T, 3, 3, 'CLEAR', 4, 15); petitADroite(T, 124, 15, quoi, 8);
}
