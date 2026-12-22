// Les ondes et les spectres que dessine l'écran Son.
import { describe, expect, it } from 'vitest';

import {
  analyser,
  BANDES,
  melanger,
  ONDE,
  onde,
  recomposer,
  spectre,
  TORSION,
  type Osc,
} from '../../src/interface/ecrans/son/ondes';
import { TABLES } from '../../src/interface/ecrans/son/tables';

const osc = (o: Partial<Osc> = {}): Osc => ({
  onde: ONDE.sinus,
  torsion: TORSION.non,
  quantite: 0,
  table: 0,
  position: 0,
  ...o,
});
const un = (o: Partial<Osc>): number[] => [...onde(osc(o), 5, 1)].map((v) => Math.round(v * 100) / 100 + 0);
const amplitude = (o: Partial<Osc>, rang: number): number => spectre(osc(o)).amplitude[rang - 1] ?? 0;

describe('les formes classiques', () => {
  it('partent comme à la DS', () => {
    expect(un({ onde: ONDE.scie })).toEqual([-1, -0.5, 0, 0.5, -1]);
    expect(un({ onde: ONDE.carre })).toEqual([1, 1, -1, -1, 1]);
    expect(un({ onde: ONDE.tri })).toEqual([1, 0, -1, 0, 1]);
    expect(un({ onde: ONDE.sinus })).toEqual([0, 1, 0, -1, 0]);
  });

  it('ont leurs harmoniques', () => {
    expect(amplitude({}, 1)).toBeCloseTo(1, 6);
    expect(amplitude({}, 2)).toBeCloseTo(0, 6);
    // Le carré : les impaires seules, 4 / (πk).
    expect(amplitude({ onde: ONDE.carre }, 1)).toBeCloseTo(4 / Math.PI, 2);
    expect(amplitude({ onde: ONDE.carre }, 2)).toBeCloseTo(0, 6);
    expect(amplitude({ onde: ONDE.carre }, 3)).toBeCloseTo(4 / (3 * Math.PI), 2);
  });

  it('le bruit se dessine toujours pareil', () => {
    expect([...onde(osc({ onde: ONDE.bruit }), 64, 2)]).toEqual([...onde(osc({ onde: ONDE.bruit }), 64, 2)]);
  });
});

describe('les torsions', () => {
  it('à zéro, ne changent rien', () => {
    for (const torsion of Object.values(TORSION))
      expect([...onde(osc({ torsion, quantite: 0 }), 33, 1)]).toEqual([...onde(osc(), 33, 1)]);
  });

  it('chacune change l’onde, sans la sortir de sa crête', () => {
    const droite = [...onde(osc(), 65, 1)];
    for (const torsion of [TORSION.courbure, TORSION.pli, TORSION.synchro, TORSION.miroir, TORSION.largeur]) {
      const tordue = [...onde(osc({ torsion, quantite: 60 }), 65, 1)];
      expect(tordue, `torsion ${torsion}`).not.toEqual(droite);
      expect(Math.max(...tordue.map(Math.abs)), `torsion ${torsion}`).toBeLessThanOrEqual(1.5);
    }
  });

  it('la Largeur retire la composante continue', () => {
    const cycle = onde(osc({ torsion: TORSION.largeur, quantite: 80 }), 129, 1).slice(0, 128);
    expect(cycle.reduce((s, v) => s + v, 0) / 128).toBeCloseTo(0, 1);
  });
});

describe('les tables', () => {
  it('les huit se dessinent, de la première à la dernière position, à la crête 1', () => {
    expect(TABLES).toHaveLength(8);
    for (let table = 0; table < 8; table++) {
      for (const position of [0, 50, 100]) {
        const points = [...onde(osc({ onde: ONDE.table, table, position }), 129, 1)];
        expect(points.every(Number.isFinite), `table ${table}, ${position} %`).toBe(true);
        expect(Math.max(...points.map(Math.abs))).toBeGreaterThan(0.5);
        expect(Math.max(...points.map(Math.abs))).toBeLessThan(1.05);
      }
    }
  });

  it('la position change le son', () => {
    const a = [...onde(osc({ onde: ONDE.table, position: 0 }), 65, 1)];
    expect([...onde(osc({ onde: ONDE.table, position: 75 }), 65, 1)]).not.toEqual(a);
  });
});

describe('le mélange', () => {
  it('une octave plus haut remplit les rangs pairs ; éteint, rien', () => {
    const s = spectre(osc());
    const { parts } = melanger([
      { spectre: s, niveau: 0.5, demiTons: 12 },
      { spectre: s, niveau: 0, demiTons: 0 },
    ]);
    expect(parts).toHaveLength(BANDES);
    expect(parts[0]).toEqual([0, 0]);
    expect(parts[1]?.[0]).toBeCloseTo(0.5, 6);
    expect(parts[1]?.[1]).toBe(0);
  });

  it('se recompose à la crête 1, et s’analyse', () => {
    const { somme } = melanger([{ spectre: spectre(osc({ onde: ONDE.scie })), niveau: 0.3, demiTons: 0 }]);
    const points = recomposer(somme, 129, 1);
    expect(Math.max(...points.map(Math.abs))).toBeCloseTo(1, 6);
    const retour = analyser(points.slice(0, 128));
    expect((retour.amplitude[1] ?? 0) / (retour.amplitude[0] ?? 1)).toBeCloseTo(0.5, 1);
  });
});
