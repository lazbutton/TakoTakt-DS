// Ce que les écrans gardent avec le projet : cela s'enregistre et se rouvre, ne s'annule pas, ne dit pas le projet
// modifié, et se relit même d'un fichier abîmé.
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { Edition, relireVue } from '../../src/interface/ecrans/pas/edition.svelte';
import { MESURE } from '../../src/interface/ecrans/pas/partition';
import { Atelier } from '../../src/interface/etat/atelier.svelte';
import { FauxPont } from '../../src/interface/etat/faux';
import { parmi } from '../../src/interface/etat/garder';
import { Magasin } from '../../src/interface/etat/magasin.svelte';
import { importerProjet } from '../../src/modele';
import { DEMO, DEMO_SDS } from './demo';
import { FausseHorloge } from './horloge';

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('requestAnimationFrame', () => 1);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it('un projet rouvert retrouve ses pages, ses voies et les pistes derrière ; un projet neuf part du départ', async () => {
  const pont = new FauxPont();
  const m = new Magasin(new FausseHorloge());
  const a = new Atelier(m);
  a.brancher(pont);
  m.brancher(pont);
  let ecrit = '';
  pont.fichiers.enregistrerSous = (_, texte) => {
    ecrit = texte;
    return Promise.resolve({ ok: true, chemin: '/x/Vue.atelier', nom: 'Vue' });
  };
  await a.ouvrirImporte(importerProjet(DEMO, DEMO_SDS));
  await a.enregistrer();
  expect(a.modifie).toBe(false);

  const e = new Edition(a);
  a.piste = 1;
  e.vue.mesures = 1;
  e.tourner(2);
  e.vue.voies = ['filtre1.reso', 'macro.valeur@2'];
  e.vue.derriere = [false, false, true, false];
  e.vue.tenue = 1;
  a.noterEcran('modulation.vue', 1);
  const vue = { debut: 2 * MESURE, mesures: 1, derriere: [false, false, true, false], tenue: 1 };
  expect(e.vue).toMatchObject(vue);
  // Regarder n'est pas modifier, et ne s'annule pas.
  expect(a.modifie).toBe(false);
  expect(a.aAnnuler).toBeNull();
  a.basculer(1, 'tranche.muet');
  a.annuler();
  expect(e.vue).toMatchObject(vue);

  await a.enregistrerSous();
  await a.nouveau();
  expect(e.vue).toMatchObject({ debut: 0, mesures: 4, derriere: [true, false, false, true], tenue: 0 });
  expect(a.ecran).toEqual({});

  pont.fichiers.ouvrir = () => Promise.resolve({ ok: true, chemin: '/x/Vue.atelier', nom: 'Vue', texte: ecrit });
  await a.ouvrir();
  expect(a.piste).toBe(1);
  expect(e.vue).toMatchObject({ ...vue, voies: ['filtre1.reso', 'macro.valeur@2'] });
  expect(a.ecran['modulation.vue']).toBe(1);
  // Les autres pistes ont chacune la leur.
  a.piste = 0;
  expect(e.vue.mesures).toBe(4);
});

it('une vue abîmée se relit comme au départ, champ par champ', () => {
  const depart = relireVue(undefined);
  for (const abimee of [null, 3, 'x', [], { mesures: 3, debut: -1, derriere: [1, 2], voies: 'x', tenue: 7 }])
    expect(relireVue(abimee)).toEqual(depart);
  expect(relireVue({ mesures: 2, debut: 1.5 * MESURE, voies: ['a', 'b'] })).toEqual({
    ...depart,
    mesures: 2,
    voies: ['a', 'b'],
  });
  expect([0, 1, 2, -1, 0.5, '1', null].map(parmi(2))).toEqual([true, true, false, false, false, false, false]);
});
