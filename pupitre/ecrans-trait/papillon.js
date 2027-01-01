// TREMOLO : un papillon. Il bat des ailes à la vitesse de l'effet, plus ou moins fort selon la profondeur. Derrière lui,
// en pointillé, le chemin qu'il a volé : c'est la forme du battement. Sa part l'éclaire.
import { arc, bezier, borne, mel, TOUR } from './toile.js';
import { fin, finAuCentre, grisMot, grisNombre, petitAuCentre } from './lettres.js';
import { place, regard, souple, tete } from './poulpe.js';
import { secondes } from './musique.js';

const FORMES = ['SINE', 'TRI', 'SQUARE', 'SAW', 'DOWN'];
/** Le battement, de 0 à 1, à la phase p ; les sauts sont adoucis, sinon l'aile disparaît d'un coup. */
const onde = (f, p) => { p -= Math.floor(p); switch (f) {
  case 0: return 0.5 - 0.5 * Math.cos(p * TOUR); case 1: return 1 - Math.abs(2 * p - 1);
  case 2: return borne(Math.min(p / 0.04, (0.54 - p) / 0.04)); case 3: return borne(Math.min(p / 0.94, (1 - p) / 0.06)); default: return borne(Math.min(p / 0.06, (1 - p) / 0.94)); } };
export const FICHE = {
  titre: 'EFFECT · TREMOLO', figure: 'un papillon',
  molettes: [
    { nom: 'RATE', de: 0.01, a: 20, app: 'la vitesse, en Hz (exponentiel)', clic: 'revient à la valeur de l’effet' },
    { nom: 'DEPTH', de: 0, a: 100, app: 'la profondeur', clic: 'revient à la valeur de l’effet' },
    { nom: 'SHAPE', choix: FORMES, app: 'la forme de la modulation', clic: 'revient à SINE' },
    { nom: 'MIX', de: 0, a: 100, app: 'la part de l’effet', clic: 'coupe l’effet, ou le remet' },
  ],
  donnees: [{ cle: 'phase', quoi: 'où en est la modulation, de 0 à 1 ; l’essai la calcule', quand: '25 fois par seconde' }],
  repos: { v: [1.75, 70, 0, 90], t: secondes(9.6) },
  tourne: { actif: 2, v: [1.75, 70, 2, 90], t: secondes(9.6) },
  boucle: 32,
};
const hertz = (x) => (x < 1 ? x.toFixed(2) : x < 10 ? x.toFixed(1) : String(Math.round(x)));
const C = [31, 25], PENCHE = -0.22;

export function dessiner(T, { v, actif, phase }, t) {
  const [vite, fond, forme, part] = v, libre = actif < 0, ph = phase ?? t * Math.min(vite, 5), g = (i) => (libre || actif === i ? 1 : 0.55), d = fond / 100;
  const replie = 1 - 0.74 * d * onde(forme, ph), n = mel(4, 15, part / 100) * Math.max(g(1), g(3), g(0) * 0.8), c = Math.cos(PENCHE), s = Math.sin(PENCHE);
  const P = ([x, y]) => [C[0] + x * c - y * s, C[1] + x * s + y * c];
  // les ailes : replier, c'est les serrer contre le corps
  for (const q of [-1, 1]) {
    const W = (l) => l.map(([x, y]) => P([q * (1 + x * replie), y - x * (1 - replie) * 0.25]));
    if (T.hd) { // des ailes d'un seul tenant : la pointe ronde, le bord un peu creux
      T.trait(W([...bezier([0, -1.5], [6, -10], [14, -19.5], [23, -19.8], 40), ...bezier([23, -19.8], [27.6, -19.9], [24, -12], [21.6, -5.5], 30), ...bezier([21.6, -5.5], [19.6, 0.4], [8, 1.2], [0, 0.6], 40)]), n);
      T.trait(W([...bezier([0, 1.6], [7, 1], [16.6, 1.6], [17.8, 7], 40), ...bezier([17.8, 7], [18.8, 11.6], [14.6, 13], [13.6, 16.8], 30), ...bezier([13.6, 16.8], [12.6, 20.4], [5.4, 13.6], [0, 4.6], 40)]), n);
      if (replie > 0.45) { T.trait(W(bezier([7.5, -4.6], [11, -7], [14.5, -10], [18, -14.2])), n * 0.5); T.trait(W(bezier([6.4, 5.6], [9, 6.4], [11, 8], [12.6, 10.6])), n * 0.5); }
      const A = bezier([0, -6], [q * 0.6, -10], [q * 2.4, -13], [q * 5, -15]).map(P); T.trait(A, n * 0.8); T.trait([A[A.length - 1]], n * 0.8, { e: 1.7 }); continue;
    }
    T.trait(W([...bezier([0, -2], [7, -10], [15, -19], [24, -19]), ...bezier([24, -19], [28, -17], [22, -9], [20, -3]), ...bezier([20, -3], [17, 1], [7, 1], [0, 0])]), n);
    T.trait(W([...bezier([3, 3], [9, 2], [17, 3], [18, 8]), ...bezier([18, 8], [18, 13], [14, 14], [13, 18]), ...bezier([13, 18], [8, 18], [4, 11], [0, 5])]), n);
    if (replie > 0.45) { T.trait(W([[9, -5], [18, -13]]), n * 0.5); T.trait(W([[7, 7], [12, 11]]), n * 0.5); }
    T.trait([P([0, -6]), P([q * 2, -11]), P([q * 5, -15])], n * 0.8);
  }
  if (T.hd) { const K = arc(0, 1.2, 1.15, 7.6).map(P); T.cacher(K); T.trait(K, n); } else T.trait([P([0, -6]), P([0, 9])], n, { e: 1.8 });
  // le chemin : la forme, en pointillé, qui s'éloigne derrière lui
  const l = mel(64, 12, Math.log(vite / 0.01) / Math.log(2000)), pts = []; for (let x = 66; x <= 127; x += 0.5) pts.push([x, 39 - mel(1, 13, d) * onde(forme, ph - (x - 62) / l)]);
  T.trait(pts, (u) => mel(15, 6, u) * Math.max(g(2), g(0), g(1)), { tirets: [2.2, 1.8] });

  fin(T, 65, 51, 'TREMOLO', 3, libre ? 15 : 6, 2);
  const mots = [hertz(vite), fond, FORMES[forme], part];
  FICHE.molettes.forEach(({ nom }, i) => { const y = i < 2 ? 48 : 1; petitAuCentre(T, 16 + i * 32, y, nom, grisMot(actif, i)); finAuCentre(T, 16 + i * 32, y + 7, mots[i], 2, grisNombre(actif, i)); });
}

/** La pieuvre cachée : elle voudrait l'attraper. À chaque battement, elle saute, les bras tendus, et retombe sur le nom de l'effet. */
export function cachette(T, { v, phase }, t, vie) {
  if (vie <= 0) return;
  const ph = phase ?? t * Math.min(v[0], 5), p = ((ph / 2) % 1 + 1) % 1, saut = p < 0.7 ? Math.sin((p / 0.7) * Math.PI) : 0, tasse = p >= 0.7 ? Math.sin(((p - 0.7) / 0.3) * Math.PI) : 0;
  const x = 71 + 64 * (1 - vie), sol = 49 - 7 * saut, C = { x: x - 1.5 * saut, y: sol - 4 + 1.2 * tasse, r: 3.9, rot: -0.05 - 0.03 * saut, ey: 1 - 0.1 * tasse }, h = C.y - 5 - 6 * saut + 3 * tasse;
  T.fenetre(60, 18, 127, 49); T.cacher(tete(C));
  if (T.hd) { // les bras passent derrière la tête
    const L = [-1, 1].map((c) => { const a = place(C, 3 * c, 0); return souple([a, [a[0] + c * 0.9, a[1] + 2], [x + c * 2.7 + saut, sol + 0.5 * saut]], 10); });
    for (const c of [-1, 1]) T.trait(souple([place(C, 3 * c, 0.6), [C.x + c * 4.2, C.y + 0.2], [C.x + c * 7, h + 4.6], [C.x + c * 8, h]], 14), 15); T.cacher(tete(C)); T.trait([...L[0].reverse(), ...tete(C).slice(1, -1), ...L[1]], 15);
    regard(T, C, 'ouverts', { du: -1, dv: 1 }); T.fenetre(); return; }
  T.trait([[x - 2.6 + saut, sol + 0.5 * saut], ...tete(C), [x + 2.6 + saut, sol + 0.5 * saut]], 15); // les jambes
  for (const c of [-1, 1]) T.trait(souple([[C.x + c * 1.1, C.y - 0.5], [C.x + c * 5, C.y - 0.5], [C.x + c * 7.5, h + 3], [C.x + c * 7.5 - 1.5, h]], 6), 15);
  regard(T, C, 'ouverts', { du: -1, dv: 1 }); T.fenetre();
}
