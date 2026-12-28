// Les types de outils.js : ce que les quatre écrans demandent aux outils du Pupitre.
import type { Fine } from '../../pupitre/ecrans/toile-hd.js';

/** Un point du dessin, en unités de la toile. */
export type Point = [number, number];

export function arc(cx: number, cy: number, rx: number, ry?: number, de?: number, a?: number, rot?: number): Point[];
export function bezier(a: Point, b: Point, c: Point, d: Point, n?: number): Point[];
export function borne(x: number, a?: number, b?: number): number;
export function cadre(x: number, y: number, l: number, h: number, r?: number): Point[];
export function hasard(a: number, b?: number): number;
export function lisse(x: number): number;
export function mel(a: number, b: number, k: number): number;

export function largeurPetit(s: string, e?: number): number;
export function petit(toile: Fine, x: number, y: number, s: string, n?: number, e?: number): number;
export function petitADroite(toile: Fine, x: number, y: number, s: string, n?: number, e?: number): number;
export function petitAuCentre(toile: Fine, x: number, y: number, s: string, n?: number, e?: number): number;
export function largeurFin(s: string, r: number, q?: number): number;
export function fin(toile: Fine, x: number, y: number, s: string, r?: number, n?: number, q?: number): number;
export function finADroite(toile: Fine, x: number, y: number, s: string, r?: number, n?: number): number;
export function finAuCentre(toile: Fine, x: number, y: number, s: string, r?: number, n?: number): number;
export function grisMot(actif: number, i: number): number;
export function grisNombre(actif: number, i: number): number;

export function mini(
  toile: Fine,
  x: number,
  y: number,
  options?: { pose?: 'saute'; r?: number; temps?: number; du?: number },
): unknown;

export function point(toile: Fine, x: number, y: number, n?: number): void;
