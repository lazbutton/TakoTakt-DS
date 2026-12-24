// La place de la fenêtre et ses crans (S113), les lois seules : ce qui tient, ce qui se refuse, où l'on remet une
// fenêtre quand ses écrans ont changé, ce qu'on relit d'un fichier abîmé. Dans l'app : essais/app/compo-grossir.test.ts.
import { describe, expect, it } from 'vitest';

import { PLUS_PETITE } from '../../src/interface/modes/taille';
import { CRANS, cranQuiTient, cranVoisin, placer, relire, tient, type Cadre } from '../../src/principal/place';

const cadre = (x: number, y: number, largeur: number, hauteur: number): Cadre => ({ x, y, largeur, hauteur });

describe('les crans', () => {
  it('aucun ne fait passer la fenêtre sous la plus petite', () => {
    const qui = (l: number, h: number): number[] => CRANS.filter((c) => tient(c, l, h));
    expect(qui(1180, 760)).toEqual([1]);
    expect(qui(1440, 900)).toEqual([1, 1.1]);
    expect(qui(1680, 1050)).toEqual([1, 1.1, 1.25]);
    expect(qui(1920, 1080)).toEqual([1, 1.1, 1.25]);
    expect(qui(2560, 1440)).toEqual([1, 1.1, 1.25, 1.5, 1.75]);
    // Toujours l'origine, même dans une fenêtre plus petite que permis.
    expect(qui(800, 600)).toEqual([1]);
    for (let l = 1180; l < 4000; l += 37)
      for (const c of qui(l, 0.6 * l + 60)) {
        if (c === 1) continue;
        expect(l / c).toBeGreaterThanOrEqual(PLUS_PETITE[0]);
        expect((0.6 * l + 60) / c).toBeGreaterThanOrEqual(PLUS_PETITE[1]);
      }
  });

  it('d’un cran à l’autre ; au bout, ou trop grand pour la fenêtre : rien', () => {
    expect(cranVoisin(1, 1, 2560, 1440)).toBe(1.1);
    expect(cranVoisin(1.5, -1, 2560, 1440)).toBe(1.25);
    expect(cranVoisin(1, -1, 2560, 1440)).toBeNull();
    expect(cranVoisin(1.75, 1, 2560, 1440)).toBeNull();
    expect(cranVoisin(2, 1, 8000, 5000)).toBeNull();
    expect(cranVoisin(1.1, 1, 1440, 900)).toBeNull();
  });

  it('le cran demandé redescend dans une fenêtre plus petite', () => {
    expect([2560, 1920, 1440, 1180].map((l) => cranQuiTient(1.5, l, (l * 760) / 1180))).toEqual([1.5, 1.5, 1.1, 1]);
    expect(cranQuiTient(1.25, 2560, 1440)).toBe(1.25);
  });
});

describe('où remettre la fenêtre', () => {
  const portable = cadre(0, 38, 1512, 900);
  const grand = cadre(1512, -200, 2560, 1415);

  it('là où elle était, si elle y tient', () => {
    const ici = cadre(1700, -100, 2000, 1200);
    expect(placer(ici, [portable, grand])).toEqual(ici);
    expect(placer(ici, [])).toEqual(ici);
  });
  it('à moitié dehors, ou sur deux écrans : tout entière dans celui qui en montrait le plus', () => {
    expect(placer(cadre(-300, 38, 1440, 800), [portable, grand])).toEqual(cadre(0, 38, 1440, 800));
    expect(placer(cadre(1300, 100, 1440, 900), [portable, grand])).toEqual(cadre(1512, 100, 1440, 900));
  });
  it('son écran débranché : au milieu du premier, réduite s’il est plus petit', () => {
    expect(placer(cadre(4200, 300, 1300, 800), [portable])).toEqual(cadre(106, 88, 1300, 800));
    expect(placer(cadre(1512, -200, 2560, 1415), [portable])).toEqual(portable);
  });
  it('n’importe où, elle finit tout entière dans un écran', () => {
    for (let x = -3000; x < 6000; x += 413)
      for (let y = -2000; y < 3000; y += 377) {
        const p = placer(cadre(x, y, 1440, 880), [portable, grand]);
        expect(
          [portable, grand].some(
            (e) => p.x >= e.x && p.y >= e.y && p.x + p.largeur <= e.x + e.largeur && p.y + p.hauteur <= e.y + e.hauteur,
          ),
          `${x} ${y}`,
        ).toBe(true);
      }
  });
});

describe('ce que l’app relit', () => {
  const gardee = { cadre: cadre(10, 20, 1500, 950), pleinEcran: true, grossissement: 1.25 };
  it('ce qu’elle a écrit', () => {
    expect(relire(JSON.stringify(gardee))).toEqual(gardee);
  });
  it('rien d’un fichier abîmé ; un cran inconnu ou un cadre trop petit se corrigent', () => {
    for (const texte of [
      '',
      '[]',
      'null',
      '{"cadre":3}',
      '{"cadre":{"x":0,"y":0,"largeur":"1500","hauteur":900}}',
      '{"cadre":{"x":0,"y":0.5,"largeur":1500,"hauteur":900}}',
      '{"cadre":{"x":1e9,"y":0,"largeur":1500,"hauteur":900}}',
    ])
      expect(relire(texte), texte).toBeNull();
    expect(relire(JSON.stringify({ cadre: cadre(0, 0, 200, 100), grossissement: 7 }))).toEqual({
      cadre: cadre(0, 0, 1180, 760),
      pleinEcran: false,
      grossissement: 1,
    });
  });
});
