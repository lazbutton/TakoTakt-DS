// LANCER, ARRÊTER : ses yeux. Elle est tout près, elle nous regarde. Ça part : ses deux yeux carrés deviennent deux
// triangles de lecture, et elle se penche du côté où le morceau s'en va. Ça s'arrête : ils redeviennent deux carrés, et
// elle cligne. Le signe de lecture et celui d'arrêt, c'est son regard.
import { borne, lisse, mel } from './toile.js';
import { fin, largeurPetit, petit } from './lettres.js';
import { corps, place, souple } from './poulpe.js';
import { pas, secondes } from './musique.js';

const RIEN = { nom: '' }, BOUCLE = 32, ARRET = 16;
export const FICHE = {
  titre: 'MOMENT · PLAY, STOP', figure: 'les yeux de la pieuvre',
  molettes: [RIEN, RIEN, RIEN, RIEN],
  donnees: [
    { cle: 'joue', quoi: '1 : le morceau joue ; 0 : il est arrêté', quand: 'quand cela change' },
    { cle: 'depuis', quoi: 'l’instant où cela a changé, en secondes', quand: 'avec lui' },
    { cle: 'ou', quoi: 'la scène qui part, ou la mesure où l’on s’est arrêté', quand: 'avec lui' },
  ],
  repos: { v: [0, 0, 0, 0], joue: 1, ou: 'DROP', film: 'BAR 24', t: secondes(6) },
  tourne: { joue: 0, ou: 'BAR 24', film: '', depuis: 0, t: secondes(9) }, boucle: BOUCLE,
};
/** Un œil plein : `k` va du carré (0) au triangle (1), `o` l'ouvre (0 : clos) ; `h` : la moitié de son côté. */
function oeil(T, [x, y], h, k, o, n, rot) {
  if (o < 0.12) { T.trait([[x - h, y + 0.4], [x + h, y + 0.4]], n); return; }
  const c = Math.cos(rot * 2 * Math.PI), s = Math.sin(rot * 2 * Math.PI), H = h * o, m = H * (1 - k), P = (u, v) => [x + u * c - v * s, y + u * s + v * c], pas = T.hd ? 0.35 : 0.5;
  for (let v = -H + 0.4; v <= H - 0.39; v += pas) { const a = Math.abs(v), d = a <= m || k < 0.01 ? h : mel(h, -h, (a - m) / (H - m)); if (d > -h + 0.3) T.trait([P(-h + 0.4, v), P(Math.max(-h + 0.4, d - 0.4), v)], n); }
  if (T.hd) T.trait([P(-h + 0.4, -H + 0.4), P(h - 0.4, -m), P(h - 0.4, m), P(-h + 0.4, H - 0.4), P(-h + 0.4, -H + 0.4)], n);
}
const elan = (p, a = 1.1, b = 1.9) => (p <= 0 ? 0 : 1 - Math.exp(-p * a) * Math.cos(p * b));

export function dessiner(T, { joue, ou, depuis = 0, film }, t) {
  let p = pas(t - depuis); if (film) { p = ((p % BOUCLE) + BOUCLE) % BOUCLE; if (p >= ARRET) { joue = 0; p -= ARRET; ou = film; } }
  // elle cligne, et ses yeux rouvrent changés ; à l'arrêt, un second clin, pour nous
  const ferme = (a, l) => borne(Math.abs(p - a) / l), k0 = joue ? 0 : 1, change = p > 1 ? 1 : 0, k = joue ? change : 1 - change;
  const o = lisse(Math.min(ferme(1, 0.9), joue ? 1 : ferme(9.5, 0.8))), va = joue ? elan(p - 1) : 1 - elan(p - 1);
  const saut = joue && p > 1 ? Math.abs(Math.sin(((p - 1) / 4) * Math.PI)) * 2.2 * borne((p - 1) / 2) : 0;
  const C = { x: 35 + 3 * va, y: 78 - saut - (joue ? 0 : 1.5 * lisse((p - 1) / 3)), r: 27, rot: 0.009 * va, ex: 1 + 0.03 * (1 - o), ey: 1 - 0.05 * (1 - o) };
  const cote = (c) => souple([place(C, c * 3, 0), [C.x + c * 20, 92], [C.x + c * 40, 80]]);
  T.trait(corps(C, cote(-1), cote(1)), 15);
  for (const c of [-1, 1]) oeil(T, place(C, c * 4.7 + 0.9 * va, 14.6), 4.6 + 0.9 * (joue ? Math.exp(-Math.max(0, p - 1) * 0.6) * change : 0), k, o, 15, 0);
  const x = 78; fin(T, x, 21, joue ? 'PLAY' : 'STOP', 4, 15); petit(T, Math.min(x + 1, 127 - largeurPetit(ou)), 46, ou, 8);
}
