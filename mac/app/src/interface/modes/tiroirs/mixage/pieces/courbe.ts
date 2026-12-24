// L'intensité au fil du morceau (la carte « La sortie ») : où l'on est dans le morceau, ce que le moteur a dit à cet
// endroit, et le tracé. Des fonctions pures : essais/unitaires/grille-mixer.test.ts.
import type { MsgDeroule } from '../../../../../gen/protocole';
import type { Projet } from '../../../../../modele';
import { mesuresDe, mesuresDuMorceau } from '../../../../etat/live.svelte';
import { SILENCE } from '../../../../etat/niveaux.svelte';

/** Le nombre de cases du morceau : une par 1/120 de sa longueur. */
export const CASES = 120;
/** La ligne de référence, en LUFS. */
export const REFERENCE = -14;
/** La place d'une référence depuis le haut, en pixels ; et le bas de la courbe, en LUFS. */
const HAUT = 20;
const BAS_LUFS = -38;
const MARGE_BAS = 8;

/** Où en est le déroulé dans le morceau, de 0 à 1 ; null : on ne sait pas. */
export function placeDans(p: Projet, d: MsgDeroule): number | null {
  const total = mesuresDuMorceau(p);
  if (total <= 0) return null;
  let avant = 0;
  for (let s = 0; s < d.scene; s++) avant += mesuresDe(p, s);
  return Math.min(Math.max((avant + d.pas_scene / 16) / total, 0), 1);
}

/** La case d'une place de 0 à 1. */
export const caseDe = (place: number): number => Math.min(Math.floor(place * CASES), CASES - 1);

/** La hauteur d'une intensité, en pixels depuis le haut d'un dessin de « h » de haut. */
export function hauteurDe(lufs: number, h: number): number {
  const course = h - MARGE_BAS - HAUT;
  const t = (REFERENCE - lufs) / (REFERENCE - BAS_LUFS);
  return Math.min(Math.max(HAUT + course * t, 2), h - MARGE_BAS);
}

/** Les points de la courbe, dans un dessin de « l » × « h » : une case sans mesure est sautée. */
export function points(
  mesures: readonly (number | null)[],
  l: number,
  h: number,
): readonly (readonly [number, number])[] {
  const sortie: [number, number][] = [];
  mesures.forEach((v, i) => {
    if (v === null || v <= SILENCE) return;
    sortie.push([((i + 0.5) / mesures.length) * l, hauteurDe(v, h)]);
  });
  return sortie;
}

/** Le trait « M x y L … », et l'aire sous lui, jusqu'au bas. */
export function chemins(pts: readonly (readonly [number, number])[], h: number): { trait: string; aire: string } {
  const premier = pts[0];
  const dernier = pts.at(-1);
  if (premier === undefined || dernier === undefined) return { trait: '', aire: '' };
  const d = pts.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`).join('');
  return { trait: d, aire: `${d}L${dernier[0].toFixed(1)} ${h}L${premier[0].toFixed(1)} ${h}Z` };
}
