// LA TABLE D'ONDES : un kaléidoscope. L'onde est pliée entre deux miroirs et répétée tout autour, avec
// son reflet. La parcourir fait tourner la rosace et change l'onde ;
// la déformation la tord. Elle respire avec les notes.
import { borne, mel, TOUR } from './toile.js';
import { fin, finAuCentre, grisMot, grisNombre, petitAuCentre } from './lettres.js';
import { note, pas, secondes } from './musique.js';
import { mini } from './poulpe.js';

const TABLES = ['VOWELS', 'GLASS', 'SHAPES', 'HARMONICS', 'RESONANCE', 'ORGAN', 'PULSE', 'BELL'], TORSIONS = ['OFF', 'BEND', 'FOLD', 'SYNC', 'MIRROR', 'WIDTH'];
export const FICHE = {
  titre: 'SOUND · TABLE', figure: 'un kaléidoscope',
  molettes: [
    { nom: 'TABLE', choix: TABLES, app: 'osc.table', clic: 'la table suivante' },
    { nom: 'POSITION', de: 0, a: 100, app: 'osc.position (0 à 1)', clic: 'revient à 0' },
    { nom: 'WARP', choix: TORSIONS, app: 'osc.deformation', clic: 'revient à OFF' },
    { nom: 'AMOUNT', de: 0, a: 100, app: 'osc.deformation_dose (0 à 1)', clic: 'revient à 0' },
  ],
  donnees: [
    { cle: 'onde', quoi: 'l’onde à cette position, déformée : 32 valeurs, de −1 à 1. Pour l’essai, l’écran la calcule', quand: 'quand la table, la position ou la déformation change' },
    { cle: 'niveau', quoi: 'le niveau de la piste, de 0 à 1', quand: '25 fois par seconde' },
  ],
  repos: { v: [3, 50, 1, 20], t: secondes(1) },
  tourne: { actif: 1, v: [3, 78, 1, 20], t: secondes(4.6) },
  boucle: 16,
};
const cos = (h, u) => Math.cos(h * Math.PI * u);
/** Les huit tables : l'onde au point u (0 à 1), à la position q ; douces, pour que la rosace reste claire. */
const ONDES = [
  (u, q) => 0.62 * cos(1, u) + 0.5 * mel(cos(3, u), -cos(2, u), q),
  (u, q) => 0.5 * cos(1, u) + 0.5 * mel(-cos(3, u), cos(2, u), q),
  (u, q) => { const S = [cos(1, u), 1 - 2 * u, borne((0.5 - u) * 12, -1, 1), 1 - 4 * Math.abs(u - 0.5)], k = Math.min(2.999, q * 3), i = Math.floor(k); return mel(S[i], S[i + 1], k - i); },
  (u, q) => { const k = 1 + q * 2, i = Math.floor(k); return mel(cos(i, u), cos(i + 1, u), k - i); },
  (u, q) => 0.4 * cos(1, u) + 0.7 * cos(1 + q * 2, u) * (1 - u) ** 0.8,
  (u, q) => (cos(1, u) + mel(0.2, 0.9, q) * cos(2, u) + 0.7 * q * q * cos(3, u)) / (1.2 + 0.9 * q),
  (u, q) => borne((mel(0.55, 0.15, q) - u) * 12, -1, 1),
  (u, q) => 0.55 * cos(1 + q * 0.4, u) + 0.55 * cos(2.76 - q, u),
];
const tordre = (w, sorte, a) => (u) => (sorte === 1 ? w(u ** (1 + 2.5 * a)) : sorte === 2 ? mel(w(u), Math.sin(w(u) * (0.5 + 0.6 * a) * Math.PI), Math.min(1, a * 4)) : sorte === 3 ? w((u * (1 + a)) % 1.0001) : sorte === 4 ? w(mel(u, 1 - Math.abs(1 - 2 * u), a)) : sorte === 5 ? w(Math.min(1, u * (1 + 2.5 * a))) : w(u));
const CX = 64, CY = 0, R = 35, MIROIRS = 8;

export function dessiner(T, { v, actif, onde, niveau }, t) {
  const [table, position, sorte, dose] = v, libre = actif < 0, q = position / 100, a = dose / 100, tour = q / 4;
  const m = note('MELODY', t), force = niveau ?? borne(m.f * (m.tenue ? 1 - 0.35 * (m.age / m.l) : 0.65 * Math.exp(-(m.age - m.l) * 0.8))), g = 1;
  const P = (r, u) => [CX + r * Math.sin(u * TOUR), CY + r * Math.cos(u * TOUR)];
  // le bord
  T.trait(Array.from({ length: 80 }, (_, i) => P(R, i / 79 / 2 - 0.25)), 5 * g);
  // l'onde et son reflet, tout autour ; au cœur, une étoile qui tourne à l'envers
  const rond = (w, r, A, n, tour) => { const L = [], N = T.hd ? 960 : 240; for (let i = 0; i <= N; i++) { const x = (i / N) * MIROIRS, f = x % 2, u = f < 1 ? f : 2 - f; L.push(P(r + A * w(u), i / N + tour)); } T.trait(L, n); };
  const brute = onde ? (u) => onde[Math.round(u * (onde.length - 1))] : tordre((u) => ONDES[table](u, q), sorte, a), S = Array.from({ length: 41 }, (_, i) => brute(i / 40)), bas = Math.min(...S), haut = Math.max(...S), w = (u) => (haut - bas < 0.02 ? 0 : (2 * (brute(u) - bas)) / (haut - bas) - 1), A = 8.5 * (0.75 + 0.35 * force);
  rond((u) => -w(u), 22, A, 6 * g, tour); rond(w, 22, A, 15 * g, tour); rond((u) => -cos(1, u), 7.5, 2.8 * (0.7 + 0.5 * force), 9 * g, -tour);

  petitAuCentre(T, 48, 37, 'POSITION', grisMot(actif, 1)); finAuCentre(T, 48, 44, String(position), 2, grisNombre(actif, 1));
  petitAuCentre(T, 80, 37, 'WARP', grisMot(actif, 2)); petitAuCentre(T, 80, 45, TORSIONS[sorte], grisNombre(actif, 2));
  petitAuCentre(T, 16, 48, 'TABLE', grisMot(actif, 0)); fin(T, 4, 55, TABLES[table], 2, grisNombre(actif, 0));
  petitAuCentre(T, 112, 48, 'AMOUNT', grisMot(actif, 3)); finAuCentre(T, 112, 55, String(dose), 2, grisNombre(actif, 3));
}

/** La pieuvre cachée : pendue au bord du kaléidoscope, elle s'y balance ; c'est elle qui croit le faire tourner. */
export function cachette(T, { v }, t, vie) {
  if (!vie) return; const a = mel(0.98, 0.93, vie) * 0.25 + (v[1] / 100) * 0.006, x = CX - R * Math.sin(a * TOUR), y = CY + R * Math.cos(a * TOUR);
  mini(T, x - 1, y - (1 - vie) * 22, { pose: 'pend', r: 3.4, temps: pas(t) / 4, du: 0.3 });
}
