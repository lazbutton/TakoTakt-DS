// « Garder ici » (les scènes du Live, sans écran) : ce qui joue à cet instant s'écrit dans la scène. Ses autres gestes :
// essais/app/compo-live.test.ts, et compo-kits.test.ts pour un kit de plus.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { FUTS } from '../../src/gen/registre';
import { atelier } from '../../src/interface/etat/atelier.svelte';
import { FauxPont } from '../../src/interface/etat/faux';
import { magasin } from '../../src/interface/etat/magasin.svelte';
import { garder, joueDans } from '../../src/interface/modes/zones/scenes/gestes';
import { auMorceau } from '../../src/modele';
import { morceau } from './morceau';

const DEMO = morceau();

beforeEach(() => {
  vi.stubGlobal('requestAnimationFrame', () => 1);
});
afterEach(() => {
  vi.unstubAllGlobals();
});

describe('Garder ici', () => {
  const POSITION = {
    type: 'position',
    lecture: 1,
    mesure: 26,
    temps: 2,
    pas: 0,
    pas_morceau: 424,
    accord: 0,
    scene: 2,
    scene_suivante: 255,
    mesure_scene: 2,
    tempo: 124,
  } as const;

  it('écrit dans la scène les treize cases de ce qui joue, en une annulation ; à l’arrêt, rien', async () => {
    const pont = new FauxPont();
    atelier.brancher(pont);
    magasin.brancher(pont);
    await Promise.resolve();
    pont.demarrer();
    await atelier.ouvrirImporte(DEMO);
    const cases = (rang: number): number[] => [
      ...atelier.places.map((t) => (joueDans(rang, t) ? 1 : 0)),
      ...FUTS.map((_, f) => atelier.valeur(auMorceau(`scene.fut${(f + 1) as 1}`, rang))),
    ];
    const intro = cases(0);

    // À l'arrêt, puis sans que le moteur ait dit ce qui joue : rien ne s'écrit.
    pont.dire([
      { ...POSITION, lecture: 0 },
      { type: 'jouent', pistes: [1, 1, 1, 1, 1], futs: [1, 1, 1, 1, 1, 1, 1, 1] },
    ]);
    garder(0);
    expect(atelier.projet).toBe(atelier.projet);
    expect(cases(0)).toEqual(intro);

    // La basse se tait, le charley et le clap aussi.
    pont.dire([POSITION, { type: 'jouent', pistes: [1, 0, 1, 1, 1], futs: [1, 1, 0, 1, 0, 1, 1, 1] }]);
    const [avant, autre] = [atelier.projet, cases(1)];
    garder(0);
    expect(cases(0)).toEqual([1, 0, 1, 1, 1, 1, 1, 0, 1, 0, 1, 1, 1]);
    // Les autres scènes n'ont pas bougé, ni leurs durées.
    expect(cases(1)).toEqual(autre);
    atelier.annuler();
    expect(cases(0)).toEqual(intro);
    expect(atelier.projet).toEqual(avant);

    // Un retour écouté seul tait leur son direct, pas ce qu'elles jouent : la scène ne se vide pas.
    atelier.basculer(5, 'tranche.solo');
    expect(atelier.entendues).toEqual([false, false, false, false, false]);
    garder(0);
    expect(cases(0)).toEqual([1, 0, 1, 1, 1, 1, 1, 0, 1, 0, 1, 1, 1]);
    atelier.annuler();
    atelier.annuler();
    expect(atelier.projet).toEqual(avant);
  });
});
