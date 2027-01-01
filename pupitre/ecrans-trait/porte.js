// EFFET · GATE : une porte entrouverte sur la lumière. Le son arrive de la gauche ; ce qui dépasse le seuil la pousse, puis
// elle se referme, plus ou moins vite, plus ou moins fort. Un bruit s'allume s'il est passé ; sinon il reste dans le noir.
import { mini } from './poulpe.js';
import { borne, grille, mel } from './toile.js';
import { fin, finADroite, grisMot, largeurFin, petit, petitAuCentre } from './lettres.js';
import { niveau, pas, secondes } from './musique.js';

export const FICHE = {
  titre: 'EFFECT · GATE', figure: 'une porte entrouverte',
  molettes: [
    { nom: 'THRESH', de: -80, a: 0, app: 'seuil de la porte, en dB', clic: 'revient à −40' },
    { nom: 'RANGE', de: -90, a: 0, app: 'ce qui reste, porte fermée, en dB', clic: 'revient à −90' },
    { nom: 'HOLD', de: 0, a: 2000, app: 'le temps qu’elle reste ouverte, en ms (exponentiel)', clic: 'revient à 0' },
    { nom: 'RELEASE', de: 5, a: 5000, app: 'le temps qu’elle met à se fermer, en ms (exponentiel)', clic: 'revient à 100' },
  ],
  donnees: [
    { cle: 'v', quoi: 'les quatre réglages', quand: 'quand ils changent' },
    { cle: 'passe', quoi: 'le niveau à l’entrée de l’effet, de 0 à 1 (les trente dernières valeurs s’affichent)', quand: '25 fois par seconde' },
    { cle: 'ouverte', quoi: 'ce que la porte laisse passer, de 0 à 1', quand: '25 fois par seconde' },
  ],
  repos: { v: [-32, -70, 40, 180], piste: 4, t: secondes(22.6) },
  tourne: { actif: 0, v: [-14, -70, 40, 180], piste: 4, t: secondes(22.6) },
  boucle: 16,
};
const SOL = 45, GOND = 119, L0 = 25, H0 = 3, PAS = 0.5;
const temps = (ms) => (ms < 1000 ? [String(Math.round(ms)), ''] : [ms < 9950 ? (ms / 1000).toFixed(1) : '10', 'S']);

export function dessiner(T, { v, actif, piste }, t) {
  const [seuil, reste, tenue, fermeture] = v, libre = actif < 0, k = libre ? 1 : 0.45, part = (i) => (libre || actif === i ? 1 : 0.42);
  const S = (seuil + 80) / 80, bas = ((reste + 90) / 90) ** 2, p = pas(t), sec = secondes(PAS);
  // la porte rejoue le son, valeur par valeur : ouverte au-dessus du seuil, tenue, puis refermée
  const n0 = Math.floor(p / PAS), N = 27, avant = Math.min(70, 10 + Math.ceil((tenue + fermeture * 2) / 1000 / sec)), B = []; let o = 0, tient = 0;
  for (let j = -avant; j < N; j++) { const q = n0 - N + 1 + j, l = niveau(piste, secondes(q * PAS + 0.02)) ** 0.7; if (l >= S) { o = 1; tient = tenue / 1000; } else if (tient > 0) tient -= sec; else o *= Math.exp(-sec / (fermeture / 1000)); if (j >= 0) B.push([l, o]); }
  const ouvre = Math.max(bas, o), glisse = (p / PAS) % 1;
  // le son, en barres : ce qui passe s'allume
  const X = GOND - L0 - 6;
  B.forEach(([l, a], j) => { const x = grille(X - (N - 1 - j) * 3 - glisse * 3 + 1), h = grille(l * 24); if (x > 0) T.trait([[x, SOL - 2], [x, SOL - 2 - h]], mel(4, 15, Math.max(a, bas)) * k); });
  // le seuil
  const y = SOL - 2 - grille(S * 24); T.trait([[0, y], [X - (T.hd ? 1.5 : 0), y]], (actif === 0 ? 15 : 10) * part(0), { tirets: [2, 2] });
  // le sol, l'embrasure, la lumière qui en sort
  T.trait([[0, SOL], [127, SOL]], 6 * k);
  const G = GOND - L0, bord = grille(GOND - L0 * Math.cos(ouvre * 1.32)), f = grille(ouvre * 5), n = 13 * (libre || actif > 0 ? 1 : 0.45);
  T.trait([[G - 2, SOL], [G - 2, H0 - 2], [GOND + 2, H0 - 2], [GOND + 2, SOL]], n * 0.6);
  if (bord > G) { const c = 15 * ouvre ** 0.35 * (libre || actif > 0 ? 1 : 0.45), g = [G - 40, SOL + 11], d = [mel(G - 36, bord - 8, ouvre), SOL + 11]; T.trait([[G, SOL + 2], g], (u) => mel(c, 3, u)); T.trait([[bord, SOL + 2], d], (u) => mel(c, 3, u)); T.trait([[G, SOL + 2], [bord, SOL + 2]], c); }
  // le battant, en perspective, et sa poignée
  const Q = [[GOND, H0], [GOND, SOL], [bord, SOL - f], [bord, H0 + f], [GOND, H0]]; T.cacher(Q); T.trait(Q, n);
  if (T.hd) T.trait(Array.from({ length: 33 }, (_, j) => [bord + 3.6 + 0.9 * Math.cos((j / 16) * Math.PI), 26 + 0.9 * Math.sin((j / 16) * Math.PI)]), n); else T.trait([[bord + 3, 25], [bord + 3, 27]], n);

  fin(T, 1, 1, 'GATE', 3, libre ? 15 : 6, 2);
  if (!libre) { const [s, u] = actif < 2 ? [String(v[actif]), ''] : temps(v[actif]), d = 80 - (u ? 6 : 0); finADroite(T, d, 1, s, 3, 15); if (u) petit(T, d + 3, 9, u, 15); }
  FICHE.molettes.forEach(({ nom }, i) => petitAuCentre(T, 16 + i * 32, 59, nom, grisMot(actif, i)));
}

/** Dessiner par une fenêtre : rien ne change autour, pas même ce qu'elle cache. */
function parLa(T, x0, y0, x1, y1, f) { const p = T.p.slice(); T.fenetre(x0, y0, x1, y1); f(); T.fenetre(); for (let i = 0; i < p.length; i++) { const x = i % 128, y = (i - x) / 128; if (x < x0 || x > x1 || y < y0 || y > y1) T.p[i] = p[i]; } }
/** La pieuvre cachée : quand le son pousse la porte, on la trouve derrière. Elle regarde ce qui arrive. */
export function cachette(T, { v, piste }, t, vie) {
  if (!vie) return;
  const [seuil, reste, tenue, fermeture] = v, S = (seuil + 80) / 80, sec = secondes(PAS), n0 = Math.floor(pas(t) / PAS); let o = 0, tient = 0;
  for (let j = -Math.min(70, 10 + Math.ceil((tenue + fermeture * 2) / 1000 / sec)); j < 27; j++) { const l = niveau(piste, secondes((n0 - 26 + j) * PAS + 0.02)) ** 0.7; if (l >= S) { o = 1; tient = tenue / 1000; } else if (tient > 0) tient -= sec; else o *= Math.exp(-sec / (fermeture / 1000)); }
  const G = GOND - L0, bord = grille(GOND - L0 * Math.cos(Math.max(((reste + 90) / 90) ** 2, o) * 1.32)); if (bord < G + 3) return;
  parLa(T, G - 1, H0, bord - 1, SOL - 1, () => mini(T, G + mel(26, 7.5, vie), SOL - 1, { r: 4.4, temps: pas(t) / 4, du: -0.45, dv: -0.1, rot: -0.02 }));
}
