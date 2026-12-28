// LES DEUX OSCILLATEURS : une balance. Chaque plateau porte l'onde d'un oscillateur ; le mélange fait pencher le fléau du côté
// de celui qu'on entend le plus. Plus le second est accordé haut, plus son onde est serrée ; désaccordé, elle glisse sans fin.
import { arc, bezier, borne, hasard } from '../dessins/toile.js';
import { finAuCentre, grisMot, grisNombre, petitAuCentre } from '../dessins/lettres.js';
import { secondes } from '../dessins/musique.js';
import { mini } from '../dessins/poulpe.js';

const ONDES = ['SAW', 'SQUARE', 'TRI', 'SINE', 'NOISE'];
const signe = (x) => (x > 0 ? `+${x}` : String(x));
export const FICHE = {
  titre: 'SOUND · OSC', figure: 'une balance',
  molettes: [
    { nom: 'OSC 1', choix: ONDES, app: 'l’onde du premier oscillateur', clic: 'la suivante' }, { nom: 'OSC 2', choix: ONDES, app: 'l’onde du second', clic: 'la suivante' },
    { nom: 'SEMI', de: -24, a: 24, app: 'le second, en demi-tons', clic: 'revient à 0' }, { nom: 'DETUNE', de: -50, a: 50, app: 'le second, en centièmes', clic: 'revient à 0' },
  ],
  donnees: [
    { cle: 'mix', quoi: 'le mélange : 0, le premier seul ; 100, le second seul', quand: 'quand il change' },
    { cle: 'large', quoi: 'la largeur du carré (0 : moitié, moitié)', quand: 'quand elle change' },
    { cle: 'noms, dits', quoi: 'sur la DS, la seconde rangée du panneau quand la croix y est : ses quatre noms et ce qu’ils valent', quand: 'quand la croix change de rangée' },
  ],
  repos: { v: [0, 1, 12, 8], mix: 35, large: 0, t: secondes(3) },
  tourne: { actif: 2, v: [0, 1, -12, 8], mix: 35 },
  autres: [{ v: [3, 4, 7, 0], mix: 80 }, { v: [2, 1, 0, 0], mix: 50, large: 60, noms: ['MIX', 'WIDTH', 'GLIDE', 'MODE'], dits: ['50', '60', 'OFF', 'POLY'], actif: 1 }],
  boucle: 32,
};
const PIVOT = [64, 8], BRAS = 36, FIL = 21, DEMI = 13;

/** L'onde d'un oscillateur, posée sur son plateau : de `x0` à `x1`, autour de `y`. */
function onde(T, x0, x1, y, haut, sorte, cycles, phase, large, n) {
  const P = [], pasx = T.hd ? 0.2 : 1;
  for (let x = x0; x <= x1 + 0.01; x += pasx) {
    const f = ((((x - x0) / (x1 - x0)) * cycles + phase) % 1 + 1) % 1;
    const h = sorte === 0 ? 1 - 2 * f : sorte === 1 ? (f < 0.5 - large * 0.004 ? 1 : -1) : sorte === 2 ? 1 - 4 * Math.abs(f - 0.5) : sorte === 3 ? Math.sin(f * 2 * Math.PI) : 2 * hasard(Math.floor(((x - x0) / (x1 - x0)) * 9), 3 + Math.floor(phase * 6)) - 1;
    P.push([x, y - h * haut]);
  }
  T.trait(P, n);
}

export function dessiner(T, { v, actif, mix = 50, large = 0, noms, dits }, t) {
  const [o1, o2, semi, fin_] = v, libre = actif < 0, bas = !!dits, penche = ((borne(mix, 0, 100) - 50) / 50) * 0.2, c = Math.cos(penche), s = Math.sin(penche);
  const fer = libre ? 9 : bas && actif === 0 ? 15 : 5, g = (i) => (libre ? 15 : !bas && (i ? actif >= 1 : actif === 0) ? 15 : bas && actif === 1 && [o1, o2][i] === 1 ? 15 : 6);
  // le pied, le fléau
  T.trait([[PIVOT[0], PIVOT[1]], [PIVOT[0], 41]], fer); T.trait([[PIVOT[0] - 9, 41], [PIVOT[0] + 9, 41]], fer);
  const bouts = [-1, 1].map((q) => [PIVOT[0] + q * BRAS * c, PIVOT[1] + q * BRAS * s]);
  T.trait(bouts, fer, { e: 1.15 }); T.cacher(arc(...PIVOT, 1.6)); T.rond(...PIVOT, 1.6, fer);
  // les deux plateaux, et sur chacun son onde
  bouts.forEach(([x, y], i) => {
    const yt = y + FIL;
    T.trait([[x - DEMI, yt], [x, y], [x + DEMI, yt]], fer * 0.8); T.trait(bezier([x - DEMI, yt], [x - 8, yt + 3.2], [x + 8, yt + 3.2], [x + DEMI, yt], 14), fer);
    const cycles = i ? borne(1.5 * 2 ** (semi / 12), 0.4, 5) : 1.5, glisse = i ? (t * fin_) / 60 : 0;
    onde(T, x - 7, x + 7, yt - 4.5, 3, [o1, o2][i], cycles, glisse, large, g(i));
  });
  const N = noms ?? FICHE.molettes.map((m) => m.nom), D = dits ?? [ONDES[o1], ONDES[o2], signe(semi), signe(fin_)];
  N.forEach((nom, i) => {
    const x = 16 + i * 32; petitAuCentre(T, x, 46, nom, grisMot(actif, i));
    if (/^[+-]?\d+$/.test(D[i])) finAuCentre(T, x, 53, D[i], 2, grisNombre(actif, i)); else petitAuCentre(T, x, 55, D[i], grisNombre(actif, i));
  });
}

/** La pieuvre cachée : elle s'est assise sur le fléau, du côté le plus léger, pour voir si elle pèse. */
export function cachette(T, { mix = 50 }, t, vie) {
  if (vie <= 0) return; const q = mix > 50 ? -1 : 1, penche = ((borne(mix, 0, 100) - 50) / 50) * 0.2;
  mini(T, PIVOT[0] + q * 14, PIVOT[1] + q * 14 * Math.sin(penche) + 0.5 - (1 - vie) * 16, { pose: 'assise', r: 3, du: -q * 0.4, temps: t });
}
