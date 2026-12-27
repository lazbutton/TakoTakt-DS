// Ce que montre le spectre du général (modes/tiroirs/mixage/pieces/general.ts).
import { describe, expect, it } from 'vitest';

import { couchesDuGeneral } from '../../src/interface/modes/tiroirs/mixage/pieces/general';

describe('le spectre du général', () => {
  const s = (...points: number[]): { points: number[] } => ({ points });
  const rien = s();
  const somme = (couches: readonly { bandes: ArrayLike<number> }[], i: number): number =>
    10 * Math.log10(couches.reduce((t, c) => t + 10 ** ((c.bandes[i] ?? -200) / 10), 0));

  it('empile les pistes, à la hauteur que le moteur dit du général, chacune à sa teinte', () => {
    const couches = couchesDuGeneral([s(-6, -20), s(-6, -200), rien, rien, rien, rien, rien, s(-10, -12)]);
    expect(couches).toHaveLength(5);
    expect(somme(couches, 0)).toBeCloseTo(-10);
    expect(somme(couches, 1)).toBeCloseTo(-12);
    // Deux pistes égales dans une bande en prennent chacune la moitié.
    expect(couches[0]?.bandes[0]).toBeCloseTo(couches[1]?.bandes[0] ?? NaN);
    expect(new Set(couches.map((c) => c.teinte)).size).toBe(5);
  });

  it('sans le sien, les pistes à leur niveau ; sans les pistes, le sien seul', () => {
    const pistes = [s(-6), s(-9), s(-200), s(-200), s(-200)];
    expect(couchesDuGeneral(pistes).map((c) => c.bandes[0])).toEqual([-6, -9, -200, -200, -200]);
    const seul = couchesDuGeneral([rien, rien, rien, rien, rien, rien, rien, s(-8)]);
    expect(seul).toEqual([{ bandes: [-8] }]);
    expect(couchesDuGeneral([])).toEqual([]);
  });
});
