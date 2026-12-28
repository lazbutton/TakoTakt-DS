// Un kit sur l'établi (S425), sans fenêtre : le verre sous le doigt, une des huit molettes tournée d'un cran, passer
// d'un kit à l'autre.
import { describe, expect, it } from 'vitest';

import { HUIT_DU_FUT, placeDesHuit, type RangDesHuit, type Reglages } from '../../src/modele';
import { huitTournee, kitTourne, verreSous } from '../../src/interface/etabli/sections/sound/etapes/kit/lois';
import { morceauDesFuts } from './futs-morceau';

const KICK = morceauDesFuts().pistes[4]?.futs[0]?.reglages ?? {};
const RANGS = [0, 1, 2, 3, 4, 5, 6, 7] as const satisfies readonly RangDesHuit[];

describe('un kit sur l’établi', () => {
  it('un verre par fût, et rien hors de la tablette', () => {
    expect([11, 26, 41, 56, 71, 86, 101, 116].map((x) => verreSous(x, 40))).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
    // Entre deux, le plus proche ; aux deux bouts, le dernier.
    expect([18, 19, 0, 127].map((x) => verreSous(x, 40))).toEqual([0, 1, 0, 7]);
    // En haut, LEVEL et PAN ; en bas, KIT.
    expect([verreSous(80, 10), verreSous(48, 60)]).toEqual([null, null]);
  });

  it('un cran bouge d’un ce que l’écran écrit, dans les deux sens, sur les huit', () => {
    for (const rang of RANGS) {
      const pas = rang === 0 ? 48 : 100;
      const montre = (r: Reglages): number => Math.round(placeDesHuit(r, rang) * pas);
      const poser = (n: number): Reglages => ({
        ...KICK,
        [HUIT_DU_FUT[rang]]: huitTournee(KICK, rang, n),
      });
      const ici = montre(KICK);
      const sens = ici > pas / 2 ? -1 : 1;
      expect(montre(poser(sens)), HUIT_DU_FUT[rang]).toBe(ici + sens);
      expect(montre(poser(12 * sens)), HUIT_DU_FUT[rang]).toBe(ici + 12 * sens);
      // Jamais hors de sa course.
      expect(montre(poser(500)), HUIT_DU_FUT[rang]).toBeLessThanOrEqual(pas);
      expect(montre(poser(-500)), HUIT_DU_FUT[rang]).toBeGreaterThanOrEqual(0);
    }
  });

  it('d’un kit à l’autre, sans tourner en rond', () => {
    expect([kitTourne(3, 1, 8), kitTourne(7, 2, 8), kitTourne(0, -1, 8)]).toEqual([4, 7, 0]);
    // D'un son qui ne vient d'aucun kit : le premier, ou le dernier.
    expect([kitTourne(-1, 1, 8), kitTourne(-1, -1, 8)]).toEqual([0, 7]);
  });
});
