// CHORUS : un banc de poissons. Le premier rang est le son ; les autres nagent la même vague, un peu en retard : un rang
// par voix. La vague a la vitesse du chorus, les rangs s'écartent avec sa profondeur, et s'éclairent avec sa part.
import { bezier, mel, TOUR } from './toile.js';
import { fin, finAuCentre, grisMot, grisNombre, petitAuCentre } from './lettres.js';
import { nageuse } from './poulpe.js';
import { niveau, secondes } from './musique.js';

export const FICHE = {
  titre: 'EFFECT · CHORUS', figure: 'un banc de poissons',
  molettes: [
    { nom: 'VOICES', choix: ['2', '3', '4'], app: 'le nombre de voix', clic: 'revient à 3' },
    { nom: 'RATE', de: 0.01, a: 20, app: 'la vitesse, en Hz (exponentiel)', clic: 'revient à la valeur de l’effet' },
    { nom: 'DEPTH', de: 0, a: 100, app: 'la profondeur', clic: 'revient à la valeur de l’effet' },
    { nom: 'MIX', de: 0, a: 100, app: 'la part de l’effet', clic: 'coupe l’effet, ou le remet' },
  ],
  donnees: [
    { cle: 'phase', quoi: 'où en est la modulation, de 0 à 1 ; l’essai la calcule', quand: '25 fois par seconde' },
    { cle: 'niveau', quoi: 'le niveau de la piste, de 0 à 1 : les queues battent plus fort', quand: '25 fois par seconde' },
  ],
  repos: { v: [1, 0.875, 62, 75], piste: 0, t: secondes(3) },
  tourne: { actif: 0, v: [2, 0.875, 62, 75], t: secondes(3) },
  boucle: 32,
};
/** Une vitesse, en Hz : 0.05, 1.2, 12. */
const hertz = (x) => (x < 1 ? x.toFixed(2) : x < 10 ? x.toFixed(1) : String(Math.round(x)));

/** Un poisson qui va vers la droite : son nez en (x, y), sa pente a, le battement de sa queue q. */
function poisson(T, x, y, a, q, n) {
  const c = Math.cos(a), s = Math.sin(a), P = ([u, w]) => [x + u * c - w * s, y + u * s + w * c], b = [-11, q * 0.8], halo = [...bezier([1.5, 0], [-1, -6], [-7, -6], [-11, q - 1], 12), ...bezier([-11, q + 1], [-7, 6], [-1, 6], [1.5, 0], 12)].map(P);
  const dos = bezier([0, 0], [-2, -4], [-7, -4], b, 14).map(P), ventre = bezier([0, 0], [-2, 4], [-7, 4], b, 14).map(P);
  T.cacher(halo); // un peu de noir autour, pour qu'ils ne se touchent pas
  T.trait(dos, n); T.trait(ventre, n);
  T.trait([P([-15, q * 2 - 3]), P(b), P([-15, q * 2 + 3])], n); T.pt(...P([-3, -0.6]), n);
}

export function dessiner(T, { v, actif, piste, phase }, t) {
  const [voix, vite, fond, part] = v, libre = actif < 0, son = niveau(piste, t), rangs = voix + 2, ph = phase ?? t * Math.min(vite, 5);
  const mix = mel(4, 11, part / 100) * (libre || actif !== 2 ? 1 : 1.35), k = 1.1 + 0.5 * Math.log10(vite / 0.01) / 3.3, e = (x) => 7 * (fond / 100) * (0.6 + 0.0032 * x);
  // la vague que suit tout le banc, et sa pente
  const Y = (x, l) => 40 - 0.21 * x + mel(2, 3.5, fond / 100) * Math.sin(TOUR * ((x / 128) * k - ph - l)), pente = (x, l) => Math.atan(Y(x + 0.5, l) - Y(x - 0.5, l));
  for (let r = rangs - 1; r >= 0; r--) for (let i = 0; i < 4; i++) {
    const x = 122 - i * 48 - r * mel(4, 48 / rangs, Math.min(1, fond / 55)), cote = [0, 1, -1, 1.7][r]; if (x < 14 && r) continue;
    const y = Math.min(Y(x, r * 0.07) + cote * e(x), x < 64 ? 39 : 33);
    poisson(T, x, y, pente(x, r * 0.07), Math.sin(TOUR * (ph * 2 - i * 0.3 - r * 0.17)) * mel(0.6, 1.6, son), r ? mix : libre || actif === 3 || actif === 0 ? 15 : 8);
  }
  fin(T, 1, 51, 'CHORUS', 3, libre ? 15 : 6);
  const mots = [String(rangs), hertz(vite), fond, part];
  FICHE.molettes.forEach(({ nom }, i) => { const y = i < 2 ? 1 : 44; petitAuCentre(T, 16 + i * 32, y, nom, grisMot(actif, i)); finAuCentre(T, 16 + i * 32, y + 7, mots[i], i < 2 ? 2 : 3, grisNombre(actif, i)); });
}

/** La pieuvre cachée : elle nage avec le banc, sous le premier, et fait la même vague qu'eux, en retard. */
export function cachette(T, { v, phase }, t, vie) {
  if (vie <= 0) return;
  const [, vite, fond] = v, ph = phase ?? t * Math.min(vite, 5), k = 1.1 + 0.5 * Math.log10(vite / 0.01) / 3.3, x = 104, onde = (l) => Math.sin(TOUR * ((x / 128) * k - ph - l)), a = -0.02 * Math.cos(TOUR * ((x / 128) * k - ph - 0.3));
  nageuse(T, { x: x + 34 * (1 - vie), y: 36 + mel(0.6, 1.6, fond / 100) * onde(0.3), r: 4.4, rot: 0.24 + a }, { elan: 0.75 + 0.25 * Math.sin(TOUR * ph * 2), phase: ph * 2, long: 12, dv: 0, cache: true });
}
