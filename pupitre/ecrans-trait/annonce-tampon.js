// UNE SECONDE, quand on colle : un grand coup de tampon. Le mot est ce qu'il laisse.
import { borne, cadre, grille, lisse, mel, TOUR } from './toile.js';
import { fin, petitAuCentre } from './lettres.js';
import { bras, corps, regard, souple } from './poulpe.js';
import { pas, secondes } from './musique.js';
import { fluide } from './chat.js';

const RIEN = { nom: '' }, BOUCLE = 16, X = 90;
export const FICHE = {
  titre: 'MOMENT · PASTE', figure: 'la pieuvre tamponne', molettes: [RIEN, RIEN, RIEN, RIEN],
  donnees: [{ cle: 'quoi', quoi: 'ce qu’on a collé, ou là où on l’a collé', quand: 'quand on colle' }, { cle: 'depuis', quoi: 'l’instant où on l’a fait, en secondes', quand: 'avec lui' }],
  repos: { v: [0, 0, 0, 0], quoi: 'BAR 3', t: secondes(6) }, tourne: { quoi: 'BAR 3', t: secondes(1) }, boucle: BOUCLE,
};
export function dessiner(T, { quoi, depuis = 0 }, t) {
  const p = ((pas(t - depuis) % BOUCLE) + BOUCLE) % BOUCLE;
  // le tampon tombe, s'écrase, remonte ; puis il attend en l'air
  const bas = p < 0.8 ? (p / 0.8) ** 3 : p < 1.6 ? 1 : 1 - lisse((p - 1.6) / 1.8), y = grille(mel(24, 53, bas)), frappe = p >= 0.8, ecrase = p >= 0.8 && p < 1.6 ? 1 : 0;
  // le mot paraît sous le tampon qui se lève ; tant qu'il le couvre, il ne compte pas comme un texte
  if (frappe && !ecrase) { T.fenetre(0, y + (T.hd ? 1 : 2)); fin(T, X - 28, 37, 'PASTE', 4, 15); T.fenetre(); if (y > 34) T.textes.length = 0; if (p > 2.2) petitAuCentre(T, X, 58, quoi, 8); }
  // elle, sur la pointe des pieds quand il est haut, tassée quand il frappe
  const C = { x: 26, y: mel(38, 47, bas), r: 10.5, rot: mel(0.01, 0.045, bas), ey: mel(1, 0.93, bas) };
  const bloc = cadre(X - 32, y - 7, 65, 8, 1), manche = [[X - 3, y - 7], [X - 3, y - 12], [X - 5, y - 15], [X - 5, y - 17], [X - 3, y - 19], [X + 3, y - 19], [X + 5, y - 17], [X + 5, y - 15], [X + 3, y - 12], [X + 3, y - 7]];
  T.cacher(bloc); T.trait(bloc, 9); T.trait(T.hd ? [manche[0], ...fluide([[X - 3, y - 7], [X - 2.4, y - 13], [X - 6, y - 14.5], [X - 5, y - 19.5], [X, y - 19.4], [X + 5, y - 19.5], [X + 6, y - 14.5], [X + 2.4, y - 13], [X + 3, y - 7]])] : manche, 9);
  const d = T.hd ? [...bras(C, 1, { sol: 62, main: [40, C.y + 4], coude: 0 }).slice(0, 17), ...fluide([[C.x + 9.55, C.y + 4.77], [41, C.y + 10], [45, mel(C.y, y, 0.6) - 4], [48, y - 21], [66, y - 23], [X - 5, y - 16]])] : [...bras(C, 1, { sol: 62, main: [46, y - 12], coude: 2 }), ...souple([[46, y - 12], [51, y - 18], [66, y - 21], [X - 5, y - 16]]).slice(1)];
  T.trait(corps(C, bras(C, -1, { sol: 62 }), d), 15); regard(T, C, p > 10.4 && p < 11 ? 'clos' : 'ouverts', { du: 2.2, dv: mel(1.5, -2, bas) });
  if (frappe && p < 2.8) { const e = (p - 0.8) / 2, l = 5 * (1 - e); for (const c of [-1, 1]) for (const [a, b] of [[1, 0], [0.8, -0.7]]) { const x = X + c * (34 + e * 4), y0 = 52; if (x < 127) T.trait([[x, y0 + b * 4], [x + c * a * l, y0 + b * (4 + l)]], 15 * (1 - e)); } }
}
