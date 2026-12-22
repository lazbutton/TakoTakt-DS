// Les courbes de l'écran Effets (ecrans/effets/courbes.ts) sont celles du moteur : des points connus de
// couleur/courbes.cpp, couleur/bandes.cpp et dynamique/compression.h. Et la bande citron d'un fil.
import { describe, expect, it } from 'vitest';

import { balayage } from '../../src/interface/ecrans/effets/balayage';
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
} from '../../src/interface/ecrans/effets/courbes';
import { Historique, projetNeuf } from '../../src/modele';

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

describe('la bande de ce qui module', () => {
  const son = (source: string, reglages: Record<string, number>): NonNullable<ReturnType<typeof piste>> => {
    const h = new Historique(projetNeuf('essai'));
    h.faire({ op: 'poser_effet', tranche: 0, emplacement: 2, effet: { sorte: 'grains', reglages: {} } });
    h.faire({ op: 'regler', adresse: { tranche: 0, rang: 0, id: 'macro.valeur' }, valeur: 70 });
    h.faire({ op: 'poser_fil', tranche: 0, rang: 0, fil: { source, cible: 'grains.position@2', reglages } });
    return piste(h) as NonNullable<ReturnType<typeof piste>>;
  };
  const piste = (h: Historique): Historique['projet']['pistes'][number]['son'] | undefined => h.projet.pistes[0]?.son;

  it('va de ce que la source fait au plus bas à ce qu’elle fait au plus haut, avec où elle en est', () => {
    const s = son('macro1', { 'fil.quantite': 50, 'fil.decalage': -40 });
    expect(balayage(s, 2, 'grains.position', 40)).toEqual({
      de: expect.closeTo(0.2, 6),
      a: expect.closeTo(0.7, 6),
      ici: expect.closeTo(0.55, 6),
    });
    // Ni un autre emplacement, ni un autre réglage.
    expect(balayage(s, 1, 'grains.position', 40)).toBeUndefined();
    expect(balayage(s, 2, 'grains.ecart', 40)).toBeUndefined();
  });

  it('d’un LFO, où il en est selon le moteur ; au repos, la valeur du réglage', () => {
    const s = son('lfo1', { 'fil.quantite': 20 });
    expect(balayage(s, 2, 'grains.position', 40)).toMatchObject({
      de: expect.closeTo(0.4, 6),
      ici: expect.closeTo(0.4, 6),
    });
    const m = { phases: [0.25, null, null, null], valeurs: [1, 0, 0, 0], suiveur: 0 };
    expect(balayage(s, 2, 'grains.position', 40, m)?.ici).toBeCloseTo(0.6, 6);
    expect(balayage(s, 2, 'grains.position', 40, { ...m, valeurs: [0, 0, 0, 0] })?.ici).toBeCloseTo(0.5, 6);
  });

  it('d’une source que le moteur ne dit pas, on ne sait pas où elle en est', () => {
    const m = balayage(son('velocite', { 'fil.quantite': 20 }), 2, 'grains.position', 40);
    expect(m?.de).toBeCloseTo(0.4, 6);
    expect(m?.ici).toBeUndefined();
  });
});
