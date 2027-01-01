// L'ORDRE DU MORCEAU : un gué. Une pierre par place, qu'on traverse de gauche à droite ; autant de pierres empilées que la
// scène se joue de fois, et des pierres d'autant plus larges qu'elle est longue. Une balle passe avec la lecture : un
// rebond par temps, un bond plus long vers la place d'après.
import { arc, bezier, borne, grille, hasard, mel } from './toile.js';
import { fin, finADroite, finAuCentre, grisMot, grisNombre, largeurPetit, petit, petitAuCentre } from './lettres.js';
import { pas, SCENES, secondes } from './musique.js';
import { mini } from './poulpe.js';

const VIDE = '-';
export const FICHE = {
  titre: 'SONG · ARRANGE', figure: 'un gué',
  molettes: [
    { nom: 'PLACE', de: 1, a: 16, app: 'la place choisie dans l’arrangement', clic: 'jouer d’ici' },
    { nom: 'SCENE', choix: [VIDE, ...SCENES.map((s) => s.nom)], app: 'arrangement.scene', clic: 'l’ajoute, la retire' },
    { nom: 'TIMES', de: 1, a: 8, app: 'arrangement.fois', clic: 'revient à 1' },
    { nom: 'BARS', de: 1, a: 64, app: 'scene.mesures', clic: 'l’arrondit : 4, 8, 16, 32' },
  ],
  donnees: [
    { cle: 'ordre', quoi: 'l’arrangement : [le rang de la scène, les fois, les mesures], seize places au plus', quand: 'quand il change' },
    { cle: 'scenes', quoi: 'les noms des scènes', quand: 'quand ils changent' },
    { cle: 'ici', quoi: 'la place qui joue (1 à 16) ; 0 à l’arrêt', quand: 'quand elle change' },
    { cle: 'fois', quoi: 'combien de fois elle s’est déjà jouée', quand: 'à chaque reprise' },
    { cle: 'part', quoi: 'vrai pendant la dernière mesure de la place : la balle va partir', quand: 'à la mesure' },
    { cle: 't', quoi: 'la position, pour les rebonds', quand: 'message position' },
  ],
  repos: { v: [5, 4, 2, 16], ordre: [[1, 1, 8], [2, 2, 16], [3, 1, 8], [4, 2, 16], [4, 2, 16], [5, 1, 8], [6, 1, 8], [7, 3, 16], [8, 1, 8]], ici: 3, fois: 0, part: false, t: secondes(9.4) },
  tourne: { actif: 2, v: [5, 4, 4, 16], t: secondes(1.5) },
  boucle: 16,
};
const EAU = 44, ECART = 25, demi = (m) => Math.round(4 + Math.log2(Math.max(1, m)) * 0.9), marche = (n) => Math.min(5, 18 / Math.max(1, n - 1));
/** La pierre du dessous, à demi dans l'eau : plate dessous, ronde dessus, un peu de travers. */
const galet = (x, r) => [[x - r, EAU], ...bezier([x - r, EAU], [x - r, EAU - 5], [x - r * 0.6, EAU - 6], [x - r * 0.1, EAU - 6]), ...bezier([x - r * 0.1, EAU - 6], [x + r * 0.7, EAU - 6], [x + r, EAU - 4], [x + r, EAU]), [x - r, EAU]];

export function dessiner(T, { v, actif, ordre, scenes, ici, fois = 0, part = true }, t) {
  const [place, scene, combien, mesures] = v, libre = actif < 0, noms = scenes ? [VIDE, ...scenes] : FICHE.molettes[1].choix, p = pas(t);
  // cinq pierres à l'écran ; la choisie au milieu, sauf aux deux bouts du gué
  const depart = borne(place - 3, 0, 11), xDe = (k) => 14 + (k - depart) * ECART;
  const pierre = (k) => (k === place - 1 ? [scene, combien, mesures] : ordre[k] ?? [0, 0, 0]);
  const haut = (k) => { const [s, n] = pierre(k); return s && n ? EAU - 6 - Math.round((n - 1) * marche(n)) : EAU; };

  for (let k = 0; k < 16; k++) {
    const x = xDe(k); if (x < 4 || x > 124) continue;
    const [s, n, m] = pierre(k), choisie = k === place - 1, joue = k === ici - 1, r = demi(m), g = choisie ? 15 : joue ? 11 : libre ? 7 : 4;
    if (!s || !n) { T.trait([[x - 3, EAU], [x + 3, EAU]], choisie ? 15 : 3); continue; }
    const e = marche(n), gris = (j) => (joue && j >= n - fois ? 4 : g);
    T.trait(galet(x, r), gris(0));
    for (const c of [-1, 1]) T.trait([[x + c * (r + 2), EAU], [x + c * (r + 3), EAU]], libre ? 5 : 3);
    // celles du dessus, de plus en plus petites, posées à la main
    for (let j = 1; j < n; j++) { const q = Math.max(3, r - 1 - j * (e < 4 ? 0.5 : 1)), X = x + grille((hasard(k + 3, j) - 0.5) * 2.4), Y = EAU - 6 - (j - 0.5) * e; T.trait(e < 3.7 && !T.hd ? [[X - grille(q), grille(Y - e / 2)], [X + grille(q), grille(Y - e / 2)]] : arc(X, Y, q, T.hd ? Math.max(0.9, e / 2 - (e < 3.7 ? 0.35 : 0)) : e / 2), gris(j)); }
    // le rond dans l'eau, à chaque rebond
    if (joue) { const u = (p % 4) / 4; if (u < 0.5) for (const c of [-1, 1]) { const w = x + c * (r + 5 + grille(u * 8)); T.trait([[w - 1, EAU], [w + 1, EAU]], 12 * (1 - u)); } }
    petitAuCentre(T, x, 48, court(noms[s]), choisie ? grisNombre(actif, 1) : joue ? (libre ? 11 : 5) : libre ? 6 : 3);
  }
  // la balle
  if (ici && Math.abs(xDe(ici - 1) - 64) < 62) {
    const k = ici - 1, u = (p % 4) / 4, bond = part && p % 16 >= 12 && ordre[k + 1], a = [xDe(k), haut(k) - 3], b = bond ? [xDe(k + 1), haut(k + 1) - 3] : a, h = bond ? 12 : 9;
    T.rond(mel(a[0], b[0], u), Math.max(17, mel(a[1], b[1], u) - 4 * h * u * (1 - u)), 2, libre ? 15 : 9);
  }

  petitAuCentre(T, 16, 1, 'PLACE', grisMot(actif, 0)); finAuCentre(T, 16, 8, String(place), 2, grisNombre(actif, 0));
  fin(T, 36, 1, noms[scene], 3, grisNombre(actif, 1));
  petit(T, 63, 58, 'TIMES', grisMot(actif, 2)); fin(T, 86, 55, String(combien), 2, grisNombre(actif, 2));
  petit(T, 95, 58, 'BARS', grisMot(actif, 3)); finADroite(T, 127, 55, String(mesures), 2, grisNombre(actif, 3));
}
/** Un nom de scène sous sa pierre : ce qui tient en 24 points. */
const court = (s) => { while (largeurPetit(s) > 24) s = s.slice(0, -1); return s; };

/** La pieuvre cachée : elle traverse aussi, mais attend son tour. Debout sur une pierre basse, elle saute en même temps que la balle. */
export function cachette(T, { v, ordre, ici }, t, vie) {
  if (!vie) return; const [place, scene, combien] = v, depart = borne(place - 3, 0, 11), n = (k) => (k === place - 1 ? (scene ? combien : 0) : ordre[k]?.[0] ? ordre[k][1] : 0);
  let k = -1, bas = 99; for (let i = 4; i >= 0; i--) { const q = depart + i; if (q !== ici - 1 && q !== ici && n(q) && n(q) < bas) { bas = n(q); k = q; } }
  const x = 14 + (k < 0 ? 3.5 : k - depart) * ECART, y = k < 0 || bas > 3 ? EAU : EAU - 6 - grille((bas - 1) * marche(bas)), u = (pas(t) % 4) / 4;
  if (k < 0 || bas > 3) { mini(T, 14 + 3.5 * ECART, EAU, { pose: 'guette', r: 1 + 2.8 * vie }); return; }
  T.fenetre(0, 14, 127, y - 1); mini(T, x, y - 1 + (1 - vie) * 16, { r: 3.3, cache: vie === 1, pose: 'saute', temps: u, du: Math.sign((ici - 1 || 0) - k) * 0.35 }); T.fenetre();
}
