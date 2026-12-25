// Les spectres du Mixage : ceux du moteur tombent sous la courbe de l'égaliseur, à la même fréquence.
import { expect, it } from 'vitest';

import { frequenceDuPoint } from '../../src/interface/modes/tiroirs/mixage/pieces/egaliseur';
import { couchesDuGeneral, dansLAxe } from '../../src/interface/modes/tiroirs/mixage/pieces/general';
import { SPECTRE } from '../../src/interface/etat/regards.svelte';

it('une bande du moteur se dessine à la fréquence qu’elle dit, à moins d’un douzième d’octave', () => {
  const milieu = (i: number): number => SPECTRE.de * (SPECTRE.a / SPECTRE.de) ** ((i + 0.5) / 64);
  const bandes = dansLAxe(Array.from({ length: 64 }, (_, i) => milieu(i)));
  bandes.forEach((hz, i) => {
    // Le milieu de la barre i, sur la courbe de l'égaliseur.
    const surLaCourbe = frequenceDuPoint((i + 0.5) / bandes.length, 2);
    expect(Math.abs(Math.log2(hz / surLaCourbe))).toBeLessThan(1 / 12);
  });
  // Un spectre déjà à cette échelle (la galerie) reste tel quel.
  expect(dansLAxe([1, 2, 3])).toEqual([1, 2, 3]);
});

it('le général empile les pistes à sa propre hauteur', () => {
  const couches = couchesDuGeneral([
    ...[-10, -20, -200, -200, -200].map((db) => ({ points: [db] })),
    { points: [] },
    { points: [] },
    { points: [-6] },
  ]);
  const somme = 10 * Math.log10(couches.reduce((s, c) => s + 10 ** ((c.bandes[0] ?? -200) / 10), 0));
  expect(somme).toBeCloseTo(-6, 6);
  expect((couches[0]?.bandes[0] ?? 0) - (couches[1]?.bandes[0] ?? 0)).toBeCloseTo(10, 6);
});
