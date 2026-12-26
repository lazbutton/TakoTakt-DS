// Un morceau de la DS qui joue des samples du Lab, de la carte au son, avec le vrai moteur : il s'ouvre, dit le sample qui
// manque et la piste que garde la console, chaque piste s'entend, le son en grand montre le sample, et le fichier l'emporte.
// Le morceau et le sample : mac/contrats/vecteurs/import/ ; sans fenêtre : essais/unitaires/samples-ds.test.ts.
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, expect, it } from 'vitest';

import { DEPART, REPRENDRE } from '../../src/interface/textes/depart';
import { SOURCE } from '../../src/interface/textes/sculpter-source';
import { REPRISE } from '../../src/interface/textes/simple-reprise';
import { sampleDeLaPiste } from '../../src/modele';
import { auDepartDeCompo } from './compo';
import { ACCORDS, ARPEGE, BASSE, BATTERIE, GENERAL, MELODIE, s, toutFermer } from './parcours';

const VECTEURS = join(import.meta.dirname, '..', '..', '..', 'contrats', 'vecteurs', 'import');
const octets = (f: string): Uint8Array => new Uint8Array(readFileSync(join(VECTEURS, f)));
/** Les pistes de l'import, une ligne chacune : ce que dit leur puce. */
const PUCES = `[...document.querySelectorAll('[data-feuille="importer"] section ul li')].map((l) => l.lastElementChild.innerText)`;

afterEach(toutFermer);

it('s’ouvre avec ses samples, les joue, les montre et les garde', async () => {
  const p = await auDepartDeCompo('samples-ds', { carte: { 'samples.sds': octets('samples.sds') } });
  const sons = join(p.carte, '..', 'sons');
  mkdirSync(sons, { recursive: true });
  writeFileSync(join(sons, 'essai.son'), octets('essai.son'));

  await p.toucher(DEPART.reprendre.titre);
  await p.feuille('importer');
  await p.attendre('le morceau lu', `document.querySelector('[aria-label="Samples"] .nom') !== null`);
  const { manque, console: ds } = REPRISE.sample;
  // Le départ l'a lu avant que le sample n'arrive sur la carte : revenir le relit.
  await p.attendre('le sample trouvé', `(${PUCES})[0] === ${s(REPRENDRE.telQuel)}`);
  expect(await p.app.page(PUCES)).toEqual([REPRENDRE.telQuel, ds, manque, REPRENDRE.telQuel, REPRENDRE.telQuel]);
  await p.photo('import');
  // L'écouter avant de le reprendre : c'est la console, avec ses sons.
  await p.toucher(REPRENDRE.ecouter);
  await p.attendre('le morceau qui joue', 'window.ici?.lecture === 1');
  await p.sonne(GENERAL, 50);
  await p.toucher(REPRENDRE.arreter);
  await p.attendre("l'arrêt", 'window.ici?.lecture === 0');
  await p.toucher(REPRENDRE.reprendre);
  await p.feuille(null);

  await p.lire();
  for (const t of [ACCORDS, BASSE, ARPEGE, MELODIE, BATTERIE]) await p.sonne(t, 200);
  await p.arreter();

  // Le son en grand nomme le sample et le dessine, à la place de l'onde du premier oscillateur.
  await p.tiroir('son');
  await p.attendre(
    'le sample nommé',
    `document.querySelector('section[data-tiroir="son"]').innerText.includes(${s(SOURCE.osc.sample('Essai'))})`,
  );
  await p.attendre(
    'le sample dessiné',
    `document.querySelector('[aria-label=${s(SOURCE.osc.dessinSample('Essai'))}]') !== null`,
  );
  await p.photo('son');

  // Enregistré, il a tout avec lui : la carte peut partir.
  const { projet } = await p.enregistrer('garde');
  rmSync(sons, { recursive: true });
  expect(sampleDeLaPiste(projet, ACCORDS)?.octets.length).toBeGreaterThan(20_000);
  await p.sansReproche();
});
