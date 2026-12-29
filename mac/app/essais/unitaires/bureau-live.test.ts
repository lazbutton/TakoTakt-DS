// LIVE sur le Mac, sans écran (S630) : combien de mesures avant le prochain départ, et ce que dit une case après une autre.
import { describe, expect, it } from 'vitest';

import { avantDePartir, DEPART, suivante } from '../../src/interface/bureau/live/loi';
import { reglage } from '../../src/gen/registre';
import { laDemoReprise } from '../app/parcours';

describe('le prochain départ', () => {
  it('se compte depuis le début de la scène, celle qu’on entend comprise', () => {
    const suite = (depart: number, cycle = 3): number[] =>
      Array.from({ length: 9 }, (_, n) => avantDePartir(n, depart, cycle));
    expect(suite(DEPART.mesure)).toEqual([1, 1, 1, 1, 1, 1, 1, 1, 1]);
    expect(suite(DEPART.quatre)).toEqual([4, 3, 2, 1, 4, 3, 2, 1, 4]);
    expect(suite(DEPART.fin)).toEqual([3, 2, 1, 3, 2, 1, 3, 2, 1]);
    expect(suite(DEPART.huit)).toEqual([8, 7, 6, 5, 4, 3, 2, 1, 8]);
  });
  it('les rangs sont ceux du registre', () => {
    const { choix } = reglage('morceau.depart');
    expect([DEPART.mesure, DEPART.quatre, DEPART.fin, DEPART.huit].map((k) => choix?.[k])).toEqual(['Bar', '4 bars', 'Cycle end', '8 bars']); // prettier-ignore
  });
});

describe('une case', () => {
  it('passe par les lettres écrites, puis se tait', () => {
    const vide = { ...laDemoReprise().pistes[1]!, pas: [] }; // eslint-disable-line @typescript-eslint/no-non-null-assertion
    expect([suivante(vide, 'rien'), suivante(vide, 0), suivante(vide, 2)]).toEqual([0, 'rien', 'rien']);
    const pas = Array.from({ length: 64 }, (_, i) => ({ reglages: i === 3 || i === 40 ? { 'pas.actif': 1 } : {}, verrous: {} })); // prettier-ignore
    const deux = { ...vide, pas };
    expect([suivante(deux, 'rien'), suivante(deux, 0), suivante(deux, 1), suivante(deux, 2)]).toEqual([
      0,
      2,
      2,
      'rien',
    ]);
  });
});
