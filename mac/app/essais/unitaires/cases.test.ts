// Une case de scène pour une seule piste (piste_case) : ce que l'app en demande au moteur, et ce qu'elle en sait. Ce que
// le moteur en fait : moteur/essais/sequence/variations.cpp.
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import type { MsgCases } from '../../src/gen/protocole';
import { Atelier } from '../../src/interface/etat/atelier.svelte';
import { FauxPont } from '../../src/interface/etat/faux';
import { Magasin } from '../../src/interface/etat/magasin.svelte';
import type { Case } from '../../src/modele';
import { valider } from '../../src/pont/valider';
import { FausseHorloge } from './horloge';

beforeEach(() => void vi.stubGlobal('requestAnimationFrame', () => 1));
afterEach(() => void vi.unstubAllGlobals());

const BASSE = 1;
const TRANCHE_8 = 8;

it('une lettre, rien, ou ce que dit la scène ; et ce qui attend se lit par piste', async () => {
  const h = new FausseHorloge();
  const pont = new FauxPont();
  const m = new Magasin(h);
  const a = new Atelier(m);
  a.brancher(pont);
  m.brancher(pont);
  await Promise.resolve();
  pont.demarrer();
  h.avancer(50);
  pont.lots.splice(0);

  for (const quoi of [0, 3, 'rien', null] as const satisfies readonly Case[]) a.lancerLaCase(TRANCHE_8, quoi);
  h.avancer(50);
  const partis = pont.lots.splice(0).flatMap((l) => l.lot);
  expect(partis).toEqual([0, 3, 4, 255].map((quoi) => ({ type: 'piste_case', tranche: TRANCHE_8, quoi })));
  for (const x of partis) expect(valider(x)).toEqual(x);

  expect([a.caseEnAttente(BASSE), a.caseEnAttente(TRANCHE_8)]).toEqual([null, null]);
  const dire = (basse: number, huit: number): MsgCases => ({
    type: 'cases',
    attendent: [255, basse, 255, 255, 255, huit, 255, 255],
    mesures: [0, basse === 255 ? 0 : 12, 0, 0, 0, huit === 255 ? 0 : 16, 0, 0],
  });
  pont.dire([dire(4, 2)]);
  expect([a.caseEnAttente(BASSE), a.caseEnAttente(TRANCHE_8), a.caseEnAttente(0)]).toEqual([
    { quoi: 'rien', mesure: 12 },
    { quoi: 2, mesure: 16 },
    null,
  ]);
  // « Ce que dit sa scène » attend aussi : ce n'est pas « aucune ».
  pont.dire([dire(255, 5)]);
  expect([a.caseEnAttente(BASSE), a.caseEnAttente(TRANCHE_8)]).toEqual([null, { quoi: null, mesure: 16 }]);
  // Un moteur neuf n'a rien qui attende.
  pont.demarrer('arrete');
  expect(a.caseEnAttente(TRANCHE_8)).toBeNull();
});
