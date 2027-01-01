// EFFET · PUMP : un accordéon. À chaque coup de ce qui le presse, il se referme d'un bloc, reste serré, puis reprend son
// souffle : c'est exactement ce que l'effet fait au son.
import { mini } from './poulpe.js';
import { borne, grille, lisse, mel } from './toile.js';
import { fin, grisMot, grisNombre, petitAuCentre } from './lettres.js';
import { frappe, FUTS, note, PISTES, secondes } from './musique.js';

const temps = (ms) => (ms < 1000 ? String(Math.round(ms)) : `${(ms / 1000).toFixed(1)} S`);
const SOURCES = [...FUTS, ...PISTES.filter((p) => !p.kit).map((p) => p.nom)];
export const FICHE = {
  titre: 'EFFECT · PUMP', figure: 'un accordéon qui respire',
  molettes: [
    { nom: 'FROM', choix: SOURCES, app: 'ce qui commande l’effet : un fût ou une piste', clic: 'revient au kick' },
    { nom: 'AMOUNT', de: 0, a: 100, app: 'profondeur de l’effet', clic: 'revient à 60' },
    { nom: 'HOLD', de: 0, a: 1000, app: 'le temps qu’il reste serré, en ms (exponentiel)', clic: 'revient à 0' },
    { nom: 'RELEASE', de: 5, a: 2000, app: 'le temps qu’il met à se rouvrir, en ms (exponentiel)', clic: 'revient à 200' },
  ],
  donnees: [
    { cle: 'v', quoi: 'les quatre réglages', quand: 'quand ils changent' },
    { cle: 'sources', quoi: 'les noms de ce qui peut le presser : les fûts, les pistes', quand: 'quand la liste change' },
    { cle: 'age', quoi: 'depuis combien de temps la source a frappé, en secondes, et sa force', quand: 'à chaque coup' },
  ],
  repos: { v: [0, 62, 30, 210], t: secondes(17.9) },
  tourne: { actif: 1, v: [0, 95, 30, 210], t: secondes(16.7) },
  boucle: 16,
};
const PLIS = 7;

export function dessiner(T, { v, actif, sources = SOURCES, age, coup }, t) {
  const [de, dose, tenue, retour] = v, libre = actif < 0, k = libre || actif > 0 ? 1 : 0.5, nom = sources[de];
  const q = age === undefined ? (de < FUTS.length ? frappe(de, t) : ((n) => ({ age: n.age, force: n.f }))(note(nom, t))) : { age: age / secondes(1), force: coup }, a = q.age * secondes(1);
  const serre = (dose / 100) * mel(0.6, 1, q.force) * lisse(a / 0.03) * (a < tenue / 1000 ? 1 : Math.exp(-(a - tenue / 1000) / (retour / 1000)));
  // il s'arrondit en s'ouvrant : (u, w), le long et en travers du soufflet, posés sur un arc
  const s = borne(serre), D = grille(mel(82, 34, s)), tour = mel(0.54, 0.002, s), R = D / tour;
  const pose = (u, w) => { const f = (borne(u, 0, D) / D - 0.5) * tour, c = Math.cos(f), z = Math.sin(f), d = u - borne(u, 0, D), r = R - w; return [r * z + d * c, -r * c + d * z]; };
  // le bas de la boîte de gauche ne bouge pas ; le milieu tombe juste sur la grille
  const ox = grille(Math.min(pose(-15, -12)[0], pose(-15, 12)[0])), y0 = R + grille(48 - R - pose(-15, 12)[1]), P = (u, w) => { const [x, y] = pose(u, w); return [x - ox + 4, y + y0]; };
  const n = 14 * k, ligne = (L) => L.map(([u, w]) => P(u, w));
  // les plis : dehors, dedans, dehors
  const h = [], b = []; for (let i = 0; i <= PLIS * 2; i++) { const u = (i / (PLIS * 2)) * D, e = i % 2 ? 11 : 8; h.push([u, -e]); b.push([u, e]); if (i % 2) T.trait(ligne([[u, -e], [u, e]]), 10 * k); }
  T.trait(ligne(h), n); T.trait(ligne(b), n);
  // les boîtes : les boutons à gauche, le clavier à droite
  for (const [g, d] of [[-15, 0], [D, D + 16]]) { const Q = ligne([[g, -12], [d, -12], [d, 12], [g, 12], [g, -12]]); T.cacher(Q); T.trait(Q, n); }
  for (const w of [-8, -4, 0, 4, 8]) for (const u of [-10, -5]) { const [x, y] = P(u, w); if (T.hd) T.trait(Array.from({ length: 33 }, (_, j) => [x + 0.75 * Math.cos((j / 16) * Math.PI), y + 0.75 * Math.sin((j / 16) * Math.PI)]), 9 * k); else T.pt(x, y, 9 * k); }
  T.trait(ligne([[D + 8, -12], [D + 8, 12]]), 8 * k); for (const w of [-7, -2, 3, 8]) T.trait(ligne([[D + 8, w], [D + 16, w]]), 8 * k);
  // le coup qui le presse
  if (a < 0.16 && dose) for (const w of [-7, 0, 7]) { const e = D + 20 + a * 20 + (w ? 0 : -1); T.trait(ligne([[e, w], [e + 5, w]]), 15 * q.force * (1 - a / 0.18)); }

  fin(T, 1, 1, 'PUMP', 3, libre ? 15 : 6, 2);
  const mots = [nom, String(dose), temps(tenue), temps(retour)];
  FICHE.molettes.forEach(({ nom }, i) => { petitAuCentre(T, i === 3 ? 111 : 16 + i * 32, 51, nom, grisMot(actif, i)); petitAuCentre(T, i === 3 ? 111 : 16 + i * 32, 59, mots[i], grisNombre(actif, i)); });
}

/** Dessiner par une fenêtre : rien ne change autour, pas même ce qu'elle cache. */
function parLa(T, x0, y0, x1, y1, f) { const p = T.p.slice(); T.fenetre(x0, y0, x1, y1); f(); T.fenetre(); for (let i = 0; i < p.length; i++) { const x = i % 128, y = (i - x) / 128; if (x < x0 || x > x1 || y < y0 || y > y1) T.p[i] = p[i]; } }
/** La pieuvre cachée : assise sur le soufflet. Chaque coup qui le serre la fait sauter en l'air. */
export function cachette(T, { v, sources = SOURCES, age, coup }, t, vie) {
  if (!vie) return;
  const [de, dose, tenue, retour] = v, q = age === undefined ? (de < FUTS.length ? frappe(de, t) : ((n) => ({ age: n.age, force: n.f }))(note(sources[de], t))) : { age: age / secondes(1), force: coup }, a = q.age * secondes(1);
  const s = borne((dose / 100) * mel(0.6, 1, q.force) * lisse(a / 0.03) * (a < tenue / 1000 ? 1 : Math.exp(-(a - tenue / 1000) / (retour / 1000)))), D = grille(mel(82, 34, s)), R = D / mel(0.54, 0.002, s), f = D / R / 2;
  // le sommet du soufflet, là où `dessiner` le pose
  const bout = (w) => [-(R - w) * Math.sin(f) - 15 * Math.cos(f), -(R - w) * Math.cos(f) + 15 * Math.sin(f)], x = 4 - grille(Math.min(bout(-12)[0], bout(12)[0])), y = grille(48 - R - bout(12)[1]) - 11, saut = dose && a < 0.34 ? Math.sin((a / 0.34) * Math.PI) * (dose / 100) * q.force * 7 : 0;
  parLa(T, 38, 0, 127, vie < 1 ? y - 1 : 63, () => mini(T, x, y - 1 - saut + (1 - vie) * 13, { pose: 'assise', r: 3.6, temps: a * 3, humeur: saut > 3 ? 'ouverts' : a > 0.36 && a < 0.42 ? 'clos' : 'ouverts', dv: saut > 1 ? -0.4 : 0 }));
}
