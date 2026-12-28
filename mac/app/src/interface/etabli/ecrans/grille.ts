// NOTES et PATTERN : une grille, rien d'autre. Le temps va de gauche à droite : un trait par temps, un point par double
// croche. En hauteur, les notes de la gamme (ou les huit fûts), leur nom à gauche. Une note est une pastille posée sur sa
// ligne, aussi longue qu'elle dure ; un coup est un rond, plus grand s'il est plus fort. En pointillé, ce que l'app
// propose. La toile a la taille qu'on lui donne : la grille la remplit.
// Portée de outils/maquettes_etabli/ecrans/grille.js. En plus d'elle, et sans rien y changer quand on ne le demande pas
// (S432) : un temps qui n'a pas quatre pas (« parTemps »), un coup que l'app propose (« neuf »).
import type { Fine } from '../../pupitre/ecrans/toile-hd.js';
import { arc, cadre, largeurPetit, mel, petit, petitADroite, point, type Point } from './outils.js';

/** Où tombe chaque chose sur une toile de `L` × `H` points. */
export interface Mesures {
  readonly L: number;
  readonly H: number;
  readonly x0: number;
  readonly x1: number;
  readonly y0: number;
  readonly y1: number;
  /** La largeur d'un pas, la hauteur d'une ligne. */
  readonly cw: number;
  readonly rh: number;
  readonly rangs: number;
  readonly pas: number;
  /** Le bord gauche du pas `p` ; le milieu de la ligne `r`. */
  x(p: number): number;
  y(r: number): number;
}

/** `rangs` lignes, `pas` colonnes ; `marge` : la place des noms, à gauche. */
export function mesures(L: number, H: number, rangs: number, pas: number, marge = 17): Mesures {
  const x0 = marge;
  const x1 = L - 3;
  const y0 = 12;
  const y1 = H - 5;
  const cw = (x1 - x0) / pas;
  const rh = (y1 - y0) / rangs;
  return { L, H, x0, x1, y0, y1, cw, rh, rangs, pas, x: (p) => x0 + p * cw, y: (r) => y0 + (r + 0.5) * rh };
}

/** La case sous un point : son pas (négatif : dans les noms), son rang. */
export const caseEn = (g: Mesures, x: number, y: number): [number, number] => [
  Math.floor((x - g.x0) / g.cw),
  Math.floor((y - g.y0) / g.rh),
];

/** La pastille d'une note : un rond, qui s'allonge avec elle. */
function pastille(g: Mesures, p: number, r: number, l: number): Point[] {
  const h = Math.min(g.rh * 0.36, 3.3);
  const a = g.x(p) + 0.7;
  const b = g.x(p + l) - 0.7;
  const y = g.y(r);
  if (b - a < 2 * h + 0.2) return arc((a + b) / 2, y, Math.max(1, (b - a) / 2), h);
  const P = [...arc(b - h, y, h, h, 0, 0.5), ...arc(a + h, y, h, h, 0.5, 1)];
  const premier = P[0];
  if (premier !== undefined) P.push(premier);
  return P;
}

/** Une ligne : son nom, et si elle compte (la tonique, le fût choisi). */
export interface Ligne {
  readonly nom: string;
  readonly fort?: boolean;
}
/** `p` : le pas ; `r` : le rang ; `l` : la longueur ; `la` : c'est celle qu'on tient. */
export interface Note {
  readonly p: number;
  readonly r: number;
  readonly l: number;
  readonly f?: number;
  readonly neuf?: boolean;
  readonly la?: boolean;
}
/** Un coup de batterie, `v` : sa force, de 1 à 9. */
export interface Coup {
  readonly p: number;
  readonly r: number;
  readonly v: number;
  readonly neuf?: boolean;
}
/** Ce qu'on peut toucher, en haut à droite : son mot, son gris, en pointillé quand l'app le propose. */
export interface Mot {
  readonly s: string;
  readonly n?: number;
  readonly tirets?: boolean;
}
export interface Etat {
  readonly g: Mesures;
  readonly lignes: readonly Ligne[];
  /** Le premier pas de la page montrée. */
  readonly premier?: number;
  readonly notes?: readonly Note[];
  readonly coups?: readonly Coup[];
  /** Où en est la lecture, en pas de la page ; négatif : arrêtée. */
  readonly ou?: number;
  readonly mots?: readonly Mot[];
  /** La ligne de la note qu'on touche ; −1 : aucune. */
  readonly vif?: number;
  readonly pages?: number;
  readonly page?: number;
  /** Combien de pas a un temps : quatre à la double croche. */
  readonly parTemps?: number;
}
/** La place d'un mot qu'on touche, dans les points de la toile ; « PAGE » : le numéro de la page. */
export interface Zone {
  readonly x: number;
  readonly y: number;
  readonly l: number;
  readonly h: number;
  readonly mot: string;
}

export function dessiner(T: Fine, etat: Etat): Zone[] {
  const { g, lignes, premier = 0, notes = [], coups = [], ou = -1, mots = [], vif = -1, pages = 1, page = 0 } = etat;
  const { parTemps = 4 } = etat;
  const { x0, x1, y0, y1, cw, rh, pas } = g;
  const zones: Zone[] = [];
  let droite = x1 + 0.5;
  // en haut à droite, ce que l'app propose, ou ce qu'on en fait
  for (const { s, n = 13, tirets } of [...mots].reverse()) {
    const w = largeurPetit(s) + 6;
    const x = Math.round(droite - w);
    T.trait(cadre(x, 1, w, 9), n, tirets ? { tirets: [1.6, 1.6] } : {});
    petit(T, x + 3, 3, s, n);
    zones.push({ x, y: 0, l: w, h: 10.5, mot: s });
    droite = x - 3;
  }
  // les temps : un trait chacun, plus clair au début d'une mesure, son numéro au-dessus ; les doubles croches : un point
  // au pied
  for (let p = 0; p <= pas; p++) {
    const x = g.x(p);
    const temps = (premier + p) % parTemps === 0;
    const mesure = (premier + p) % (4 * parTemps) === 0;
    if (temps)
      T.trait(
        [
          [x, y0],
          [x, y1],
        ],
        mesure ? 6 : 3.4,
      );
    if (p < pas) point(T, Math.round(x + cw / 2), Math.round(y1 + 2), temps ? 9 : 4);
    if (temps && p < pas && x + 6 < droite)
      petit(T, Math.round(x + 1.5), 5, String((((premier + p) / parTemps) % 4) + 1), mesure ? 9 : 5);
  }
  if (pages > 1) {
    petit(T, 1, 3, `${page + 1}/${pages}`, 12);
    zones.push({ x: 0, y: 0, l: x0 - 2, h: 10.5, mot: 'PAGE' });
  }
  // les lignes : une par note de la gamme, ou par fût
  const serre = rh < 5.6;
  lignes.forEach(({ nom, fort }, r) => {
    const y = g.y(r);
    const la = r === vif;
    T.trait(
      [
        [x0, y],
        [x1, y],
      ],
      la ? 8 : fort ? 5 : 2.6,
    );
    if (!serre || fort || la) petitADroite(T, x0 - 3, Math.round(y - 2), nom, la ? 15 : fort ? 11 : 6);
  });
  for (const { p, r, l, f = 0.85, neuf, la } of notes) {
    const a = Math.max(0, p);
    const b = Math.min(pas, p + l);
    if (b <= a || r < 0 || r >= g.rangs) continue;
    const P = pastille(g, a, r, b - a);
    T.cacher(P);
    T.trait(P, neuf ? 12 : la ? 15 : mel(10, 15, f), neuf ? { tirets: [1.4, 1.4] } : { e: la ? 2.2 : 1.2 });
  }
  for (const { p, r, v, neuf } of coups) {
    const x = g.x(p + 0.5);
    const y = g.y(r);
    const R = mel(0.2, 0.42, v / 9) * Math.min(cw, rh);
    const C = arc(x, y, R);
    T.cacher(C);
    T.trait(C, neuf ? 12 : mel(9, 15, v / 9), neuf ? { tirets: [1.4, 1.4] } : { e: 1.2 });
    if (v >= 8 && !neuf) T.trait(arc(x, y, R * 0.36), 15);
  }
  if (ou >= 0 && ou <= pas) {
    const x = g.x(ou);
    T.trait(
      [
        [x, y0 - 2.5],
        [x, y1 + 1],
      ],
      15,
    );
  }
  return zones;
}
