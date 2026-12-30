// La réponse des filtres que dessine l'écran Son, d'après voix/filtres/lois.h.
import { describe, expect, it } from 'vitest';

import {
  courbe,
  enDb,
  formant,
  formantDeLaBouche,
  frequenceDe,
  reponse,
  reponseDe,
  TYPE,
  type Filtre,
} from '../../src/interface/ecrans/son/filtre';

const filtre = (f: Partial<Filtre> = {}): Filtre => ({
  actif: true,
  type: TYPE.bas12,
  coupure: 1000,
  reso: 0,
  voyelle: 0,
  bouche: 0,
  melange: 100,
  ...f,
});
const db = (f: Partial<Filtre>, hz: number): number => enDb(reponseDe(filtre(f), hz));
const eteint = filtre({ actif: false });

describe('les types', () => {
  it('Bas 12 : −3 dB à la coupure, 24 dB plus bas deux octaves au-dessus', () => {
    expect(db({}, 1000)).toBeCloseTo(-3.01, 1);
    expect(db({}, 4000)).toBeCloseTo(-24.1, 1);
    expect(db({}, 20)).toBeCloseTo(0, 1);
  });

  it('Haut : l’image du Bas ; Coupe : rien à la coupure ; Bas 24 : deux fois plus raide', () => {
    expect(db({ type: TYPE.haut }, 250)).toBeCloseTo(-24.1, 1);
    expect(db({ type: TYPE.coupe }, 1000)).toBeLessThan(-60);
    expect(db({ type: TYPE.bas24 }, 8000)).toBeLessThan(db({}, 8000) - 30);
  });

  it('la résonance monte la coupure, sans partir au ciel à 100 %', () => {
    expect(db({ reso: 50 }, 1000)).toBeGreaterThan(db({}, 1000));
    for (const type of Object.values(TYPE)) expect(db({ type, reso: 100 }, 1000)).toBeLessThan(40);
  });

  it('le Formant suit la voyelle, pas la coupure', () => {
    expect(formant(0, 0).hz).toBeCloseTo(730, 6);
    expect(formant(25, 0).hz).toBeCloseTo(400, 6);
    expect(formant(100, 0).hz).toBeCloseTo(300, 6);
    expect(frequenceDe(filtre({ type: TYPE.formant, voyelle: 25, coupure: 9000 }))).toBeCloseTo(400, 6);
    expect(frequenceDe(filtre({ coupure: 9000 }))).toBe(9000);
  });

  it('AOU ouvre la bouche : OU, O, A, sans jamais passer par É ni I', () => {
    expect([0, 50, 100].map((b) => Math.round(formantDeLaBouche(b, 1).hz))).toEqual([760, 820, 1250]);
    const pas = Array.from({ length: 101 }, (_, b) => b);
    for (const i of [0, 1, 2]) {
      const hz = pas.map((b) => formantDeLaBouche(b, i).hz);
      expect(hz).toEqual([...hz].sort((a, b) => a - b));
    }
    expect(frequenceDe(filtre({ type: TYPE.aou, bouche: 100, voyelle: 50, coupure: 9000 }))).toBeCloseTo(730, 6);
    expect(db({ type: TYPE.aou, bouche: 100, reso: 60 }, 1250)).toBeGreaterThan(
      db({ type: TYPE.aou, bouche: 0, reso: 60 }, 1250) + 6,
    );
  });
});

describe('les deux filtres', () => {
  it('éteint, il laisse tout passer ; à mélange 0 aussi', () => {
    expect(db({ actif: false }, 5000)).toBe(0);
    expect(db({ melange: 0 }, 5000)).toBeCloseTo(0, 6);
    expect(enDb(reponse([eteint, eteint], true, 5000))).toBe(0);
  });

  it('en série ils se multiplient, en parallèle ils s’ajoutent', () => {
    const un = filtre({});
    expect(enDb(reponse([un, un], false, 4000))).toBeCloseTo(2 * db({}, 4000), 6);
    expect(enDb(reponse([un, un], true, 4000))).toBeCloseTo(db({}, 4000) + 20 * Math.log10(2), 6);
    expect(enDb(reponse([un, eteint], true, 4000))).toBeCloseTo(db({}, 4000), 6);
  });

  it('la courbe va en octaves de min à max', () => {
    const c = courbe([filtre({}), eteint], false, 100, 10_000, 3);
    expect(c[0]).toBeCloseTo(db({}, 100), 9);
    expect(c[1]).toBeCloseTo(db({}, 1000), 9);
    expect(c[2]).toBeCloseTo(db({}, 10_000), 9);
  });
});
