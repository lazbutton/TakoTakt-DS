// LA SCÈNE BREAK, AVEC ELLE : tout s'arrête. Vue d'en haut, elle fait la planche au milieu de l'eau, les yeux clos, ses bras
// grands ouverts. Elle dérive, et un rond s'en va d'elle deux fois par mesure.
import { arc, borne, lisse, mel } from './toile.js';
import { fin, largeurFin } from './lettres.js';
import { corps, place, regard, souple, tete } from './poulpe.js';
import { pas, secondes } from './musique.js';

const RIEN = { nom: '' };
export const FICHE = {
  titre: 'SCENE · BREAK', figure: 'la pieuvre fait la planche',
  molettes: [RIEN, RIEN, RIEN, RIEN],
  donnees: [
    { cle: 'nom', quoi: 'le nom de la scène qui commence, neuf lettres au plus', quand: 'quand elle change' },
    { cle: 't', quoi: 'la position, 0 au premier temps de la scène (sa dérive, un rond tous les deux temps)', quand: 'message position' },
  ],
  repos: { v: [0, 0, 0, 0], nom: 'BREAK', t: secondes(26) }, tourne: { t: secondes(6) }, boucle: 32,
};
export function dessiner(T, { nom }, t) {
  const p = ((pas(t) % 32) + 32) % 32, lent = Math.sin((p / 32) * 2 * Math.PI), k = 1 - (1 - borne(p / 14)) ** 2.4;
  // elle arrive du bord, portée par son élan, et s'immobilise ; elle respire
  const x = mel(150, 92, k) + 1.5 * lent, y = 33 + 0.8 * Math.sin((p / 16) * 2 * Math.PI), souffle = Math.sin((p / 16) * 2 * Math.PI), C = { x, y, r: 10, rot: 0.25 - 0.04 + 0.02 * lent, ex: 1 + 0.03 * souffle, ey: 1 + 0.02 * souffle };
  // les ronds : ils partent d'elle, s'écartent et pâlissent
  for (let i = -1; i < 4; i++) { const a = p - i * 8 - 2; if (a < 0 || a > 26) continue; const r = 29 + a * 2.2, n = 10 * lisse(a / 3) * (1 - a / 26); if (n > 2.6) T.trait(arc(x - 3, y, r, r * 0.95), n, { tirets: [mel(20, 5, a / 26), mel(3, 7, a / 26)] }); }
  // son corps, posé sur l'eau : quatre bras ouverts en étoile, qui ondulent à peine
  const B = (s, w, L) => souple(L.map(([u, v], i) => place(C, s * (u + (i > 1 ? 0.9 * Math.sin((p / 16) * 2 * Math.PI + i * 0.9 + w) : 0)), v)), 6);
  const g = B(-1, 0, [[3, 0], [4.5, -5], [11, -9], [17, -7], [22, -11], [25, -9]]), d = B(1, 1.6, [[3, 0], [4.5, -5], [11, -9], [17, -7], [22, -11], [25, -9]]), gg = B(-1, 0.8, [[3.2, -3.5], [4, -11], [7, -17], [6, -23], [9, -28]]), dd = B(1, 2.6, [[3.2, -3.5], [4, -11], [7, -17], [6, -23], [9, -28]]);
  T.cacher([...tete(C), ...d.slice(0, 12), ...[...g.slice(0, 12)].reverse()]); T.trait(corps(C, g, d), 15); T.trait([...gg.reverse(), place(C, -1, -2.4), place(C, 1, -2.4), ...dd], 15);
  regard(T, C, 'clos');
  // le nom, loin d'elle ; il s'éclaire doucement
  const R = [5, 4, 3, 2].find((q) => largeurFin(nom, q) <= (q > 3 ? 57 : 58)) ?? 2, l = largeurFin(nom, R); T.cacher([[0, 0], [l + 5, 0], [l + 5, 4 * R + 6], [0, 4 * R + 6]]);
  fin(T, 2, 2, nom, R, Math.max(1, Math.round(15 * lisse((p + 2) / 6))));
}
