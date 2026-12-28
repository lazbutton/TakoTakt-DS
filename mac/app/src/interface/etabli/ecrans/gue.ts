// LE MORCEAU : un gué. C'est le sien, celui de SONG · ARRANGE (interface/pupitre/ecrans/gue.js), où la pieuvre attendait son
// tour au bord : ici, c'est elle qui traverse. Une pierre par partie, de gauche à droite : d'autant plus large que la
// partie est longue, d'autant plus de pierres dessus qu'elle a d'énergie (une par quart). Elle rebondit une fois par temps,
// saute sur la pierre d'après quand la partie finit, et l'eau fait un rond quand elle retombe. À l'arrêt, elle attend
// debout sur sa pierre et nous regarde. Au bout, en pointillé, la pierre que l'app propose de poser. En haut, le nom de la
// partie où elle est ; sous sa pierre, pendant la lecture, la mesure où on en est.
// Porté de outils/maquettes_etabli/ecrans/gue.js. En plus d'elle, et sans rien y changer quand on ne le demande pas
// (S430) : la pierre qu'on vient de lancer, et qui attend sa mesure (« suite »). Celui du Pupitre reste le sien.
import type { Fine } from '../../pupitre/ecrans/toile-hd.js';
import {
  arc,
  bezier,
  borne,
  fin,
  finADroite,
  hasard,
  largeurFin,
  largeurPetit,
  lisse,
  mel,
  mini,
  petitADroite,
  petitAuCentre,
  type Point,
} from './outils.js';

export const EAU = 48;
export const ECART = 25;
export const VUES = 5;
const GRIS = 9;
const MARCHES = [4.6, 4, 3.4];
const R = 3.6;
const HAUT_MIN = 23.5;

const demi = (m: number): number => Math.round(4 + Math.log2(Math.max(1, m)) * 0.9);
const court = (s: string): string => {
  while (largeurPetit(s) > 24) s = s.slice(0, -1);
  return s;
};
/** La pierre du dessous, à demi dans l'eau : plate dessous, ronde dessus, un peu de travers. */
const galet = (x: number, r: number): Point[] => [
  [x - r, EAU],
  ...bezier([x - r, EAU], [x - r, EAU - 5], [x - r * 0.6, EAU - 6], [x - r * 0.1, EAU - 6]),
  ...bezier([x - r * 0.1, EAU - 6], [x + r * 0.7, EAU - 6], [x + r, EAU - 4], [x + r, EAU]),
  [x - r, EAU],
];
/** Les pierres du dessus : une par quart d'énergie, de moins en moins hautes ; la dernière posée grossit avant qu'une autre
 *  n'arrive. Rend la taille de chacune, de 0 à 1. */
const pile = (energie: number): number[] =>
  MARCHES.map((_, j) => {
    const f = borne(energie, 0, 100) / 25 - (j + 1);
    return f > 0.1 ? mel(0.55, 1, borne(f)) : 0;
  }).filter(Boolean);
/** Où elle pose ses pieds : un point au-dessus de la dernière pierre, pour que ses bras ne se mêlent pas au contour. */
export const haut = (q: { readonly energie: number }): number =>
  pile(q.energie).reduce((y, k, j) => y - (MARCHES[j] as number) * k, EAU - 7);
/** La première pierre qu'on voit, pour que celle où elle est reste au milieu ; `n` : combien il y en a. */
export const cadre = (i: number, n: number): number => borne(i - 2, 0, Math.max(0, n - VUES));

/** Une partie du morceau : son nom, sa longueur en mesures, son énergie de 0 à 100. */
export interface Partie {
  readonly nom: string;
  readonly mesures: number;
  readonly energie: number;
}
export interface Etat {
  /** La tonalité du morceau, en haut à droite. */
  readonly ton: string;
  readonly parties: readonly Partie[];
  /** La partie où elle est. */
  readonly ici: number;
  /** La partie que l'app propose de poser au bout. */
  readonly propose?: Partie | null;
  readonly joue: boolean;
  /** Où en est la partie, en doubles croches. */
  readonly pas: number;
  /** Elle vient de la pierre `de` : `v` de 0 à 1, en l'air ; au-delà, l'eau qui se referme. */
  readonly bond?: { readonly de: number; readonly v: number } | null;
  /** La pierre qu'on tire. */
  readonly vif?: number | null;
  readonly boucle?: boolean;
  /** La pierre où elle ira à la mesure : on l'a touchée, elle s'allume. */
  readonly suite?: number | null;
}
/** Où est une pierre, pour savoir ce qu'on touche ; `neuf` : celle que l'app propose. */
export interface Pierre {
  readonly i: number;
  readonly neuf?: boolean;
  readonly x: number;
  readonly r: number;
}

export function dessiner(T: Fine, etat: Etat): Pierre[] {
  const { ton, parties, ici, propose, joue, pas, bond, vif = null, boucle = false, suite = null } = etat;
  const toutes = [
    ...parties.map((q, i) => ({ ...q, i, neuf: false })),
    ...(propose ? [{ ...propose, i: parties.length, neuf: true }] : []),
  ];
  const n = toutes.length;
  const q = parties[ici];
  if (q === undefined) return [];
  const Z: Pierre[] = [];
  // elle : sur sa pierre, ou en l'air vers une autre
  const reste = q.mesures * 16 - pas;
  const part = joue && !boucle && ici + 1 < parties.length && reste <= 4;
  const u = joue ? (pas % 4) / 4 : 0;
  const v = part ? 1 - reste / 4 : bond && bond.v < 1 ? bond.v : -1;
  const de = part ? ici : (bond?.de ?? ici);
  const a = part ? ici + 1 : ici;
  const premier = v >= 0 ? mel(cadre(de, n), cadre(a, n), lisse(v)) : cadre(ici, n);
  const X = (k: number): number => 14 + (k - premier) * ECART;
  const rond = v >= 0 ? null : joue ? u : bond && bond.v < 1.7 ? (bond.v - 1) / 1.4 : null;

  for (const { nom: partie, mesures, energie, i, neuf } of toutes) {
    const x = X(i);
    if (x < -12 || x > 140) continue;
    const la = i === ici;
    const vive = la || neuf || i === vif || i === suite;
    const r = demi(mesures);
    const bord = borne(Math.min(x + 4, 131 - x) / 8);
    const g = (vive ? 15 : GRIS) * bord;
    const o = neuf ? { tirets: [1.7, 1.7] } : { e: la ? 1.15 : 1 };
    T.trait(galet(x, r), g, o);
    for (const c of [-1, 1])
      T.trait(
        [
          [x + c * (r + 2), EAU],
          [x + c * (r + 3), EAU],
        ],
        5 * bord,
      );
    // celles du dessus, de plus en plus petites, posées à la main
    let sol = EAU - 6;
    pile(energie).forEach((k, j) => {
      const h = (MARCHES[j] as number) * k;
      const l = Math.max(3, r - 2 - j) * mel(0.6, 1, (k - 0.55) / 0.45);
      T.trait(arc(x + (hasard(i + 3, j + 1) - 0.5) * 2.4, sol - h / 2, l, h / 2 - 0.3), g, o);
      sol -= h;
    });
    // le rond dans l'eau, quand elle retombe
    if (la && rond !== null && rond < 0.5)
      for (const c of [-1, 1]) {
        const w = x + c * (r + 5 + rond * 8);
        T.trait(
          [
            [w - 1, EAU],
            [w + 1, EAU],
          ],
          12 * (1 - 2 * rond) * bord,
        );
      }
    petitAuCentre(T, x, EAU + 3, court(partie), g);
    const sous = la && joue ? `${Math.min(mesures, Math.floor(pas / 16) + 1)}/${mesures}` : String(mesures);
    petitAuCentre(T, x, EAU + 10, sous, (vive ? 11 : 6) * bord);
    if (bord > 0.5) Z.push(neuf ? { i, neuf, x, r } : { i, x, r });
  }

  if (v >= 0) {
    const A: Point = [X(de), haut(parties[de] ?? q)];
    const B: Point = [X(a), haut(parties[a] ?? q)];
    const h = Math.max(3, Math.min(7 + 2 * Math.min(3, Math.abs(a - de)), mel(A[1], B[1], 0.5) - HAUT_MIN));
    const y = Math.max(HAUT_MIN, mel(A[1], B[1], v) - 4 * h * v * (1 - v));
    mini(T, mel(A[0], B[0], v), y + Math.abs(Math.sin(v * Math.PI)) * 5, {
      pose: 'saute',
      r: R,
      temps: v,
      du: 0.35 * Math.sign(a - de),
    });
  } else if (joue) mini(T, X(ici), haut(q), { pose: 'saute', r: R, temps: u, du: ici + 1 < parties.length ? 0.35 : 0 });
  else mini(T, X(ici), haut(q), { r: R });

  // en haut : où elle est ; à droite la tonalité, ou l'énergie de la pierre qu'on est en train de tirer
  const tiree = vif !== null ? parties[vif] : undefined;
  fin(T, 1, 1, (tiree ?? q).nom, 2, 15);
  if (tiree) {
    const e = String(Math.round(tiree.energie));
    finADroite(T, 126, 1, e, 2, 15);
    petitADroite(T, 126 - largeurFin(e, 2) - 4, 5, 'ENERGY', 15);
  } else petitADroite(T, 126, 3, ton, 7);
  return Z;
}
