// Où tombe chaque note à l'écran : la grille, la bande et l'éclat de la tête de lecture les mettent au même endroit.
import { ecriture } from '../etat.svelte';
import { DEGRES, ligneDe, type Note, type Vue } from '../loi';
import { enLignes, zoom, type Fenetre } from '../zoom.svelte';

/** Une ligne d'une mélodie : jamais moins de tant d'office, ni moins de neuf lignes. */
const [LIGNE, AU_MOINS, AU_PLUS] = [17, 9, 22] as const;

/** Combien de lignes : ce qu'on a demandé en grossissant, sinon ce qu'il en tient. */
export function lignesDe(v: Vue, h: number): number {
  if (v.sorte === 'degre') return DEGRES.length;
  const voulues = zoom.lignes(v.tranche, v.n);
  return voulues === null ? Math.min(Math.max(Math.floor(h / LIGNE), AU_MOINS), AU_PLUS) : enLignes(voulues, h);
}
export const hautDe = (v: Vue, lignes: number): number => (v.sorte === 'note' ? ecriture.haut(v, lignes) : 0);

/** Sous le sol d'une bande : les numéros des pas. Le plus petit pavé ; ce qui reste au-dessus du plus grand. */
export const [SOUS, BAS, AIR] = [16, 14, 6] as const;

export interface Pave {
  readonly note: Note;
  readonly x: number;
  readonly y: number;
  readonly l: number;
  readonly h: number;
  readonly r: number;
}
/** Le pavé d'une note dans une grille de « nb » lignes ; null : elle est hors de ce qu'on voit, en hauteur ou de côté. */
export function paveDe(v: Vue, x: Note, f: Fenetre, l: number, h: number, nb: number, haut: number): Pave | null {
  const w = l / f.large;
  const [a, long] = [(x.k - f.de) * w, x.duree * w];
  if (a > l || a + Math.max(long, 2) < 0) return null;
  if (v.sorte === 'accord' || v.sorte === 'tranche') {
    const sol = h - SOUS;
    const course = sol - AIR - BAS;
    const lp = Math.max(Math.min(4, w - 0.4), long - 3);
    const hp = BAS + (course * x.velocite) / 127 - 1;
    return { note: x, x: a + Math.min(1.5, w * 0.15), y: sol - 1 - hp, l: lp, h: hp, r: Math.min(4, lp / 2) };
  }
  const r = h / nb;
  const y = ligneDe(v, haut, x.hauteur);
  if (y < -0.5 || y > nb - 0.5) return null;
  const e = Math.min(5.4, r / 2 - (r < 12 ? 0.9 : 1.8));
  const lp = Math.max(e * 1.2, long - 2);
  return { note: x, x: a + 1, y: (y + 0.5) * r - e, l: lp, h: 2 * e, r: Math.min(e, lp / 2) };
}
export const pavesDe = (
  v: Vue,
  notes: readonly Note[],
  f: Fenetre,
  l: number,
  h: number,
  nb: number,
  haut: number,
): readonly Pave[] => notes.flatMap((x) => paveDe(v, x, f, l, h, nb, haut) ?? []);
