// FLANGER : un éventail. Il s'ouvre et se ferme à la vitesse de l'effet, d'autant plus grand que sa profondeur. Ses plis
// sont le peigne du filtre : le retour les éclaire, ou les perce s'il est négatif. Sa part éclaire la feuille.
import { arc, borne, mel, sur, TOUR } from './toile.js';
import { fin, finAuCentre, grisMot, grisNombre, petitAuCentre } from './lettres.js';
import { place, regard, souple, tete } from './poulpe.js';
import { niveau, secondes } from './musique.js';

export const FICHE = {
  titre: 'EFFECT · FLANGER', figure: 'un éventail',
  molettes: [
    { nom: 'RATE', de: 0.01, a: 20, app: 'la vitesse, en Hz (exponentiel)', clic: 'revient à la valeur de l’effet' },
    { nom: 'DEPTH', de: 0, a: 100, app: 'la profondeur', clic: 'revient à la valeur de l’effet' },
    { nom: 'FEEDBACK', de: -100, a: 100, app: 'le retour', clic: 'revient à 0' },
    { nom: 'MIX', de: 0, a: 100, app: 'la part de l’effet', clic: 'coupe l’effet, ou le remet' },
  ],
  donnees: [
    { cle: 'phase', quoi: 'où en est la modulation, de 0 à 1 ; l’essai la calcule', quand: '25 fois par seconde' },
    { cle: 'niveau', quoi: 'le niveau de la piste, de 0 à 1 : les plis brillent', quand: '25 fois par seconde' },
  ],
  repos: { v: [0.29167, 90, 65, 80], piste: 0, t: secondes(17.5) },
  tourne: { actif: 2, v: [0.29167, 90, -70, 80], t: secondes(17.5) },
  boucle: 32,
};
const hertz = (x) => (x < 1 ? x.toFixed(2) : x < 10 ? x.toFixed(1) : String(Math.round(x)));
const P = [96, 60], R = 36, PLIS = 12;

export function dessiner(T, { v, actif, piste, phase }, t) {
  const [vite, fond, retour, part] = v, libre = actif < 0, son = niveau(piste, t), ph = phase ?? t * Math.min(vite, 5), lfo = 0.5 - 0.5 * Math.cos(TOUR * ph);
  const o = mel(0.02, 0.215, (fond / 100) * mel(0.3, 1, lfo)), mix = mel(0.35, 1, part / 100), f = Math.abs(retour) / 100, g = (i) => (libre || actif === i ? 1 : 0.6);
  const bord = 15 * mix * Math.max(g(3), g(1), g(0)), A = (k) => mel(-o, o, k / PLIS), ecart = ((2 * o) / PLIS) * TOUR;
  // la feuille : le bord en dents, un pli rentre, un pli sort ; puis sa lisière près du manche
  const dents = Array.from({ length: PLIS + 1 }, (_, k) => sur(...P, k % 2 ? R - 2.5 : R, A(k)));
  T.trait(dents, bord); if (o > 0.02) T.trait(arc(...P, 17, 17, -o, o), bord * 0.75);
  // les branches, du manche à la feuille ; on n'en trace que ce qui ne se touche pas
  for (let k = 0; k <= PLIS; k++) {
    const garde = k === 0 || k === PLIS; if (garde && (k === 0 || o > 0.01)) { T.trait([P, sur(...P, R, A(k))], bord); continue; }
    // les plis impairs s'effacent les premiers, puis un sur deux de ceux qui restent ; celui du milieu, jamais
    const j = Math.abs(k - PLIS / 2), saut = !j ? 9 : j % 2 ? 1 : j % 4 ? 2 : 4, clair = borne(ecart * saut * 26 - 2.6); if (garde || !clair) continue;
    const tige = borne(ecart * 8 * 2 - 2.4); if (tige && j % 2 === 0) T.trait([sur(...P, 8, A(k)), sur(...P, 15, A(k))], bord * 0.55 * tige);
    const de = 19 + 6 * (1 - clair);
    const n = mel(3, 15, f) * mix * mel(0.8, 1, son) * g(2) * clair; if (retour > 0) T.trait([sur(...P, de, A(k)), sur(...P, k % 2 ? R - 5 : R - 2, A(k))], n);
    if (retour < 0) T.trait([sur(...P, de, A(k)), sur(...P, R - 5, A(k))], n, { tirets: [1.7, 2] });
  }
  if (T.hd) T.cacher(arc(...P, 2)); T.rond(...P, 2, bord);
  fin(T, 1, 51, 'FLANGER', 3, libre ? 15 : 6, 2);
  const mots = [hertz(vite), fond, (retour > 0 ? '+' : '') + retour, part];
  FICHE.molettes.forEach(({ nom }, i) => { petitAuCentre(T, 16 + i * 32, 1, nom, grisMot(actif, i)); finAuCentre(T, 16 + i * 32, 8, mots[i], 2, grisNombre(actif, i)); });
}

/** La pieuvre cachée : elle prend le frais. Debout sur le nom de l'effet, elle penche quand l'éventail s'ouvre. */
export function cachette(T, { v, phase }, t, vie) {
  if (vie <= 0) return;
  const [vite, fond] = v, ph = phase ?? t * Math.min(vite, 5), air = Math.max(0, Math.sin(TOUR * ph)) * (0.3 + 0.7 * (fond / 100)), x = 46 - 58 * (1 - vie), marche = vie < 1, y = 48.5;
  // arrivée, elle tend les bras au vent et ferme les yeux
  const C = { x: x - air * 1.5, y: y - 4, r: 4, rot: marche ? 0.02 * Math.sin(vie * 30) : -0.055 * air }, u = Math.sin(TOUR * ph * 6) * air;
  if (T.hd) { const a = place(C, -3, 0), b = place(C, 3, 0); T.cacher(tete(C)); T.trait([...souple([[C.x - 5.8 - 3 * air, C.y + 0.6 - 5 * air + u], [C.x - 4.4, C.y + 1.9 - 1.5 * air], [x - 2.7, y - 0.2], [a[0] - 0.5, a[1] + 1.8], a], 14), ...tete(C).slice(1, -1), ...souple([b, [b[0] + 0.5, b[1] + 1.8], [x + 2.7, y - 0.2], [C.x + 4.4 - air, C.y + 1.9 - 1.5 * air], [C.x + 5.8 - 2 * air, C.y + 0.6 - 6 * air - u]], 14)], 15); }
  else { T.cacher(tete(C)); T.trait([...souple([[C.x - 5.5 - 3 * air, C.y + 1 - 5 * air + u], [C.x - 4, C.y + 1.5 - 1.5 * air], [x - 2.4, y], [C.x - 1.1, C.y]], 6), ...tete(C), ...souple([[C.x + 1.1, C.y], [x + 2.4, y], [C.x + 4 - air, C.y + 1.5 - 1.5 * air], [C.x + 5.5 - 2 * air, C.y + 1 - 6 * air - u]], 6)], 15); }
  regard(T, C, air > 0.25 && !marche ? 'clos' : 'ouverts', { du: 1 });
  if (air > 0.15) for (const [q, l] of [[-9, 0], [-13, 3]]) T.trait([[x + 8 + l - ((ph * 40) % 3), y + q], [x + 11 + l - ((ph * 40) % 3), y + q]], 9 * air + 3);
}
