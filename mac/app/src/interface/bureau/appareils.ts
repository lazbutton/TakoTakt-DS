// Les trois appareils, au même trait que le reste (outils/maquettes_bureau/source/glyphes.js) : le Mac, le téléphone, la DS.
// « z » : 0,8 dans une ligne de mots, 1,7 en tête d'une colonne.
import type { Contexte } from './page';
import { BLANC, FAIBLE, forme, grain, MOT, rond, trait, type Teinte } from './traits';

export type Appareil = 'ds' | 'telephone' | 'mac';
type E = Contexte['E'];

export function appareil(
  E: E,
  lequel: Appareil,
  x: number,
  y: number,
  n: number,
  teinte: Teinte | null = null,
  z = 0.8,
): void {
  // prettier-ignore
  switch (lequel) {
    case 'mac':
      forme(E, x - 9.5 * z, y - 8 * z, 19 * z, 13 * z, n, { r: 1.6 * z, teinte });
      return trait(E, [[x - 12 * z, y + 7 * z], [x + 12 * z, y + 7 * z]], n, { teinte }); // prettier-ignore
    case 'telephone':
      return forme(E, x - 5 * z, y - 9 * z, 10 * z, 18 * z, n, { r: 2.4 * z, teinte });
    case 'ds':
      forme(E, x - 8 * z, y - 9 * z, 16 * z, 9 * z, n, { r: 2 * z, teinte });
      return forme(E, x - 8 * z, y, 16 * z, 9 * z, n, { r: 2 * z, teinte });
  }
}

/** Où en est un morceau sur un appareil : le même ; une version d'avant, ou qui ne s'y ouvre pas ; il n'y est pas. */
export type Presence = 'la' | 'autre' | 'non';
export function presence(E: E, x: number, y: number, p: Presence): void {
  if (p === 'non') return grain(E, x, y, FAIBLE, 0.9);
  rond(E, x, y, 6, p === 'la' ? BLANC : MOT);
  if (p === 'la') grain(E, x, y, BLANC, 2.6);
}
