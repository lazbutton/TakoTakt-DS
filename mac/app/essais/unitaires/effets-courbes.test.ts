// Les courbes de l'écran Effets (ecrans/effets/courbes.ts) sont celles du moteur : des points connus de
// couleur/courbes.cpp, couleur/bandes.cpp et dynamique/compression.h. Et la bande citron d'un fil.
import { describe, expect, it } from 'vitest';

import {
  distorsion,
  egaliseurDb,
  facteurDeCourbe,
  gainBande,
  marches,
  pli,
  reductionTenue,
  saturation,
  SORTES_BANDE,
  volet,
} from '../../src/interface/modes/tiroirs/son/sculpter/pages/effets/courbes';

const db = (x: number): number => 20 * Math.log10(x);

describe('les courbes', () => {
  it('passent par zéro au repos, et restent bornées', () => {
    for (let genre = 0; genre < 4; genre++) {
      for (const f of [saturation(genre, 24, 50), distorsion(genre, 48, 50), pli(36, 3, 40, 30)]) {
        if (genre < 3) expect(f(0)).toBeCloseTo(0, 12);
        for (let x = -1; x <= 1; x += 0.01) expect(Math.abs(f(x))).toBeLessThan(2.5);
      }
    }
  });

  it('la Saturation monte toujours, et la Dure reste droite au milieu', () => {
    for (let genre = 0; genre < 4; genre++) {
      const f = saturation(genre, 12, 10);
      for (let x = -1; x < 1; x += 0.05) expect(f(x + 0.05)).toBeGreaterThan(f(x));
    }
    expect(saturation(3, 0, 0)(0.5)).toBeCloseTo(0.5, 4);
  });

  it('les Bits coupent en marches de 2^(1 − bits)', () => {
    const f = marches(3, 0);
    expect([0.1, 0.13, 0.9, 2].map(f)).toEqual([0, 0.25, 1, 1]);
  });

  it('une cloche donne son gain à sa fréquence, un plateau à ses deux bouts', () => {
    const cloche = { type: SORTES_BANDE.cloche, frequence: 1000, gain: 6, largeur: 1 };
    expect(db(gainBande(cloche, 1000))).toBeCloseTo(6, 9);
    expect(db(gainBande(cloche, 20))).toBeCloseTo(0, 1);
    const bas = { type: SORTES_BANDE.plateauBas, frequence: 200, gain: -9, largeur: 1 };
    expect(db(gainBande(bas, 2))).toBeCloseTo(-9, 2);
    expect(db(gainBande(bas, 20000))).toBeCloseTo(0, 2);
    const haut = { type: SORTES_BANDE.plateauHaut, frequence: 5000, gain: 4, largeur: 1 };
    expect(db(gainBande(haut, 2_000_000))).toBeCloseTo(4, 3);
    // Le coupe-bas : −3 dB à sa fréquence, et rien du tout au bout de sa course (20 Hz).
    expect(egaliseurDb([], 100, 100)).toBeCloseTo(-3.01, 2);
    expect(egaliseurDb([], 20, 20)).toBe(0);
  });

  it('le Compresseur ne baisse rien sous le genou, puis selon son taux', () => {
    expect(reductionTenue(-40, -20, 4, 6)).toBe(0);
    expect(reductionTenue(0, -20, 4, 6)).toBeCloseTo(15, 12);
    expect(reductionTenue(-20, -20, 4, 6)).toBeCloseTo(0.5625, 12);
  });

  it('le volet va de 0 à 1 et place sa moitié au tiers pour la Porte', () => {
    expect([volet(0, 1), volet(1, 1), volet(1 / 3, 0.5)]).toEqual([0, 1, expect.closeTo(0.5, 12)]);
    expect([facteurDeCourbe(-100), facteurDeCourbe(0), facteurDeCourbe(100)]).toEqual([1 / 8, 1, 8]);
  });
});
