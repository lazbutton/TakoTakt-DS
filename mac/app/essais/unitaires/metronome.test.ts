// Le métronome (S723) : ce que le moteur en apprend, et qu'un moteur neuf l'apprend de nouveau.
import { expect, it } from 'vitest';

import { FauxPont } from '../../src/interface/etat/faux';
import { magasin } from '../../src/interface/etat/magasin.svelte';
import { metronome } from '../../src/interface/etat/metronome.svelte';

it('dit au moteur ce qui est allumé, et le redit à un moteur neuf', async () => {
  const pont = new FauxPont();
  const debrancher = magasin.brancher(pont);
  const dits = async (): Promise<unknown[]> => {
    await new Promise((ok) => setTimeout(ok, 40));
    return pont.envoyes.filter((m) => m.type === 'metronome').map((m) => ({ ...m }));
  };
  pont.demarrer();
  // Rien d'allumé : le moteur se tait de lui-même, on ne lui dit rien.
  expect(await dits()).toEqual([]);
  metronome.clic = true;
  metronome.libre = true;
  expect(await dits()).toEqual([{ type: 'metronome', clic: 1, decompte: 0, force: 0.2 }]);
  pont.demarrer();
  expect(await dits()).toHaveLength(2);
  debrancher();
});
