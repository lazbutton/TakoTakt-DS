// Ce qu'on vient de demander au moteur, cru jusqu'à sa réponse (etat/demande.ts).
import { expect, it } from 'vitest';

import { Demande, RETENUE } from '../../src/interface/etat/demande';

it('la demande vaut tant que le moteur ne l’a pas dite, puis c’est lui qu’on croit', () => {
  let t = 1000;
  const d = new Demande<boolean>(() => t);
  expect(d.ou(true)).toBe(true);
  // Arrêté : le moteur dit encore qu'il joue.
  d.dire(false);
  expect(d.ou(true)).toBe(false);
  t += 20;
  expect(d.ou(true)).toBe(false);
  // Il répond ; ce qui change ensuite vient de lui.
  expect(d.ou(false)).toBe(false);
  expect(d.ou(true)).toBe(true);
});
it('refusée, ou perdue, elle s’oublie', () => {
  let t = 0;
  const d = new Demande<number | null>(() => t);
  d.dire(3);
  t = RETENUE - 1;
  expect(d.ou(null)).toBe(3);
  t = RETENUE;
  expect(d.ou(null)).toBe(null);
  t = 1;
  expect(d.ou(null)).toBe(null);
});
it('la dernière demande remplace l’autre', () => {
  const d = new Demande<number | null>(() => 0);
  d.dire(3);
  d.dire(null);
  expect(d.ou(3)).toBe(null);
});
