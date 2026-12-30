// Une brique, sans écran : ce qu'écrit une molette, la molette qu'on a sous le doigt, de combien tourne un réglage.
// Brique.svelte s'en sert ; essais/unitaires/etabli-socle.test.ts les essaie.
import { borner, type Reglage } from '../../gen/registre';
import type { Adresse } from '../../modele';
import type { Molette as MoletteDessinee } from '../pupitre/ecrans/tous.js';
import type { MotEcrit } from './toile';
import { deNorme, versNorme } from '../etendue';

/** Une molette qui n'écrit pas un réglage du projet : elle dit elle-même ce que fait un cran, un toucher. */
export interface MoletteLibre {
  /** Elle avance d'un choix par toucher, et se glisse lentement. */
  readonly choix?: boolean;
  /** « crans » : de combien on l'a tournée, en plus ou en moins ; « geste » : le même numéro tout le long d'un glissé. */
  readonly tourner: (crans: number, geste: number) => void;
  /** On l'a touchée sans glisser ; « deux » : une seconde fois, coup sur coup. */
  readonly toucher?: (deux: boolean, geste: number) => void;
}
/**
 * Ce qu'écrit une des quatre molettes d'une brique : un réglage du projet (son adresse : la brique le tourne dans sa
 * course et l'écrit par atelier.regler), une molette à soi, ou rien (elle ne se tourne pas).
 */
export type Molette = Adresse | MoletteLibre | null;
export const estLibre = (m: Molette): m is MoletteLibre => m !== null && 'tourner' in m;

/** Un doigt qu'un écran garde pour lui après l'avoir pris (Brique, « toucher ») : il glisse d'une étoile à l'autre. Les
 * points sont ceux de la dalle, et peuvent en sortir. */
export interface Suite {
  readonly bouge?: (x: number, y: number) => void;
  /** Il se lève ; « annule » : le système l'a repris. */
  readonly fin?: (annule: boolean) => void;
}

/** Les points de la dalle d'un dessin, et ses quatre colonnes. */
export const DALLE = { l: 128, h: 64, colonne: 32 } as const;
/** Ce qu'il faut glisser pour un cran, en points de la page : un choix se tourne lentement, un nombre vite. */
export const PAS_DU_GLISSE = { choix: 22, nombre: 5 } as const;
/** Pareil, à la roulette. */
export const PAS_DE_LA_ROULETTE = { choix: 40, nombre: 8 } as const;
/** Un nombre a cent crans d'un bout à l'autre de sa course. */
const CRANS = 100;
/** En dessous, un entier se compte un par un. */
const PEU = 127;

/** Ce réglage se tourne-t-il par choix (un choix, une bascule, un petit entier) ? */
export const parChoix = (r: Reglage): boolean => r.genre === 'choix' || r.genre === 'bascule' || compteUnParUn(r);
const compteUnParUn = (r: Reglage): boolean => r.genre === 'entier' && r.max - r.min < 16;

/**
 * Ce que devient un réglage tourné de « crans ». Un choix, une bascule : un par cran. Un entier : un par cran s'il en a
 * peu, sinon dans sa course. Un nombre : un centième de sa course par cran, le long de sa courbe (une fréquence avance
 * donc par intervalles égaux), jamais hors de ses bornes.
 */
export function tourner(r: Reglage, v: number, crans: number): number {
  if (r.genre !== 'continu' && r.max - r.min <= PEU) return borner(r, Math.round(v) + crans);
  const t = Math.min(Math.max(versNorme(r, v) + crans / CRANS, 0), 1);
  const x = deNorme(r, t);
  // Un entier dont un cran ne fait pas bouger l'arrondi avance quand même d'un.
  return r.genre !== 'continu' && x === borner(r, v) ? borner(r, x + Math.sign(crans)) : x;
}
/** Un toucher sur un choix : le suivant, et le premier après le dernier. */
export function suivant(r: Reglage, v: number): number {
  const x = Math.round(v) + 1;
  return x > r.max ? r.min : x;
}

/** Le mot écrit sous ce point de la dalle ; « marge » : ce qu'on lui accorde autour, en points. */
export const motSous = (mots: readonly MotEcrit[], x: number, y: number, marge = 2): MotEcrit | undefined =>
  mots.find((q) => x > q.x - marge && x < q.x + q.l + marge && y > q.y - marge && y < q.y + q.h + marge);

const colonne = (x: number): number => Math.min(Math.max(Math.floor(x / DALLE.colonne), 0), 3);

/**
 * La molette sous le doigt, de 0 à 3 : celle dont on touche le nom ou la valeur ; sinon celle de la colonne, si
 * « large ». −1 : aucune. « noms » : les noms des quatre, tels que le dessin vient de les écrire ; « v » : leurs valeurs.
 */
export function moletteSous(
  molettes: readonly MoletteDessinee[],
  noms: readonly (string | undefined)[],
  v: readonly number[],
  mots: readonly MotEcrit[],
  x: number,
  y: number,
  large = true,
): number {
  const a = (i: number): boolean => noms[i] !== undefined && noms[i] !== '';
  const t = motSous(mots, x, y);
  if (t !== undefined) {
    const i = molettes.findIndex(
      (m, k) => a(k) && (noms[k] === t.s || (m.choix !== undefined && String(m.choix[v[k] ?? 0]) === t.s)),
    );
    const k = i >= 0 ? i : colonne(t.x + t.l / 2);
    if (a(k)) return k;
  }
  return large && a(colonne(x)) ? colonne(x) : -1;
}

/** De la page à la dalle : où tombe ce point d'un cadre de « l » sur « h », bordé de « marge » de noir à gauche et à
 * droite, de la moitié en haut et en bas. */
export const surLaDalle = (px: number, py: number, l: number, h: number, marge: number): [number, number] => [
  ((px - marge) / (l - 2 * marge)) * DALLE.l,
  ((py - marge / 2) / (h - marge)) * DALLE.h,
];
/** Le noir qu'une brique de cette largeur garde autour de son dessin, à gauche et à droite ; la moitié en haut et en bas. */
export const margeDe = (largeur: number): number => 2 * Math.round(largeur * 0.011);
