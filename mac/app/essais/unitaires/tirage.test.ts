// Le tirage des essais (essais/tirage.ts) : sans boucle, rejouable, le même dans une page.
import { runInNewContext } from 'node:vm';

import { describe, expect, it } from 'vitest';

import { TIRAGE, tirage } from '../tirage';

const suite = (h: () => number, combien: number): number[] => Array.from({ length: combien }, h);

describe('le tirage des essais', () => {
  it('ne boucle pas : en cent mille nombres, aucune paire ne revient', () => {
    for (const graine of [0, 1, 7, 412, 5020]) {
      const h = tirage(graine);
      const paires = new Set<string>();
      let avant = h();
      for (let i = 0; i < 100_000; i++) {
        const x = h();
        paires.add(`${avant} ${x}`);
        avant = x;
      }
      expect(paires.size, `graine ${graine}`).toBe(100_000);
    }
  });

  it('rejoue la même série pour la même graine, de 0 à 1 exclu', () => {
    const une = suite(tirage(7), 10_000);
    expect(suite(tirage(7), 10_000)).toEqual(une);
    expect(suite(tirage(8), 10_000)).not.toEqual(une);
    expect(une.filter((x) => x < 0 || x >= 1)).toEqual([]);
  });

  it('dit la même chose en texte, dans une page', () => {
    const laBas = runInNewContext(`(${TIRAGE})`) as typeof tirage;
    expect(suite(laBas(5020), 1000)).toEqual(suite(tirage(5020), 1000));
  });
});
