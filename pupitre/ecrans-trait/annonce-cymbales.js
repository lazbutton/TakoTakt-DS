// UNE ANNONCE, quand le clic s'allume ou s'éteint : la pieuvre frappe deux petites cymbales au tempo. Éteint, elle les pose.
import { arc, borne, grille, lisse, mel } from './toile.js';
import { fin, finADroite, finAuCentre } from './lettres.js';
import { bras, corps, regard, souple, tete } from './poulpe.js';
import { pas, secondes } from './musique.js';

const RIEN = { nom: '' }, X = 64;
export const FICHE = {
  titre: 'MOMENT · CLICK', figure: 'la pieuvre aux cymbales',
  molettes: [RIEN, RIEN, RIEN, RIEN],
  donnees: [{ cle: 'allume', quoi: 'le clic : allumé ou non', quand: 'au début' }, { cle: 't', quoi: 'la position dans le temps', quand: 'à chaque image' }],
  repos: { v: [0, 0, 0, 0], allume: true, t: secondes(0.5) }, tourne: { allume: false, t: secondes(4) }, boucle: 16,
};
export function dessiner(T, { allume }, t) {
  const p = pas(t) % 4, fort = Math.floor(pas(t) / 4) % 4 === 0, choc = allume ? Math.exp(-p * 1.3) : 0;
  // les bras s'écartent après le coup, puis se referment d'un trait
  const o = allume ? (p < 2.9 ? lisse(p / 2) : 1 - ((p - 2.9) / 1.1) ** 2) : 1, mx = allume ? mel(3, 21, o) : 22, my = allume ? mel(10, 17, o) : 55, C = { x: X, y: 47, r: 10, ey: 1 - 0.05 * choc };
  const B = [-1, 1].map((c) => bras(C, c, { sol: 62, main: [X + c * (mx + (allume ? 1 + (T.hd ? 1.6 : 0) : 0)), my], coude: allume ? 3 : -4 }));
  for (const P of B) T.trait(T.hd ? souple(P, 4) : P, 15);
  T.cacher(tete(C)); T.trait(T.hd ? corps(C, ...B.map((P) => P.slice(0, 17))) : tete(C), 15); regard(T, C, allume ? (choc > 0.55 ? 'effort' : 'ouverts') : 'clos');
  for (const c of [-1, 1]) {
    // une cymbale vue par la tranche : un trait haut, son dôme derrière
    const x = grille(X + c * mx), y = grille(my); if (allume) { T.trait([[x, y - 8], [x, y + 8]], 15); T.trait(arc(x, y, 3, 3.5, c > 0 ? 0 : 0.5, c > 0 ? 0.5 : 1), 12); } else { T.trait([[x - 8, 62], [x + 8, 62]], 9); T.trait(arc(x, 62, 3.5, 3, 0.75, 1.25), 9); }
    if (choc > 0.2) for (const [a, b, u, v] of [[8, 0, 12, 0], [7, -5, 10, -8], [7, 5, 10, 8]]) T.trait([[X + c * (a + 3 * p), 10 + b - Math.sign(-b) * p], [X + c * (u + 3 * p), 10 + v - Math.sign(-v) * p]], (fort ? 15 : 9) * choc);
  }
  fin(T, 2, 24, 'CLICK', 3, 9, 2); finADroite(T, 125, 22, allume ? 'ON' : 'OFF', 4, 15);
}
