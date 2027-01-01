// L'ALLUMAGE, d'une autre façon : une pelote entre en roulant, et son fil la dessine d'un seul trait. Elle rapetisse à mesure,
// file sous le nom, lettre après lettre, et sort. Gravé dans la carte : moins de deux secondes.
import { arc, bezier, borne, grille, lisse, mel } from './toile.js';
import { adoucir, tete, yeux } from './poulpe.js';
import { DROITE, DUREE, GAUCHE, LOGO, moment, nom } from './allume-encre.js';
import { secondes } from './musique.js';

const RIEN = { nom: '' };
export const FICHE = {
  titre: 'À L’ALLUMAGE · YARN', figure: 'une pelote roule, son fil la dessine',
  molettes: [RIEN, RIEN, RIEN, RIEN], donnees: [],
  repos: { v: [0, 0, 0, 0], t: secondes(8.2) }, tourne: { t: secondes(13.2) }, boucle: DUREE,
};
/** Le chemin du fil : il entre par la gauche, fait la pieuvre, et s'en va sous le nom. */
const faire = (elle, bas) => { const P = [[-14, 41], ...elle, ...bas, [146, 46]], s = [0]; P.forEach(([x, y], i) => i && s.push(s[i - 1] + Math.hypot(x - P[i - 1][0], y - P[i - 1][1]))); return { ELLE: elle, CHEMIN: P, LONG: s, DE: s[1], A: s[elle.length], FIN: s.at(-1) }; };
const BRUT = [...[...GAUCHE].reverse(), ...tete(LOGO), ...DROITE], POINTS = faire(BRUT, [[48, 44], [52, 46]]), FIN_ = faire(adoucir(BRUT), bezier([45, 41], [49, 41.6], [50, 46], [57, 46], 24).slice(1));
const versPoint = ({ CHEMIN, LONG }) => (s) => { let i = 1; while (i < CHEMIN.length - 1 && LONG[i] < s) i++; const u = borne((s - LONG[i - 1]) / (LONG[i] - LONG[i - 1] || 1)); return [mel(CHEMIN[i - 1][0], CHEMIN[i][0], u), mel(CHEMIN[i - 1][1], CHEMIN[i][1], u)]; };
export function dessiner(T, _, t) {
  const { ELLE, CHEMIN, LONG, DE, A, FIN } = grille.fine ? FIN_ : POINTS, point = versPoint(grille.fine ? FIN_ : POINTS);
  const p = moment(t), s = p < 11 ? mel(0, A, 0.75 * (p / 11) + 0.25 * lisse(p / 11)) : mel(A, FIN, ((p - 11) / 5) ** 1.2), queue = p > 14.5 ? mel(A, FIN, ((p - 14.5) / 2.6) ** 1.3) : 0;
  // le fil : derrière la pelote ; à la fin, il part avec elle et ne laisse que la pieuvre
  if (p >= 17.1) T.trait(ELLE, 15);
  else {
    const de = Math.min(DE, borne((p - 3) / 3) * DE), bout = Math.min(s, FIN), L = [point(de), ...CHEMIN.filter((_, i) => LONG[i] > de && LONG[i] < (queue ? Math.min(A + 0.01, bout) : bout)), ...(queue ? [] : [point(bout)])];
    T.trait(L, 15); if (queue && queue < FIN) T.trait([point(queue), ...CHEMIN.filter((_, i) => LONG[i] > queue && LONG[i] < bout), point(bout)], 15);
  }
  // la pelote, un peu en l'air : elle suit le fil sans chaque secousse
  const r = mel(8, 2.4, borne(s / A) ** 1.4); let [x, y] = [0, 0]; for (const d of [-6, -3, 0, 3, 6]) { const q = point(borne(s + d, 0, FIN)); x += q[0] / 5; y += q[1] / 5; }
  if (x < 134) {
    const tour = -s / 34, O = arc(x, y, r); T.cacher(O); T.trait(O, 15);
    if (r > 3.4) for (const [d, e] of [[0, 0.42], [0.17, 0.42], [0.34, 0.42]]) T.trait(arc(x, y, r * 0.86, r * e, 0.78, 1.22, tour + d), 8);
  }
  if (p > 7) yeux(T, LOGO, p > 17.4 && p < 18.1 ? { og: 0, od: 0 } : { du: 2 * borne((x - 24) / 20, -1, 1) * (1 - lisse((p - 15) / 1.5)), dv: borne((24 - y) / 12, -1, 1) * (1 - lisse((p - 15) / 1.5)) });
  nom(T, (i) => (p > 17.3 ? 1 : p > 11 ? (x - 50 - i * 10) / 6 : 0));
}
