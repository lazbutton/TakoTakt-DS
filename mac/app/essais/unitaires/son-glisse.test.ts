// La glisse que dessine l'écran Son, contre la loi du moteur (voix/synthe.cpp) refaite trame par trame.
import { describe, expect, it } from 'vitest';

import { arriveeDeGlisse, LOI, resteDeGlisse } from '../../src/interface/ecrans/son/glisse';

const FREQUENCE = 48_000;
/** Ce que fait le moteur, une trame après l'autre : les écarts à la note, puis l'arrivée en ms. */
function moteur(loi: number, duree: number, ecart: number): { a: (ms: number) => number; arrivee: number } {
  const restes = [ecart];
  const garde = Math.exp((-2 * 1000) / (duree * FREQUENCE));
  const pas = (Math.abs(ecart) * 1000) / (duree * FREQUENCE);
  for (let reste = ecart; reste !== 0; restes.push(reste)) {
    if (loi === LOI.expo) reste = Math.abs(reste * garde) < 1 / 128 ? 0 : reste * garde;
    else reste = Math.abs(reste) <= pas * (1 + 1e-9) ? 0 : reste - Math.sign(reste) * pas;
  }
  return {
    a: (ms) => restes[Math.round((ms * FREQUENCE) / 1000)] ?? 0,
    arrivee: ((restes.length - 1) * 1000) / FREQUENCE,
  };
}

describe('la glisse', () => {
  it.each([
    ['droite', LOI.droite],
    ['expo', LOI.expo],
  ])('%s : celle du moteur, en montant et en descendant', (_, loi) => {
    for (const duree of [5, 90, 330])
      for (const ecart of [12, -7, 0.5]) {
        const m = moteur(loi, duree, ecart);
        for (const part of [0, 0.25, 0.5, 1, 2, 3])
          expect(resteDeGlisse(loi, duree, ecart, duree * part)).toBeCloseTo(m.a(duree * part), 2);
        expect(Math.abs(arriveeDeGlisse(loi, duree, ecart) - m.arrivee)).toBeLessThan(0.05);
      }
  });

  it('sans durée, la note est tout de suite à sa place', () => {
    for (const loi of [0, 1]) expect(resteDeGlisse(loi, 0, 12, 0)).toBe(0);
  });

  it('expo arrive entre 3,5 et 6 fois la durée pour un intervalle de musique, comme le dit le registre', () => {
    for (const ecart of [9, 12, 24, 48]) {
      const fois = arriveeDeGlisse(LOI.expo, 100, ecart) / 100;
      expect(fois).toBeGreaterThan(3.5);
      expect(fois).toBeLessThan(6);
    }
  });
});
