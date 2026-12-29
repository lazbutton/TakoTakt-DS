// Ce qu'un écran cesse de regarder s'oublie, même arrivé après coup (etat/regards.svelte.ts).
import { expect, it } from 'vitest';

import type { Magasin } from '../../src/interface/etat/magasin.svelte';
import { Regards } from '../../src/interface/etat/regards.svelte';

it('un spectre encore en route quand on part ne reste pas', () => {
  const partis: unknown[] = [];
  const m = {
    sondes: null,
    modulations: null,
    spectres: null,
    spectresSuite: null,
    envoyer: (x: unknown) => partis.push(x),
  };
  const regards = new Regards(m as unknown as Magasin);
  const arrive = (): unknown => (m.spectres = { type: 'spectres', tranches: [{ points: [-20, -30] }] } as never);

  const partir = regards.ajouter({ spectres: true });
  arrive();
  expect(regards.spectre(0)).toEqual([-20, -30]);
  partir();
  expect(regards.spectre(0)).toBeNull();
  // Le moteur l'avait envoyé avant de lire qu'on ne regardait plus.
  arrive();
  expect(regards.spectre(0)).toBeNull();
  expect(partis).toEqual([
    { type: 'ecoute', sondes: 255, spectres: 1 },
    { type: 'ecoute', sondes: 255, spectres: 0 },
  ]);
});
