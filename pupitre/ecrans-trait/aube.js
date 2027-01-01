// LA SCÈNE INTRO : l'aube. Un horizon très bas, un ciel immense ; le soleil sort en deux mesures, et à chaque temps un
// cercle de lumière gagne le ciel et y éteint les étoiles.
import { arc, borne, grille, hasard, lisse, mel, TOUR } from './toile.js';
import { fin, largeurFin } from './lettres.js';
import { pas, secondes } from './musique.js';

const RIEN = { nom: '' };
export const FICHE = {
  titre: 'SCENE · INTRO', figure: 'l’aube',
  molettes: [RIEN, RIEN, RIEN, RIEN],
  donnees: [
    { cle: 'nom', quoi: 'le nom de la scène qui commence, neuf lettres au plus', quand: 'quand elle change' },
    { cle: 't', quoi: 'la position, 0 au premier temps de la scène (le soleil monte, un cercle par temps)', quand: 'message position' },
  ],
  repos: { v: [0, 0, 0, 0], nom: 'INTRO', t: secondes(29) }, tourne: { t: secondes(11.5) }, boucle: 32,
};
const X = 94, HORIZON = 55, R = 11, CERCLES = [17, 23, 30, 38, 47];

export function dessiner(T, { nom }, t) {
  const p = ((pas(t) % 32) + 32) % 32, monte = lisse(p / 20), y = grille(mel(HORIZON + R + 1, HORIZON, monte)), bat = Math.exp(-(p % 4) * 0.5);
  // les cercles de lumière : un par temps, chacun s'arrête à sa place ; de plus en plus pâles, de plus en plus ajourés
  const rayon = (i) => mel(R, CERCLES[i], 1 - (1 - borne((p - 4 - (4 - i) * 3.2) / 7)) ** 3), front = rayon(4);
  T.fenetre(0, 0, 127, HORIZON - 1);
  CERCLES.forEach((_, i) => { const r = rayon(i); if (r > R + 2 && i === 4) for (let a = -0.25; a <= 0.25; a += 0.0156) T.pt(X + Math.sin(a * TOUR) * r, HORIZON - Math.cos(a * TOUR) * r, 6 + 3 * bat * (p >= 24)); else if (r > R + 2) { const q = [[99, 0], [7, 2], [5, 3], [3, 4], [1, 5]][i]; T.trait(arc(X, HORIZON, r, r, -0.25, 0.25), [12, 10, 8, 6, 5][i] + 3 * bat * (p >= 24), { tirets: T.hd ? (i ? [...q, (Math.PI * r) / 2 - q[0] / 2] : null) : q }); } });
  // les étoiles, que la lumière éteint en passant
  const deja = []; for (let i = 0; i < 26; i++) { const x = grille(hasard(i, 11) * 124) + 2, h = Math.round(hasard(i, 12) * 46) + 2, d = Math.hypot(x - X, h - HORIZON); if (!(front > R && d < front + (T.hd ? 7 : 4)) && !(T.hd && deja.some(([a, b]) => Math.hypot(x - a, h - b) < 3)) && !(h < 27 && x < 70) && i !== 21) T.pt(x, h, 5 + 7 * hasard(i, 13) * (0.7 + 0.3 * Math.sin(p * 0.8 + i))); deja.push([x, h]); }
  // le soleil
  if (y < HORIZON + R) T.trait(arc(X, y, R), 15);
  T.fenetre();
  // l'horizon, qui se trace d'abord sous le soleil ; son reflet
  const l = 130 * lisse(p / 5); T.trait([[Math.max(T.hd ? -1 : 0, X - l), HORIZON], [Math.min(T.hd ? 129 : 127, X + l), HORIZON]], 15);
  [[8, 58], [5, 60], [2, 62]].forEach(([w, h], i) => { const k = borne((monte - 0.3 - i * 0.2) / 0.25), o = grille(Math.sin(p * 0.39 + i * 2)); if (k > 0) T.trait([[X - grille(w * k) + o, h], [X + grille(w * k) + o, h]], [10, 8, 6][i]); });
  const r = [5, 4, 3, 2].find((q) => largeurFin(nom, q) <= (q > 3 ? 58 : 66)) ?? 2; fin(T, 2, 2, nom, r, Math.max(1, grille(15 * borne((p + 1) / 5))));
}
