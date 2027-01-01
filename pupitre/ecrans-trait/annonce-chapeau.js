// UNE ANNONCE, quand l'app propose des idées : la pieuvre sort d'un chapeau de magicien, une note au bout du bras.
import { arc, bezier, borne, grille, lisse, mel } from './toile.js';
import { fin, petit } from './lettres.js';
import { corps, regard, souple, tete } from './poulpe.js';
import { pas, secondes } from './musique.js';

const RIEN = { nom: '' }, X = 95, Y = 47;
export const FICHE = {
  titre: 'MOMENT · IDEAS', figure: 'la pieuvre tire une idée d’un chapeau',
  molettes: [RIEN, RIEN, RIEN, RIEN],
  donnees: [{ cle: 'piste', quoi: 'la piste pour laquelle on demande une idée', quand: 'au début' }, { cle: 't', quoi: 'l’âge de l’annonce', quand: 'à chaque image' }],
  repos: { v: [0, 0, 0, 0], piste: 'BASS', t: secondes(8.6) }, tourne: { piste: 'MELODY', t: secondes(3.5) }, boucle: 16,
};
export function dessiner(T, { piste }, t) {
  const p = pas(t) % 16, u = borne((p - 3) / 1.6), sort = (p < 3 ? 0 : 1 - (1 - u) ** 2 * (1 - 2.6 * u)) * (1 - lisse((p - 14.2) / 1.6)), leve = lisse((p - 4) / 1.5) * (1 - lisse((p - 13.6) / 1.2));
  const remue = p < 3.4 ? 1.6 * Math.sin(p * 5) * lisse(p) : 0, x = X + remue, C = { x, y: mel(76, 45, sort), r: 10, rot: 0.012 * Math.sin(p * Math.PI / 4) };
  // le bord de derrière, elle, puis le devant du chapeau, qui la cache
  T.trait(arc(x, Y, 27, 5, 0.75, 1.25), 7);
  const main = [mel(x + 13, 119, leve), mel(Y, 19, leve)], g = souple([[C.x - 2.7, C.y], [C.x - 5, C.y + 3.5], [C.x - 12, C.y + 1], [C.x - 19, Math.min(Y + 6, C.y - 1)], [C.x - 22, C.y + 7]]), d = souple([[C.x + 2.7, C.y], [C.x + 5, C.y + 3.5], [C.x + 12, C.y + 2], [mel(C.x + 14, 116, leve), mel(C.y + 2, 37, leve)], main]);
  if (sort > 0.03) { T.cacher(tete(C)); T.trait(corps(C, g, d), 15); regard(T, C, leve > 0.8 ? 'ouverts' : 'surpris', { du: 1.6 * leve, dv: leve }); }
  T.cacher([...arc(x, Y, 27, 5, 0.75, 0.25), [x + 27, 80], [x - 27, 80]]);
  T.trait(arc(x, Y, 27, 5, 0.75, 0.25), 9); T.trait([[x - 17, Y + 4], [x - 15, 64]], 9); T.trait([[x + 17, Y + 4], [x + 15, 64]], 9); T.trait(arc(x, Y + 7, 16.5, 4.5, 0.75, 0.25), 6);
  // l'idée : une note, qui rayonne sur le temps
  if (leve > 0.05) {
    const [a, b] = main, X0 = grille(a), Y0 = grille(b - 3), bat = Math.exp(-(p % 4) * 0.7);
    if (T.hd) { T.trait(arc(X0 - 2, Y0, 2.6, 1.9, 0, 1, -0.06), 15); T.trait([[X0 + 0.5, Y0 - 0.9], [X0 + 0.5, Y0 - 9], ...bezier([X0 + 0.5, Y0 - 9], [X0 + 0.8, Y0 - 6.5], [X0 + 4.6, Y0 - 6.4], [X0 + 3.4, Y0 - 2.8])], 15); } else { T.trait(arc(X0 - 2, Y0, 2.4, 2), 15); T.trait([[X0, Y0], [X0, Y0 - 9], [X0 + 4, Y0 - 6]], 15); }
    if (leve > 0.95) for (const q of [-0.3, -0.18, -0.05]) { const s = Math.sin(q * 6.283), c = -Math.cos(q * 6.283), e = 8 + 2 * (1 - bat); T.trait([[X0 - 2 + s * e, Y0 - 4 + c * e], [X0 - 2 + s * (e + 3), Y0 - 4 + c * (e + 3)]], 5 + 10 * bat); }
  }
  fin(T, 3, 20, 'IDEAS', 4, 15); petit(T, 4, 43, piste, 8);
}
