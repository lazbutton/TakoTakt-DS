// UNE SECONDE OU DEUX, quand on ajoute une piste : un bras de plus lui pousse, comme une tige, et elle le regarde grandir.
import { borne, lisse, mel, sur, TOUR } from './toile.js';
import { fin, petit } from './lettres.js';
import { regard, souple, tete } from './poulpe.js';
import { pas, secondes } from './musique.js';
import { fluide } from './chat.js';

const RIEN = { nom: '' }, BOUCLE = 16;
export const FICHE = {
  titre: 'MOMENT · NEW TRACK', figure: 'un bras de plus lui pousse', molettes: [RIEN, RIEN, RIEN, RIEN],
  donnees: [{ cle: 'rang', quoi: 'la place de la piste ajoutée, de 1 à 8', quand: 'quand on l’ajoute' }, { cle: 'depuis', quoi: 'l’instant où on l’a ajoutée, en secondes', quand: 'avec lui' }],
  repos: { v: [0, 0, 0, 0], rang: 6, t: secondes(7) }, tourne: { rang: 2, t: secondes(3) }, boucle: BOUCLE,
};
const C0 = { x: 36, y: 47, r: 10 };
/** Où monte chacun des huit bras, compté depuis son cou : son coude, puis sa main. Le premier rang est tout près de la tête. */
const COUDES = [[14.5, -6], [20, -6], [23, -1], [21, 5]], MAINS = [[13, -43], [24, -37], [31, -23], [32, -7]], ORDRE = [2, 5, 1, 6, 3, 4, 0, 7];
const monte = (C, i, p, courbe) => { const c = i < 4 ? -1 : 1, q = i < 4 ? 3 - i : i - 4, [a, b] = COUDES[q], [m, n] = MAINS[q], u = 1.3 * Math.sin((p / 16 + i * 0.21) * TOUR), v = 1.3 * Math.cos((p / 16 + i * 0.13) * TOUR); return courbe([...(courbe === fluide ? [[C.x + c * 2.8, C.y + q * 1.3], [C.x + c * (6 + q * 1.6), C.y + 2 + q * 2]] : [[C.x + c * 2.7, C.y], [C.x + c * (7 + q), C.y + 6 - q * 0.6]]), [C.x + c * a, C.y + b], [C.x + c * (m + a) * 0.54, C.y + (b + n) * 0.52], [C.x + c * m + u, C.y + n + v]]); };
export function dessiner(T, { rang, depuis = 0 }, t) {
  const p = ((pas(t - depuis) % BOUCLE) + BOUCLE) % BOUCLE, pousse = lisse((p - 0.5) / 4), neuf = ORDRE[rang - 1], vers = neuf < 4 ? -1 : 1;
  const C = { ...C0, y: C0.y + 1.5 * Math.sin(borne((p - 0.5) / 4) * Math.PI), rot: 0.012 * vers * pousse, ey: 1 - 0.05 * Math.sin(borne(p / 2) * Math.PI) };
  const B = Array.from({ length: 8 }, (_, i) => monte(C, i, p, T.hd ? fluide : souple));
  T.trait([[2, 63], [72, 63]], 5);
  T.trait(souple([[C.x - 2.7, C.y], [C.x - 4, 57], [C.x - 7, 62], [C.x - 11, 61]]), 15); T.trait(souple([[C.x + 2.7, C.y], [C.x + 4, 57], [C.x + 7, 62], [C.x + 11, 61]]), 15);
  ORDRE.slice(0, rang - 1).forEach((i) => T.trait(B[i], 9));
  T.cacher(tete(C)); T.trait(tete(C), 15);
  // le neuf : il pousse du bout, un bourgeon à sa pointe, qui s'ouvre
  const P = B[neuf], n = Math.max(2, Math.round(P.length * pousse)), [x, y] = P[n - 1]; T.trait(P.slice(0, n), 15);
  if (pousse < 1) T.trait([[x, y]], 15, { e: 3 });
  else { const e = borne((p - 4.5) / 1.5), l = mel(2, 4, e) * (p > 9 ? 1 - borne((p - 9) / 2) : 1); if (l > 0.5) for (const a of [0, 0.2, 0.4, 0.6, 0.8]) T.trait([sur(x, y, 3 + e, a), sur(x, y, 3 + e + l, a)], 15 * (p > 9 ? 1 - borne((p - 9) / 2) : 1)); }
  regard(T, C, 'ouverts', { du: 2.6 * vers * pousse, dv: mel(-2, 2.5, pousse) });
  fin(T, 79, 9, 'NEW', 3, 15); fin(T, 79, 27, 'TRACK', 3, 15); petit(T, 80, 46, `${rang} OF 8`, 8);
}
