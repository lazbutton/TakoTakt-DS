// « Lire », tapé juste après avoir ouvert un morceau : le moteur n'a pas encore dit que l'ouverture l'a arrêté, et l'app ne
// doit pas croire qu'elle joue encore (vu une fois sur vingt sur le Mac, et au simulateur de l'iPhone).
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { Atelier } from '../../src/interface/etat/atelier.svelte';
import { FauxPont } from '../../src/interface/etat/faux';
import { Magasin } from '../../src/interface/etat/magasin.svelte';
import type { MessageDuMoteur } from '../../src/pont/api';
import { FausseHorloge } from './horloge';

const position = (lecture: number): MessageDuMoteur => ({ type: 'position', lecture, mesure: 0, temps: 0, pas: 0, pas_morceau: 0, accord: 0, scene: 0, scene_suivante: 255, mesure_scene: 0, tempo: 124 }); // prettier-ignore

// Les niveaux redescendent à la cadence des images : ici, aucune ne vient.
beforeEach(() => void vi.stubGlobal('requestAnimationFrame', () => 0));
afterEach(() => void vi.unstubAllGlobals());

async function monter() {
  const h = new FausseHorloge();
  const [pont, m] = [new FauxPont(), new Magasin(h)];
  const a = new Atelier(m);
  a.brancher(pont);
  m.brancher(pont);
  await Promise.resolve();
  pont.demarrer();
  const dire = (lecture: number): void => pont.dire([position(lecture)]);
  const lectures = (): number[] => {
    h.avancer(20);
    return pont.envoyes.flatMap((x) => (x.type === 'transport' ? [x.lecture] : []));
  };
  return { a, dire, lectures };
}

it('un morceau s’ouvre pendant que l’autre joue ; « lire » aussitôt : il joue', async () => {
  const { a, dire, lectures } = await monter();
  a.lire();
  dire(1);
  expect(a.joue).toBe(true);
  expect(await a.nouveau()).toBe(true);
  // Le moteur n'a rien dit encore : à l'écran, cela joue toujours.
  expect(a.joue).toBe(true);
  a.faireJouer();
  expect(lectures().slice(-2)).toEqual([0, 1]);
});

it('de même par la barre d’espace, qui bascule', async () => {
  const { a, dire, lectures } = await monter();
  a.lire();
  dire(1);
  await a.nouveau();
  a.basculerLecture();
  expect(lectures().slice(-2)).toEqual([0, 1]);
});
