// La courbe de l'égaliseur que montre le mixage (ecrans/mixage/courbe.ts).
import { describe, expect, it } from 'vitest';

import { courbeEgaliseur, frequenceDuPoint } from '../../src/interface/modes/tiroirs/mixage/pieces/egaliseur';
import type { Effet } from '../../src/modele';

const egaliseur = (reglages: Record<string, number>): Effet => ({ sorte: 'egaliseur', reglages });
const allume = (): boolean => true;
const bande = (type: number, frequence: number, gain: number): Effet =>
  egaliseur({
    'egaliseur.bande1_type': type,
    'egaliseur.bande1_frequence': frequence,
    'egaliseur.bande1_gain': gain,
    'egaliseur.bande1_largeur': 1.39,
  });
/** La valeur de la courbe au point le plus près de cette fréquence. */
const a = (courbe: readonly number[], f: number): number => {
  const n = courbe.length;
  const i = Array.from({ length: n }, (_, k) => k).reduce((m, k) =>
    Math.abs(Math.log(frequenceDuPoint(k, n) / f)) < Math.abs(Math.log(frequenceDuPoint(m, n) / f)) ? k : m,
  );
  return courbe[i] ?? NaN;
};
const courbe = (e: Effet): number[] => courbeEgaliseur([null, e], allume, 601) ?? [];

describe('la courbe', () => {
  it('va de 40 Hz à 16 kHz', () => {
    expect(frequenceDuPoint(0, 61)).toBeCloseTo(40);
    expect(frequenceDuPoint(60, 61)).toBeCloseTo(16_000);
  });

  it('rien à montrer sans égaliseur allumé, ou quand il est plat', () => {
    expect(courbeEgaliseur([null, null], allume)).toBeUndefined();
    expect(courbeEgaliseur([{ sorte: 'chorus', reglages: {} }], allume)).toBeUndefined();
    expect(courbeEgaliseur([egaliseur({})], allume)).toBeUndefined();
    expect(courbeEgaliseur([bande(1, 1000, 6)], () => false)).toBeUndefined();
  });

  it('une cloche monte de son gain à sa fréquence, et revient à zéro loin d’elle', () => {
    const c = courbe(bande(1, 1000, 6));
    expect(a(c, 1000)).toBeCloseTo(6, 1);
    expect(a(c, 40)).toBeCloseTo(0, 1);
    expect(a(c, 16_000)).toBeCloseTo(0, 1);
  });

  it('un plateau bas tient son gain sous sa fréquence, un plateau haut au-dessus', () => {
    const bas = courbe(bande(0, 300, -4));
    expect(a(bas, 40)).toBeCloseTo(-4, 0);
    expect(a(bas, 16_000)).toBeCloseTo(0, 1);
    const haut = courbe(bande(2, 3000, 3));
    expect(a(haut, 16_000)).toBeCloseTo(3, 0);
    expect(a(haut, 40)).toBeCloseTo(0, 1);
  });

  it('un coupe-bas retire les graves et laisse les aigus', () => {
    const c = courbe(bande(3, 200, 0));
    expect(a(c, 40)).toBeLessThan(-20);
    expect(a(c, 16_000)).toBeCloseTo(0, 1);
  });
});
