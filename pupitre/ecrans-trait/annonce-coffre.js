// UNE SECONDE OU DEUX, quand le morceau est enregistré : le coffre se ferme, elle saute dessus, et n'en bouge plus.
import { bezier, borne, grille, lisse, mel } from './toile.js';
import { fin, petit } from './lettres.js';
import { corps, onde, regard, souple } from './poulpe.js';
import { pas, secondes } from './musique.js';

const RIEN = { nom: '' }, BOUCLE = 24, X = 96, SOL = 61;
export const FICHE = {
  titre: 'MOMENT · SAVED', figure: 'la pieuvre assise sur un coffre', molettes: [RIEN, RIEN, RIEN, RIEN],
  donnees: [{ cle: 'nom', quoi: 'le nom du morceau enregistré', quand: 'à chaque enregistrement' }, { cle: 'depuis', quoi: 'l’instant où il l’a été, en secondes', quand: 'avec lui' }],
  repos: { v: [0, 0, 0, 0], nom: 'OCTOPUS', t: secondes(12) }, tourne: { nom: 'NIGHT BUS', t: secondes(2.2) }, boucle: BOUCLE,
};
export function dessiner(T, { nom, depuis = 0 }, t) {
  const p = ((pas(t - depuis) % BOUCLE) + BOUCLE) % BOUCLE, ferme = borne((p - 0.6) / 1.4) ** 2, saute = borne((p - 1.6) / 2.4), choc = p > 4 ? Math.exp(-(p - 4) * 1.1) * Math.cos((p - 4) * 2.6) : 0, L = 25;
  const Y = SOL - 17, dy = grille(Math.max(0, choc) * 1.4);
  T.trait([[63, SOL + 1], [127, SOL + 1]], 5);
  // le coffre : la caisse, ses ferrures, la serrure
  T.trait([[X - L, Y], [X - L, SOL], [X + L, SOL], [X + L, Y], [X - L, Y]], 10); for (const c of [-1, 1]) T.trait([[X + c * 17, Y], [X + c * 17, SOL]], 5);
  T.cacher([[X - 4, Y - 1], [X + 4, Y - 1], [X + 4, Y + 7], [X - 4, Y + 7]]); T.trait([[X - 4, Y], [X - 4, Y + 6], [X + 4, Y + 6], [X + 4, Y]], 12); T.pt(X, Y + 2, 15); T.pt(X, Y + 3, 15);
  // le couvercle : bombé ; ouvert, il se dresse, et ce qu'on range brille dedans
  const o = 1 - ferme, h = mel(9, 17, o) - dy, haut = (u) => Y - h * (1 - Math.abs(u) ** 4 * 0.55);
  const dome = [[X - L, Y], ...bezier([X - L, Y], [X - L, Y - h * 1.05], [X - L + 5, Y - h], [X - L + 9, Y - h]), ...bezier([X + L - 9, Y - h], [X + L - 5, Y - h], [X + L, Y - h * 1.05], [X + L, Y])];
  if (o < 0.6) { T.trait(dome, 10); if (o < 0.1) for (const c of [-1, 1]) T.trait([[X + c * 17, Y], [X + c * 17, haut(0) + 1]], 5); }
  else { T.trait([[X - L, Y], [X - L + 3, Y - 12], [X + L - 3, Y - 12], [X + L, Y]], 10); for (const [a, l] of [[-9, 4], [-3, 7], [3, 7], [9, 4]]) T.trait([[X + a, Y - 3], [X + a * 1.3, Y - 3 - l]], 15); }
  // elle tombe du haut de l'écran, s'écrase un peu, puis s'assied : deux bras pendent, deux autres se posent
  if (saute > 0) {
    const assise = Y - 9 + dy, vol = 1 - saute, e = borne(1 - Math.abs(choc)), C = { x: X, y: mel(-16, assise - 1, saute ** 1.6), r: 10, ey: 1 - 0.16 * choc, ex: 1 + 0.14 * choc }, bal = 1.4 * Math.sin((p / 4) * Math.PI) * borne((p - 6) / 2), l = mel(1.4, 3, vol);
    const cote = (c) => [...souple([[C.x + c * 2.8, C.y], [C.x + c * 4.5, C.y + 0.5 + l * 0.1], [C.x + c * 7 + bal * 0.3, C.y + 3 + l], [C.x + c * 6 + bal, C.y + 7 + l + vol * 6]])], cale = (c) => onde([[C.x + c * 6.6, C.y + 3], [C.x + c * 10, C.y - 4 - vol * 8], [C.x + c * 14, C.y + 0.5 - vol * 14], [C.x + c * 18, C.y - 2.5 - vol * 18]]);
    if (T.hd) { // chaque bras d'un seul trait : il pend devant le couvercle, remonte, et se pose à côté d'elle
      const un = (c) => onde([[C.x + c * 2.8, C.y], [C.x + c * 5.4 + bal * 0.8, C.y + 9 + vol * 7], [C.x + c * 8.6, C.y - 3.5 - vol * 4], [C.x + c * 13, C.y + 1.6 - vol * 11], [C.x + c * 17.5, C.y - 2 - vol * 16]], 14), G = un(-1), D = un(1);
      T.cacher([[C.x - 9, C.y - 3], [C.x + 9, C.y - 3], [C.x + 9, C.y + 4], [C.x - 9, C.y + 4]]); T.cacher([...G.slice(0, 15), ...D.slice(0, 15).reverse()]); for (const Q of [G, D]) T.cacher(Q.slice(4, 26)); T.trait(corps(C, G, D), 15);
    } else { const G = cote(-1), D = cote(1); T.cacher([...G, ...D.slice().reverse()]); T.trait(corps(C, G, D), 15); for (const c of [-1, 1]) T.trait(cale(c), 15); }
    regard(T, C, p < 4 ? 'surpris' : p > 7 && p < 14 ? 'clos' : 'ouverts', { dv: p < 4 ? -2 : 0 });
    if (p > 4 && p < 5.6) { const q = (p - 4) / 1.6; for (const c of [-1, 1]) for (const v of [0, 5]) T.trait([[X + c * (L + 2 + 2 * q), Y - 4 - v], [X + c * (L + 5 + 2 * q), Y - 5 - v * 1.5]], 15 * (1 - q)); }
  }
  fin(T, 3, 20, 'SAVED', 4, 15); petit(T, 4, 43, nom, 8);
}
