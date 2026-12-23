// Une page qui plante : ce que le processus principal rend au moteur à sa place. Dans l'app entière, avec le vrai
// moteur : essais/app/grille-live.test.ts.
import { expect, it } from 'vitest';

import { GESTES } from '../../src/gen/registre';
import { toutRendre } from '../../src/principal/rechargement';

it('les notes, et les douze effets du live au repos', () => {
  const [notes, ...doses] = toutRendre();
  expect(notes).toEqual({ type: 'tout_relacher' });
  expect(GESTES).toHaveLength(12);
  expect(doses).toEqual(GESTES.map((g) => ({ type: 'live_dose', geste: g.n, dose: 0 })));
});
