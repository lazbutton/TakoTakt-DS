// Où écrire, sur la carte, les noms des sons qui font celui qu'on entend : hors du doigt, sans se couvrir (carteDesSons()
// d'outils/maquettes_batterie/ecrans.js). Des nombres seulement.
import type { SonDeFut, Voisin } from '../../../../modele';

export const MARGE = 10;
/** D'une place de 0 à 1 aux pixels de la carte, et retour. « y » monte vers le brillant. */
export const enPixels = (p: { readonly x: number; readonly y: number }, l: number, h: number): [number, number] => [
  MARGE + p.x * (l - 2 * MARGE),
  MARGE + (1 - p.y) * (h - 2 * MARGE),
];
export const enPlace = (x: number, y: number, l: number, h: number): [number, number] => [
  (x - MARGE) / (l - 2 * MARGE),
  1 - (y - MARGE) / (h - 2 * MARGE),
];

export interface NomPose {
  readonly nom: string;
  readonly x: number;
  readonly y: number;
  readonly fort: boolean;
}

const LETTRE = 5.9;

export function nomsDesVoisins(
  parts: readonly Voisin[],
  sons: readonly SonDeFut[],
  ici: { readonly x: number; readonly y: number },
  l: number,
  h: number,
): NomPose[] {
  const [x, y] = enPixels(ici, l, h);
  const poses: NomPose[] = [];
  for (const { son, part } of [...parts].sort((a, b) => b.part - a.part)) {
    const [sx, sy] = enPixels(son, l, h);
    const large = son.nom.length * LETTRE;
    const sur = (px: number, py: number, r: number, [x0, y0]: readonly [number, number]): boolean =>
      px + r > x0 && px - r < x0 + large && Math.abs(y0 - py) < r + 4;
    const gene = (ou: readonly [number, number]): number =>
      (ou[0] < 3 || ou[0] + large > l - 3 || ou[1] < 9 || ou[1] > h - 7 ? 100 : 0) +
      (sur(x, y, 11, ou) ? 10 : 0) +
      (sons.some((s) => sur(...enPixels(s, l, h), 5, ou)) ? 3 : 0) +
      (ou[1] > h - 20 && ou[0] + large > l - 40 ? 2 : 0);
    const milieu = Math.min(Math.max(sx - large / 2, 4), l - 4 - large);
    // À droite du son, à gauche, dessus, dessous : la place qui gêne le moins.
    const essais = [[sx + 10, sy], [sx - 10 - large, sy], [milieu, sy - 17], [milieu, sy + 17]] as const; // prettier-ignore
    const [tx, ty] = essais.reduce((m, q) => (gene(q) < gene(m) ? q : m));
    if (poses.some((p) => p.nom === son.nom || (Math.abs(p.y - ty - 3.5) < 11 && Math.abs(p.x - tx) < 56))) continue;
    poses.push({ nom: son.nom, x: tx, y: ty + 3.5, fort: part > 0.4 });
  }
  return poses;
}
