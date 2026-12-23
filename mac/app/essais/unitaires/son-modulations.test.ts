// Ce que l'écran Son dit des fils : le balayage d'une cellule et le « Vers » d'un LFO.
import { describe, expect, it } from 'vitest';

import { balayage, versDuLfo } from '../../src/interface/ecrans/son/modulations';
import { colonnesDe } from '../../src/interface/ecrans/modulation/lois';
import type { Fil } from '../../src/modele';

const vibrato: Fil = { source: 'lfo1', cible: 'osc1.fin', reglages: { 'fil.quantite': 0.7, 'fil.sens': 1 } };

describe('le balayage d’une cellule', () => {
  it('rien sans fil qui la vise', () => {
    expect(balayage([null, vibrato], 'osc2.fin', 0)).toBeUndefined();
  });

  it('un LFO qui va autour : de part et d’autre de la valeur', () => {
    const m = balayage([vibrato], 'osc1.fin', 0);
    expect(m?.ici).toBeCloseTo(0.5, 6);
    expect(m?.de).toBeLessThan(0.5);
    expect(m?.a).toBeGreaterThan(0.5);
    expect((m?.de ?? 0) + (m?.a ?? 0)).toBeCloseTo(1, 6);
  });
});

describe('le « Vers » d’un LFO', () => {
  const colonnes = colonnesDe(0);

  it('le but de son premier fil, dans son unité', () => {
    const vers = versDuLfo([vibrato], 'lfo1', colonnes);
    expect(vers).toMatchObject({ but: 'Hauteur', quantite: '±34', unite: 'c' });
    expect(vers?.place).toBeCloseTo(0.336, 9);
  });

  it('la jauge : la part de la course de son but, pleine au-delà', () => {
    const vers = (cible: string, quantite: number) =>
      versDuLfo([{ source: 'lfo1', cible, reglages: { 'fil.quantite': quantite } } as Fil], 'lfo1', colonnes);
    expect(vers('osc1.fin', -1)?.place).toBeCloseTo(0.48, 9);
    expect(vers('osc1.fin', 25)?.place).toBe(1);
    expect(vers('filtre1.coupure', -25)?.place).toBeCloseTo(0.25, 9);
  });

  it('aucun fil : rien', () => {
    expect(versDuLfo([vibrato], 'lfo2', colonnes)).toBeNull();
    expect(versDuLfo([], 'lfo1', colonnes)).toBeNull();
  });
});
