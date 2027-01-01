// UNE SECONDE OU DEUX, quand c'est fini et réussi : elle applaudit de ses huit bras, paire après paire.
import { lisse, TOUR } from './toile.js';
import { fin, petit } from './lettres.js';
import { corps, regard, souple, tete } from './poulpe.js';
import { pas, secondes } from './musique.js';
import { fluide } from './chat.js';

const RIEN = { nom: '' }, X = 95, Y = 47;
export const FICHE = {
  titre: 'MOMENT · DONE', figure: 'la pieuvre applaudit de tous ses bras', molettes: [RIEN, RIEN, RIEN, RIEN],
  donnees: [{ cle: 'quoi', quoi: 'ce qui est fini : l’export, l’import, l’envoi', quand: 'à la fin' }],
  repos: { v: [0, 0, 0, 0], quoi: 'EXPORT', t: secondes(1.5) }, tourne: { quoi: 'IMPORT', t: secondes(6.2) }, boucle: 16,
};
/** Trois paires de mains autour d'elle : où elles se rencontrent, et leur départ. Chacune frappe à son tour, une fois par temps. */
const PAIRES = [[-24, -17], [0, -39], [24, -17]];
export function dessiner(T, { quoi }, t) {
  const p = pas(t), saut = Math.abs(Math.sin((p / 4) * Math.PI)), C = { x: X, y: Y - 1.5 * saut, r: 9, rot: 0.02 * Math.sin((p / 8) * TOUR) };
  PAIRES.forEach(([mx, my], i) => {
    const u = (((p - i * 1.33) % 4) + 4) % 4, ouvre = u < 0.5 ? lisse(u / 0.5) : u < 3 ? 1 : 1 - ((u - 3) / 1) ** 2, m = [C.x + mx, C.y + my];
    const horizontal = i === 1, h = (c) => [m[0] + c * (0.7 + 7 * ouvre) * (horizontal ? 1 : 0.75), m[1] + (horizontal ? 0 : c * -2 * ouvre) + 2 * ouvre];
    // la paire du haut sort de derrière sa tête ; celles des côtés, du bas : un bras en dedans, un en dehors
    const q = i - 1, S = (P, c) => (T.hd ? fluide : souple)([...P.map(([a, b]) => [C.x + a, C.y + b]), h(c)]);
    if (horizontal) for (const c of [-1, 1]) T.trait(S([[c * 6, -14], [c * 12, -22], [c * 11.5, -31]], c), 11);
    else { T.trait(S([[q * 3, 0], [q * 8, 5], [q * 14, 0]], -q), 11); T.trait(S([[q * 3, 2], [q * 9, 9], [q * 22, 6], [q * 31, -5]], q), 11); }
    if (u < 1.1) { const n = 15 * (1 - (u / 1.1) ** 2), l = 3 + u * 2, ang = horizontal ? [-0.12, 0, 0.12] : i ? [0.03, 0.15, 0.27] : [-0.27, -0.15, -0.03]; for (const q of ang) { const s = Math.sin(q * TOUR), c = -Math.cos(q * TOUR); T.trait([[m[0] + s * l, m[1] + c * l], [m[0] + s * (l + 3), m[1] + c * (l + 3)]], n); } }
  });
  T.trait([[X - 26, 63], [X + 26, 63]], 5); T.cacher(tete(C));
  const jambe = (c) => souple([[C.x + c * 2.45, C.y], [C.x + c * 3.6, C.y + 9], [C.x + c * 6, 62], [C.x + c * 10, 60.5]]);
  T.trait(corps(C, jambe(-1), jambe(1)), 15); regard(T, C, 'rire');
  fin(T, 3, 18, 'DONE', 4, 15); petit(T, 4, 41, quoi, 8);
}
