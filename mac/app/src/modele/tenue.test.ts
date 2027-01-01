// Ce que tient une note d'un seul nombre : aller et retour par les deux réglages du morceau, et ses crans.
import { expect, it } from 'vitest';

import { cranDe, CRANS, deLaTenue, direLaTenue, plusLoin, tenueDe, tenueDuCran } from './tenue';

it('chaque cran s’écrit en deux réglages et se relit tel quel', () => {
  const tous = Array.from({ length: CRANS }, (_, i) => tenueDuCran(i));
  expect(tous.slice(0, 12)).toEqual([0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1, 2, 3]);
  expect(tous.at(-1)).toBe(64);
  for (const [i, t] of tous.entries()) {
    expect(tenueDe(deLaTenue(t))).toBe(t);
    expect(cranDe(t)).toBeCloseTo(i, 9);
  }
  expect(deLaTenue(0.4)).toEqual({ 'pas.duree': 1, 'pas.part': 40 });
  expect(deLaTenue(3)).toEqual({ 'pas.duree': 3, 'pas.part': 100 });
  expect(tenueDe({})).toBe(1);
});
it('entre deux crans, elle reste ; on la tourne, et elle va à celui d’à côté', () => {
  const t = tenueDe({ 'pas.duree': 3, 'pas.part': 75 });
  expect([t, direLaTenue(t), plusLoin(t, 0), plusLoin(t, 1), plusLoin(t, -1)]).toEqual([2.75, '2.75', 2.75, 3, 2]);
  // Au plus court que le moteur sache (5 %), et au bout.
  expect([plusLoin(0.05, -1), plusLoin(0.05, 1), plusLoin(1, -1), plusLoin(0.9, 1), plusLoin(64, 5)]).toEqual([
    0.05, 0.1, 0.9, 1, 64,
  ]);
});
