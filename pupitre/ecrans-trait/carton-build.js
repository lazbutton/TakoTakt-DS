// LA SCÈNE BUILD, AVEC ELLE : elle gonfle un ballon. Un coup par temps, puis par croche, puis par double croche ; l'air
// court dans son bras, le ballon prend tout l'écran, et tremble : elle a vu trop grand.
import { arc, bezier, borne, lisse, mel } from './toile.js';
import { court, fin, largeurFin } from './lettres.js';
import { bras, pieuvre } from './poulpe.js';
import { pas, secondes } from './musique.js';

const RIEN = { nom: '' }, SOL = 60;
export const FICHE = {
  titre: 'SCENE · BUILD', figure: 'la pieuvre gonfle un ballon',
  molettes: [RIEN, RIEN, RIEN, RIEN],
  donnees: [
    { cle: 'nom', quoi: 'le nom de la scène qui commence, neuf lettres au plus', quand: 'quand elle change' },
    { cle: 't', quoi: 'la position, 0 au premier temps de la scène (les coups, de plus en plus serrés)', quand: 'message position' },
  ],
  repos: { v: [0, 0, 0, 0], nom: 'BUILD', t: secondes(29) }, tourne: { t: secondes(12.5) }, boucle: 32,
};
const COUPS = [0, 4, 8, 12, 14, 16, 18, 20, 21, 22, 23, 24];

export function dessiner(T, { nom: entier }, t) {
  const nom = court(entier, 9), R = [5, 4, 3, 2].find((q) => largeurFin(nom, q) <= (q > 3 ? 54 : 62)) ?? 2, BEC = [largeurFin(nom, R) > 58 ? 87 : 84, 56], p = ((pas(t) % 32) + 32) % 32, i = COUPS.filter((c) => c <= p).length - 1, age = p - COUPS[i], duree = Math.min(4, (COUPS[i + 1] ?? 99) - COUPS[i]), fini = p >= 25.5;
  // chaque coup : elle se tasse, l'air court dans son bras, le ballon grossit d'un cran et rebondit
  const u = borne(age / (duree * 0.45)), gonfle = (n) => 3 + 27 * (n / COUPS.length) ** 1.05, arrive = borne((age - duree * 0.3) / (duree * 0.4)), r = mel(gonfle(i), gonfle(i + 1), 1 - (1 - arrive) ** 3) + (fini ? 0 : 1.2 * Math.sin(arrive * Math.PI)), presse = fini ? 0 : Math.sin(Math.PI * borne(age / (duree * 0.6)));
  const tremble = lisse((p - 20) / 5) * 0.8 * Math.sin(p * 4.3), C = { x: 28, y: 46 + 1.5 * presse, r: 9, ey: 1 - 0.13 * presse, ex: 1 + 0.12 * presse, rot: fini ? -0.02 : 0.012 * presse };
  // le ballon : un rond qui se pince vers son bec
  const c = [BEC[0] + r * 0.32 + tremble, BEC[1] - 3 - r * 1.05], B = [[BEC[0], BEC[1] - 1], ...arc(...c, r, r * 1.03, 0.58, 1.44), [BEC[0], BEC[1] - 1]];
  if (T.hd) {
    // d'une seule courbe : le rond s'étire jusqu'à son bec, et le bec s'évase
    const n = [BEC[0], BEC[1] - 1], a = 0.5 + Math.atan2(c[0] - n[0], n[1] - c[1]) / (2 * Math.PI), o = 0.115, q = (u) => [c[0] + Math.sin(u * 2 * Math.PI) * r, c[1] - Math.cos(u * 2 * Math.PI) * r * 1.03], h = r * 0.34, z = (u, s) => { const [x, y] = q(u); return [x + s * Math.cos(u * 2 * Math.PI) * h, y + s * Math.sin(u * 2 * Math.PI) * h]; }, m = [n[0] + (c[0] - n[0]) * 0.1, n[1] + (c[1] - n[1]) * 0.1];
    T.trait([...bezier(n, m, z(a + o, -1), q(a + o), 12), ...arc(...c, r, r * 1.03, a + o, a + 1 - o), ...bezier(q(a - o), z(a - o, 1), m, n, 12)], 15); T.trait([n, ...bezier(n, [n[0] - 0.6, n[1] + 1.4], [n[0] - 1.6, n[1] + 2.2], [n[0] - 2.2, n[1] + 3], 6), ...bezier([n[0] - 2.2, n[1] + 3], [n[0] - 0.8, n[1] + 3.6], [n[0] + 0.8, n[1] + 3.6], [n[0] + 2.2, n[1] + 3], 6), ...bezier([n[0] + 2.2, n[1] + 3], [n[0] + 1.6, n[1] + 2.2], [n[0] + 0.6, n[1] + 1.4], n, 6)], 15);
  } else
  T.trait(B, 15); if (!T.hd) T.trait([[BEC[0], BEC[1] - 1], [BEC[0] - 2, BEC[1] + 2], [BEC[0] + 2, BEC[1] + 2], [BEC[0], BEC[1] - 1]], 15);
  if (r > 7) T.trait(arc(...c, r - 4, r - 4, 0.8, 0.9), 7);
  const cote = { main: [BEC[0] - 1, BEC[1] + 2], coude: T.hd ? 1.6 : 0 };
  pieuvre(T, C, { sol: SOL, d: cote, humeur: fini ? 'surpris' : presse > 0.25 ? 'effort' : 'ouverts', du: fini ? 1.5 : 2.5, dv: fini ? 1.5 : 1 });
  // l'air : une bosse qui glisse le long du bras
  if (!fini && u < 1) { const P = bras(C, 1, { sol: SOL, ...cote }), n = P.length, f = mel(n * 0.52, n - 1, u), j = Math.min(n - 2, Math.floor(f)), q = T.hd ? [mel(P[j][0], P[j + 1][0], f - j), mel(P[j][1], P[j + 1][1], f - j)] : P[Math.round(f)]; T.cacher(arc(...q, 1.6)); T.rond(...q, 1.6, 15); }
  fin(T, 2, 2, nom, R, 15);
}
