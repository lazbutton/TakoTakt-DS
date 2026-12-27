// La page Claviers des réglages, sans écran : ce qu'un clavier peut jouer, des noms qu'on distingue, ce qui manque
// pour que l'horloge parte.
import { expect, it } from 'vitest';

import { VERS } from '../../src/interface/etat/claviers.svelte';
import { destination, DESTINATIONS, distincts, manque } from '../../src/interface/feuilles/reglages/claviers';
import { CLAVIERS } from '../../src/interface/textes/claviers';

it('chaque destination se retrouve par son code ; un code inconnu : la piste choisie', () => {
  expect(DESTINATIONS.map((d) => d.vers)).toEqual([VERS.choisie, VERS.canal, 0, 1, 2, 3, 4]);
  DESTINATIONS.forEach((d, i) => expect(destination(d.vers)).toBe(i));
  expect(destination(200)).toBe(0);
});

it('deux claviers du même modèle ont chacun leur nom', () => {
  expect(distincts(['nanoKEY2', 'DS', 'nanoKEY2', 'nanoKEY2'])).toEqual([
    'nanoKEY2',
    'DS',
    'nanoKEY2 (2)',
    'nanoKEY2 (3)',
  ]);
});

it('l’horloge ne part que si le morceau l’envoie et qu’un port la reçoit', () => {
  expect(manque(false, '')).toBe('');
  expect(manque(true, 's')).toBe('');
  expect(manque(true, '')).toBe(CLAVIERS.page.ouiSansPort);
  expect(manque(false, 's')).toBe(CLAVIERS.page.portSansEnvoi);
});
