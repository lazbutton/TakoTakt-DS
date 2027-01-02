// La mesure d'une image (essais/app/vitesse.ts), essayée sur une fausse machine : son horloge n'avance que de ce qu'on lui dit.
import { runInNewContext } from 'node:vm';

import { describe, expect, it } from 'vitest';

import { MESURER, mesurer } from '../app/vitesse';

/** À l'image k : combien de fois la machine est plus lente que le Mac, combien de ms elle s'arrête, ce que prend le dessin. */
interface Machine {
  readonly lente?: (k: number) => number;
  readonly arret?: (k: number) => number;
  readonly dessin?: (k: number) => number;
}
/** Ce que dit la mesure, sur cette machine-là. */
function dit({ lente = () => 1, arret = () => 0, dessin = () => 3 }: Machine): number {
  let [maintenant, k] = [0, 0];
  const passer = (ms: number): number => {
    maintenant += ms;
    return ms;
  };
  const page = {
    performance: { now: () => maintenant },
    etalon: () => passer(3.7 * lente(k)),
    ecran: { image: () => passer(dessin(k) * lente(k) + arret(k++)) },
  };
  return runInNewContext(`${mesurer('etalon')}(ecran)(() => {})`, page) as number;
}

describe('la mesure d’une image', () => {
  it('une machine quatre fois plus lente, tout du long ou à mi-chemin, ne change pas ce qu’elle dit', () => {
    expect(dit({})).toBe(3);
    expect(dit({ lente: () => 4 })).toBe(3);
    expect(dit({ lente: (k) => (k < 50 ? 1 : 4) })).toBe(3);
  });
  it('une machine plus rapide que le Mac n’a pas moins de temps que lui', () => {
    expect(dit({ lente: () => 0.5 })).toBe(1.5);
  });
  it('un arrêt de deux secondes, ou deux, n’en disent rien', () => {
    expect(dit({ arret: (k) => (k === 37 ? 2000 : 0) })).toBe(3);
    expect(dit({ arret: (k) => (k === 5 || k === 90 ? 2000 : 0) })).toBe(3);
  });
  it('une machine gênée trois séries de suite, ou dix, n’en dit rien non plus', () => {
    expect(dit({ arret: (k) => (k < 60 ? 10 : 0) })).toBe(3);
    expect(dit({ arret: (k) => (k < 200 ? 10 : 0) })).toBe(3);
  });
  it('un étalon gêné, entre deux séries, ne fait pas paraître le dessin plus rapide', () => {
    expect(dit({ lente: (k) => (k === 60 ? 4 : 1) })).toBe(3);
  });
  it('un dessin lourd se voit, à chaque image ou à une sur dix', () => {
    expect(dit({ dessin: () => 20 })).toBe(20);
    expect(dit({ dessin: (k) => (k % 10 === 0 ? 203 : 3) })).toBe(23);
  });
  it('avec le vrai étalon, cent images ; cinq cents pour un dessin lourd, pas plus', () => {
    const fait = { images: 0 };
    const code = `window = {}; ${MESURER}({ image: () => fait.images++ })(() => {})`;
    expect(runInNewContext(code, { performance, fait })).toBeLessThan(1);
    expect(fait.images).toBe(100);
    let images = 0;
    dit({ dessin: (k) => ((images = k + 1), 20) });
    expect(images).toBe(500);
  });
});
