// LA SORTIE : un ballon sous un plafond. Le volume le fait monter, le son le fait sauter ; quand il tape, le limiteur
// travaille et il s'écrase. Les deux retours, l'écho et la réverbe, sont deux petits ballons sous le même plafond.
import { mini } from './poulpe.js';
import { bezier, borne, grille, mel, sur, TOUR } from './toile.js';
import { fin, finAuCentre, grisMot, grisNombre, largeurFin, petit, petitAuCentre } from './lettres.js';
import { niveau, pas, secondes } from './musique.js';

const retour = (nom, quoi) => ({ nom, de: -60, a: 6, app: `volume du retour ${quoi}, en dB`, clic: 'coupe le retour, le remet' });
export const FICHE = {
  titre: 'MIX · MASTER', figure: 'un ballon sous un plafond',
  molettes: [
    { nom: 'VOLUME', de: -60, a: 6, app: 'volume général, en dB', clic: 'revient à 0' },
    { nom: 'CEILING', de: -12, a: 0, app: 'plafond du limiteur, en dB', clic: 'revient à −0.3' },
    retour('ECHO', 'd’écho'), retour('REVERB', 'de réverbe'),
  ],
  donnees: [
    { cle: 'v', quoi: 'le volume, le plafond, les volumes des deux retours, en dB', quand: 'quand ils changent' },
    { cle: 'niveaux', quoi: 'les niveaux avant leur volume, de 0 à 1 : la sortie, l’écho, la réverbe', quand: '25 fois par seconde' },
    { cle: 't', quoi: 'la position du morceau (les fils se balancent)', quand: 'message position' },
  ],
  repos: { v: [2, -4, -11, -18], t: secondes(17.4) },
  tourne: { actif: 1, v: [2, -9, -11, -18], t: secondes(17.4) },
  boucle: 32,
};
const SOL = 55;
/** La même échelle pour tous, plafond compris : où monte un son de `db` décibels. Près de 0, presque deux points par décibel. */
const place = (db) => 3 + 31 * (1 - Math.exp(Math.min(0, db) / 17)) - Math.max(0, db) * 1.6;
const nombre = (db) => (db > 0 ? '+' : '') + Math.round(db * 10) / 10;

/** Un ballon de rayon `r` en `x`, son haut en `y` s'il était libre, sous un plafond en `C`. Rend ce dont il est écrasé, de 0 à 1. */
function ballon(T, x, y, r, C, n, fil, p, i) {
  y = grille(y); const r0 = r > 8 ? r + 0.5 : r, bas = y + 2 * r0, haut = Math.max(y, C + 2), ry = Math.max(r * 0.5, (bas - haut) / 2), q = borne((r0 - ry) / (r * 0.55)), rx = r + (r0 - ry) * 0.75, cy = haut + ry;
  const M = T.hd ? 512 : 64, bord = Array.from({ length: M + 1 }, (_, k) => { const a = (k / M) * TOUR, c = Math.cos(a); return [x + Math.sin(a) * rx, cy - ry * (c > 0 ? c ** mel(1, 0.4, q) : c)]; });
  const B = cy + ry, vent = Math.sin((p / 16 + i * 0.3 + 0.15) * TOUR) * 5;
  // le fil : posé point par point, il reste net ; puis le nœud
  const F = bezier([x, B + 2], [x + vent, B + 2 + (SOL - B) * 0.35], [x - vent, B + 2 + (SOL - B) * 0.7], [x, SOL], 80); if (T.hd) T.trait(F, fil); else for (const [a, b] of F) if (b >= B + 1.5 && b <= SOL) T.pt(a, b, fil);
  const Y = Math.round(B) + 1; if (T.hd) T.trait([[x, B + 0.2], [x - 1.3, B + 2], [x + 1.3, B + 2], [x, B + 0.2]], n); else T.trait([[x - 1, Y], [x + 1, Y]], n); T.trait(bord, n);
  const w = []; for (let a = 0.78; a <= 0.9; a += 0.01) w.push([x + Math.sin(a * TOUR) * (rx - 3.4), cy - Math.cos(a * TOUR) * (ry - 3)]);
  if (r > 8 && q < 0.8) T.trait(w, n * 0.5);
  return q;
}

export function dessiner(T, { v, actif, niveaux }, t) {
  const p = pas(t), libre = actif < 0, part = (i) => (libre || actif === i ? 1 : 0.42), [volume, plafond, echo, reverbe] = v, C = grille(place(plafond));
  const [N, E, R] = niveaux ?? [Math.max(niveau(4, t), niveau(1, t) * 0.7), niveau(2, t), niveau(3, t)];
  // le plafond, et ce qu'il a de plein
  for (let x = 2; x < 126; x += 8) T.trait([[x, C - 2], [x + 3, C - 5]], actif === 1 ? 10 : 6 * part(1));
  T.trait([[0, C], [127, C]], actif === 1 ? 15 : 10 * part(1));
  // les trois ballons
  const q = ballon(T, 16, place(volume - 6 * (1 - N)), 10, C, 15 * part(0), 7 * part(0), p, 0);
  ballon(T, 80, place(echo - 3 * (1 - E)), 6, C, 13 * part(2), 7 * part(2), p, 1);
  ballon(T, 112, place(reverbe - 3 * (1 - R)), 6, C, 13 * part(3), 7 * part(3), p, 2);
  if (q > 0) T.trait([[16 - 12 * q, C], [16 + 12 * q, C]], 15);

  // les noms à l'aplomb ; le plafond porte le sien ; le volume en très grand
  petitAuCentre(T, 48, C + 3, 'CEILING', grisMot(actif, 1)); finAuCentre(T, 48, C + 10, nombre(plafond), 2, grisNombre(actif, 1));
  petitAuCentre(T, 16, 59, 'VOLUME', grisMot(actif, 0)); const V = nombre(volume), g = largeurFin(V, 5) <= 38 ? 5 : 3; fin(T, 34, 63 - 4 * g, V, g, grisNombre(actif, 0));
  [[80, echo], [112, reverbe]].forEach(([x, db], i) => { petitAuCentre(T, x, 59, FICHE.molettes[i + 2].nom, grisMot(actif, i + 2)); petit(T, x + 4, 50, nombre(Math.round(db)), grisNombre(actif, i + 2)); });
}

/** Dessiner par une fenêtre : rien ne change autour, pas même ce qu'elle cache. */
function parLa(T, x0, y0, x1, y1, f) { const p = T.p.slice(); T.fenetre(x0, y0, x1, y1); f(); T.fenetre(); for (let i = 0; i < p.length; i++) { const x = i % 128, y = (i - x) / 128; if (x < x0 || x > x1 || y < y0 || y > y1) T.p[i] = p[i]; } }
/** La pieuvre cachée : elle grimpe au fil du ballon, redescend, recommence. Il est trop bas ? Elle s'assied dessus. */
export function cachette(T, { v, niveaux }, t, vie) {
  if (!vie) return;
  const [volume, plafond] = v, N = niveaux ? niveaux[0] : Math.max(niveau(4, t), niveau(1, t) * 0.7), C = grille(place(plafond)), y = grille(place(volume - 6 * (1 - N))), haut = Math.max(y, C + 2), ry = Math.max(5, (y + 21 - haut) / 2), bas = grille(haut + 2 * ry), temps = pas(t) / 4;
  const r = bas < 37 ? 3.6 : 3;
  if (bas < 42) { const monte = 0.5 - 0.5 * Math.cos((temps / 8) * TOUR), h = mel(74, mel(55, Math.min(55, bas + 5 * r), monte), vie); parLa(T, 0, bas + 1, 31, 56, () => mini(T, 16, h, { pose: 'monte', c: -1, r, temps: temps * 2, dv: temps % 8 < 4 ? 0.5 : -0.5 })); }
  else if (haut - C > 11) parLa(T, 0, C + 1, 31, vie < 1 ? haut - 1 : 57, () => mini(T, 16, haut + (1 - vie) * 13, { pose: 'assise', r: 3.4, temps }));
  else if (haut - C > 5) parLa(T, 0, C + 1, 31, haut - 1, () => mini(T, 16, haut + (1 - vie) * 9, { pose: 'guette', r: Math.min(3.4, (haut - C) * 0.5), du: Math.sin(temps) * 0.4 }));
}
