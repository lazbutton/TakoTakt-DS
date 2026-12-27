// Les courbes des écrans, sans dessin.
import { describe, expect, it } from 'vitest';

import {
  chemin,
  echelleEnveloppe,
  enveloppe,
  frequenceALaPlace,
  pasDeGraduation,
  placeDb,
  placeFrequence,
} from '../../src/interface/composants/courbes';

const E = { delai: 10, attaque: 40, palier: 20, declin: 160, maintien: 50, relache: 80 };

describe('l’enveloppe', () => {
  it('monte droit, tient, tombe au maintien, puis à −60 dB', () => {
    const v = (t: number): number => enveloppe(E, 430, t);
    expect(v(-5)).toBe(0);
    expect(v(5)).toBe(0);
    expect(v(30)).toBeCloseTo(0.5);
    expect(v(60)).toBe(1);
    expect(v(230)).toBeCloseTo(0.5, 2);
    expect(v(510)).toBeCloseTo(0.0005, 4);
  });
  it('n’a pas de trou quand on lâche la note, même pendant l’attaque', () => {
    for (const tenue of [30, 60, 100, 430]) {
      expect(enveloppe(E, tenue, tenue)).toBeCloseTo(enveloppe(E, tenue, tenue - 1e-6), 5);
    }
  });
  it('reste finie quand tout est à zéro', () => {
    const nulle = { delai: 0, attaque: 0, palier: 0, declin: 0, maintien: 0, relache: 0 };
    const e = echelleEnveloppe(nulle);
    expect(e.duree).toBeGreaterThan(e.tenue);
    for (let i = 0; i <= 50; i++) expect(enveloppe(nulle, e.tenue, (e.duree * i) / 50)).toBeGreaterThanOrEqual(0);
  });
  it('tient toute dans son échelle', () => {
    for (const relache of [1, 80, 10000]) {
      const e = echelleEnveloppe({ ...E, relache });
      expect(e.tenue).toBeGreaterThan(E.delai + E.attaque + E.palier + E.declin);
      expect(e.duree).toBeGreaterThan(e.tenue + relache);
      expect(e.duree / pasDeGraduation(e.duree)).toBeLessThanOrEqual(9.001);
    }
  });
});

it('l’axe des fréquences va et revient', () => {
  const a = { min: 60, max: 16000 };
  expect(placeFrequence(a, 60)).toBe(0);
  expect(placeFrequence(a, 16000)).toBe(1);
  expect(frequenceALaPlace(a, placeFrequence(a, 440))).toBeCloseTo(440, 9);
});

it('un niveau tombe où la réglette du curseur le dit (REPERES_DB des maquettes)', () => {
  for (const [db, p] of [
    [6, 0],
    [0, 0.17],
    [-6, 0.34],
    [-12, 0.5],
    [-24, 0.72],
    [-48, 0.93],
    [-90, 1],
  ] as const) {
    expect(placeDb(db)).toBeCloseTo(1 - p, 9);
  }
  expect(placeDb(-Infinity)).toBe(0);
  expect(placeDb(20)).toBe(1);
});

it('un chemin a une décimale au plus', () => {
  expect(
    chemin(
      [
        [0, 1.25],
        [2.04, 3],
      ],
      true,
    ),
  ).toBe('M0 1.3 2 3Z');
  expect(chemin([])).toBe('');
});
