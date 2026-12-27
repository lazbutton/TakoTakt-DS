// La dernière minute d'intensité (le volet du général, quand c'est la boucle qui joue) : elle se remplit, puis glisse.
import { expect, it } from 'vitest';

import { ajouterALaMinute } from './mesures';

it('elle se remplit de gauche à droite, puis la plus ancienne s’en va', () => {
  let m: readonly (number | null)[] = [null, null, null];
  const vus = [-20, null, -16, -14, -12].map((v, i) => (m = ajouterALaMinute(m, i, v)));
  expect(vus).toEqual([
    [-20, null, null],
    [-20, null, null],
    [-20, null, -16],
    [null, -16, -14],
    [-16, -14, -12],
  ]);
});
