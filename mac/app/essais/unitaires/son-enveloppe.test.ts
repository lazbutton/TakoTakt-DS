// La loi des enveloppes que dessine l'écran Son (voix/enveloppes/LISEZMOI.md).
import { describe, expect, it } from 'vitest';

import {
  courbeAttaqueParLeMilieu,
  tourDeBoucle,
  valeur,
  type Enveloppe,
} from '../../src/interface/ecrans/son/loiEnveloppe';

const env = (e: Partial<Enveloppe> = {}): Enveloppe => ({
  delai: 0,
  attaque: 100,
  palier: 0,
  declin: 100,
  maintien: 50,
  relache: 100,
  courbe: 0,
  courbe_attaque: 0,
  boucle: 0,
  ...e,
});

describe('la loi', () => {
  it('attaque droite, déclin jusqu’au maintien, relâche jusqu’à zéro', () => {
    expect(valeur(env(), 1000, 50)).toBeCloseTo(0.5, 9);
    expect(valeur(env(), 1000, 100)).toBeCloseTo(1, 9);
    expect(valeur(env(), 1000, 200)).toBeCloseTo(0.5, 9);
    expect(valeur(env(), 1000, 999)).toBeCloseTo(0.5, 9);
    expect(valeur(env(), 1000, 1000)).toBeCloseTo(0.5, 9);
    expect(valeur(env(), 1000, 1100)).toBe(0);
  });

  it('délai puis palier', () => {
    const e = env({ delai: 30, palier: 40 });
    expect(valeur(e, 1000, 20)).toBe(0);
    expect(valeur(e, 1000, 150)).toBe(1);
  });

  it('courbe : à 0 elle descend vite comme à la DS, à 100 droite', () => {
    expect(valeur(env(), 1000, 150)).toBeLessThan(0.53);
    expect(valeur(env({ courbe: 100 }), 1000, 150)).toBeCloseTo(0.75, 9);
  });

  it('courbe d’attaque : positive elle monte vite, négative lentement', () => {
    expect(valeur(env({ courbe_attaque: 80 }), 1000, 50)).toBeGreaterThan(0.5);
    expect(valeur(env({ courbe_attaque: -80 }), 1000, 50)).toBeLessThan(0.5);
    expect(valeur(env({ courbe_attaque: -80 }), 1000, 100)).toBeCloseTo(1, 9);
  });

  it('en boucle, un tour repart du maintien', () => {
    const e = env({ boucle: 1 });
    expect(tourDeBoucle(e)).toBe(200);
    expect(valeur(e, 1000, 200)).toBeCloseTo(0.5, 9);
    expect(valeur(e, 1000, 250)).toBeCloseTo(0.75, 9);
    expect(valeur(e, 1000, 300)).toBeCloseTo(1, 9);
    expect(valeur(e, 1000, 450)).toBeCloseTo(0.75, 9);
  });
});

describe('le point posé sur l’attaque', () => {
  it('rend la courbe qui passe par la hauteur visée', () => {
    expect(courbeAttaqueParLeMilieu(0.5)).toBeCloseTo(0, 9);
    for (const y of [0.1, 0.3, 0.7, 0.9])
      expect(valeur(env({ courbe_attaque: courbeAttaqueParLeMilieu(y) }), 1000, 50)).toBeCloseTo(y, 3);
  });

  it('reste dans la plage du réglage', () => {
    expect(courbeAttaqueParLeMilieu(2)).toBeLessThanOrEqual(100);
    expect(courbeAttaqueParLeMilieu(-1)).toBeGreaterThanOrEqual(-100);
  });
});
