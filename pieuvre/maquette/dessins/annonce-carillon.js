// UNE ANNONCE, quand la tonalité change : la pieuvre essaie un carillon de tubes, un coup par temps. La tonique en grand.
import { borne, cadre, grille, lisse, mel } from './toile.js';
import { finADroite, petitADroite } from './lettres.js';
import { bras, corps, regard, souple, tete } from './poulpe.js';
import { pas, secondes } from './musique.js';

const RIEN = { nom: '' }, N = 6, PASx = 8;
export const FICHE = {
  titre: 'MOMENT · KEY', figure: 'la pieuvre au carillon',
  molettes: [RIEN, RIEN, RIEN, RIEN],
  donnees: [{ cle: 'ton', quoi: 'la tonique (F#)', quand: 'au début' }, { cle: 'gamme', quoi: 'la gamme (MINOR)', quand: 'au début' }, { cle: 't', quoi: 'la position dans la mesure', quand: 'à chaque image' }],
  repos: { v: [0, 0, 0, 0], ton: 'F#', gamme: 'MINOR', t: secondes(4.35) }, tourne: { ton: 'C', gamme: 'MIXOLYDIAN', t: secondes(11.4) }, boucle: 16,
};
const SUITE = [0, 2, 3, 5], bout = (i) => 40 - i * 4, xDe = (i) => 4 + i * PASx;
export function dessiner(T, { ton, gamme }, t) {
  const k = pas(t), p = k % 4, rang = Math.floor(k / 4) % 4, i = SUITE[rang], suivant = SUITE[(rang + 1) % 4];
  // les tubes pendent du haut de l'écran ; le dernier frappé se balance et luit
  for (let j = 0; j < N; j++) { const der = (((rang - SUITE.indexOf(j)) % 4) + 4) % 4, age = SUITE.includes(j) ? der * 4 + p : 99, e = Math.exp(-age * 0.45), dx = 1.8 * e * Math.sin(age * 2.6), x = xDe(j), b = bout(j); T.trait([[x + 2, 0], [x + 2 + dx * 0.2, T.hd ? 3.6 : 3]], 6); T.trait([[x + dx * 0.2, 4], [x + 5 + dx * 0.2, 4], [x + 5 + dx, b], [x + dx, b], [x + dx * 0.2, 4]], mel(6, 15, e)); }
  // le maillet va d'un tube au suivant, et tombe juste sur le temps
  const va = lisse((p - 1) / 2), recul = Math.sin(Math.PI * borne(p / 4)), hx = mel(xDe(i), xDe(suivant), va) + 9 + 7 * recul, hy = mel(bout(i), bout(suivant), va) - 5 + 5 * recul;
  const C = { x: 74, y: 47, r: 9, rot: -0.02 + 0.012 * Math.exp(-p) }; const main = [hx + 6, hy + 9];
  const g = bras(C, -1, { sol: 61, main, coude: 6 }), d = bras(C, 1, { sol: 61 }); T.trait(T.hd ? souple(g, 4) : g, 15); if (!T.hd) T.trait(d, 15); T.cacher(tete(C)); T.trait(T.hd ? corps(C, g.slice(0, 17), d) : tete(C), 15); regard(T, C, 'ouverts', { du: -2.4, dv: 1.6 });
  T.trait([main, [hx + 1, hy + 1]], 9); const M = cadre(grille(hx - 3), grille(hy - 2), 6, 5, 1); T.cacher(M); T.trait(M, 15);
  finADroite(T, 125, 5, ton, 6, 15); petitADroite(T, 125, 34, gamme, 8);
}
