// SCENES de l'iPhone debout, sans écran (S530).
import { describe, expect, it } from 'vitest';

import type { Direct } from '../../src/interface/pupitre/pages';
import { pageDesScenes } from '../../src/interface/pupitre/pages';
import { projetNeuf } from '../../src/modele';

describe('la grande roue', () => {
  it('ne montre jamais une scène que le morceau n’a plus', () => {
    // On vient d'ôter les autres ; le moteur dit encore celle qui jouait, et celle qui la suivait.
    const direct = { scene: 3, suivante: 4, faites: 0 } as unknown as Direct;
    const { v, noms, joue } = pageDesScenes(0, -1).etat(projetNeuf(''), direct) as unknown as {
      v: number[];
      noms: string[];
      joue: number;
    };
    expect(noms).toHaveLength(1);
    expect([v[0], joue]).toEqual([0, 0]);
  });
});
