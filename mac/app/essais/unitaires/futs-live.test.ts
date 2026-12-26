// Les gestes du live sur les fûts (etat/live.svelte.ts, S301), sans fenêtre : Energy, « Fill », un fût qui roule. Ce qui
// part au moteur, et ce qui revient au repos quand il tombe.
import { expect, it } from 'vitest';

import { FauxPont } from '../../src/interface/etat/faux';
import { Live, numeroDe } from '../../src/interface/etat/live.svelte';
import { Magasin } from '../../src/interface/etat/magasin.svelte';
import { BATTERIE } from '../../src/modele';
import type { Horloge } from '../../src/pont/regroupeur';
import { valider } from '../../src/pont/valider';
import { toutRendre } from '../../src/principal/rechargement';

/** Une seconde passe à chaque regard : tout part aussitôt. */
let t = 0;
const horloge: Horloge = {
  maintenant: () => (t += 1000),
  bientot: (faire) => faire(),
  plusTard: (_ms, faire) => faire(),
};

it('Energy, « Fill » et un fût qui roule partent au moteur, et se rendent', () => {
  const pont = new FauxPont();
  const magasin = new Magasin(horloge);
  magasin.brancher(pont);
  const live = new Live();
  live.brancher(magasin);
  pont.demarrer();
  const debut = pont.envoyes.length;
  const dits = () => pont.envoyes.slice(debut);

  live.energie = 0.333;
  live.energie = 0.337; // le même point d'énergie : rien de plus ne part
  live.energie = -3;
  expect(live.energie).toBe(-1);
  live.relancer(true);
  live.relancer(true);
  live.relancer(false);
  live.relancer(true);
  live.rouler(BATTERIE, 1, 1);
  live.rouler(BATTERIE, 1, 3, 90);
  live.rouler(BATTERIE, 6, 4);
  live.rouler(0, 0, 2); // la piste des accords n'est pas un kit
  expect([live.fill, live.rouleDe(BATTERIE, 1), live.rouleaux.length]).toEqual([1, 3, 2]);
  live.toutLacher();
  const [relance, energie] = [numeroDe('relance'), numeroDe('energie')];
  expect(dits()).toEqual([
    { type: 'live_dose', geste: energie, dose: 0.34 },
    { type: 'live_dose', geste: energie, dose: -1 },
    { type: 'live_dose', geste: relance, dose: 0.25 },
    { type: 'live_dose', geste: relance, dose: 0 },
    { type: 'live_dose', geste: relance, dose: 0.5 },
    { type: 'fut_rouler', tranche: BATTERIE, fut: 1, pas: 1, velocite: 100 },
    { type: 'fut_rouler', tranche: BATTERIE, fut: 1, pas: 3, velocite: 90 },
    { type: 'fut_rouler', tranche: BATTERIE, fut: 6, pas: 4, velocite: 100 },
    { type: 'live_dose', geste: relance, dose: 0 },
    { type: 'fut_rouler', tranche: BATTERIE, fut: 1, pas: 0, velocite: 100 },
    { type: 'fut_rouler', tranche: BATTERIE, fut: 6, pas: 0, velocite: 100 },
  ]);
  for (const m of dits()) expect(valider(m)).toEqual(m);
  // L'énergie, elle, reste où on l'a mise ; un moteur neuf la rend, et les fills reprennent au premier.
  expect([live.energie, live.fill, live.rouleaux]).toEqual([-1, null, []]);
  pont.demarrer('arrete');
  expect(live.energie).toBe(0);
  live.relancer(true);
  expect(live.fill).toBe(0);
});

it('une page qui plante lâche tous les fûts', () => {
  const laches = toutRendre().filter((m) => m.type === 'fut_rouler');
  expect(laches).toHaveLength(64);
  expect(laches.every((m) => m.type === 'fut_rouler' && m.pas === 0)).toBe(true);
});
