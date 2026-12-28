// LES COUPS D'UN ACCORD : un rang de tulipes. Seize places le long d'une plate-bande, une par pas ; une tulipe pousse là où
// l'accord frappe. Sa hauteur est sa force, sa durée court sur le sol ; moins elle a de chance, plus elle reste en bouton.
// Quand la lecture passe, elle s'ouvre et s'incline. Le nom de l'accord qui sonne est en bas.
import { arc, bezier, borne, grille, mel } from '../dessins/toile.js';
import { fin, finAuCentre, grisMot, grisNombre, petitAuCentre } from '../dessins/lettres.js';
import { pas, secondes } from '../dessins/musique.js';
import { mini } from '../dessins/poulpe.js';

export const FICHE = {
  titre: 'STEPS · HITS', figure: 'un rang de tulipes',
  molettes: [
    { nom: 'STEP', de: 1, a: 16, app: 'le pas choisi ; après 16, la mesure suivante', clic: 'pose un coup, ou le retire' },
    { nom: 'VELOCITY', de: 1, a: 127, app: 'la force du coup choisi', clic: 'revient à 100' },
    { nom: 'LENGTH', de: 1, a: 16, app: 'sa durée, en pas', clic: 'revient à 1 pas' },
    { nom: 'CHANCE', de: 0, a: 100, app: 'sa chance de sonner', clic: 'revient à 100' },
  ],
  donnees: [
    { cle: 'coups', quoi: 'les coups de la mesure montrée : p le pas (0 à 15), f la force (0 à 1), l la durée en pas, c la chance (0 à 100)', quand: 'quand le motif change' },
    { cle: 'accord', quoi: 'le nom de l’accord qui sonne (ou de celui qu’on a choisi, à l’arrêt) ; vide là où il est écrit ailleurs (la DS)', quand: 'quand il change' },
    { cle: 'mesure, mesures', quoi: 'la mesure montrée (1 à 4), et combien le motif en a', quand: 'quand on en change' },
    { cle: 't', quoi: 'la position dans le motif', quand: 'message position' },
  ],
  repos: { v: [9, 110, 2, 100], coups: [{ p: 0, f: 0.9, l: 2, c: 100 }, { p: 3, f: 0.55, l: 1, c: 100 }, { p: 6, f: 0.75, l: 1, c: 60 }, { p: 8, f: 0.87, l: 2, c: 100 }, { p: 11, f: 0.6, l: 1, c: 100 }, { p: 14, f: 0.8, l: 2, c: 100 }], accord: 'F#m7', mesure: 1, mesures: 1, t: secondes(8.9) },
  tourne: { actif: 1, v: [9, 46, 2, 100], t: secondes(3.2) },
  boucle: 16,
};
let SOL = 44; const PAS = 7.5, X0 = 8, xDe = (p) => X0 + p * PAS;   // le sol descend quand le nom de l'accord n'est pas écrit dessous

/** Une tulipe : son pied en (x, SOL), haute de `h` ; `ouvre` de 0 (en bouton) à 1 ; `penche` : sa tête s'écarte d'autant, en points. */
function tulipe(T, x, h, ouvre, penche, n, o = {}, feuille = true) {
  const cx = x + penche, cy = SOL - h, tige = bezier([x, SOL], [x, SOL - h * 0.5], [cx, cy + 6], [cx, cy + 2.6], 12);
  T.trait(tige, n * 0.8, o);
  // sa feuille, du pied : une lame qui se recourbe
  if (feuille && h > 11) T.trait(bezier([x, SOL - 1], [x - 2.2, SOL - 2], [x - 3.6, SOL - 5], [x - 3.2, SOL - 8], 10), n * 0.6, o);
  if (ouvre < 0.12) { const B = arc(cx, cy, 1.4, 2.8); T.cacher(B); T.trait(B, n, o); return; }
  // la fleur : un calice à trois pointes, plus ou moins ouvert
  const w = mel(1.9, 2.8, ouvre), haut = mel(3, 3.6, ouvre), e = mel(0.3, 1.1, ouvre), F = [...bezier([cx, cy + 2.8], [cx - w * 0.9, cy + 2.6], [cx - w - 0.4, cy + 0.2], [cx - w - e * 0.4, cy - haut], 8), [cx - w * 0.5, cy - haut * 0.42], [cx, cy - haut - 0.4], [cx + w * 0.5, cy - haut * 0.42], ...bezier([cx + w + e * 0.4, cy - haut], [cx + w + 0.4, cy + 0.2], [cx + w * 0.9, cy + 2.6], [cx, cy + 2.8], 8)];
  T.cacher(F); T.trait(F, n, o);
}

export function dessiner(T, { v, actif, coups, accord, mesure = 1, mesures = 1 }, t) {
  const [step, force, duree, chance] = v, libre = actif < 0, tout = 16 * mesures, place = pas(t) % tout, ici = place - 16 * (mesure - 1), col = step - 1, pose = coups.some((q) => q.p === col);
  const age = (p) => (((ici - p) % tout) + tout) % tout, la = ici >= 0 && ici < 16, grand = accord ? 1 : 1.5; SOL = accord ? 44 : 56;
  // la plate-bande : le sol, les quatre temps, le pas choisi
  T.trait([[2, SOL], [126, SOL]], libre ? 5 : 3);
  for (let k = 0; k < 16; k++) if (k === col || k % 4 === 0) T.pt(xDe(k), SOL + 3, k === col ? 15 : 6);
  // les durées, sur le sol ; puis les tulipes, de gauche à droite
  let sonne = false;
  for (const q of coups) {
    const moi = q.p === col, f = moi ? force / 127 : q.f, l = moi ? duree : q.l, c = moi ? chance : q.c ?? 100, a = age(q.p), joue = la && a < l, x = xDe(q.p);
    const n = moi ? (libre || actif < 4 ? 15 : 9) : joue ? 12 : libre ? 8 : 5; sonne ||= joue;
    if (l > 1) T.trait([[x, SOL], [Math.min(126, x + l * PAS - 3), SOL]], moi ? (libre || actif === 2 ? 15 : 8) : joue ? 11 : libre ? 8 : 5);
    const coup = la && a < 5 ? Math.exp(-a * 0.55) : 0, h = grille((7 + 13 * f) * grand), ouvre = c >= 100 ? mel(0.55, 1, coup) : c > 0 ? mel(0.14, 0.5, c / 100) + 0.3 * coup : 0;
    tulipe(T, x, h, ouvre, 1.9 * Math.sin(a * 2.3) * coup, n, c < 100 ? { tirets: [1.4, 1.2] } : {}, !coups.some((z) => z.p === q.p - 1));
    // elle vient de sonner : son pollen s'envole
    if (la && a < 1.6 && c > 0) for (const i of [-1, 0, 1]) T.pt(x + i * 2.4 + (i ? 0 : 0.6), SOL - h - 5.5 - a * 3 - Math.abs(i), 13 * (1 - a / 1.6));
  }
  // le pas choisi est vide : deux crochets l'attendent, à la hauteur de sa force
  if (!pose) { const x = xDe(col), y = SOL - grille((7 + 13 * (force / 127)) * grand); for (const c of [-1, 1]) T.trait([[x + c * 2, y - 3], [x + c * 3, y - 3], [x + c * 3, y + 2], [x + c * 2, y + 2]], libre || actif < 2 ? 15 : 9); }

  // le pas s'écrit avec sa mesure, 2.8 ; à côté, un point par mesure, blanc pour celle qui joue
  for (let k = 0; k < mesures && mesures > 1; k++) T.pt(1, 13 - (mesures - 1) * 1.5 + k * 3, k === Math.floor(place / 16) ? 15 : 5);
  [[0, mesures > 1 ? `${mesure}.${step}` : step], [1, force], [2, duree], [3, chance]].forEach(([i, m]) => { petitAuCentre(T, 16 + i * 32, 1, i === 1 ? 'VEL' : FICHE.molettes[i].nom, grisMot(actif, i)); finAuCentre(T, 16 + i * 32, 8, String(m), 2, i && !pose ? Math.min(6, grisNombre(actif, i)) : grisNombre(actif, i)); });
  if (accord) fin(T, 2, 50, accord, 3, sonne ? 15 : libre ? 9 : 5);
}

/** La pieuvre cachée : elle se prend pour une tulipe. Sa tête sort de terre là où deux places de suite sont vides, et se dresse quand la lecture passe. */
export function cachette(T, { v, coups, mesure = 1, mesures = 1 }, t, vie) {
  if (!vie) return; const tout = 16 * mesures, ici = (pas(t) % tout) - 16 * (mesure - 1), pris = new Set([...coups.map((q) => q.p), v[0] - 1]);
  let p = -1; for (let k = 13; k >= 1 && p < 0; k--) if (!pris.has(k - 1) && !pris.has(k) && !pris.has(k + 1) && !pris.has(k + 2)) p = k; if (p < 0) return;
  const a = ici - p, saut = a > 0 && a < 1.4 ? 2 * Math.sin((a / 1.4) * Math.PI) : 0;
  T.fenetre(0, 17, 127, SOL - 1); mini(T, xDe(p + 0.5), SOL - 1 + (1 - vie) * 9 - saut, { pose: 'guette', r: 3.5, cache: false, dv: -0.2 }); T.fenetre();
}
