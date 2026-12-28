// De quoi dessiner l'interface au même trait que les dessins. Toutes les places sont en pixels de la DS.
// Un trait de l'interface a l'épaisseur d'un trait de dessin à deux pixels par point : c'est le même crayon.
import { petit, fin, largeurPetit, largeurFin } from './dessins/lettres.js';
import { arc } from './dessins/toile.js';

/** Les gris (0 à 15), comme dans les dessins : le blanc pour ce qui compte, 7 pour un libellé au repos, 3 au moins pour qu'un trait se voie. */
export const BLANC = 15, CLAIR = 11, MOT = 7, FAIBLE = 5, FOND = 4;
/** Les teintes : cinq douces, de même clarté et de même force (OKLCH 0,80 / 0,13, une tous les 50° du rose à la menthe), une par
 *  piste ; et un ambre, la seule chaude, pour ce qui attend. Sur la grille de la DS (5 bits). La couleur ne remplit rien : elle
 *  teinte un trait fin. Le blanc reste l'encre : ce qu'on a choisi, ce qui joue, les dessins. */
const t5 = (r, v, b) => [r / 31, v / 31, b / 31];
export const ROSE = t5(31, 19, 24), LILAS = t5(25, 20, 31), BLEU = t5(16, 23, 31), AQUA = t5(5, 26, 28), MENTHE = t5(13, 26, 20), AMBRE = t5(30, 23, 12);
const teinter = (T, t) => { if (t) T.teinte = t; return T; };

const GRAS = 2.24; // à un pixel par point, l'épaisseur d'un trait de dessin à deux pixels par point
const milieux = (pts) => pts.map(([x, y]) => [x - 0.5, y - 0.5]);

/** Un trait qui suit des points, donnés au bord des pixels (0 : le bord gauche de l'écran). */
export function trait(E, pts, n = BLANC, o = {}) { const T = teinter(E.vue(1, 0, 0, o.coupe, GRAS * (o.gras ?? 1)), o.teinte); T.trait(milieux(pts), n, o); T.finir(); }
/** Un grain : un petit point rond. */
export function grain(E, x, y, n = BLANC, r = 1, teinte = null) { const T = teinter(E.vue(1, 0, 0, null, GRAS * r), teinte); T.pt(x - 0.5, y - 0.5, n); T.finir(); }
/** Un rond, son centre et son rayon. */
export function rond(E, x, y, r, n = BLANC, o = {}) { trait(E, arc(x, y, r), n, o); }
/** Le tour d'un rectangle aux coins ronds, tracé juste dedans (x, y, largeur, hauteur). */
export function tour(x, y, l, h, r = 4) {
  const a = x + 1, b = y + 1, c = x + l - 1, d = y + h - 1; r = Math.max(0, Math.min(r - 1, (l - 2) / 2, (h - 2) / 2));
  if (r < 0.5) return [[a, b], [c, b], [c, d], [a, d], [a, b]];
  return [...arc(c - r, b + r, r, r, 0, 0.25), ...arc(c - r, d - r, r, r, 0.25, 0.5), ...arc(a + r, d - r, r, r, 0.5, 0.75), ...arc(a + r, b + r, r, r, 0.75, 1), [c - r, b]];
}
/** Une forme fermée, aux coins ronds : une touche de piano, un carré d'arrêt, un picto. */
export function forme(E, x, y, l, h, n = FOND, { r = 4, teinte = null } = {}) { trait(E, tour(x, y, l, h, r), n, { teinte }); }
/** Un cadre : la croix est ici. Il n'y en a qu'un par écran ; `E.cadres` les compte, l'essai le vérifie. */
export function cadre(E, x, y, l, h, n = BLANC, o = {}) { E.cadres = (E.cadres ?? 0) + 1; forme(E, x, y, l, h, n, o); }
/** Vider un rectangle (avant d'y redessiner). */
export function vider(E, x, y, l, h) { for (let j = Math.max(0, y); j < Math.min(E.h, y + h); j++) E.q.fill(0, (j * E.l + Math.max(0, x)) * 3, (j * E.l + Math.min(E.l, x + l)) * 3); }

/** La largeur d'un mot en petites capitales, en pixels. */
export const largeurMot = (s, z = 2) => largeurPetit(s) * z;
/** Un mot en petites capitales. (x, y) : son coin d'en haut à gauche ; `a` : 'g', 'c' (x est son milieu) ou 'd' (x est sa droite).
 *  `z` : 2 pixels par point (10 pixels de haut), ou 1,5 (7 pixels et demi) pour les rangées serrées. Rend sa largeur. */
export function mot(E, x, y, s, { n = MOT, z = 2, a = 'g', coupe = null, teinte = null } = {}) {
  const w = largeurMot(s, z), x0 = Math.round(a === 'c' ? x - w / 2 : a === 'd' ? x - w : x);
  // à 1,5, on pose les barres des lettres sur les pixels : elles restent nettes
  const T = teinter(z === 2 ? E.vue(2, x0, y, coupe) : E.vue(z, x0 - 0.25, y - 0.25, coupe, 1.12), teinte);
  petit(T, 0, 0, s, n); T.finir(); return w;
}
/** Un mot barré : ce qui est coupé. */
export function barre(E, x, y, s, o = {}) { const z = o.z ?? 2, w = largeurMot(s, z), x0 = Math.round(o.a === 'c' ? x - w / 2 : o.a === 'd' ? x - w : x); mot(E, x, y, s, o); trait(E, [[x0 - 2, y + 2.5 * z], [x0 + w + 2, y + 2.5 * z]], CLAIR, { gras: z / 2 }); return w; }
export const largeurNombre = (s, r = 2, z = 2) => largeurFin(s, r) * z;
/** Un nombre ou un mot en grandes lettres fines (rayon r : 2 → 18 pixels de haut, 3 → 26, 4 → 34). */
export function nombre(E, x, y, s, { r = 2, n = BLANC, z = 2, a = 'g', coupe = null, teinte = null } = {}) {
  const w = largeurNombre(s, r, z), x0 = Math.round(a === 'c' ? x - w / 2 : a === 'd' ? x - w : x), T = teinter(E.vue(z, x0, y, coupe), teinte);
  fin(T, 0, 0, s, r, n); T.finir(); return w;
}
/** Le plus grand rayon qui fait tenir `s` dans `l` pixels. */
export const rayonPour = (s, l, de = 4) => { for (let r = de; r > 2; r--) if (largeurNombre(s, r) <= l) return r; return 2; };

/** Les dessins se chargent d'avance (`charger`) ; ensuite on les pose sans attendre. */
const CHARGES = new Map();
export async function charger(nom, dossier = 'dessins') { const c = `${dossier}/${nom}`; if (!CHARGES.has(c)) CHARGES.set(c, await import(`./${c}.js`)); return CHARGES.get(c); }
/** La taille des dessins sur l'écran du haut : 248 × 124 pixels ; à 2 pixels par point ils toucheraient les bords. */
export const Z_DESSIN = 1.9375;
/** Un dessin de la pieuvre, tel quel, à `z` pixels par point, son coin en (x, y). `cachette` : elle s'y montre (0 à 1).
 *  `mots` : des libellés du dessin à dire autrement sur la DS ({ 2: 'VEL' } : celui de la troisième molette). */
export function dessin(E, nom, x, y, etat = {}, { z = Z_DESSIN, t = null, sansTexte = false, cachette = 0, dossier = 'dessins', mots = null } = {}) {
  const D = CHARGES.get(`${dossier}/${nom}`); if (!D) throw new Error(`le dessin ${dossier}/${nom} n'est pas chargé`);
  const e = { actif: -1, ...D.FICHE.repos, ...etat }, T = E.vue(z, x, y, [x, y, x + 128 * z, y + 64 * z]), quand = t ?? e.t ?? 0, avant = {};
  if (mots) for (const [i, m] of Object.entries(mots)) { avant[i] = D.FICHE.molettes[i].nom; D.FICHE.molettes[i].nom = m; }
  T.sansTexte = sansTexte;
  try { D.dessiner(T, e, quand); if (cachette) { T.fenetre(); D.cachette?.(T, { ...e, ...(D.FICHE.calme ?? {}), ...etat }, quand, cachette); } T.finir(); }
  finally { for (const [i, m] of Object.entries(avant)) D.FICHE.molettes[i].nom = m; }
  return D;
}

// --- Les pictos de la barre d'onglets : seize pixels sur douze, au même trait -----------------------------------------
export const PICTOS = {
  pas: (E, x, y, n) => { for (let j = 0; j < 3; j++) for (let i = 0; i < 4; i++) grain(E, x + 2 + i * 4, y + 2 + j * 4, n, 0.85); },
  accords: (E, x, y, n) => { trait(E, [[x + 1, y + 2], [x + 15, y + 2]], n); trait(E, [[x + 1, y + 6], [x + 10, y + 6]], n); trait(E, [[x + 1, y + 10], [x + 13, y + 10]], n); },
  son: (E, x, y, n) => trait(E, Array.from({ length: 33 }, (_, i) => [x + i / 2, y + 6 - 4.5 * Math.sin((i / 32) * 2 * Math.PI)]), n),
  reglages: (E, x, y, n) => { [[2, 10], [6, 5], [10, 12]].forEach(([dy, k]) => { trait(E, [[x + 1, y + dy], [x + 15, y + dy]], n); vider(E, x + k - 2, y + dy - 2, 4, 4); rond(E, x + k, y + dy, 2, n); }); },
  jouer: (E, x, y, n) => { for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) rond(E, x + 4 + i * 8, y + 2 + j * 8, 2.4, n); },
  scenes: (E, x, y, n) => { for (let j = 0; j < 3; j++) { grain(E, x + 2, y + 2 + j * 4, n); trait(E, [[x + 6, y + 2 + j * 4], [x + 15, y + 2 + j * 4]], n); } },
  gestes: (E, x, y, n) => { trait(E, [[x + 8, y - 1], [x + 8, y + 13]], n, { gras: 0.7 }); trait(E, [[x + 1, y + 6], [x + 15, y + 6]], n, { gras: 0.7 }); grain(E, x + 12, y + 2, n, 1.4); },
  mixage: (E, x, y, n) => { [[3, 3], [8, 8], [13, 5]].forEach(([dx, k]) => { trait(E, [[x + dx, y], [x + dx, y + 12]], n); trait(E, [[x + dx - 2, y + k], [x + dx + 2, y + k]], n); }); },
};
