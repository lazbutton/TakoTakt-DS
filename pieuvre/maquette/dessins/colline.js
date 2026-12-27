// EFFET · BITS : une colline, un arbre dessus. Moins il reste de bits, plus les marches sont hautes ; moins il reste
// d'échantillons, plus elles sont larges : la colline devient un escalier, l'arbre un carré. Elle respire avec le son,
// marche par marche.
import { mini } from './poulpe.js';
import { borne, cadre, grille, hasard, mel } from './toile.js';
import { fin, finAuCentre, grisMot, grisNombre, largeurFin, petit, petitAuCentre } from './lettres.js';
import { niveau, pas, secondes } from './musique.js';

export const FICHE = {
  titre: 'EFFECT · BITS', figure: 'une colline qui devient un escalier',
  molettes: [
    { nom: 'BITS', de: 16, a: 1, app: 'bits de l’effet', clic: 'revient à 16' },
    { nom: 'FREQ', de: 48000, a: 100, app: 'fréquence d’échantillonnage de l’effet, en Hz (exponentiel)', clic: 'revient à 48 K' },
    { nom: 'JITTER', de: 0, a: 100, app: 'gigue de l’effet', clic: 'revient à 0' },
    { nom: 'MIX', de: 0, a: 100, app: 'part de l’effet', clic: 'l’éteint, le rallume' },
  ],
  donnees: [
    { cle: 'v', quoi: 'les quatre réglages', quand: 'quand ils changent' },
    { cle: 'force', quoi: 'le niveau de la piste, de 0 à 1 (la colline respire)', quand: '25 fois par seconde' },
    { cle: 't', quoi: 'la position du morceau (les marches tremblent à chaque double croche)', quand: 'message position' },
  ],
  repos: { v: [4, 5000, 0, 100], t: secondes(20.1) },
  tourne: { actif: 0, v: [2, 5000, 0, 100], t: secondes(20.1) },
  boucle: 16,
};
const SOL = 62, CIME = 66, HAUT = 24;
const colline = (x) => HAUT * Math.exp(-(((x - CIME) / 26) ** 2)) + 11 * Math.exp(-(((x - 122) / 17) ** 2)) + 7 * Math.exp(-(((x - 6) / 16) ** 2));
const frequence = (f) => (f < 1000 ? [String(Math.round(f)), ''] : [f < 9950 ? (f / 1000).toFixed(1) : String(Math.round(f / 1000)), 'K']);

export function dessiner(T, { v, actif, force }, t) {
  const [bits, freq, gigue, mix] = v, libre = actif < 0, m = mix / 100, son = force ?? Math.max(niveau(4, t), niveau(1, t) * 0.7);
  const haut = HAUT / (1 + (bits - 1) * 0.9), large = Math.max(1, Math.round(32 ** (Math.log(48000 / freq) / Math.log(480)))), souffle = 0.84 + 0.16 * son, coup = Math.floor(pas(t) + 1e-6) % 16;
  const marche = haut < 1.8 ? 0 : haut;
  // une marche : la hauteur de la colline là où on la mesure, arrondie ; la gigue déplace l'endroit
  const niv = (k) => { const x = CIME + k * large, h = colline(x + (k ? (hasard(k + 40, coup) - 0.5) * (gigue / 100) * 22 : 0)) * souffle; return marche ? Math.round(h / marche) * marche : h; };
  const P = [], n0 = Math.ceil((CIME + large) / large), n1 = Math.ceil((128 - CIME + large) / large);
  for (let k = -n0; k <= n1; k++) { const a = CIME + (k - 0.5) * large, b = a + large, h = niv(k), y = (x) => { const q = SOL - mel(colline(x) * souffle, h, m); return marche && m > 0.98 ? grille(q) : q; }; P.push([grille(a), y(a)], [grille(b), y(b)]); }
  const n = mel(7, 15, m) * (libre || actif < 4 ? 1 : 0.42);
  // l'arbre, d'abord rond
  const pied = grille(SOL - mel(colline(CIME) * souffle, niv(0), m)), r = grille(5 * mel(1, borne((bits - 1) / 7), m));
  T.trait([[CIME, pied], [CIME, pied - (T.hd ? 5 : 4)]], n * 0.8); T.trait(cadre(CIME - 5, pied - 15, 11, 11, r), n);
  // derrière, la colline d'avant l'effet : ce qu'il y a perdu
  if (marche || large > 2) T.trait(Array.from({ length: 128 }, (_, x) => [x, SOL - colline(x) * souffle]), 4 * m);
  T.trait(P, n);

  // le nom de l'effet est aussi celui de sa première molette : les bits
  fin(T, 1, 1, 'BITS', 3, libre ? 15 : actif === 0 ? 15 : 6, 2); finAuCentre(T, 16, 18, String(bits), 3, grisNombre(actif, 0));
  const F = frequence(freq); let x = 48; petitAuCentre(T, x, 1, 'FREQ', grisMot(actif, 1));
  if (!F[1]) finAuCentre(T, x, 9, F[0], 2, grisNombre(actif, 1)); else { const l = largeurFin(F[0], 2) + 6, g = grille(x - l / 2 + 0.5); fin(T, g, 9, F[0], 2, grisNombre(actif, 1)); petit(T, g + l - 4, 13, F[1], grisMot(actif, 1)); }
  [[80, 'JITTER', gigue, 2], [112, 'MIX', mix, 3]].forEach(([x, nom, q, i]) => { petitAuCentre(T, x, 1, nom, grisMot(actif, i)); finAuCentre(T, x, 9, String(q), 2, grisNombre(actif, i)); });
}

/** Dessiner par une fenêtre : rien ne change autour, pas même ce qu'elle cache. */
function parLa(T, x0, y0, x1, y1, f) { const p = T.p.slice(); T.fenetre(x0, y0, x1, y1); f(); T.fenetre(); for (let i = 0; i < p.length; i++) { const x = i % 128, y = (i - x) / 128; if (x < x0 || x > x1 || y < y0 || y > y1) T.p[i] = p[i]; } }
/** La pieuvre cachée : elle descend l'escalier d'un saut par temps, puis le remonte. */
export function cachette(T, { v, force }, t, vie) {
  if (!vie) return;
  const [bits, freq, gigue, mix] = v, son = force ?? Math.max(niveau(4, t), niveau(1, t) * 0.7), haut = HAUT / (1 + (bits - 1) * 0.9), marche = haut < 1.8 ? 0 : haut, large = Math.max(1, Math.round(32 ** (Math.log(48000 / freq) / Math.log(480)))), souffle = 0.84 + 0.16 * son, coup = Math.floor(pas(t) + 1e-6) % 16;
  const sol = (x) => { const k = Math.round((x - CIME) / large), c = CIME + k * large, h = colline(large > 1 ? c + (k ? (hasard(k + 40, coup) - 0.5) * (gigue / 100) * 22 : 0) : x) * souffle; return SOL - mel(colline(x) * souffle, marche ? Math.round(h / marche) * marche : h, mix / 100); };
  const temps = (pas(t) / 4) % 4, i = Math.floor(temps), f = temps - i, ou = [80, 92, 104, 92, 80], u = borne((f - 0.35) / 0.65), x = mel(ou[i], ou[i + 1], u), y = mel(sol(ou[i]), sol(ou[i + 1]), u) - Math.sin(u * Math.PI) * 6, s = f < 0.35 ? Math.sin((f / 0.35) * Math.PI) : 0;
  parLa(T, 0, 18, 127, vie < 1 ? grille(sol(x)) - 1 : 63, () => mini(T, x, grille(y) - 1 + (1 - vie) * 15, { pose: u > 0 && u < 1 ? 'saute' : 'debout', temps: 0, r: 3.8, du: i < 2 ? 0.35 : -0.35, dv: -0.3 - s * 0.3 }));
}
