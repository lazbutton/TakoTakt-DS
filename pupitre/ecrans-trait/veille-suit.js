// LE REPOS : elle nous suit. Ses yeux vont où va la souris, ou le doigt ; elle se penche vers lui. On la touche : elle est
// chatouilleuse. On la laisse : elle nous regarde, et cligne.
import { arc, borne, lisse, mel } from './toile.js';
import { pieuvre } from './poulpe.js';
import { pas, secondes } from './musique.js';

const RIEN = { nom: '' }, X = 64;
export const FICHE = {
  titre: 'VEILLE', figure: 'la pieuvre suit la souris des yeux', molettes: [RIEN, RIEN, RIEN, RIEN],
  donnees: [
    { cle: 'vise', quoi: 'où est la souris ou le doigt, en points de la dalle, même hors d’elle ; null : nulle part', quand: 'quand il bouge' },
    { cle: 'touche', quoi: 'l’instant où on l’a touchée, dans son temps ; −99 : jamais', quand: 'quand on la touche' },
  ],
  repos: { v: [0, 0, 0, 0], vise: null, touche: -99, film: 1, t: secondes(9) }, tourne: { t: secondes(42) }, boucle: 72,
};
/** Pour l'aperçu : un doigt qui se promène, puis la touche. */
function promenade(p) { const K = [[0, 20, 14], [8, 108, 18], [16, 104, 50], [24, 22, 46], [32, 30, 12], [38, 66, 22], [46, 66, 22], [54, 108, 34], [72, 20, 14]]; let i = 0; while (K[i + 1][0] <= p) i++; const [a, x, y] = K[i], [b, u, v] = K[i + 1], k = lisse((p - a) / (b - a)); return [mel(x, u, k), mel(y, v, k)]; }
export function dessiner(T, { vise, touche = -99, film }, t) {
  const p = pas(t) % 72; if (film) { vise = promenade(p); touche = p >= 40 ? t - secondes(p - 40) : -99; }
  const age = pas(t - touche), rit = age >= 0 && age < 9, f = rit ? Math.exp(-age * 0.28) : 0, w = Math.sin(age * 3.4) * f;
  const dx = vise ? borne((vise[0] - X) / 44, -1, 1) : 0, dy = vise ? borne((30 - vise[1]) / 24, -1, 1) : 0, souffle = Math.sin(p * 0.35);
  const C = { x: X + 4 * dx + 1.5 * w, y: 41 - 1.5 * dy + 3 * f + 0.4 * souffle, r: 13, rot: 0.03 * dx + 0.03 * w, ex: 1 + 0.08 * f * Math.cos(age * 3.4), ey: 1 - 0.1 * f * Math.cos(age * 3.4) };
  const cote = (c) => (rit ? { hanche: 3 + 3 * Math.sin(age * 3.4 + c), pied: 1.5 * w } : { hanche: 5 - 2 * Math.max(0, c * dx) });
  const clin = !rit && [3, 28, 60].some((c) => Math.abs(p - c) < 0.4);
  pieuvre(T, C, { sol: 58, g: cote(-1), d: cote(1), humeur: rit ? 'rire' : clin ? 'clos' : 'ouverts', du: 3 * dx, dv: 3 * dy, n: 11 });
  T.trait([[X - 30, 60], [X + 30, 60]], 4);
  if (film && vise) { T.trait(arc(vise[0], vise[1], 2.4 - (age >= 0 && age < 1 ? 0.8 : 0)), 7); if (age >= 0 && age < 3) T.trait(arc(vise[0], vise[1], 3.5 + age * 2), 7 * (1 - age / 3)); }
}
