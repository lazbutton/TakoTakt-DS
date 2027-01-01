// EFFET · COMPRESSOR : un diable à ressort sous son couvercle. Le son le pousse ; au-delà du seuil, il se cogne au
// couvercle, et plus le couvercle est lourd, plus il est écrasé. En grand, ce que le compresseur retient, en décibels.
import { mini } from './poulpe.js';
import { TOUR, arc, bezier, borne, cadre, grille, lisse, mel } from './toile.js';
import { fin, grisMot, largeurFin, petit, petitAuCentre } from './lettres.js';
import { niveau, pas, secondes } from './musique.js';

export const FICHE = {
  titre: 'EFFECT · COMPRESSOR', figure: 'un diable à ressort sous son couvercle',
  molettes: [
    { nom: 'THRESH', de: -60, a: 0, app: 'seuil du compresseur, en dB', clic: 'revient à −18' },
    { nom: 'RATIO', de: 1, a: 20, app: 'taux du compresseur (4 : quatre pour un)', clic: 'revient à 4' },
    { nom: 'ATTACK', de: 0.1, a: 300, app: 'temps d’attaque, en ms (exponentiel)', clic: 'revient à 10' },
    { nom: 'GAIN', de: 0, a: 24, app: 'gain de rattrapage, en dB', clic: 'revient à 0' },
  ],
  donnees: [
    { cle: 'v', quoi: 'les quatre réglages', quand: 'quand ils changent' },
    { cle: 'entree', quoi: 'le niveau à l’entrée du compresseur, de 0 à 1', quand: '25 fois par seconde' },
    { cle: 'retenu', quoi: 'ce que le compresseur retient, en dB (0 : rien)', quand: '25 fois par seconde' },
  ],
  repos: { v: [-24, 4, 12, 6], t: secondes(16.8) },
  tourne: { actif: 1, v: [-24, 14, 12, 6], t: secondes(16.8) },
  boucle: 16,
};
const X = 101, SOL = 55;

export function dessiner(T, { v, actif, entree, retenu, titre }, t) {
  const [seuil, taux, attaque, gain] = v, libre = actif < 0, part = (i) => (libre || actif === i ? 1 : 0.45), k = libre ? 1 : 0.6;
  // l'entrée, de 0 à 1 (−60 à 0 dB) ; ce qui dépasse le seuil est divisé par le taux, une fois l'attaque passée
  const l = (entree ?? Math.max(niveau(4, t), niveau(1, t) * 0.75)) ** 0.6, db = -60 + 60 * l, age = (pas(t) % 4) * secondes(1) * 1000, prise = 1 - Math.exp(-age / attaque);
  const moins = retenu ?? Math.max(0, db - seuil) * (1 - 1 / taux) * prise, Y0 = SOL - grille(gain / 4);

  // la boîte, et les cales que le gain glisse dessous
  for (let y = SOL; y > Y0; y -= 2) T.trait([[X - 17, y], [X + 17, y]], (actif === 3 ? 15 : 7) * part(3));
  const B = Y0 - 12; T.trait(cadre(X - 19, B, 39, 13), 13 * k);
  T.trait([[X, B + 3], [X + 3, B + 6], [X, B + 9], [X - 3, B + 6], [X, B + 3]], 7 * k);
  // jusqu'où il monterait, où est le couvercle, où il est
  const S = (seuil + 60) / 60, butee = B - 19 - grille(S * 14), libreY = B - 17 - l * 19, poids = lisse((taux - 1) / 19) * 0.55 + (taux > 1 ? 0.4 : 0);
  const dehors = Math.max(0, butee + 2 - libreY), ecrase = dehors * poids * mel(0.35, 1, prise), haut = grille(Math.max(libreY, libreY + ecrase)), touche = libreY < butee + 2, couvercle = touche ? haut - 2 : butee;
  const aplati = borne(ecrase / 9), rx = 8 + grille(aplati * 3), ry = 8 - grille(aplati * 4), cy = haut + ry;
  // la manivelle, qui tourne au tempo ; les deux tiges, le couvercle, son poids
  const m = [X - 21, B + 6], tourne = pas(t) / 8, bout = [m[0] - 2, grille(m[1] + Math.cos(tourne * TOUR) * 4)];
  T.trait([[X - 20, m[1]], [m[0] - 2, m[1]], bout, [bout[0] - 2, bout[1]]], 9 * k);
  if (T.hd) T.trait(Array.from({ length: 33 }, (_, j) => [bout[0] - 2.8 + 0.8 * Math.cos((j / 16) * Math.PI), bout[1] + 0.8 * Math.sin((j / 16) * Math.PI)]), 9 * k);
  const joint = T.hd ? 0.9 : 0; for (const x of [X - 17, X + 17]) T.trait([[x, B - 1 + joint], [x, couvercle + 1 - joint]], 5 * k);
  const c = (actif === 0 || actif === 1 ? 15 : 13) * (libre || actif < 2 ? 1 : 0.45); T.trait([[X - 19, couvercle], [X + 19, couvercle]], c);
  const w = 3 + grille((taux - 1) / 19 * 8), hp = 2 + grille((taux - 1) / 19 * 5); T.trait([[X - w, couvercle - 1 + joint], [X - w + 1, couvercle - hp], [X + w - 1, couvercle - hp], [X + w, couvercle - 1 + joint]], c);
  // le ressort : ses spires, serrées si l'attaque est vive
  const bas = B - 2, h0 = grille(cy + ry) + 1, ecart = grille(mel(3, 6, Math.log(attaque / 0.1) / Math.log(3000)));
  if (T.hd) {
    // un vrai ressort : la moitié de chaque spire passe derrière
    const g = (actif === 2 ? 15 : 11) * part(2), haut2 = cy + ry - 1, N = Math.round(19 / ecart), Q = (s) => [X - Math.cos(s * TOUR) * 6, mel(haut2, B, s / N) - Math.sin(s * TOUR) * 1.1];
    for (let j = 0; j < N * 2; j++) T.trait(Array.from({ length: 25 }, (_, i) => Q((j + i / 24) / 2)), j % 2 ? g : g * 0.42);
  } else for (let y = bas; y - 2 >= h0; y -= ecart) { const g = (actif === 2 ? 15 : 11) * part(2); T.trait([[X - 6, y], [X, y]], g); T.trait([[X + 1, y - 1], [X + 6, y - 1]], g); }
  // lui : la tête, le bonnet à deux grelots, les yeux, la bouche
  const n = 15 * k, tete = arc(X, cy, rx, ry);
  for (const s of [-1, 1]) { const g = [X + s * (rx + 5), cy + 3]; T.trait(bezier([X + s * 2, cy - ry], [X + s * (rx + 2), cy - ry - 1], [X + s * (rx + 5), cy - ry + 1], [g[0], g[1] - 1]), n * 0.8); T.rond(g[0], g[1] + 1, 1, n * 0.8); }
  T.cacher(tete); T.trait(tete, n);
  if (T.hd) {
    // les yeux se plissent, le sourire s'aplatit, tout doucement
    const e = lisse(borne((aplati - 0.2) / 0.35)), y0 = cy - 1.6, b = cy + mel(2, 1.9, e), c = mel(3.2, -0.2, e);
    for (const s of [-1, 1]) T.trait(e > 0.6 ? bezier([X + s * 5, y0 - 0.4], [X + s * 4.4, y0 + 0.5], [X + s * 3.4, y0 + 0.5], [X + s * 2.6, y0]) : [[X + s * 3.2, y0 - mel(1.3, 0.2, e)], [X + s * 3.2, y0 + mel(1.1, 0.2, e)]], n);
    T.trait(bezier([X - mel(4.4, 2.2, e), b], [X - 2.6, b + c], [X + 2.6, b + c], [X + mel(4.4, 2.2, e), b]), n);
  } else {
  const oy = grille(cy) - 1, serre = ry < 7;
  for (const s of [-1, 1]) T.trait(serre ? [[X + s * 5, oy], [X + s * 3, oy]] : [[X + s * 3, oy - 2], [X + s * 3, oy]], n);
  T.trait(serre ? [[X - 2, oy + 3], [X + 2, oy + 3]] : [[X - 4, oy + 3], [X - 2, oy + 5], [X + 2, oy + 5], [X + 4, oy + 3]], n);
  }

  fin(T, 1, 1, titre ?? 'COMPRESSOR', 2, libre ? 15 : 6, 2);
  const V = libre ? (moins < 0.5 ? '0' : `-${Math.round(moins)}`) : [String(seuil), String(taux), attaque < 10 ? attaque.toFixed(1) : String(Math.round(attaque)), `${gain ? '+' : ''}${gain}`][actif];
  fin(T, 1, 23, V, 5, 15); petit(T, 1 + largeurFin(V, 5) + 4, 39, actif === 1 ? ': 1' : actif === 2 ? 'MS' : 'DB', 7);
  FICHE.molettes.forEach(({ nom }, i) => petitAuCentre(T, 16 + i * 32, 59, nom, grisMot(actif, i)));
}

/** Dessiner par une fenêtre : rien ne change autour, pas même ce qu'elle cache. */
function parLa(T, x0, y0, x1, y1, f) { const p = T.p.slice(); T.fenetre(x0, y0, x1, y1); f(); T.fenetre(); for (let i = 0; i < p.length; i++) { const x = i % 128, y = (i - x) / 128; if (x < x0 || x > x1 || y < y0 || y > y1) T.p[i] = p[i]; } }
/** La pieuvre cachée : c'est elle qui tourne la manivelle, depuis le début. */
export function cachette(T, { v }, t, vie) {
  if (!vie) return;
  const tour = (pas(t) / 8) * TOUR, main = grille(SOL - grille(v[3] / 4) - 6 + Math.cos(tour) * 4);
  if (vie < 1) parLa(T, 56, 40, 80, 57, () => mini(T, mel(60, 69.5, vie), 57, { pose: 'marche', r: 3.7, temps: vie * 6, du: 0.4 }));
  else parLa(T, 56, 34, 80, 58, () => mini(T, X - 25, main + 5, { pose: 'monte', r: 3.7, temps: 0, du: 0.4, dv: 0.25 * Math.cos(tour), humeur: 'ouverts' }));
}
