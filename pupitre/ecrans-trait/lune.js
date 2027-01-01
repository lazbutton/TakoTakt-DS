// PHASER : les phases de la lune. Autant de lunes en ligne que d'étages ; elles croissent et décroissent l'une après
// l'autre, à la vitesse de l'effet. Sans profondeur, elles restent pleines ; sans part, on n'en voit que l'ombre.
import { arc, grille, mel, TOUR } from './toile.js';
import { fin, finAuCentre, grisMot, grisNombre, petitAuCentre } from './lettres.js';
import { place, regard, souple, tete } from './poulpe.js';
import { niveau, secondes } from './musique.js';

const ETAGES = [2, 4, 6, 8, 12];
export const FICHE = {
  titre: 'EFFECT · PHASER', figure: 'les phases de la lune',
  molettes: [
    { nom: 'STAGES', choix: ETAGES.map(String), app: 'le nombre d’étages', clic: 'revient à 4' },
    { nom: 'RATE', de: 0.01, a: 20, app: 'la vitesse, en Hz (exponentiel)', clic: 'revient à la valeur de l’effet' },
    { nom: 'DEPTH', de: 0, a: 100, app: 'la profondeur', clic: 'revient à la valeur de l’effet' },
    { nom: 'MIX', de: 0, a: 100, app: 'la part de l’effet', clic: 'coupe l’effet, ou le remet' },
  ],
  donnees: [
    { cle: 'phase', quoi: 'où en est la modulation, de 0 à 1 ; l’essai la calcule', quand: '25 fois par seconde' },
    { cle: 'niveau', quoi: 'le niveau de la piste, de 0 à 1 : l’éclat des lunes', quand: '25 fois par seconde' },
  ],
  repos: { v: [2, 0.29167, 100, 90], piste: 0, t: secondes(6) },
  tourne: { actif: 0, v: [3, 0.29167, 100, 90], t: secondes(6) },
  boucle: 32,
};
const hertz = (x) => (x < 1 ? x.toFixed(2) : x < 10 ? x.toFixed(1) : String(Math.round(x)));
const Y = 31;

/** Une lune : p, sa phase (0 et 1 : nouvelle, 0,5 : pleine) ; éclairée à droite quand elle croît, à gauche ensuite. */
function lune(T, x, r, p, n, ombre) {
  T.trait(arc(x, Y, r), ombre);
  if (p < 0.03 || p > 0.97) return;
  const c = p < 0.5 ? 1 : -1, k = grille(Math.cos(p * TOUR) * r) * c; // le terminateur : une demi-ellipse, creuse avant le quartier
  T.trait(arc(x, Y, r, r, 0, 0.5 * c), n);
  if (Math.abs(p - 0.5) > 0.04) T.trait(Array.from({ length: 33 }, (_, i) => { const a = (i / 32) * Math.PI; return [x + Math.sin(a) * k, Y - Math.cos(a) * r]; }), n);
  else T.trait(arc(x, Y, r, r, 0, -0.5 * c), n);
}

export function dessiner(T, { v, actif, piste, phase }, t) {
  const [e, vite, fond, part] = v, libre = actif < 0, N = ETAGES[e], r = [13, 13, 9, 6, 4][e], ph = phase ?? t * Math.min(vite, 5), son = niveau(piste, t);
  const tours = mel(0.5, 1.5, Math.log(vite / 0.01) / Math.log(2000)), n = mel(4, 15, part / 100) * mel(0.8, 1, son);
  // le chemin des lunes, pointé entre elles
  const X = Array.from({ length: N }, (_, i) => grille((128 * (i + 0.5)) / N - (N === 6 || N === 12 ? 0.5 : 0)));
  for (let x = 0; x < 128; x += 4) if (X.every((q) => Math.abs(q - x) > r + 2)) T.pt(x, Y, libre || actif === 1 ? 6 : 4);
  X.forEach((x, i) => { const f = (((ph + (i / N) * tours) % 1) + 1) % 1; lune(T, x, r, 0.5 + (f - 0.5) * (fond / 100), n, libre ? 4 : 3); });
  fin(T, 1, 1, 'PHASER', 3, libre ? 15 : 6);
  const mots = [String(N), hertz(vite), fond, part];
  FICHE.molettes.forEach(({ nom }, i) => { finAuCentre(T, 16 + i * 32, 48, mots[i], 2, grisNombre(actif, i)); petitAuCentre(T, 16 + i * 32, 59, nom, grisMot(actif, i)); });
}

/** La pieuvre cachée : assise sur une lune, les jambes dans le vide. Elle dort quand la lune est noire, et se réveille avec elle. */
export function cachette(T, { v, phase }, t, vie) {
  if (vie <= 0) return;
  const [e, vite, fond] = v, N = ETAGES[e], r = [13, 13, 9, 6, 4][e], ph = phase ?? t * Math.min(vite, 5), tours = mel(0.5, 1.5, Math.log(vite / 0.01) / Math.log(2000)), i = Math.ceil(N * 0.8) - 1;
  const x = grille((128 * (i + 0.5)) / N - (N === 6 || N === 12 ? 0.5 : 0)), f = (((ph + (i / N) * tours) % 1) + 1) % 1, clair = 1 - 2 * Math.abs((f - 0.5) * (fond / 100));
  // elle descend du ciel et se pose ; dans le noir, elle s'affaisse
  const dort = clair < 0.3, haut = Y - r, C = { x, y: haut - 1 - 30 * (1 - vie) * (1 - vie), r: 3.8, ey: dort ? 0.86 : 1, ex: dort ? 1.08 : 1, rot: dort ? 0.03 : 0.012 * Math.sin((t / secondes(8)) * TOUR) }, w = 0.6 * Math.sin((t / secondes(8)) * TOUR);
  if (T.hd) { // elle est assise au bord : la lune ne s'efface que sous elle
    const a = place(C, -3, 0), b = place(C, 3, 0); T.cacher([[x - 3.6, haut + 2.4], [x - 2.6, haut - 3], [x + 2.6, haut - 3], [x + 3.6, haut + 2.4], [x, haut + 2.6]].map(([u, z]) => [u, z + C.y - haut + 1])); T.cacher(tete(C));
    T.trait([...souple([[x - 3.2 + w, C.y + 6.2], [x - 3.5, C.y + 3], [x - 2.2, C.y + 1.2], a], 14), ...tete(C).slice(1, -1), ...souple([b, [x + 2.2, C.y + 1.2], [x + 3.5, C.y + 3], [x + 3.2 + w, C.y + 6.2]], 14)], 15); regard(T, C, dort ? 'clos' : 'ouverts'); return;
  }
  T.cacher([[x - 5, haut + 4], [x - 4, haut - 4], [x + 4, haut - 4], [x + 5, haut + 4]].map(([a, b]) => [a, b + C.y - haut + 1])); T.cacher(tete(C));
  T.trait([...souple([[x - 3 + w, C.y + 6], [x - 3.4, C.y + 2.6], [x - 1, C.y]], 5), ...tete(C), ...souple([[x + 1, C.y], [x + 3.4, C.y + 2.6], [x + 3 + w, C.y + 6]], 5)], 15); regard(T, C, dort ? 'clos' : 'ouverts');
}
